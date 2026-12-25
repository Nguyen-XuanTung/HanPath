import { afterEach, describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { exportBackup, importBackup } from "@db/backup";

// The restore screen shows the thrown message as is: it must say in Vietnamese what is wrong with the file
// and that nothing on the device changed, not a raw JSON.parse or Zod dump.
const dbs: HanPathDatabase[] = [];
async function profileWithNote() {
  const db = new HanPathDatabase(`hanpath_restore_err_${Date.now()}_${dbs.length}`);
  dbs.push(db);
  await db.notes.put({ id: "note-keep", entityType: "general", entityId: "x", title: "Giữ lại", content: "ghi chú", tags: [], updatedAt: "2026-12-01T00:00:00Z" });
  return db;
}
afterEach(async () => { while (dbs.length) await dbs.pop()!.delete(); });

async function messageOf(input: unknown, db: HanPathDatabase) {
  try { await importBackup(input, db); } catch (e) { return (e as Error).message; }
  throw new Error("import should have failed");
}

describe("restoring a file that is not a usable HanPath backup", () => {
  it("text that is not JSON gets a Vietnamese message and the device data stays", async () => {
    const db = await profileWithNote();
    for (const raw of ["xin chao, day khong phai JSON", ""]) {
      const msg = await messageOf(raw, db);
      expect(msg).toMatch(/không đọc được/i);
      expect(msg).toMatch(/chưa bị thay đổi/);
      expect(msg).not.toMatch(/Unexpected|JSON input/);
    }
    expect(await db.notes.get("note-keep")).toBeDefined();
  });

  it("JSON from another app, or from a newer HanPath, says so instead of listing Zod issues", async () => {
    const db = await profileWithNote();
    const other = await messageOf(JSON.stringify({ hello: "world" }), db);
    expect(other).toMatch(/không phải bản sao lưu HanPath/);
    expect(other).not.toMatch(/invalid_literal|"code"/);
    const exported = await exportBackup(db);
    const newer = await messageOf({ ...exported, schemaVersion: 2 }, db);
    expect(newer).toMatch(/phiên bản HanPath mới hơn/);
    expect(await db.notes.get("note-keep")).toBeDefined();
  });

  it("a damaged record names its table and position, and nothing is replaced", async () => {
    const db = await profileWithNote();
    const exported = await exportBackup(db);
    const damaged = { ...exported, data: { ...exported.data, notes: [{ ...exported.data.notes[0]!, tags: "khong phai mang" }] } };
    const msg = await messageOf(JSON.parse(JSON.stringify(damaged)), db);
    expect(msg).toMatch(/Ghi chú/);
    expect(msg).toMatch(/bản ghi 1/);
    expect(msg).toMatch(/chưa bị thay đổi/);
    expect(msg).not.toMatch(/"code"/);
    expect((await db.notes.get("note-keep"))?.title).toBe("Giữ lại");
  });
});
