import { describe, expect, it } from "vitest";
import type { BackupPayload } from "@db/backup";
import type { LessonProgressRecord } from "@db/hanpathDb";
import { mergeBackups } from "@domain/sync/backupMerge";

// 3.0 and textbook lessons record finished parts and word groups in completedSections, and the place in the
// lesson in sectionPositions. Merging two devices must keep the parts finished on either one, as the cloud
// sync (portableLedger) already does.
function payload(rows: LessonProgressRecord[]): BackupPayload {
  return {
    schemaVersion: 1, exportedAt: "2026-12-20T00:00:00Z", appName: "HanPath",
    data: { preferences: [], fsrsCards: [], errors: [], placements: [], lessonProgress: rows, hanziPractice: [], writingSubmissions: [],
      readingHistory: [], examAttempts: [], externalListening: [], customDictionary: [], notes: [], bookmarks: [], studyLogs: [] }
  };
}
const row = (over: Partial<LessonProgressRecord>): LessonProgressRecord => ({
  lessonId: "nhsk2026-h3-02", hskLevel: 3, currentStep: 1, completedSteps: [], completedAt: null,
  lastStudiedAt: "2026-12-20T00:00:00Z", score: 0, studyMode: "full", ...over
});

describe("merging lesson progress from two devices", () => {
  it("keeps the word groups and parts finished on either device and the newer place in the lesson", () => {
    const laptop = row({ completedSections: ["nhsk2026-h3-02-v4-g1", "nhsk2026-h3-02-v4-g2"], sectionPositions: { vocabSession: 2, vocabWord: 0, pair2A: 1 },
      lastStudiedAt: "2026-12-20T08:00:00Z" });
    const phone = row({ completedSections: ["nhsk2026-h3-02-v4-g1", "nhsk2026-h3-02-grammar"], sectionPositions: { vocabSession: 0, vocabWord: 3, pairScene: 2 },
      currentStep: 2, lastStudiedAt: "2026-12-21T08:00:00Z" });
    for (const merged of [mergeBackups(payload([laptop]), payload([phone])), mergeBackups(payload([phone]), payload([laptop]))]) {
      const r = merged.data.lessonProgress[0]!;
      expect([...(r.completedSections ?? [])].sort()).toEqual(["nhsk2026-h3-02-grammar", "nhsk2026-h3-02-v4-g1", "nhsk2026-h3-02-v4-g2"]);
      // The phone studied last: its place wins; what only the laptop recorded stays.
      expect(r.sectionPositions).toEqual({ vocabSession: 0, vocabWord: 3, pairScene: 2, pair2A: 1 });
      expect(r.currentStep).toBe(2);
    }
  });

  it("leaves rows without these fields as they were", () => {
    const merged = mergeBackups(payload([row({ completedSteps: [1] })]), payload([row({ completedSteps: [2], lastStudiedAt: "2026-12-21T00:00:00Z" })]));
    const r = merged.data.lessonProgress[0]!;
    expect(r.completedSteps).toEqual([1, 2]);
    expect(r.completedSections).toBeUndefined();
    expect(r.sectionPositions).toBeUndefined();
  });
});
