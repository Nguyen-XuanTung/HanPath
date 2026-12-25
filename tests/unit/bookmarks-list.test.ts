import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { listBookmarks } from "@domain/learner/bookmarks";

// /bookmarks listed nothing: it ordered by createdAt, which the bookmarks store does not index (SchemaError),
// so the words saved from the reader ("Sổ tay đọc") and the page's own entries never showed.
describe("listBookmarks", () => {
  it("lists every bookmark, newest first, without an index on createdAt", async () => {
    const db = new HanPathDatabase(`hanpath_bm_${Date.now()}`);
    try {
      await expect(db.bookmarks.orderBy("createdAt").toArray()).rejects.toThrow(/not indexed|SchemaError/);
      await db.bookmarks.bulkPut([
        { id: "vocab:v-706", entityType: "vocab", entityId: "v-706", label: "个子: vóc người", collection: "Sổ tay đọc", createdAt: "2026-12-20T00:00:00Z" },
        { id: "bm-2", entityType: "grammar", entityId: "gram-3-001", label: "把", collection: "Ôn cuối tuần", createdAt: "2026-12-22T00:00:00Z" },
        { id: "bm-1", entityType: "hanzi", entityId: "高", label: "高", collection: "Ôn cuối tuần", createdAt: "2026-12-21T00:00:00Z" }
      ]);
      expect((await listBookmarks(db)).map((b) => b.id)).toEqual(["bm-2", "bm-1", "vocab:v-706"]);
    } finally {
      await db.delete();
    }
  });
});
