import { Blob as RealBlob } from "node:buffer";
import { exportBackup, importBackup } from "@db/backup";
import { afterEach, describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { runBoundSync, type Transport } from "@infra/sync/cloudSync";
import { bindAccount, getBinding, type Envelope } from "@infra/sync/syncStore";

const databases: HanPathDatabase[] = [];
const devices = () =>
  [0, 1].map(() => {
    const db = new HanPathDatabase("test-sync-" + crypto.randomUUID());
    databases.push(db);
    return db;
  }) as [HanPathDatabase, HanPathDatabase];
afterEach(async () => {
  for (const d of databases.splice(0)) await d.delete();
});
function service() {
  let snap: Envelope = { version: 0 };
  const ids = new Map<string, number>();
  const transport: Transport = {
    async pull() {
      return structuredClone(snap);
    },
    async put(_, op) {
      if (ids.has(op.id)) return { version: ids.get(op.id)! };
      if (op.version !== snap.version) return { conflict: true };
      snap = { version: snap.version + 1, payload: structuredClone(op.payload) };
      ids.set(op.id, snap.version);
      return { version: snap.version };
    }
  };
  return { transport, read: () => snap, ids };
}
const note = (id: string, content: string) => ({
  id,
  entityType: "general" as const,
  entityId: "t",
  title: id,
  content,
  tags: [],
  updatedAt: new Date().toISOString()
});
describe("portable learning data", () => {
  it("requires explicit first binding and refuses silently switching an existing profile", async () => {
    const [a] = devices();
    await expect(bindAccount(a, "one", false)).rejects.toThrow();
    await bindAccount(a, "one", true);
    await expect(bindAccount(a, "two", true)).rejects.toThrow();
    expect((await getBinding(a))?.account).toBe("one");
  });
  it("preserves independent offline edits, syncs tombstones, does not resurrect stale content", async () => {
    const [a, b] = devices();
    const { transport } = service();
    for (const d of [a, b]) await bindAccount(d, "one", true);
    await a.notes.put(note("x", "one"));
    await runBoundSync(a, "one", transport);
    await runBoundSync(b, "one", transport);
    await a.notes.delete("x");
    await b.notes.add(note("y", "new"));
    await runBoundSync(a, "one", transport);
    await runBoundSync(b, "one", transport);
    await runBoundSync(a, "one", transport);
    expect(await b.notes.get("x")).toBeUndefined();
    expect((await a.notes.get("y"))?.content).toBe("new");
  });
  it("keeps data changed while the request was in flight and retries the acknowledged operation", async () => {
    const [a] = devices();
    const s = service();
    await bindAccount(a, "one", true);
    await a.notes.put(note("x", "before"));
    await expect(
      runBoundSync(a, "one", {
        ...s.transport,
        async put(k, op) {
          await s.transport.put(k, op);
          await a.notes.put(note("x", "after"));
          throw Error("disconnect");
        }
      })
    ).rejects.toThrow();
    expect((await getBinding(a))?.pending?.id).toBeTruthy();
    await runBoundSync(a, "one", s.transport);
    expect((await a.notes.get("x"))?.content).toBe("after");
    expect(s.ids.size).toBe(1);
    await runBoundSync(a, "one", s.transport);
    expect(s.read().payload?.data.notes[0]?.content).toBe("after");
  });
  it("never uploads recordings or installed offline packs; a different local study log with the same numeric ID survives", async () => {
    const [a, b] = devices(),
      s = service();
    for (const d of [a, b]) await bindAccount(d, "one", true);
    for (const d of [a, b])
      await d.studyLogs.put({
        id: 1,
        minutes: 3,
        dateKey: "2026-12-01",
        module: "lesson",
        itemsReviewed: 1,
        correctCount: 1
      });
    await a.speakingSessions.put({
      id: "voice",
      taskId: "test",
      hskLevel: 2,
      mode: "practice",
      transcript: "你好",
      transcriptSource: "manual_input",
      durationSeconds: 3,
      turns: [],
      createdAt: "2026-12-01T00:00:00Z",
      audioBlob: new RealBlob(["local audio"]) as unknown as Blob
    });
    expect((await a.speakingSessions.get("voice"))?.audioBlob?.size).toBe(11);
    await a.offlinePacks.put({
      packId: "x",
      kind: "stories",
      downloadedAt: "2026-12-01",
      urls: [],
      bytes: 0,
      titleVi: "Test"
    });
    await runBoundSync(a, "one", s.transport);
    await runBoundSync(b, "one", s.transport);
    await runBoundSync(a, "one", s.transport);
    expect(await a.studyLogs.count()).toBe(2);
    expect(await b.studyLogs.count()).toBe(2);
    expect((await a.speakingSessions.get("voice"))?.audioBlob?.size).toBe(11);
    expect((await b.speakingSessions.get("voice"))?.audioBlob).toBeUndefined();
    expect(s.read().payload?.data.offlinePacks).toBeUndefined();
    expect(await a.offlinePacks.count()).toBe(1);
  });
  it("retries a real revision conflict without overwriting an unrelated edit", async () => {
    const [a, b] = devices(),
      s = service();
    for (const d of [a, b]) await bindAccount(d, "one", true);
    await a.notes.add(note("a", "from a"));
    await b.notes.add(note("b", "from b"));
    let raced = false,
      conflicts = 0;
    await runBoundSync(a, "one", {
      ...s.transport,
      async put(k, op) {
        if (!raced) {
          raced = true;
          await runBoundSync(b, k, s.transport);
        }
        const res = await s.transport.put(k, op);
        if ("conflict" in res) conflicts++;
        return res;
      }
    });
    expect(conflicts).toBe(1);
    expect(await a.notes.count()).toBe(2);
    await runBoundSync(b, "one", s.transport);
    expect(await b.notes.count()).toBe(2);
  });
  it("retains the local recording without resurrecting an explicitly deleted remote summary", async () => {
    const [a, b] = devices(),
      s = service();
    for (const d of [a, b]) await bindAccount(d, "one", true);
    await a.speakingSessions.put({
      id: "voice",
      taskId: "test",
      hskLevel: 2,
      mode: "practice",
      transcript: "你好",
      transcriptSource: "manual_input",
      durationSeconds: 2,
      turns: [],
      createdAt: "2026-12-01T00:00:00Z",
      audioBlob: new RealBlob(["only-local"]) as unknown as Blob
    });
    await runBoundSync(a, "one", s.transport);
    await runBoundSync(b, "one", s.transport);
    await b.speakingSessions.delete("voice");
    await runBoundSync(b, "one", s.transport);
    await runBoundSync(a, "one", s.transport);
    await runBoundSync(a, "one", s.transport);
    expect((await a.speakingSessions.get("voice"))?.audioBlob?.size).toBe(10);
    expect(s.read().payload?.data.speakingSessions ?? []).toHaveLength(0);
  });
  it("saves an intentionally earlier lesson cursor without undoing completed steps", async () => {
    const [a, b] = devices(),
      s = service();
    for (const d of [a, b]) await bindAccount(d, "one", true);
    await a.lessonProgress.put({
      lessonId: "hp-test",
      hskLevel: 2,
      currentStep: 8,
      completedAt: null,
      completedSteps: [1, 2, 3],
      score: 70,
      lastStudiedAt: "2026-12-01T00:00:00Z"
    });
    await runBoundSync(a, "one", s.transport);
    await runBoundSync(b, "one", s.transport);
    await b.lessonProgress.update("hp-test", {
      currentStep: 2,
      lastStudiedAt: "2026-12-02T00:00:00Z"
    });
    await runBoundSync(b, "one", s.transport);
    await runBoundSync(a, "one", s.transport);
    expect(await a.lessonProgress.get("hp-test")).toMatchObject({
      currentStep: 2,
      completedSteps: [1, 2, 3]
    });
  });
  it("detaches on explicit backup replacement and fences an older network acknowledgement", async () => {
    const [a, b] = devices(),
      s = service();
    await bindAccount(a, "one", true);
    await a.notes.put(note("old", "old"));
    await b.notes.put(note("new", "another profile"));
    const imported = await exportBackup(b);
    await expect(
      runBoundSync(a, "one", {
        ...s.transport,
        async put(account, op) {
          const response = await s.transport.put(account, op);
          await importBackup(imported, a);
          return response;
        }
      })
    ).rejects.toThrow();
    expect(await getBinding(a)).toBeUndefined();
    expect(await a.notes.get("old")).toBeUndefined();
    expect((await a.notes.get("new"))?.content).toBe("another profile");
    expect(s.read().payload?.data.notes.map((n) => n.id)).toEqual(["old"]);
    await expect(runBoundSync(a, "one", s.transport)).rejects.toThrow();
  });
});
