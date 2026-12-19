import { z } from "zod";
import { BackupPayloadSchema, type BackupPayload } from "@db/backup";

export const portableKeys = {
  preferences: "id",
  fsrsCards: "key",
  errors: "id",
  placements: "id",
  lessonProgress: "lessonId",
  hanziPractice: "id",
  writingSubmissions: "id",
  readingHistory: "passageId",
  examAttempts: "id",
  externalListening: "id",
  customDictionary: "id",
  notes: "id",
  bookmarks: "id",
  studyLogs: "id",
  speakingSessions: "id",
  userTemplates: "id",
  contentStates: "key",
  grammarProgress: "grammarId",
  personalVocab: "entityKey"
} as const satisfies Partial<Record<keyof BackupPayload["data"], string>>;
export type TableName = keyof typeof portableKeys;
export type Row = Record<string, unknown>;
export const tableNames = Object.keys(portableKeys) as TableName[];
export const eventTable = (t: TableName) => t === "studyLogs" || t === "hanziPractice";
const metaSchema = z.object({
  deleted: z.record(z.array(z.string())),
  events: z.record(z.array(z.string())).optional()
});
export type Wire = BackupPayload & { syncV4?: z.infer<typeof metaSchema> };
export type Ledger = Map<TableName, Map<string, Row | null>>;

export function parseWire(raw: unknown): Wire {
  const parsed = BackupPayloadSchema.parse(raw);
  delete parsed.data.offlinePacks;
  for (const p of parsed.data.preferences) {
    p.supabaseUrl = "";
    p.supabaseSyncEnabled = false;
  }
  const meta = (raw as { syncV4?: unknown }).syncV4;
  return meta === undefined ? parsed : { ...parsed, syncV4: metaSchema.parse(meta) };
}

export function canonical(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
  if (x && typeof x === "object") {
    const obj = x as Row;
    return (
      "{" +
      Object.keys(obj)
        .filter((k) => obj[k] !== undefined)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canonical(obj[k]))
        .join(",") +
      "}"
    );
  }
  return x === undefined ? "undefined" : JSON.stringify(x);
}
export function toLedger(wire?: Wire): Ledger {
  const ledger: Ledger = new Map();
  for (const table of tableNames) {
    const rows = new Map<string, Row | null>();
    const occurrences = new Map<string, number>();
    const list = wire?.data[table] ?? [];
    const eventIds = wire?.syncV4?.events?.[table];
    if (eventIds && eventIds.length !== list.length) throw Error("Danh sách sự kiện không hợp lệ.");
    list.forEach((raw, i) => {
      const row = { ...raw } as Row;
      let key = String(row[portableKeys[table]]);
      if (eventTable(table)) {
        delete row.id;
        const text = canonical(row);
        const n = occurrences.get(text) ?? 0;
        occurrences.set(text, n + 1);
        key = eventIds?.[i] ?? "legacy:" + n + ":" + text;
      }
      if (!key || rows.has(key)) throw Error("Khóa bản ghi đồng bộ không hợp lệ.");
      rows.set(key, row);
    });
    for (const k of wire?.syncV4?.deleted[table] ?? []) {
      if (rows.has(k)) throw Error("Bản ghi và dấu xóa mâu thuẫn.");
      rows.set(k, null);
    }
    ledger.set(table, rows);
  }
  return ledger;
}
export function fromLedger(ledger: Ledger): Wire {
  const data: Record<string, Row[]> = {};
  const events: Record<string, string[]> = {},
    deleted: Record<string, string[]> = {};
  for (const t of tableNames) {
    data[t] = [];
    for (const [k, row] of [...(ledger.get(t) ?? [])].sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0
    )) {
      if (row === null) (deleted[t] ??= []).push(k);
      else {
        data[t]!.push(row);
        if (eventTable(t)) (events[t] ??= []).push(k);
      }
    }
  }
  return parseWire({
    schemaVersion: 1,
    appName: "HanPath",
    exportedAt: new Date().toISOString(),
    data,
    syncV4: { deleted, events }
  });
}
function timestamp(r: Row): number {
  return Math.max(
    0,
    ...[
      "updatedAt",
      "lastStudiedAt",
      "lastReviewAt",
      "lastReadAt",
      "detectedAt",
      "createdAt",
      "takenAt"
    ].map((k) => (typeof r[k] === "string" ? Date.parse(r[k]) || 0 : 0))
  );
}
function concurrent(table: TableName, a: Row, b: Row): Row {
  const x = timestamp(a),
    y = timestamp(b);
  const latest = x > y || (x === y && canonical(a) > canonical(b)) ? a : b;
  if (table !== "lessonProgress") return latest;
  const join = (key: string) => [
    ...new Set([...(Array.isArray(a[key]) ? a[key] : []), ...(Array.isArray(b[key]) ? b[key] : [])])
  ];
  return {
    ...latest,
    completedSteps: join("completedSteps").sort((p, q) => Number(p) - Number(q)),
    completedSections: join("completedSections").sort(),
    completedAt: a.completedAt ?? b.completedAt ?? null,
    score: Math.max(Number(a.score) || 0, Number(b.score) || 0)
  };
}
/** Three-way merge against the last acknowledged snapshot, not against the clock alone. */
export function reconcile(base: Ledger, local: Ledger, remote: Ledger): Ledger {
  const result: Ledger = new Map();
  for (const t of tableNames) {
    const b = base.get(t)!,
      l = local.get(t)!,
      r = remote.get(t)!,
      out = new Map<string, Row | null>();
    for (const k of new Set([...b.keys(), ...l.keys(), ...r.keys()])) {
      const old = b.get(k),
        here = l.get(k),
        there = r.get(k);
      const left = here === undefined && old !== undefined ? null : here;
      // A remote snapshot without explicit tombstones must not erase local records.
      const right = there === undefined ? old : there;
      let v: Row | null | undefined;
      if (canonical(left) === canonical(old)) v = right;
      else if (canonical(right) === canonical(old)) v = left;
      else if (left === null || right === null) v = null;
      else if (left && right) v = concurrent(t, left, right);
      else v = left ?? right;
      if (v !== undefined) out.set(k, v);
    }
    result.set(t, out);
  }
  return result;
}
