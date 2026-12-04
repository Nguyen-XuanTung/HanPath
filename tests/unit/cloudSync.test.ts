import { describe, expect, it } from "vitest";
import { exportBackup, importBackup, type BackupPayload } from "@db/backup";
import { HanPathDatabase } from "@db/hanpathDb";
import { mergeBackups } from "@domain/sync/backupMerge";

function makeBasePayload(updatedAt: string): BackupPayload {
  return {
    schemaVersion: 1,
    exportedAt: updatedAt,
    appName: "HanPath",
    data: {
      preferences: [
        {
          id: "primary",
          targetLevel: 6,
          currentEstimatedLevel: 2,
          dailyMinutes: 45,
          targetMonths: 20,
          includeListening: true,
          scriptVariant: "simplified",
          themeMode: "light",
          reducedMotion: false,
          fontScale: 1,
          aiMode: "offline",
          supabaseSyncEnabled: false,
          supabaseUrl: "",
          updatedAt
        }
      ],
      fsrsCards: [],
      errors: [],
      placements: [],
      lessonProgress: [],
      hanziPractice: [],
      writingSubmissions: [],
      readingHistory: [],
      examAttempts: [],
      externalListening: [],
      customDictionary: [],
      notes: [],
      bookmarks: [],
      studyLogs: []
    }
  };
}

describe("Cloud Sync Backup Merge & Audio Privacy", () => {
  it("keeps newer progress and never overwrites newer FSRS or preferences with older snapshot", () => {
    const older = makeBasePayload("2026-12-01T08:00:00Z");
    older.data.preferences[0]!.dailyMinutes = 30;
    older.data.fsrsCards.push({
      key: "vocab:v-1:meaning_recall",
      entityType: "vocab",
      entityId: "v-1",
      dimension: "meaning_recall",
      hskLevel: 1,
      stability: 3.2,
      difficulty: 5,
      elapsedDays: 1,
      scheduledDays: 3,
      reps: 1,
      lapses: 0,
      state: "review",
      dueAt: "2026-12-04T00:00:00Z",
      lastReviewAt: "2026-12-01T08:00:00Z"
    });
    older.data.lessonProgress.push({
      lessonId: "l-2-01",
      hskLevel: 2,
      currentStep: 4,
      completedSteps: [1, 2, 3],
      completedAt: null,
      lastStudiedAt: "2026-12-01T08:00:00Z",
      score: 70
    });

    const newer = makeBasePayload("2026-12-04T10:00:00Z");
    newer.data.preferences[0]!.dailyMinutes = 75;
    newer.data.fsrsCards.push({
      key: "vocab:v-1:meaning_recall",
      entityType: "vocab",
      entityId: "v-1",
      dimension: "meaning_recall",
      hskLevel: 1,
      stability: 12.5,
      difficulty: 4.5,
      elapsedDays: 3,
      scheduledDays: 12,
      reps: 4,
      lapses: 0,
      state: "review",
      dueAt: "2026-12-16T00:00:00Z",
      lastReviewAt: "2026-12-04T10:00:00Z"
    });
    newer.data.lessonProgress.push({
      lessonId: "l-2-01",
      hskLevel: 2,
      currentStep: 9,
      completedSteps: [1, 2, 4, 5, 6],
      completedAt: null,
      lastStudiedAt: "2026-12-04T10:00:00Z",
      score: 92
    });
    newer.data.notes.push({
      id: "note-mobile",
      entityType: "vocab",
      entityId: "v-2",
      title: "Ghi chú trên điện thoại",
      content: "Phân biệt 两 và 二",
      tags: ["hsk2"],
      updatedAt: "2026-12-04T10:00:00Z"
    });

    const merged = mergeBackups(older, newer);
    expect(merged.data.preferences[0]?.dailyMinutes).toBe(75);
    expect(merged.data.fsrsCards[0]?.reps).toBe(4);
    expect(merged.data.fsrsCards[0]?.stability).toBe(12.5);
    expect(merged.data.lessonProgress[0]?.completedSteps).toEqual([1, 2, 3, 4, 5, 6]);
    expect(merged.data.lessonProgress[0]?.score).toBe(92);
    expect(merged.data.notes).toHaveLength(1);

    const reversedMerge = mergeBackups(newer, older);
    expect(reversedMerge.data.preferences[0]?.dailyMinutes).toBe(75);
    expect(reversedMerge.data.fsrsCards[0]?.stability).toBe(12.5);
  });

  it("excludes speaking audioBlob from exportBackup while preserving transcript metadata and string importBackup", async () => {
    const testDb = new HanPathDatabase(`hanpath_audio_strip_${Date.now()}`);
    await testDb.speakingSessions.put({
      id: "sp-1",
      taskId: "task-sp-1",
      hskLevel: 2,
      mode: "practice",
      transcript: "我每天早上七点去学校。",
      transcriptSource: "manual_input",
      audioBlob: new Blob(["fake-audio-bytes"], { type: "audio/webm" }),
      durationSeconds: 12,
      turns: [{ role: "learner", textZh: "我每天早上七点去学校。" }],
      createdAt: "2026-12-04T09:00:00Z"
    });

    const exported = await exportBackup(testDb);
    const jsonText = JSON.stringify(exported);
    expect(jsonText).not.toContain("audioBlob");
    expect(exported.data.speakingSessions).toHaveLength(1);
    expect(exported.data.speakingSessions?.[0]?.transcript).toBe("我每天早上七点去学校。");

    const restoreDb = new HanPathDatabase(`hanpath_restore_str_${Date.now()}`);
    const imported = await importBackup(jsonText, restoreDb);
    expect(imported.importedRecords).toBe(1);
    const savedSession = await restoreDb.speakingSessions.get("sp-1");
    expect(savedSession?.audioBlob).toBeUndefined();
    expect(savedSession?.transcript).toBe("我每天早上七点去学校。");

    await testDb.delete();
    await restoreDb.delete();
  });
});
