import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { HanPathDatabase } from "@db/hanpathDb";
import { exportBackup, importBackup } from "@db/backup";
import { mergeBackups } from "@domain/sync/backupMerge";
import { createInitialCard, scheduleFSRSReview, seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { detectGrammarInText, lookupWordGrammarUsages } from "@domain/grammar/grammarContextDetector";
import { evaluateGrammarExercise } from "@domain/grammar/grammarPracticeEngine";
import { generateGrammarHandbookPdf } from "@domain/grammar/grammarHandbookPdfGenerator";
import {
  GrammarComparisonGroupSchema,
  GrammarExerciseSchema,
  GrammarHandbookDetailSchema,
  GrammarPointSchema,
  GrammarWordUsageEntrySchema,
  type GrammarComparisonGroup,
  type GrammarExercise,
  type GrammarHandbookDetail,
  type GrammarPoint,
  type GrammarWordUsageEntry,
  type VocabEntry
} from "@domain/schemas";
import { searchHanPathItems, vocabToSearchItem, type SearchIndexItem } from "@domain/search/globalSearchEngine";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "public", "data");
const FONTS_DIR = path.join(ROOT, "public", "fonts");

const ALL_16_EXERCISE_TYPES: Array<GrammarExercise["exerciseType"]> = [
  "choose_structure",
  "fill_blank",
  "word_order",
  "find_error",
  "fix_sentence",
  "choose_situation",
  "read_choose_image",
  "compare_expressions",
  "affirm_to_neg",
  "rewrite_sentence",
  "complete_dialogue",
  "make_sentence_image",
  "make_sentence_situation",
  "translate_context",
  "listen_identify_structure",
  "mini_story_prompt"
];

function makeSampleHandbook(id = "gh-test-yijing"): GrammarHandbookDetail {
  const formula = {
    id: `${id}-f1`,
    labelVi: "Đã làm / đã đạt trạng thái",
    formulaText: "Chủ ngữ + 已经 + Động từ/Tính từ (+ 了)",
    parts: [
      { text: "Chủ ngữ", role: "required" as const },
      { text: "已经", role: "fixed" as const },
      { text: "V / Adj", role: "required" as const },
      { text: "(了)", role: "optional" as const }
    ],
    conditionNoteVi: "Không bắt buộc luôn phải có 了 trong mọi trường hợp."
  };
  return {
    id,
    hskLevel: 2,
    introLevel: 2,
    extendedLevels: [3],
    legacyHsk2Level: 2,
    syllabusStandard: "hsk-3.0-2025-11",
    syllabusNoteVi: "Cấu trúc chuẩn HSK 2-3.",
    functionalGroup: "time_frequency",
    functionalGroupLabelVi: "Thời gian và tần suất",
    hanziHeadword: "已经",
    pinyin: "yǐjīng",
    titleVi: "Diễn đạt hành động hoặc trạng thái đã đạt được tới mốc thời gian",
    pattern: "Chủ ngữ + 已经 + V/Adj (+ 了)",
    quickUnderstandingVi: "Dùng để nhấn mạnh một việc đã hoàn thành hoặc một trạng thái đã đạt được trước thời điểm đang nói.",
    usages: [
      {
        id: `${id}-u1`,
        usageNumber: 1,
        titleVi: "Hoàn thành hành động trước mốc nói",
        meaningVi: "Đã xong việc gì đó tính đến lúc nói.",
        situationVi: "Báo cáo tiến độ công việc hoặc học tập.",
        hskLevel: 2,
        formula,
        conditionsVi: "Đặt trước động từ hoặc vị ngữ.",
        specialNoteVi: "Khi nói phủ định quá khứ dùng 还没, không dùng 已经不.",
        examples: [
          {
            id: `${id}-ex1`,
            zh: "他已经提交了年度预算报告。",
            pinyin: "Tā yǐjīng tíjiāo le niándù yùsuàn bàogào.",
            vi: "Anh ấy đã nộp báo cáo ngân sách năm rồi.",
            highlightTokens: ["已经"],
            sentenceForm: "affirmative",
            topicTag: "work",
            level: 3,
            register: "neutral",
            vocabNotes: [],
            audioType: "tts"
          }
        ]
      }
    ],
    formulas: [formula],
    notes: {
      commonCasesVi: ["Báo cáo việc đã xảy ra trước hiện tại."],
      inappropriateCasesVi: ["Không kết hợp trực tiếp 已经 với 吗 ở cuối câu thay cho 了吗."],
      nuanceAndRegisterVi: "Dùng tự nhiên trong cả văn nói lẫn văn viết.",
      importantExceptionsVi: ["已经 KHÔNG bắt buộc luôn có 了 khi theo sau là động từ năng nguyện hoặc trạng thái kéo dài."],
      vietnameseTrapsVi: ["Người Việt hay đặt 已经 ở cuối câu như chữ 'rồi'."]
    },
    commonErrors: [],
    comparisons: [],
    comparisonIds: ["cmp-001"],
    parentSyllabusIds: [],
    childGrammarIds: [],
    contentRevision: 2,
    dialogues: [],
    thinkInChineseIds: [],
    selfApplyFrames: [],
    quickMemoryVi: ["已经 đứng trước động từ/tính từ, không đứng cuối câu."],
    prerequisites: [],
    provenance: {
      sourceId: "hanpath-unit-test",
      sourceVersion: "2026-12",
      verificationStatus: "automated_checked",
      notes: "Test fixture"
    }
  };
}

describe("Grammar Academy Engines, Schemas, Search, Dexie v3, PDF & Quality Gates", () => {
  it("supports Section 19 global search queries (accented & unaccented Vi, Hanzi, Pinyin) and gentle userHskLevel boost", () => {
    const core = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "search/index-core.json"), "utf8")
    ) as SearchIndexItem[];
    const vocab = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "vocab/hsk-all.json"), "utf8")
    ) as VocabEntry[];
    const pool = [...vocab.map(vocabToSearchItem), ...core];

    const q1 = searchHanPathItems({ query: "so sanh hon", items: pool, userHskLevel: 2, limit: 15 });
    expect(q1.some((x) => x.zh.includes("比") || x.title.includes("比"))).toBe(true);

    const q2 = searchHanPathItems({ query: "câu chữ ba", items: pool, userHskLevel: 3, limit: 15 });
    expect(q2.some((x) => x.zh.includes("把"))).toBe(true);

    const q3 = searchHanPathItems({ query: "bo ngu", items: pool, userHskLevel: 2, limit: 15 });
    expect(q3.some((x) => x.zh.includes("补语") || x.title.includes("bổ ngữ") || x.sub.includes("bổ ngữ"))).toBe(true);

    const q4 = searchHanPathItems({ query: "zongshi", items: pool, userHskLevel: 3, limit: 15 });
    expect(q4.some((x) => x.zh.includes("总是"))).toBe(true);

    const synthetic: SearchIndexItem[] = [
      { id: "g-4", kind: "grammar", title: "高级", sub: "tương đồng", zh: "有点儿", py: "yǒudiǎnr", hsk: 4, to: "/grammar?id=g-4", kw: "hơi" },
      { id: "g-2", kind: "grammar", title: "基础", sub: "tương đồng", zh: "有点儿", py: "yǒudiǎnr", hsk: 2, to: "/grammar?id=g-2", kw: "hơi" }
    ];
    const ranked = searchHanPathItems({ query: "hơi", items: synthetic, userHskLevel: 2, limit: 5 });
    expect(ranked[0]?.id).toBe("g-2");
  });

  it("detects contextual grammar patterns and looks up word usages cleanly", () => {
    const grammarList = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "grammar/hsk1-6.json"), "utf8")
    ) as GrammarPoint[];

    const detected = detectGrammarInText("他每天总是认真地把作业写完，比上个月进步多了。", grammarList, 4, 6);
    expect(detected.length).toBeGreaterThan(0);

    const wordIndex: GrammarWordUsageEntry[] = [
      {
        word: "总是",
        pinyin: "zǒngshì",
        hskLevel: 3,
        primaryGrammarId: "gh-3-zongshi",
        relatedGrammarIds: ["gh-3-zongshi"],
        comparisonIds: ["cmp-001"],
        quickSummaryVi: "Diễn đạt hành động hoặc trạng thái luôn xảy ra như vậy.",
        usages: [
          {
            usageTitleVi: "Thói quen lặp đi lặp lại",
            hskLevel: 3,
            formulaText: "S + 总是 + VP",
            exampleZh: "他总是提前十分钟到教室。",
            examplePinyin: "Tā zǒngshì tíqián shí fēnzhōng dào jiàoshì.",
            exampleVi: "Cậu ấy lúc nào cũng tới lớp sớm mười phút."
          }
        ]
      }
    ];
    expect(lookupWordGrammarUsages("总是", wordIndex)).toHaveLength(1);
    expect(lookupWordGrammarUsages("zongshi", wordIndex)).toHaveLength(1);
  });

  it("evaluates all 16 grammar exercise formats including honest offline free-writing feedback", () => {
    const mkEx = (type: GrammarExercise["exerciseType"], overrides: Partial<GrammarExercise> = {}): GrammarExercise => ({
      id: `ex-${type}`,
      grammarId: "gh-2-yijing",
      hskLevel: 2,
      functionalGroup: "time_frequency",
      exerciseType: type,
      audioFirst: type === "listen_identify_structure",
      promptVi: "Chọn hoặc viết câu đúng cấu trúc.",
      answer: type === "word_order" ? "我已经买好了车票。" : "我已经买好了车票。",
      acceptedVariants: ["我已经买好了车票"],
      requiredTokens: ["已经"],
      fullSentenceZh: "我已经买好了车票。",
      fullSentencePinyin: "Wǒ yǐjīng mǎi hǎo le chēpiào.",
      fullSentenceVi: "Tôi đã mua xong vé xe rồi.",
      ruleToRememberVi: "已经 đứng trước động từ.",
      explanationVi: "Đặt 已经 trước động từ 买好.",
      similarExample: { zh: "飞机已经起飞了。", pinyin: "Fēijī yǐjīng qǐfēi le.", vi: "Máy bay đã cất cánh rồi." },
      provenance: { sourceId: "unit-test", sourceVersion: "2026-12", verificationStatus: "automated_checked" },
      ...overrides
    });

    for (const etype of ALL_16_EXERCISE_TYPES) {
      const ex = mkEx(etype, etype === "choose_structure" ? { options: ["已经", "正在"], correctIndex: 0, answer: "已经" } : {});
      const userAns =
        etype === "choose_structure"
          ? "已经"
          : etype === "make_sentence_image" || etype === "make_sentence_situation" || etype === "mini_story_prompt"
          ? "今天早上我已经喝了两杯热茶，现在觉得非常精神。"
          : "我已经买好了车票";
      const res = evaluateGrammarExercise(ex, userAns);
      expect(res.isCorrect).toBe(true);
      if (etype === "make_sentence_image" || etype === "make_sentence_situation" || etype === "mini_story_prompt") {
        expect(res.honestyDisclaimerVi).toContain("offline");
      }
    }

    const freeBad = evaluateGrammarExercise(mkEx("make_sentence_situation"), "我把喜欢茶。");
    expect(freeBad.isCorrect).toBe(false);
    expect(freeBad.honestyDisclaimerVi).toBeTruthy();
  });

  it("enforces Section 5b writingEvaluator rules without bogus past-tense absolutes", () => {
    const baWrong = evaluateChineseWriting("我把知道这件事了。", { hskLevel: 3, targetWords: [], minChars: 4, taskType: "make_sentence" });
    expect(baWrong.isCleanPass).toBe(false);
    expect(baWrong.diagnostics.some((d) => d.category === "grammar_rule")).toBe(true);

    const pairedWrong = evaluateChineseWriting("只要努力学习才行。", { hskLevel: 3, targetWords: [], minChars: 4, taskType: "make_sentence" });
    expect(pairedWrong.isCleanPass).toBe(false);

    const degreeWrong = evaluateChineseWriting("今天天气很热极了。", { hskLevel: 3, targetWords: [], minChars: 4, taskType: "make_sentence" });
    expect(degreeWrong.isCleanPass).toBe(false);

    const pastIntentNuance = evaluateChineseWriting("昨天我决定不去了。", { hskLevel: 2, targetWords: [], minChars: 4, taskType: "make_sentence" });
    expect(pastIntentNuance.diagnostics.every((d) => !d.explanationVi.includes("không bao giờ được xuất hiện trong câu quá khứ"))).toBe(true);
  });

  it("supports Dexie v3 grammarProgress persistence, FSRS grammar cards, and v1/v2/v3 backup compatibility", async () => {
    const db1 = new HanPathDatabase(`hanpath_gram_v3_${Date.now()}`);
    await db1.grammarProgress.put({
      grammarId: "gh-2-yijing",
      hskLevel: 2,
      status: "understood",
      saved: true,
      manualOverrideStatus: false,
      competencies: {
        recognized: true,
        understoodMeaning: true,
        choseUsageCorrectly: true,
        builtOwnSentence: false,
        distinguishedSimilar: false,
        usedInDialogue: false
      },
      practiceAttempts: 4,
      practiceCorrect: 3,
      lastVisitedAt: "2026-12-08T00:00:00Z",
      updatedAt: "2026-12-08T00:00:00Z"
    });

    const cards = seedEntityDimensions({
      entityType: "grammar",
      entityId: "gh-2-yijing",
      hskLevel: 2,
      includeListening: true,
      includeWriting: true
    });
    expect(cards.length).toBeGreaterThanOrEqual(4);
    const scheduled = scheduleFSRSReview(
      createInitialCard({ entityType: "grammar", entityId: "gh-2-yijing", dimension: "meaning_recall", hskLevel: 2 }),
      3
    );
    expect(scheduled.reps).toBe(1);

    const exported = await exportBackup(db1);
    expect(exported.schemaVersion).toBe(1);
    expect(exported.data.grammarProgress).toHaveLength(1);

    // Legacy v1 backup without grammarProgress must import cleanly
    const legacyV1 = JSON.parse(JSON.stringify(exported));
    delete legacyV1.data.grammarProgress;
    const db2 = new HanPathDatabase(`hanpath_gram_legacy_${Date.now()}`);
    const impLegacy = await importBackup(legacyV1, db2);
    expect(impLegacy.importedRecords).toBe(0);

    // Full v3 import + conflict-free newer merge
    const db3 = new HanPathDatabase(`hanpath_gram_restore_${Date.now()}`);
    const impV3 = await importBackup(JSON.parse(JSON.stringify(exported)), db3);
    expect(impV3.importedRecords).toBe(1);
    const merged = mergeBackups(exported, {
      ...exported,
      data: {
        ...exported.data,
        grammarProgress: [
          {
            ...(await db1.grammarProgress.get("gh-2-yijing"))!,
            status: "practiced",
            updatedAt: "2026-12-09T00:00:00Z"
          }
        ]
      }
    });
    expect(merged.data.grammarProgress?.[0]?.status).toBe("practiced");
  });

  it("generates a valid multi-page A4 Grammar Handbook PDF with embedded CJK & Vietnamese fonts", async () => {
    const fonts = {
      cjkFontBytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LXGWWenKai-HSK.ttf"))),
      latinRegularBytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoSans-Static-Regular.ttf"))),
      latinBoldBytes: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "NotoSans-Static-Bold.ttf")))
    };
    const bytes = await generateGrammarHandbookPdf({
      scope: "hsk_level",
      version: "full",
      titleVi: "Cẩm nang ngữ pháp HSK 2",
      subtitleVi: "Bản kiểm thử PDF tiếng Việt và chữ Hán",
      hskLevel: 2,
      handbooks: [makeSampleHandbook()],
      fonts
    });
    expect(bytes.byteLength).toBeGreaterThan(20000);
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(2);
    const p0 = loaded.getPage(0).getSize();
    expect(Math.round(p0.width)).toBe(595);
    expect(Math.round(p0.height)).toBe(842);
  });

  it("rejects defective grammar fixtures (em-dash, CEDICT leaks, fake human_reviewed, bogus absolutes, tone numbers, subject-swap clones)", () => {
    const badPath = path.join(ROOT, ".cache", "bad_grammar_fixture.json");
    fs.mkdirSync(path.dirname(badPath), { recursive: true });
    const base = makeSampleHandbook("gh-bad-test");
    const defective = {
      ...base,
      quickUnderstandingVi: "Cấu trúc \u2014 dùng như tiền tố",
      notes: {
        ...base.notes,
        importantExceptionsVi: ["Trong mọi câu 已经 bắt buộc luôn có 了."]
      },
      usages: [
        {
          ...base.usages[0]!,
          examples: [
            { ...base.usages[0]!.examples[0]!, id: "bad-ex1", zh: "他每天早上七点起床。", pinyin: "Ta1 mei3tian1 qi3chuang2.", vi: "Anh ấy dậy lúc 7 giờ." },
            { ...base.usages[0]!.examples[0]!, id: "bad-ex2", zh: "她每天早上七点起床。", pinyin: "Tā měitiān zǎoshang qī diǎn qǐchuáng.", vi: "Cô ấy dậy lúc 7 giờ." }
          ]
        }
      ],
      provenance: { ...base.provenance, verificationStatus: "human_reviewed" }
    };
    fs.writeFileSync(badPath, JSON.stringify([defective]), "utf8");
    try {
      let stdout = "";
      let threw = false;
      try {
        execFileSync("python", ["scripts/validate_grammar_academy.py", "--file", badPath], {
          cwd: ROOT,
          encoding: "utf8"
        });
      } catch (err) {
        threw = true;
        const e = err as { stdout?: string; stderr?: string };
        stdout = `${e.stdout ?? ""}\n${e.stderr ?? ""}`;
      }
      expect(threw).toBe(true);
      expect(stdout).toContain("SLOP_DASH");
      expect(stdout).toContain("SLOP_CEDICT_LEAK");
      expect(stdout).toContain("BOGUS_ABSOLUTE");
      expect(stdout).toContain("FAKE_HUMAN_REVIEW");
      expect(stdout).toContain("PINYIN_TONE_NUM");
      expect(stdout).toContain("GRAMMAR_SUBJECT_SWAP_DUP");
    } finally {
      fs.rmSync(badPath, { force: true });
    }
  });

  it(
    "verifies unified 571 grammar catalog, 131 comparisons, all 16 exercise formats, and multi-usage Section 7 nuances",
    () => {
      const mapping = JSON.parse(
        fs.readFileSync(path.join(DATA_DIR, "grammar/id-mapping.json"), "utf8")
      ) as { preservedIds: string[] };
      const summaryList = JSON.parse(
        fs.readFileSync(path.join(DATA_DIR, "grammar/hsk1-6.json"), "utf8")
      ) as GrammarPoint[];
      expect(summaryList).toHaveLength(571);
      for (const s of summaryList.slice(0, 25)) GrammarPointSchema.parse(s);
      const summaryIds = new Set(summaryList.map((g) => g.id));
      for (const oldId of mapping.preservedIds) {
        expect(summaryIds.has(oldId)).toBe(true);
      }

      const allHandbooks: GrammarHandbookDetail[] = [];
      const allExercises: GrammarExercise[] = [];
      for (let lv = 1; lv <= 6; lv++) {
        const hbs = JSON.parse(
          fs.readFileSync(path.join(DATA_DIR, `grammar/handbook-hsk${lv}.json`), "utf8")
        ) as GrammarHandbookDetail[];
        for (const hb of hbs.slice(0, 20)) GrammarHandbookDetailSchema.parse(hb);
        allHandbooks.push(...hbs);

        const exs = JSON.parse(
          fs.readFileSync(path.join(DATA_DIR, `grammar/exercises-hsk${lv}.json`), "utf8")
        ) as GrammarExercise[];
        for (const ex of exs.slice(0, 20)) GrammarExerciseSchema.parse(ex);
        allExercises.push(...exs);
      }
      expect(allHandbooks.length).toBe(571);
      const presentTypes = new Set(allExercises.map((e) => e.exerciseType));
      for (const et of ALL_16_EXERCISE_TYPES) {
        expect(presentTypes.has(et)).toBe(true);
      }

      const comparisons = JSON.parse(
        fs.readFileSync(path.join(DATA_DIR, "grammar/comparisons.json"), "utf8")
      ) as GrammarComparisonGroup[];
      expect(comparisons.length).toBeGreaterThanOrEqual(131);
      expect(comparisons.filter((c) => c.isPriorityGroup)).toHaveLength(25);
      for (const cmp of comparisons.slice(0, 25)) GrammarComparisonGroupSchema.parse(cmp);

      const wuIndex = JSON.parse(
        fs.readFileSync(path.join(DATA_DIR, "grammar/word-usage-index.json"), "utf8")
      ) as GrammarWordUsageEntry[];
      expect(wuIndex.length).toBeGreaterThan(50);
      for (const wu of wuIndex.slice(0, 25)) GrammarWordUsageEntrySchema.parse(wu);

      // Section 7 nuanced flagship verification
      const hbById = new Map(allHandbooks.map((h) => [h.id, h]));
      for (const fid of [
        "gh-3-zongshi",
        "gh-3-yizhi",
        "gh-2-yijing",
        "gh-3-chabuduo",
        "gh-1-du",
        "gh-1-hai",
        "gh-2-jiu",
        "gh-3-cai",
        "gh-1-particle-le",
        "gh-4-sile",
        "gram-1-negation-bu-mei"
      ]) {
        const hb = hbById.get(fid);
        expect(hb, `Missing flagship ${fid}`).toBeDefined();
        expect(hb!.usages.length).toBeGreaterThanOrEqual(2);
        expect(hb!.provenance.verificationStatus).not.toBe("human_reviewed");
      }
    }
  );
});
