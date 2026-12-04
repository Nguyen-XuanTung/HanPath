import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { app } from "../../server/index.ts";
import {
  TUTOR_MODES,
  buildGeminiUltraPrompt,
  parseManualUltraPastedResponse,
  runOfflinePedagogicalTutor,
  type TutorLearnerContext
} from "@domain/ai/aiProvider";
import type { HanziEntry, VocabEntry } from "@domain/schemas";

const SECRETS_PATH = path.join(process.cwd(), ".data", "ai-secrets.json");
let previousSecretsBackup: string | null = null;

beforeAll(() => {
  if (fs.existsSync(SECRETS_PATH)) {
    previousSecretsBackup = fs.readFileSync(SECRETS_PATH, "utf8");
  }
});

afterAll(() => {
  if (previousSecretsBackup !== null) {
    fs.mkdirSync(path.dirname(SECRETS_PATH), { recursive: true });
    fs.writeFileSync(SECRETS_PATH, previousSecretsBackup, "utf8");
  } else if (fs.existsSync(SECRETS_PATH)) {
    fs.unlinkSync(SECRETS_PATH);
  }
});

const SAMPLE_CONTEXT: TutorLearnerContext = {
  currentLevel: 2,
  targetLevel: 6,
  openLessonTitle: "Câu chữ 把 trong sinh hoạt",
  learnedVocabWords: ["门", "关", "书", "朋友"],
  unlearnedSampleWords: ["坚持", "了解"],
  learnedGrammarTitles: ["Câu chữ 把 cơ bản"],
  recurringErrors: [
    {
      id: "err-sample-1",
      module: "writing",
      category: "word_choice",
      hskLevel: 2,
      originalInput: "我买二书。",
      correctedAnswer: "我买两本书。",
      explanationVi: "Trước lượng từ dùng 两 và danh từ 书 cần lượng từ 本.",
      relatedKnowledgeId: "gr-2-liang",
      relatedKnowledgeLabel: "Cách dùng 二 và 两",
      occurrences: 2,
      detectedAt: "2026-12-01T10:00:00.000Z",
      nextReviewAt: "2026-12-02T10:00:00.000Z",
      status: "open"
    }
  ]
};

const SAMPLE_VOCAB: VocabEntry[] = [
  {
    id: "v-pengyou",
    hskLevel: 1,
    legacyHsk2Level: 1,
    simplified: "朋友",
    traditional: "朋友",
    homographIndex: null,
    levelLabel: "HSK 1",
    pinyinDisplay: "péngyou",
    pinyinNumbered: "peng2you5",
    pinyinPlain: "pengyou",
    pos: "n",
    posVi: "Danh từ",
    viMeaning: "bạn bè",
    hanViet: "bằng hữu",
    hanVietWarning: null,
    senses: [
      {
        senseId: "s1",
        pos: "n",
        viMeaning: "bạn bè",
        usageContext: "Dùng cho cả số ít và số nhiều.",
        register: "neutral",
        collocations: ["好朋友"],
        commonPhrases: ["交朋友"],
        examples: [
          {
            id: "ex-py-1",
            zh: "他是我的好朋友。",
            pinyin: "Tā shì wǒ de hǎo péngyou.",
            vi: "Anh ấy là bạn tốt của tôi."
          }
        ]
      }
    ],
    collocations: ["好朋友"],
    commonPhrases: ["交朋友"],
    nearSynonyms: [],
    antonyms: [],
    componentChars: ["朋", "友"],
    audioType: "tts",
    provenance: {
      sourceId: "HSK3.0-2025-11",
      sourceVersion: "2025-11",
      verificationStatus: "source_verified"
    }
  },
  {
    id: "v-ba",
    hskLevel: 2,
    legacyHsk2Level: 3,
    simplified: "把",
    traditional: "把",
    homographIndex: null,
    levelLabel: "HSK 2",
    pinyinDisplay: "bǎ",
    pinyinNumbered: "ba3",
    pinyinPlain: "ba",
    pos: "prep",
    posVi: "Giới từ",
    viMeaning: "đưa đối tượng ra trước động từ để nêu kết quả",
    hanViet: "bả",
    hanVietWarning: null,
    senses: [
      {
        senseId: "s1",
        pos: "prep",
        viMeaning: "câu chữ 把",
        usageContext: "Động từ phía sau cần thành phần kết quả.",
        register: "neutral",
        collocations: ["把门关上"],
        commonPhrases: [],
        examples: [
          {
            id: "ex-ba-1",
            zh: "我把门关上了。",
            pinyin: "Wǒ bǎ mén guānshàng le.",
            vi: "Tôi đã đóng cửa lại."
          }
        ]
      }
    ],
    collocations: ["把门关上"],
    commonPhrases: [],
    nearSynonyms: [],
    antonyms: [],
    componentChars: ["把"],
    audioType: "tts",
    provenance: {
      sourceId: "HSK3.0-2025-11",
      sourceVersion: "2025-11",
      verificationStatus: "source_verified"
    }
  },
  {
    id: "v-men",
    hskLevel: 1,
    legacyHsk2Level: 2,
    simplified: "门",
    traditional: "門",
    homographIndex: null,
    levelLabel: "HSK 1",
    pinyinDisplay: "mén",
    pinyinNumbered: "men2",
    pinyinPlain: "men",
    pos: "n",
    posVi: "Danh từ",
    viMeaning: "cửa",
    hanViet: "môn",
    hanVietWarning: null,
    senses: [
      {
        senseId: "s1",
        pos: "n",
        viMeaning: "cửa",
        usageContext: "Danh từ chỉ cửa ra vào.",
        register: "neutral",
        collocations: ["开门"],
        commonPhrases: ["关门"],
        examples: [
          {
            id: "ex-men-1",
            zh: "请开门。",
            pinyin: "Qǐng kāimén.",
            vi: "Xin mở cửa."
          }
        ]
      }
    ],
    collocations: ["开门"],
    commonPhrases: ["关门"],
    nearSynonyms: [],
    antonyms: [],
    componentChars: ["门"],
    audioType: "tts",
    provenance: {
      sourceId: "HSK3.0-2025-11",
      sourceVersion: "2025-11",
      verificationStatus: "source_verified"
    }
  }
];

const SAMPLE_HANZI: HanziEntry[] = [
  {
    char: "明",
    traditional: "明",
    recognitionLevel: 1,
    writingLevel: 2,
    pinyin: ["míng"],
    viMeaning: "sáng sủa, rõ ràng, ngày mai",
    hanViet: "minh",
    radical: "日",
    radicalMeaningVi: "mặt trời",
    strokeCount: 8,
    decomposition: "⿰日月",
    etymologyType: "ideographic",
    semanticComponent: "日",
    phoneticComponent: null,
    attestedAnalysis: "Hội ý từ Nhật (mặt trời 日) và Nguyệt (mặt trăng 月).",
    pedagogicalMnemonic: "",
    vocabIds: [],
    confusableChars: [],
    provenance: {
      sourceId: "HSK3.0-2025-11",
      sourceVersion: "2025-11",
      verificationStatus: "source_verified"
    }
  }
];

describe("AI Tutor & Local Server Gateway (M17)", () => {
  it("supports all 13 required tutor modes", () => {
    expect(TUTOR_MODES.length).toBe(13);
  });

  it("exposes /api/health and hides apiKey on /api/ai/config while blocking unconsented /api/ai/tutor", async () => {
    const healthRes = await app.request("/api/health");
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { ok: boolean };
    expect(healthJson.ok).toBe(true);

    const cfgUpdate = await app.request("/api/ai/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey: "MOCK_TEST_GEMINI_KEY_NEVER_EXPOSE_TO_BROWSER",
        costConsent: false,
        dailyRequestLimit: 25
      })
    });
    expect(cfgUpdate.status).toBe(200);
    const cfgBody = (await cfgUpdate.json()) as Record<string, unknown>;
    expect(cfgBody.configured).toBe(true);
    expect(cfgBody.costConsent).toBe(false);
    expect(Object.keys(cfgBody)).not.toContain("apiKey");
    expect(JSON.stringify(cfgBody)).not.toContain("MOCK_TEST_GEMINI_KEY_NEVER_EXPOSE_TO_BROWSER");

    const blockedTutor = await app.request("/api/ai/tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: "Giải thích chữ 把",
        systemInstruction: "Giáo viên tiếng Trung"
      })
    });
    expect(blockedTutor.status).toBe(400);
    const errJson = (await blockedTutor.json()) as { error: string };
    expect(errJson.error).toContain("chi phí");
  });

  it("builds context-rich Manual Ultra prompt and validates pasted JSON without AI slop", () => {
    const prompt = buildGeminiUltraPrompt({
      mode: "correct_sentence",
      userQuery: "我昨天看二书。",
      context: SAMPLE_CONTEXT
    });
    expect(prompt).toContain("HSK 2");
    expect(prompt).toContain("Câu chữ 把 trong sinh hoạt");
    expect(prompt).toContain("Cách dùng 二 và 两");

    const parsedJson = parseManualUltraPastedResponse(
      '{"summaryVi": "Em cần dùng 两 trước lượng từ 本 \u2014 sau đó thêm dấu chấm.", "socraticHintVi": "Thử thay 二 bằng từ nào?", "fullRevealZh": "我昨天看两本书。"}'
    );
    expect(parsedJson.provider).toBe("manual_ultra_validated");
    expect(parsedJson.summaryVi).not.toContain("\u2014");
    expect(parsedJson.fullRevealZh).toBe("我昨天看两本书。");

    expect(() => parseManualUltraPastedResponse("   ")).toThrow();
  });

  it("gives concise single-word lookup, 7-part sentence breakdown, and Socratic hint in offline mode", () => {
    const wordReply = runOfflinePedagogicalTutor({
      mode: "teach_from_scratch",
      userQuery: "朋友",
      context: SAMPLE_CONTEXT,
      vocabList: SAMPLE_VOCAB,
      hanziList: SAMPLE_HANZI
    });
    expect(wordReply.summaryVi).toContain("bạn bè");
    expect(wordReply.sentenceBreakdown).toBeUndefined();

    const sentenceReply = runOfflinePedagogicalTutor({
      mode: "analyze_sentence",
      userQuery: "我把门关上了。",
      context: SAMPLE_CONTEXT,
      vocabList: SAMPLE_VOCAB,
      hanziList: SAMPLE_HANZI
    });
    expect(sentenceReply.sentenceBreakdown?.segments.length).toBeGreaterThan(0);
    expect(sentenceReply.sentenceBreakdown?.grammarNotesVi.join(" ")).toContain("把");

    const socraticReply = runOfflinePedagogicalTutor({
      mode: "correct_sentence",
      userQuery: "我昨天看二书。",
      context: SAMPLE_CONTEXT,
      vocabList: SAMPLE_VOCAB,
      hanziList: SAMPLE_HANZI
    });
    expect(socraticReply.socraticHintVi).toBeTruthy();
    expect(socraticReply.fullRevealZh).toContain("两本书");

    const hanziReply = runOfflinePedagogicalTutor({
      mode: "analyze_hanzi",
      userQuery: "明",
      context: SAMPLE_CONTEXT,
      vocabList: SAMPLE_VOCAB,
      hanziList: SAMPLE_HANZI
    });
    expect(hanziReply.summaryVi).toContain("Nhật");
  });
});
