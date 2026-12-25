import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import Dexie from "dexie";
import { HanPathDatabase } from "@db/hanpathDb";
import { migrateLegacyLessonProgress } from "@domain/sync/curriculumMigration";
import type { Lesson } from "@domain/schemas";
import type { LessonIdMappingEntry } from "@infra/data/lessonLoader";

// CLAUDE.md: a migration reads and writes lessonProgress in one transaction, and running it again gives the same rows.
// It runs at every start for learners with old l-* rows; outside a transaction a lesson saved in another tab between
// its read and its write would be overwritten with the row it read.
const mapping: Record<string, LessonIdMappingEntry> = {
  "l-2-01": { legacyTitleVi: "Bài 1", legacyHskLevel: 2, legacyVocabIds: ["v-301"], primaryTargetLessonId: "c-2-04", targetLessonIds: ["c-2-04"] }
};
const lessons = [{ id: "c-2-04", hskLevel: 2 }] as unknown as Lesson[];

describe("migrateLegacyLessonProgress", () => {
  it("reads and writes lessonProgress inside one read-write transaction", async () => {
    const db = new HanPathDatabase(`hanpath_mig_tx_${Date.now()}`);
    try {
      await db.lessonProgress.put({ lessonId: "l-2-01", hskLevel: 2, currentStep: 3, completedSteps: [1, 2], completedAt: null, lastStudiedAt: "2026-12-01T00:00:00Z", score: 0 });
      await db.lessonProgress.put({ lessonId: "c-2-04", hskLevel: 2, currentStep: 4, completedSteps: [1, 2, 3], completedSections: ["c-2-04-s1"], completedAt: null, lastStudiedAt: "2026-12-02T00:00:00Z", score: 0 });
      const zones: Array<string | undefined> = [];
      const read = db.lessonProgress.toArray.bind(db.lessonProgress);
      const write = db.lessonProgress.bulkPut.bind(db.lessonProgress);
      vi.spyOn(db.lessonProgress, "toArray").mockImplementation((...a: Parameters<typeof read>) => { zones.push(Dexie.currentTransaction?.mode); return read(...a); });
      vi.spyOn(db.lessonProgress, "bulkPut").mockImplementation(((...a: Parameters<typeof write>) => { zones.push(Dexie.currentTransaction?.mode); return write(...a); }) as typeof write);
      const first = await migrateLegacyLessonProgress(db, mapping, lessons);
      expect(first.migratedTargetIds).toEqual(["c-2-04"]);
      expect(zones).toEqual(["readwrite", "readwrite"]);
      const row = await db.lessonProgress.get("c-2-04");
      expect(row?.completedSections).toEqual(["c-2-04-s1"]);
      expect(row?.currentStep).toBe(4);
      expect(row?.migratedFromLegacyIds).toEqual(["l-2-01"]);
      // Running again changes nothing.
      const before = await db.lessonProgress.toArray();
      expect((await migrateLegacyLessonProgress(db, mapping, lessons)).migratedTargetIds).toEqual([]);
      expect(await db.lessonProgress.toArray()).toEqual(before);
    } finally {
      vi.restoreAllMocks();
      await db.delete();
    }
  });
});
