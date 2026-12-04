import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { exportBackup, importBackup } from "@db/backup";

describe("Local-first Dexie persistence and Backup/Restore", () => {
  it("exports and restores complete learner state cleanly", async () => {
    const db1 = new HanPathDatabase(`hanpath_test_1_${Date.now()}`);
    await db1.preferences.put({
      id: "primary",
      targetLevel: 6,
      currentEstimatedLevel: 2,
      dailyMinutes: 60,
      targetMonths: 18,
      includeListening: false,
      scriptVariant: "simplified",
      themeMode: "light",
      reducedMotion: false,
      fontScale: 1,
      aiMode: "offline",
      supabaseSyncEnabled: false,
      supabaseUrl: "",
      updatedAt: "2026-12-04T02:00:00Z"
    });
    await db1.fsrsCards.put({
      key: "vocab:v-1:meaning_recall",
      entityType: "vocab",
      entityId: "v-1",
      dimension: "meaning_recall",
      hskLevel: 1,
      stability: 8.5,
      difficulty: 4.2,
      elapsedDays: 2,
      scheduledDays: 8,
      reps: 3,
      lapses: 0,
      state: "review",
      dueAt: "2026-12-10T00:00:00Z",
      lastReviewAt: "2026-12-04T00:00:00Z"
    });
    await db1.errors.put({
      id: "err-1",
      module: "grammar",
      category: "word_order",
      hskLevel: 2,
      originalInput: "我明天去北京坐飞机。",
      correctedAnswer: "我明天坐飞机去北京。",
      explanationVi: "Phương tiện di chuyển đặt trước động từ đi (去).",
      relatedKnowledgeId: "gram-2-transport",
      relatedKnowledgeLabel: "Trật tự phương tiện + động từ",
      occurrences: 2,
      detectedAt: "2026-12-04T00:00:00Z",
      nextReviewAt: "2026-12-05T00:00:00Z",
      status: "open"
    });

    const exported = await exportBackup(db1);
    expect(exported.appName).toBe("HanPath");
    expect(exported.data.fsrsCards).toHaveLength(1);
    expect(exported.data.errors).toHaveLength(1);

    const db2 = new HanPathDatabase(`hanpath_test_2_${Date.now()}`);
    const result = await importBackup(JSON.parse(JSON.stringify(exported)), db2);
    expect(result.importedRecords).toBe(3);

    const restoredPrefs = await db2.preferences.get("primary");
    expect(restoredPrefs?.includeListening).toBe(false);
    expect(restoredPrefs?.dailyMinutes).toBe(60);

    const restoredCard = await db2.fsrsCards.get("vocab:v-1:meaning_recall");
    expect(restoredCard?.stability).toBe(8.5);
    const restoredErr = await db2.errors.get("err-1");
    expect(restoredErr?.occurrences).toBe(2);

    await db1.delete();
    await db2.delete();
  });

  it("rejects malformed backup payloads via Zod", async () => {
    const dbBad = new HanPathDatabase(`hanpath_test_bad_${Date.now()}`);
    await expect(importBackup({ schemaVersion: 99, invalid: true }, dbBad)).rejects.toThrow();
    await dbBad.delete();
  });

  it("imports legacy cfaece3 baseline v1 backup payloads cleanly with zero data loss", async () => {
    const legacyV1Payload = {
      schemaVersion: 1,
      appName: "HanPath",
      exportedAt: "2026-12-03T12:00:00Z",
      data: {
        preferences: [
          {
            id: "primary",
            targetLevel: 6,
            currentEstimatedLevel: 2,
            dailyMinutes: 45,
            targetMonths: 18,
            includeListening: true,
            scriptVariant: "simplified",
            themeMode: "light",
            reducedMotion: false,
            fontScale: 1,
            aiMode: "offline",
            supabaseSyncEnabled: false,
            supabaseUrl: "",
            updatedAt: "2026-12-03T12:00:00Z"
          }
        ],
        placements: [],
        lessonProgress: [
          {
            lessonId: "l-2-01",
            hskLevel: 2,
            currentStep: 6,
            completedSteps: [1, 2, 3, 4, 5],
            completedAt: null,
            lastStudiedAt: "2026-12-03T11:30:00Z",
            score: 85
          }
        ],
        hanziPractice: [],
        fsrsCards: [
          {
            key: "vocab:v-301:meaning_recall",
            entityType: "vocab",
            entityId: "v-301",
            dimension: "meaning_recall",
            hskLevel: 2,
            stability: 5.0,
            difficulty: 5.0,
            elapsedDays: 1,
            scheduledDays: 5,
            reps: 2,
            lapses: 0,
            state: "review",
            dueAt: "2026-12-08T00:00:00Z",
            lastReviewAt: "2026-12-03T00:00:00Z"
          }
        ],
        errors: [],
        notes: [
          {
            id: "note-legacy-1",
            entityType: "grammar",
            entityId: "syl-g-1-8",
            title: "Ôn lại chữ 把",
            content: "Ghi nhớ cấu trúc đưa tân ngữ lên trước động từ.",
            tags: ["grammar"],
            createdAt: "2026-12-03T10:00:00Z",
            updatedAt: "2026-12-03T10:00:00Z"
          }
        ],
        bookmarks: [],
        readingHistory: [],
        writingSubmissions: [],
        speakingSessions: [],
        listeningAttempts: [],
        externalListening: [],
        customDictionary: [],
        examAttempts: [],
        dailyPlans: [],
        studyLogs: []
      }
    };

    const dbCompat = new HanPathDatabase(`hanpath_test_v1_${Date.now()}`);
    const res = await importBackup(legacyV1Payload, dbCompat);
    expect(res.importedRecords).toBe(4);
    expect((await dbCompat.lessonProgress.get("l-2-01"))?.score).toBe(85);
    expect((await dbCompat.notes.get("note-legacy-1"))?.title).toBe("Ôn lại chữ 把");
    expect((await dbCompat.fsrsCards.get("vocab:v-301:meaning_recall"))?.reps).toBe(2);
    await dbCompat.delete();
  });
});
