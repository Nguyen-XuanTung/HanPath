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
});
