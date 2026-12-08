import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { exportBackup, importBackup } from "@db/backup";
import {
  collectLegacySeenVocabIds,
  migrateLegacyLessonProgress,
  summarizeLessonKnowledge
} from "@domain/sync/curriculumMigration";
import { mergeBackups } from "@domain/sync/backupMerge";
import type { Lesson } from "@domain/schemas";
import type { LessonIdMappingEntry } from "@infra/data/lessonLoader";

describe("VC15 Curriculum Migration, Dexie v4 PersonalVocab & Backup Compatibility", () => {
  it("migrates legacy completed lessons without falsely marking new redesigned lessons as completed", async () => {
    const testDb = new HanPathDatabase(`hanpath_mig_${Date.now()}`);
    await testDb.lessonProgress.put({
      lessonId: "l-2-01",
      hskLevel: 2,
      currentStep: 10,
      completedSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      completedAt: "2026-12-01T10:00:00.000Z",
      lastStudiedAt: "2026-12-01T10:00:00.000Z",
      score: 95
    });

    await testDb.personalVocab.put({
      entityKey: "hanzi:休",
      entityType: "hanzi",
      entityId: "休",
      hskLevel: 1,
      isHard: true,
      priorityLearn: true,
      customMnemonic: "Mẹo riêng của tôi: người đứng bên cây gỗ nghỉ ngơi.",
      personalNote: "Chú ý không nhầm với 体",
      savedExampleIds: ["ex-1"],
      ownSentences: [{ id: "own-1", zh: "我想休息一下。", createdAt: "2026-12-01T10:00:00.000Z" }],
      customTags: ["họ chữ 亻"],
      updatedAt: "2026-12-01T10:00:00.000Z"
    });

    const idMapping: Record<string, LessonIdMappingEntry> = {
      "l-2-01": {
        legacyTitleVi: "Bài 1 HSK 2",
        legacyHskLevel: 2,
        legacyVocabIds: ["v-301", "v-302"],
        primaryTargetLessonId: "c-2-04",
        targetLessonIds: ["c-2-04", "c-2-09"]
      }
    };

    const dummyLessons: Lesson[] = [
      {
        id: "c-2-04",
        hskLevel: 2,
        order: 4,
        topicId: "t-2",
        titleVi: "Sở thích và cuối tuần",
        titleZh: "爱好与周末",
        objectivesVi: ["Nói về sở thích"],
        prerequisites: [],
        newVocabIds: ["v-301", "v-302", "v-303"],
        newHanziChars: ["爱"],
        newGrammarIds: [],
        reviewVocabIds: [],
        lectureSteps: {
          warmUpReviewVi: "Ôn tập",
          coreExplanationVi: "Giải thích",
          simpleExamples: [{ id: "e1", zh: "我喜欢看书。", pinyin: "Wǒ xǐhuan kàn shū.", vi: "Tôi thích đọc sách." }],
          componentBreakdownVi: "Chiết tự",
          commonMistakesVi: ["Lỗi thường gặp"],
          realWorldTaskVi: "Thực hành"
        },
        dialogue: {
          titleVi: "Hội thoại",
          contextVi: "Nói chuyện sở thích",
          lines: [
            { speaker: "A", zh: "你喜欢什么？", pinyin: "Nǐ xǐhuan shénme?", vi: "Bạn thích gì?" },
            { speaker: "B", zh: "我喜欢听音乐。", pinyin: "Wǒ xǐhuan tīng yīnyuè.", vi: "Tôi thích nghe nhạc." }
          ]
        },
        guidedDrills: [{ id: "d1", type: "multiple_choice", promptVi: "Chọn đáp án", options: ["A", "B"], answer: "A", acceptedVariants: [], targetIds: [], explanationVi: "Đúng" }],
        independentDrills: [{ id: "d2", type: "multiple_choice", promptVi: "Chọn đáp án", options: ["A", "B"], answer: "A", acceptedVariants: [], targetIds: [], explanationVi: "Đúng" }],
        transferDrills: [{ id: "d3", type: "multiple_choice", promptVi: "Chọn đáp án", options: ["A", "B"], answer: "A", acceptedVariants: [], targetIds: [], explanationVi: "Đúng" }],
        provenance: { sourceId: "test", sourceVersion: "1", verificationStatus: "automated_checked" }
      }
    ];

    const res = await migrateLegacyLessonProgress(testDb, idMapping, dummyLessons);
    expect(res.preservedLegacyCount).toBe(1);
    expect(res.migratedTargetIds).toEqual(["c-2-04"]);

    const legacy = await testDb.lessonProgress.get("l-2-01");
    expect(legacy?.completedAt).toBe("2026-12-01T10:00:00.000Z");

    const migrated = await testDb.lessonProgress.get("c-2-04");
    expect(migrated?.completedAt).toBeNull();
    expect(migrated?.partiallyMigrated).toBe(true);
    expect(migrated?.migratedFromLegacyIds).toEqual(["l-2-01"]);

    // Verify FSRS vs legacy seen vs genuinely new words distinction
    const allProg = await testDb.lessonProgress.toArray();
    const seenLegacy = collectLegacySeenVocabIds(allProg, idMapping);
    const breakdown = summarizeLessonKnowledge(dummyLessons[0]!, [], seenLegacy);
    expect(breakdown.seenViaLegacyCount).toBe(2);
    expect(breakdown.genuinelyNewCount).toBe(1);

    // Backup roundtrip preserves personalVocab and extended lessonProgress
    const exported = await exportBackup(testDb);
    expect(exported.data.personalVocab).toHaveLength(1);

    const merged = mergeBackups(exported, exported);
    expect(merged.data.personalVocab?.[0]?.customMnemonic).toBe(
      "Mẹo riêng của tôi: người đứng bên cây gỗ nghỉ ngơi."
    );

    const restoredDb = new HanPathDatabase(`hanpath_restore_${Date.now()}`);
    await importBackup(exported, restoredDb);
    const restoredPv = await restoredDb.personalVocab.get("hanzi:休");
    expect(restoredPv?.customMnemonic).toBe("Mẹo riêng của tôi: người đứng bên cây gỗ nghỉ ngơi.");

    await testDb.delete();
    await restoredDb.delete();
  });
});
