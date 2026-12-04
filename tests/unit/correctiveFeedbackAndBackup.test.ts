import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { importBackup } from "@db/backup";
import { buildRemedialLesson, generateTransferDrills } from "@domain/error-notebook/errorRemediationEngine";
import { composeMockExam, gradeMockExam } from "@domain/exams/examComposer";
import { ErrorCategorySchema, ErrorEntrySchema, type ExamPoolQuestion } from "@domain/schemas";

describe("Corrective Feedback Annotations & Backup Compatibility", () => {
  it("accepts legacy ErrorEntry records without new optional annotation fields", () => {
    const legacy = {
      id: "err-legacy-1",
      module: "grammar",
      category: "word_order",
      hskLevel: 2,
      originalInput: "我吃饭在家",
      correctedAnswer: "我在家吃饭",
      explanationVi: "Đặt nơi chốn trước động từ.",
      relatedKnowledgeId: "gram-1",
      relatedKnowledgeLabel: "Trật tự từ",
      occurrences: 1,
      detectedAt: "2026-12-01T00:00:00Z",
      nextReviewAt: "2026-12-02T00:00:00Z",
      status: "open"
    };
    const parsed = ErrorEntrySchema.parse(legacy);
    expect(parsed.originalPinyin).toBeUndefined();
    expect(parsed.correctedAnswer).toBe("我在家吃饭");
  });

  it("restores v1 backup snapshots seamlessly alongside newly annotated ErrorEntry items", async () => {
    const legacyBackup = {
      schemaVersion: 1,
      exportedAt: "2026-12-01T00:00:00Z",
      appName: "HanPath",
      data: {
        preferences: [
          {
            id: "primary",
            targetLevel: 6,
            currentEstimatedLevel: 2,
            dailyMinutes: 30,
            targetMonths: 18,
            includeListening: true,
            scriptVariant: "simplified",
            themeMode: "light",
            reducedMotion: false,
            fontScale: 1,
            aiMode: "offline",
            supabaseSyncEnabled: false,
            supabaseUrl: "",
            updatedAt: "2026-12-01T00:00:00Z"
          }
        ],
        fsrsCards: [],
        errors: [
          {
            id: "err-old",
            module: "writing",
            category: "measure_word",
            hskLevel: 1,
            originalInput: "二本书",
            correctedAnswer: "两本书",
            explanationVi: "Dùng 两 trước lượng từ.",
            relatedKnowledgeId: "mw-1",
            relatedKnowledgeLabel: "Số từ và lượng từ",
            occurrences: 1,
            detectedAt: "2026-12-01T00:00:00Z",
            nextReviewAt: "2026-12-01T00:00:00Z",
            status: "open"
          }
        ],
        placements: [],
        lessonProgress: [],
        hanziPractice: [],
        writingSubmissions: [],
        speakingSessions: [],
        readingHistory: [],
        examAttempts: [],
        externalListening: [],
        customDictionary: [],
        notes: [],
        bookmarks: [],
        studyLogs: []
      }
    };

    const dbCompat = new HanPathDatabase(`hanpath_compat_${Date.now()}`);
    const res = await importBackup(legacyBackup, dbCompat);
    expect(res.importedRecords).toBe(2);
    const prefs = await dbCompat.preferences.get("primary");
    expect(prefs?.currentEstimatedLevel).toBe(2);
    await dbCompat.delete();
  });

  it("provides pinyin and Vietnamese annotations across all 11 error categories in transfer drills", () => {
    for (const category of ErrorCategorySchema.options) {
      const dummyErr = ErrorEntrySchema.parse({
        id: `err-${category}`,
        module: "grammar",
        category,
        hskLevel: 2,
        originalInput: "test",
        correctedAnswer: "test-ok",
        explanationVi: "test",
        detectedAt: "2026-12-05T00:00:00Z",
        nextReviewAt: "2026-12-05T00:00:00Z"
      });
      const lesson = buildRemedialLesson(dummyErr);
      expect(lesson.structuralRuleVi.length).toBeGreaterThan(5);
      const drills = generateTransferDrills(dummyErr);
      expect(drills.length).toBeGreaterThanOrEqual(3);
      for (const d of drills) {
        expect(d.fullSentenceZh).toBeTruthy();
        expect(d.fullSentencePinyin).toBeTruthy();
        expect(d.fullSentenceVi).toBeTruthy();
        expect(d.similarExample).toBeTruthy();
        expect(d.similarExample?.pinyin).toBeTruthy();
        expect(d.similarExample?.vi).toBeTruthy();
      }
    }
  });

  it("populates annotated ErrorEntry metadata when grading wrong exam questions", () => {
    const sampleQ: ExamPoolQuestion = {
      id: "eq-hsk2-r2-001",
      hskLevel: 2,
      skill: "reading",
      partNumber: 2,
      questionType: "fill_blank",
      promptVi: "Chọn từ điền vào chỗ trống:",
      stimulusZh: "今天我想去（   ）换钱。",
      pinyin: "jīntiān wǒ xiǎng qù (___) huàn qián.",
      stimulusVi: "Hôm nay tôi muốn đến (___) đổi tiền.",
      options: ["银行", "车站"],
      optionsMeta: [
        { text: "银行", pinyin: "yínháng", vi: "ngân hàng" },
        { text: "车站", pinyin: "chēzhàn", vi: "nhà ga" }
      ],
      correctAnswer: "银行",
      correctAnswerPinyin: "yínháng",
      correctAnswerVi: "ngân hàng",
      fullSentenceZh: "今天我想去银行换钱。",
      fullSentencePinyin: "jīntiān wǒ xiǎng qù yínháng huàn qián.",
      fullSentenceVi: "Hôm nay tôi muốn đến ngân hàng đổi tiền.",
      explanationVi: "Đổi tiền thì đến ngân hàng (银行 yínháng).",
      errorCategory: "word_choice",
      provenance: {
        sourceId: "test",
        sourceVersion: "1.0",
        verificationStatus: "automated_checked"
      }
    };

    const composed = composeMockExam(2, 1, [sampleQ]);
    const graded = gradeMockExam(composed, { [sampleQ.id]: "车站" }, "2026-12-05T00:00:00Z");
    expect(graded.wrongQuestions).toHaveLength(1);
    const err = graded.errorEntries[0]!;
    expect(err.originalInput).toBe("车站");
    expect(err.originalPinyin).toBe("chēzhàn");
    expect(err.correctedAnswer).toBe("银行");
    expect(err.correctedPinyin).toBe("yínháng");
    expect(err.correctedVi).toBe("ngân hàng");
    expect(err.sourceSentenceZh).toBe("今天我想去银行换钱。");
    expect(err.sourceSentencePinyin).toBe("jīntiān wǒ xiǎng qù yínháng huàn qián.");
    expect(err.sourceSentenceVi).toBe("Hôm nay tôi muốn đến ngân hàng đổi tiền.");
  });
});
