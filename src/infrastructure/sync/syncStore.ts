import type { HanPathDatabase } from "@db/hanpathDb";
import { exportBackup } from "@db/backup";
import {
  canonical,
  eventTable,
  fromLedger,
  parseWire,
  portableKeys,
  reconcile,
  tableNames,
  toLedger,
  type Wire
} from "./portableLedger";

export interface Envelope {
  version: number;
  payload?: Wire;
}
export interface Pending {
  id: string;
  version: number;
  before: Wire;
  payload: Wire;
}
type Aliases = Record<string, Record<string, string>>;
export interface Binding {
  id: "binding";
  account: string;
  version: number;
  base?: Wire;
  pending?: Pending;
  aliases: Aliases;
  localVoice?: Record<string, string>;
  syncedAt?: string;
}

export const getBinding = (db: HanPathDatabase): Promise<Binding | undefined> =>
  db.table("syncState").get("binding");
export async function bindAccount(db: HanPathDatabase, account: string, confirmed: boolean) {
  if (!account) throw Error("Thiếu danh tính tài khoản.");
  await db.transaction("rw", db.table("syncState"), async () => {
    const previous = await getBinding(db);
    if (previous && previous.account !== account)
      throw Error(
        "Hồ sơ này đã liên kết với một tài khoản khác. Hãy dùng hồ sơ trình duyệt riêng."
      );
    if (!previous && !confirmed) throw Error("Cần xác nhận liên kết trước khi gửi dữ liệu.");
    if (!previous)
      await db.table("syncState").add({ id: "binding", account, version: 0, aliases: {} });
  });
}
async function bound(db: HanPathDatabase, account: string) {
  const state = await getBinding(db);
  if (!state || state.account !== account) throw Error("Tài khoản đã thay đổi.");
  return state;
}
async function capture(db: HanPathDatabase, state: Binding): Promise<Wire> {
  const backup = await exportBackup(db);
  delete backup.data.offlinePacks;
  for (const p of backup.data.preferences) {
    p.supabaseUrl = "";
    p.supabaseSyncEnabled = false;
  }
  if (backup.data.speakingSessions && state.localVoice) {
    backup.data.speakingSessions = backup.data.speakingSessions.filter(
      (r) => state.localVoice?.[r.id] !== canonical(r)
    );
  }
  const events: Record<string, string[]> = {};
  for (const t of tableNames.filter(eventTable)) {
    const aliases = (state.aliases[t] ??= Object.create(null) as Record<string, string>);
    events[t] = (backup.data[t] ?? []).map((r) => {
      const id = String(r.id);
      return (aliases[id] ??= crypto.randomUUID());
    });
  }
  return parseWire({ ...backup, syncV4: { deleted: {}, events } });
}
export async function prepare(
  db: HanPathDatabase,
  account: string,
  remote: Envelope
): Promise<Pending> {
  return db.transaction("rw", db.tables, async () => {
    const s = await bound(db, account);
    if (s.pending) return s.pending;
    if (remote.version < s.version || (remote.version > 0 && !remote.payload))
      throw Error("Bản trên máy chủ cũ hơn mốc đã xác nhận.");
    const before = await capture(db, s);
    const merged = reconcile(toLedger(s.base), toLedger(before), toLedger(remote.payload));
    const payload = fromLedger(merged);
    const pending = { id: crypto.randomUUID(), version: remote.version, before, payload };
    s.pending = pending;
    await db.table("syncState").put(s);
    return pending;
  });
}
export async function discardConflict(db: HanPathDatabase, account: string, id: string) {
  await db.transaction("rw", db.table("syncState"), async () => {
    const state = await bound(db, account);
    if (state.pending?.id === id) {
      delete state.pending;
      await db.table("syncState").put(state);
    }
  });
}
export function sameData(a: Wire, b: Wire) {
  const x = fromLedger(toLedger(a)),
    y = fromLedger(toLedger(b));
  return canonical(x.data) === canonical(y.data) && canonical(x.syncV4) === canonical(y.syncV4);
}
export async function acknowledge(
  db: HanPathDatabase,
  account: string,
  id: string,
  version: number
) {
  return db.transaction("rw", db.tables, async () => {
    const s = await bound(db, account),
      pending = s.pending;
    if (!pending || pending.id !== id || version < s.version) return 0;
    const before = toLedger(pending.before),
      current = toLedger(await capture(db, s)),
      target = toLedger(pending.payload);
    let count = 0;
    for (const t of tableNames) {
      const table = db.table(t),
        now = current.get(t)!,
        next = target.get(t)!;
      const aliases = s.aliases[t] ?? {};
      const numericByWire = new Map(Object.entries(aliases).map(([n, key]) => [key, Number(n)]));
      for (const [key, row] of next) {
        const present = now.get(key);
        // A user edit during the request stays intact and will be included in the next run.
        if (
          canonical(present) !== canonical(before.get(t)!.get(key)) ||
          canonical(present) === canonical(row)
        )
          continue;
        const pk = eventTable(t) ? numericByWire.get(key) : key;
        if (row === null) {
          if (!present) continue;
          if (pk !== undefined) {
            if (t === "speakingSessions" && (await table.get(pk))?.audioBlob && present) {
              // Keep device-owned audio without re-uploading the deleted summary.
              (s.localVoice ??= {})[key] = canonical(present);
              continue;
            }
            await table.delete(pk);
            if (eventTable(t)) delete aliases[String(pk)];
          }
        } else if (eventTable(t)) {
          const localId = await table.put(pk === undefined ? row : { ...row, id: pk });
          aliases[String(localId)] = key;
        } else {
          const old =
            t === "speakingSessions" || t === "preferences" ? await table.get(key) : undefined;
          if (t === "speakingSessions" && s.localVoice) delete s.localVoice[key];
          if (t === "preferences")
            await table.put({
              ...row,
              supabaseUrl: old?.supabaseUrl ?? "",
              supabaseSyncEnabled: old?.supabaseSyncEnabled ?? false
            });
          else await table.put(old?.audioBlob ? { ...row, audioBlob: old.audioBlob } : row);
        }
        count++;
      }
    }
    s.base = pending.payload;
    s.version = version;
    s.syncedAt = new Date().toISOString();
    delete s.pending;
    await db.table("syncState").put(s);
    return count;
  });
}
export const portableRecordCount = (payload: Wire) =>
  Object.keys(portableKeys).reduce(
    (n, k) => n + (payload.data[k as keyof typeof portableKeys]?.length ?? 0),
    0
  );
