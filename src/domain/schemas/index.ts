import { z } from "zod";

export const HskLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6)
]);
export type HskLevel = z.infer<typeof HskLevelSchema>;

export const VerificationStatusSchema = z.enum([
  "source_verified",
  "automated_checked",
  "human_review_needed",
  "human_reviewed"
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const ProvenanceSchema = z.object({
  sourceId: z.string().min(1),
  sourceVersion: z.string().min(1),
  verificationStatus: VerificationStatusSchema,
  sourcePage: z.number().int().positive().optional(),
  notes: z.string().optional()
});
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const ChineseDisplayModeSchema = z.enum([
  "hanzi_only",
  "hanzi_pinyin",
  "hanzi_vi",
  "full"
]);
export type ChineseDisplayMode = z.infer<typeof ChineseDisplayModeSchema>;

export const AnnotatedSentenceSchema = z.object({
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  vi: z.string().min(1)
});
export type AnnotatedSentence = z.infer<typeof AnnotatedSentenceSchema>;

export const AnnotatedOptionSchema = z.object({
  text: z.string(),
  pinyin: z.string().optional(),
  vi: z.string().optional(),
  whyWrongVi: z.string().optional()
});
export type AnnotatedOption = z.infer<typeof AnnotatedOptionSchema>;

export const ExampleSentenceSchema = z.object({
  id: z.string().min(1),
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  vi: z.string().min(1),
  level: HskLevelSchema.optional(),
  register: z.enum(["spoken", "neutral", "written"]).optional()
});
export type ExampleSentence = z.infer<typeof ExampleSentenceSchema>;

export const VocabMeaningEntrySchema = z.object({
  senseId: z.string().min(1),
  pos: z.string(),
  viMeaning: z.string().min(1),
  usageContext: z.string(),
  register: z.enum(["spoken", "neutral", "written"]).default("neutral"),
  collocations: z.array(z.string()).default([]),
  commonPhrases: z.array(z.string()).default([]),
  examples: z.array(ExampleSentenceSchema).default([])
});
export type VocabMeaningEntry = z.infer<typeof VocabMeaningEntrySchema>;

export const CompoundAnalysisPartSchema = z.object({
  segment: z.string().min(1),
  pinyin: z.string().default(""),
  meaningVi: z.string().min(1),
  roleVi: z.string().optional()
});

export const VocabExtendedExampleSchema = ExampleSentenceSchema.extend({
  kind: z.enum(["simple", "conversational", "extended"]).default("simple"),
  isExtendedKnowledge: z.boolean().optional(),
  vocabNotes: z
    .array(
      z.object({
        word: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1),
        wordHskLevel: HskLevelSchema.optional()
      })
    )
    .optional()
});
export type VocabExtendedExample = z.infer<typeof VocabExtendedExampleSchema>;

export const VocabEntrySchema = z.object({
  id: z.string().min(1),
  syllabusNumber: z.number().int().positive().optional(),
  hskLevel: HskLevelSchema,
  legacyHsk2Level: z.number().int().min(1).max(6).nullable().default(null),
  simplified: z.string().min(1),
  traditional: z.string().min(1),
  homographIndex: z.number().int().positive().nullable().default(null),
  levelLabel: z.string().default(""),
  pinyinDisplay: z.string().min(1),
  pinyinNumbered: z.string().min(1),
  pinyinPlain: z.string().min(1),
  pos: z.string(),
  posVi: z.string(),
  viMeaning: z.string().min(1),
  hanViet: z.string().nullable().default(null),
  hanVietWarning: z.string().nullable().default(null),
  senses: z.array(VocabMeaningEntrySchema).min(1),
  collocations: z.array(z.string()).default([]),
  commonPhrases: z.array(z.string()).default([]),
  nearSynonyms: z.array(z.string()).default([]),
  antonyms: z.array(z.string()).default([]),
  componentChars: z.array(z.string()).default([]),
  basicExample: ExampleSentenceSchema.optional(),
  advancedExample: ExampleSentenceSchema.optional(),
  commonMistake: z.string().optional(),
  audioType: z.enum(["tts", "human"]).default("tts"),
  assetId: z.string().optional(),
  assetPath: z.string().optional(),
  visualCategory: z.string().optional(),
  lessonId: z.string().optional(),
  curriculumSource: z
    .enum(["hsk_core", "communicative_supplement", "discovery", "personal", "textbook_2026_extension"])
    .optional(),
  compoundAnalysis: z
    .object({
      kind: z.enum([
        "compositional",
        "semi_compositional",
        "idiomatic",
        "loanword",
        "reduplication",
        "single_char"
      ]),
      summaryVi: z.string().min(1),
      parts: z.array(CompoundAnalysisPartSchema).default([])
    })
    .optional(),
  memoryTipVi: z.string().optional(),
  usageDetails: z
    .object({
      measureWords: z.array(z.string()).default([]),
      sentencePositionVi: z.string().optional(),
      nuanceVi: z.string().optional(),
      spokenVsWrittenVi: z.string().optional()
    })
    .optional(),
  collocationItems: z.array(AnnotatedSentenceSchema).optional(),
  examples: z.array(VocabExtendedExampleSchema).optional(),
  wordFamilyIds: z.array(z.string()).optional(),
  confusableVocabIds: z.array(z.string()).optional(),
  relatedGrammarIds: z.array(z.string()).optional(),
  provenance: ProvenanceSchema
});
export type VocabEntry = z.infer<typeof VocabEntrySchema>;

export const HanziComponentSchema = z.object({
  char: z.string().min(1),
  role: z.enum(["radical", "semantic", "phonetic", "structural", "unknown"]),
  meaningVi: z.string().default(""),
  pinyin: z.string().optional(),
  noteVi: z.string().optional()
});

export const HanziConfusableDetailSchema = z.object({
  char: z.string().length(1),
  pinyin: z.string().min(1),
  viMeaning: z.string().min(1),
  diffVi: z.string().min(1)
});

export const HanziEntrySchema = z.object({
  char: z.string().length(1),
  traditional: z.string().min(1).default(""),
  recognitionLevel: HskLevelSchema,
  writingLevel: HskLevelSchema.nullable().default(null),
  pinyin: z.array(z.string()).min(1),
  viMeaning: z.string().min(1),
  hanViet: z.string().nullable().default(null),
  radical: z.string().min(1),
  radicalMeaningVi: z.string().default(""),
  strokeCount: z.number().int().positive(),
  decomposition: z.string().default(""),
  etymologyType: z.enum(["pictographic", "ideographic", "pictophonetic", "unknown"]).default("unknown"),
  semanticComponent: z.string().nullable().default(null),
  phoneticComponent: z.string().nullable().default(null),
  attestedAnalysis: z.string().default(""),
  pedagogicalMnemonic: z.string().default(""),
  vocabIds: z.array(z.string()).default([]),
  confusableChars: z.array(z.string()).default([]),
  structureType: z
    .enum([
      "left_right",
      "top_bottom",
      "left_mid_right",
      "top_mid_bottom",
      "full_enclosure",
      "top_left_enclosure",
      "bottom_left_enclosure",
      "top_enclosure",
      "bottom_enclosure",
      "left_enclosure",
      "overlay",
      "single"
    ])
    .optional(),
  components: z.array(HanziComponentSchema).optional(),
  etymologyNoteVi: z.string().nullable().optional(),
  etymologyConfidence: z
    .enum(["verified_source", "modern_structure_only", "uncertain"])
    .optional(),
  mnemonicKind: z
    .enum(["visual_story", "component_association", "phonetic_bridge", "none"])
    .optional(),
  modernSenseNoteVi: z.string().optional(),
  phoneticFamilyId: z.string().nullable().optional(),
  semanticFamilyId: z.string().nullable().optional(),
  relatedChars: z.array(z.string()).optional(),
  confusableDetails: z.array(HanziConfusableDetailSchema).optional(),
  illustrationPath: z.string().optional(),
  illustrationKind: z.string().optional(),
  provenance: ProvenanceSchema
});
export type HanziEntry = z.infer<typeof HanziEntrySchema>;

export const ComponentFamilySchema = z.object({
  id: z.string().min(1),
  component: z.string().min(1),
  familyKind: z.enum(["phonetic", "semantic"]),
  basePinyin: z.string().default(""),
  coreMeaningVi: z.string().min(1),
  explanationVi: z.string().min(1),
  cautionVi: z.string().min(1),
  members: z
    .array(
      z.object({
        char: z.string().length(1),
        pinyin: z.string().min(1),
        viMeaning: z.string().min(1),
        hskLevel: HskLevelSchema,
        otherComponent: z.string().default(""),
        otherComponentRoleVi: z.string().default(""),
        sampleWordZh: z.string().min(1),
        sampleWordPinyin: z.string().min(1),
        sampleWordVi: z.string().min(1)
      })
    )
    .min(2),
  contrastTipsVi: z.array(z.string()).default([]),
  provenance: ProvenanceSchema
});
export type ComponentFamily = z.infer<typeof ComponentFamilySchema>;

export const WordFamilySchema = z.object({
  id: z.string().min(1),
  anchor: z.string().min(1),
  anchorPinyin: z.string().default(""),
  anchorMeaningVi: z.string().min(1),
  familyType: z.enum(["shared_morpheme", "semantic_field"]),
  summaryVi: z.string().min(1),
  cautionVi: z.string().min(1),
  members: z
    .array(
      z.object({
        vocabId: z.string().min(1),
        simplified: z.string().min(1),
        pinyin: z.string().min(1),
        viMeaning: z.string().min(1),
        hskLevel: HskLevelSchema,
        relationType: z.enum([
          "shared_morpheme",
          "semantic_field",
          "synonym",
          "antonym",
          "homophone",
          "confusable",
          "collocation"
        ]),
        relationNoteVi: z.string().min(1),
        sampleZh: z.string().optional(),
        samplePinyin: z.string().optional(),
        sampleVi: z.string().optional()
      })
    )
    .min(2),
  provenance: ProvenanceSchema
});
export type WordFamily = z.infer<typeof WordFamilySchema>;

export const StrokeCharDataSchema = z.object({
  strokes: z.array(z.string()).min(1),
  medians: z.array(z.array(z.tuple([z.number(), z.number()]))).min(1),
  radStrokes: z.array(z.number().int().nonnegative()).optional()
});
export type StrokeCharData = z.infer<typeof StrokeCharDataSchema>;

export const GrammarFunctionalGroupSchema = z.enum([
  "word_order",
  "pronouns_questions",
  "numbers_measure",
  "time_frequency",
  "degree",
  "negation",
  "particles",
  "modal_verbs",
  "comparison",
  "complements",
  "special_sentences",
  "clause_relations",
  "phrases_register"
]);
export type GrammarFunctionalGroup = z.infer<typeof GrammarFunctionalGroupSchema>;

export const GRAMMAR_FUNCTIONAL_GROUPS: Array<{
  id: GrammarFunctionalGroup;
  labelVi: string;
  descriptionVi: string;
}> = [
  { id: "word_order", labelVi: "Trật tự từ", descriptionVi: "Vị trí chủ ngữ, thời gian, địa điểm, trạng ngữ, định ngữ và câu chủ đề" },
  { id: "pronouns_questions", labelVi: "Đại từ và từ nghi vấn", descriptionVi: "Đại từ nhân xưng, chỉ định, câu hỏi và cách dùng phi nghi vấn" },
  { id: "numbers_measure", labelVi: "Số lượng và lượng từ", descriptionVi: "二 và 两, lượng từ cốt lõi, 每, 都, số lượng ước chừng" },
  { id: "time_frequency", labelVi: "Thời gian và tần suất", descriptionVi: "已经, 正在, 刚, 刚才, 一直, 总是, 经常, 就, 才, 又, 再, 还" },
  { id: "degree", labelVi: "Mức độ", descriptionVi: "很, 太, 非常, 特别, 稍微, 有点儿, 一点儿, 极了, 死了, 越来越" },
  { id: "negation", labelVi: "Phủ định", descriptionVi: "不, 没, 没有, 别, 不要, 不再, 从来不, 还没, 不一定, 不得不" },
  { id: "particles", labelVi: "Trợ từ", descriptionVi: "的, 地, 得, 了, 着, 过 và trợ từ ngữ khí 吗, 呢, 吧, 啊, 嘛" },
  { id: "modal_verbs", labelVi: "Động từ năng nguyện", descriptionVi: "会, 能, 可以, 要, 想, 应该, 必须, 得(děi), 愿意, 敢, 可能" },
  { id: "comparison", labelVi: "So sánh", descriptionVi: "比, 没有, 不如, 跟……一样, 差不多, 越……越" },
  { id: "complements", labelVi: "Bổ ngữ", descriptionVi: "Kết quả, xu hướng, khả năng, mức độ, thời lượng, số lần, trạng thái" },
  { id: "special_sentences", labelVi: "Các kiểu câu đặc biệt", descriptionVi: "把, 被, 是……的, tồn hiện, liên động, kiêm ngữ, 有, 让, 叫, 给, 对" },
  { id: "clause_relations", labelVi: "Quan hệ giữa các mệnh đề", descriptionVi: "Nhân quả, chuyển ngoặt, điều kiện, nhượng bộ, song song, mục đích" },
  { id: "phrases_register", labelVi: "Cụm từ cố định và cấu trúc biểu đạt", descriptionVi: "Kết hợp từ, cụm cố định và cấu trúc văn phong nói/viết" }
];

export const GrammarComparisonSchema = z.object({
  targetPattern: z.string(),
  differenceVi: z.string(),
  correctExample: ExampleSentenceSchema,
  wrongSentence: z.string(),
  wrongPinyin: z.string().optional(),
  correctPinyin: z.string().optional(),
  correctVi: z.string().optional(),
  whyWrongVi: z.string()
});

export const GrammarPointSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  introLevel: HskLevelSchema.optional(),
  extendedLevels: z.array(HskLevelSchema).default([]),
  legacyHsk2Level: z.number().int().min(1).max(6).nullable().default(null),
  syllabusStandard: z.enum(["hsk-3.0-2025-11", "hanpath_estimated", "hsk-2.0-2012"]).default("hsk-3.0-2025-11"),
  syllabusNoteVi: z.string().default(""),
  functionalGroup: GrammarFunctionalGroupSchema.optional(),
  functionalGroupLabelVi: z.string().default(""),
  category: z.string().min(1),
  subcategory: z.string().default(""),
  hanziHeadword: z.string().default(""),
  pinyin: z.string().default(""),
  title: z.string().min(1),
  pattern: z.string().min(1),
  prerequisites: z.array(z.string()).default([]),
  parentSyllabusIds: z.array(z.string()).default([]),
  childGrammarIds: z.array(z.string()).default([]),
  comparisonIds: z.array(z.string()).default([]),
  thinkInChineseIds: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  simpleMeaningVi: z.string().min(1),
  whenToUseVi: z.string().min(1),
  whenNotToUseVi: z.string().min(1),
  structureFormula: z.string().min(1),
  quickMemoryVi: z.array(z.string()).default([]),
  easyExamples: z.array(ExampleSentenceSchema).min(1),
  advancedExamples: z.array(ExampleSentenceSchema).default([]),
  commonErrors: z
    .array(
      z.object({
        wrongZh: z.string(),
        wrongPinyin: z.string().optional(),
        wrongVi: z.string().optional(),
        correctZh: z.string(),
        correctPinyin: z.string().optional(),
        correctVi: z.string().optional(),
        whyWrongVi: z.string()
      })
    )
    .default([]),
  vietnameseComparisonVi: z.string().default(""),
  similarStructureComparison: z.array(GrammarComparisonSchema).default([]),
  usagesCount: z.number().int().nonnegative().default(1),
  examplesCount: z.number().int().nonnegative().default(1),
  exercisesCount: z.number().int().nonnegative().default(0),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type GrammarPoint = z.infer<typeof GrammarPointSchema>;

export const GrammarFormulaPartSchema = z.object({
  text: z.string().min(1),
  role: z.enum(["fixed", "required", "optional"])
});
export type GrammarFormulaPart = z.infer<typeof GrammarFormulaPartSchema>;

export const GrammarFormulaSchema = z.object({
  id: z.string().min(1),
  labelVi: z.string().min(1),
  formulaText: z.string().min(1),
  parts: z.array(GrammarFormulaPartSchema).min(1),
  conditionNoteVi: z.string().default("")
});
export type GrammarFormula = z.infer<typeof GrammarFormulaSchema>;

export const GrammarExampleRichSchema = z.object({
  id: z.string().min(1),
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  vi: z.string().min(1),
  highlightTokens: z.array(z.string()).default([]),
  sentenceForm: z.enum(["affirmative", "negative", "interrogative", "dialogue", "contrast"]).default("affirmative"),
  contextVi: z.string().optional(),
  topicTag: z.string().default("daily_life"),
  level: HskLevelSchema,
  register: z.enum(["spoken", "neutral", "written"]).default("neutral"),
  vocabNotes: z
    .array(
      z.object({
        word: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1),
        wordHskLevel: HskLevelSchema.optional()
      })
    )
    .default([]),
  audioType: z.enum(["tts", "human"]).default("tts")
});
export type GrammarExampleRich = z.infer<typeof GrammarExampleRichSchema>;

export const GrammarUsageSchema = z.object({
  id: z.string().min(1),
  usageNumber: z.number().int().positive(),
  titleVi: z.string().min(1),
  meaningVi: z.string().min(1),
  situationVi: z.string().min(1),
  hskLevel: HskLevelSchema,
  formula: GrammarFormulaSchema,
  conditionsVi: z.string().min(1),
  specialNoteVi: z.string().default(""),
  examples: z.array(GrammarExampleRichSchema).min(1)
});
export type GrammarUsage = z.infer<typeof GrammarUsageSchema>;

export const GrammarDialogueSchema = z.object({
  id: z.string().min(1),
  titleVi: z.string().min(1),
  contextVi: z.string().min(1),
  hskLevel: HskLevelSchema,
  lines: z
    .array(
      z.object({
        speaker: z.string().min(1),
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1),
        highlightTokens: z.array(z.string()).default([])
      })
    )
    .min(2)
});
export type GrammarDialogue = z.infer<typeof GrammarDialogueSchema>;

export const SlotTypeSchema = z.enum([
  "subject",
  "verb_phrase",
  "object",
  "time",
  "place",
  "measure_noun",
  "adjective",
  "reason",
  "result",
  "condition",
  "topic"
]);
export type SlotType = z.infer<typeof SlotTypeSchema>;

export const TemplateSlotSuggestionSchema = z.object({
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  vi: z.string().min(1),
  hskLevel: HskLevelSchema,
  compatibleTags: z.array(z.string()).default([])
});

export const TemplateSlotSchema = z.object({
  slotKey: z.string().min(1),
  labelVi: z.string().min(1),
  slotType: SlotTypeSchema,
  suggestions: z.array(TemplateSlotSuggestionSchema).min(1)
});
export type TemplateSlot = z.infer<typeof TemplateSlotSchema>;

export const GrammarSelfApplyFrameSchema = z.object({
  id: z.string().min(1),
  titleVi: z.string().min(1),
  patternZh: z.string().min(1),
  frameZh: z.string().min(1),
  framePinyin: z.string().min(1),
  frameVi: z.string().min(1),
  slots: z.array(TemplateSlotSchema).default([])
});
export type GrammarSelfApplyFrame = z.infer<typeof GrammarSelfApplyFrameSchema>;

export const GrammarHandbookDetailSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  introLevel: HskLevelSchema,
  extendedLevels: z.array(HskLevelSchema).default([]),
  legacyHsk2Level: z.number().int().min(1).max(6).nullable().default(null),
  syllabusStandard: z.enum(["hsk-3.0-2025-11", "hanpath_estimated", "hsk-2.0-2012"]).default("hsk-3.0-2025-11"),
  syllabusNoteVi: z.string().default(""),
  functionalGroup: GrammarFunctionalGroupSchema,
  functionalGroupLabelVi: z.string().min(1),
  hanziHeadword: z.string().min(1),
  pinyin: z.string().default(""),
  titleVi: z.string().min(1),
  pattern: z.string().min(1),
  quickUnderstandingVi: z.string().min(1),
  usages: z.array(GrammarUsageSchema).min(1),
  formulas: z.array(GrammarFormulaSchema).min(1),
  notes: z.object({
    commonCasesVi: z.array(z.string()).default([]),
    inappropriateCasesVi: z.array(z.string()).default([]),
    nuanceAndRegisterVi: z.string().default(""),
    importantExceptionsVi: z.array(z.string()).default([]),
    vietnameseTrapsVi: z.array(z.string()).default([])
  }),
  commonErrors: z
    .array(
      z.object({
        wrongZh: z.string().min(1),
        wrongPinyin: z.string().min(1),
        wrongVi: z.string().min(1),
        correctZh: z.string().min(1),
        correctPinyin: z.string().min(1),
        correctVi: z.string().min(1),
        whyWrongVi: z.string().min(1)
      })
    )
    .default([]),
  comparisons: z.array(GrammarComparisonSchema).default([]),
  comparisonIds: z.array(z.string()).default([]),
  thinkInChineseIds: z.array(z.string()).default([]),
  diagramId: z.string().optional(),
  diagramPath: z.string().optional(),
  dialogues: z.array(GrammarDialogueSchema).default([]),
  selfApplyFrames: z.array(GrammarSelfApplyFrameSchema).default([]),
  quickMemoryVi: z.array(z.string()).min(1),
  prerequisites: z.array(z.string()).default([]),
  parentSyllabusIds: z.array(z.string()).default([]),
  childGrammarIds: z.array(z.string()).default([]),
  contentRevision: z.number().int().positive().default(1),
  provenance: ProvenanceSchema
});
export type GrammarHandbookDetail = z.infer<typeof GrammarHandbookDetailSchema>;

export const GrammarExerciseTypeSchema = z.enum([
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
]);
export type GrammarExerciseType = z.infer<typeof GrammarExerciseTypeSchema>;

export const GrammarExerciseSchema = z.object({
  id: z.string().min(1),
  grammarId: z.string().min(1),
  usageId: z.string().optional(),
  hskLevel: HskLevelSchema,
  functionalGroup: GrammarFunctionalGroupSchema,
  exerciseType: GrammarExerciseTypeSchema,
  audioFirst: z.boolean().default(false),
  diagramPath: z.string().optional(),
  promptVi: z.string().min(1),
  promptZh: z.string().optional(),
  promptPinyin: z.string().optional(),
  promptZhVi: z.string().optional(),
  stimulusZh: z.string().optional(),
  stimulusPinyin: z.string().optional(),
  stimulusVi: z.string().optional(),
  options: z.array(z.string()).optional(),
  optionsMeta: z.array(AnnotatedOptionSchema).optional(),
  wordTiles: z.array(z.string()).optional(),
  correctIndex: z.number().int().nonnegative().optional(),
  answer: z.union([z.string(), z.array(z.string())]),
  answerPinyin: z.string().optional(),
  answerVi: z.string().optional(),
  acceptedVariants: z.array(z.string()).default([]),
  requiredTokens: z.array(z.string()).default([]),
  fullSentenceZh: z.string().min(1),
  fullSentencePinyin: z.string().min(1),
  fullSentenceVi: z.string().min(1),
  ruleToRememberVi: z.string().min(1),
  explanationVi: z.string().min(1),
  contextValidityNoteVi: z.string().optional(),
  similarExample: AnnotatedSentenceSchema,
  provenance: ProvenanceSchema
});
export type GrammarExercise = z.infer<typeof GrammarExerciseSchema>;

export const GrammarComparisonGroupSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  functionalGroup: GrammarFunctionalGroupSchema,
  isPriorityGroup: z.boolean().default(false),
  items: z.array(z.string()).min(2),
  titleVi: z.string().min(1),
  relatedGrammarIds: z.array(z.string()).default([]),
  diagramPath: z.string().optional(),
  similarityVi: z.string().min(1),
  differencesVi: z.string().min(1),
  usageConditionsVi: z.array(z.object({ item: z.string().min(1), conditionVi: z.string().min(1) })).min(2),
  wordOrderComparisonVi: z.string().min(1),
  nuanceAndRegisterVi: z.string().min(1),
  contrastPairs: z
    .array(
      z.object({
        contextVi: z.string().min(1),
        sentences: z.array(AnnotatedSentenceSchema).min(2),
        noteVi: z.string().min(1)
      })
    )
    .min(2),
  interchangeableCasesVi: z.string().min(1),
  nonInterchangeableCasesVi: z.string().min(1),
  exceptionsNoteVi: z.string().default(""),
  drills: z
    .array(
      z.object({
        id: z.string().min(1),
        promptVi: z.string().min(1),
        sentenceWithBlank: z.string().min(1),
        sentencePinyin: z.string().min(1),
        sentenceVi: z.string().min(1),
        options: z.array(z.string()).min(2),
        optionsMeta: z.array(AnnotatedOptionSchema).min(2),
        correctIndex: z.number().int().nonnegative(),
        answer: z.string().min(1),
        answerPinyin: z.string().min(1),
        answerVi: z.string().min(1),
        fullSentenceZh: z.string().min(1),
        fullSentencePinyin: z.string().min(1),
        fullSentenceVi: z.string().min(1),
        ruleToRememberVi: z.string().min(1),
        explanationVi: z.string().min(1),
        similarExample: AnnotatedSentenceSchema
      })
    )
    .min(2),
  provenance: ProvenanceSchema
});
export type GrammarComparisonGroup = z.infer<typeof GrammarComparisonGroupSchema>;

export const GrammarWordUsageEntrySchema = z.object({
  word: z.string().min(1),
  pinyin: z.string().min(1),
  hskLevel: HskLevelSchema,
  primaryGrammarId: z.string().min(1),
  relatedGrammarIds: z.array(z.string()).default([]),
  comparisonIds: z.array(z.string()).default([]),
  quickSummaryVi: z.string().min(1),
  usages: z.array(
    z.object({
      usageTitleVi: z.string().min(1),
      hskLevel: HskLevelSchema,
      formulaText: z.string().min(1),
      exampleZh: z.string().min(1),
      examplePinyin: z.string().min(1),
      exampleVi: z.string().min(1)
    })
  ).min(1)
});
export type GrammarWordUsageEntry = z.infer<typeof GrammarWordUsageEntrySchema>;

export const ConfusableGroupSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  kind: z.enum(["vocabulary", "structure"]),
  items: z.array(z.string()).min(2),
  title: z.string().min(1),
  similarityVi: z.string().min(1),
  differencesVi: z.string().min(1),
  usageContextsVi: z.array(z.object({ item: z.string(), context: z.string() })).min(2),
  correctSentences: z.array(ExampleSentenceSchema).min(2),
  wrongSentences: z
    .array(
      z.object({
        wrongZh: z.string(),
        wrongPinyin: z.string().optional(),
        wrongVi: z.string().optional(),
        correctedZh: z.string(),
        correctedPinyin: z.string().optional(),
        correctedVi: z.string().optional(),
        explanationVi: z.string()
      })
    )
    .min(1),
  interchangeableCasesVi: z.string().min(1),
  nonInterchangeableCasesVi: z.string().min(1),
  exceptionsNoteVi: z.string().default(""),
  drills: z
    .array(
      z.object({
        id: z.string(),
        promptVi: z.string(),
        sentenceWithBlank: z.string(),
        sentencePinyin: z.string().optional(),
        sentenceVi: z.string().optional(),
        fullSentenceZh: z.string().optional(),
        fullSentencePinyin: z.string().optional(),
        fullSentenceVi: z.string().optional(),
        options: z.array(z.string()).min(2),
        optionsMeta: z.array(AnnotatedOptionSchema).optional(),
        answer: z.string(),
        answerPinyin: z.string().optional(),
        answerVi: z.string().optional(),
        similarExample: AnnotatedSentenceSchema.optional(),
        explanationVi: z.string()
      })
    )
    .min(1),
  provenance: ProvenanceSchema
});
export type ConfusableGroup = z.infer<typeof ConfusableGroupSchema>;

export const ExerciseItemSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "multiple_choice",
    "fill_blank",
    "word_order",
    "translation_vi_zh",
    "error_correction",
    "matching",
    "short_answer"
  ]),
  promptVi: z.string().min(1),
  promptZh: z.string().optional(),
  promptPinyin: z.string().optional(),
  promptZhVi: z.string().optional(),
  options: z.array(z.string()).optional(),
  optionsMeta: z.array(AnnotatedOptionSchema).optional(),
  answer: z.union([z.string(), z.array(z.string())]),
  answerPinyin: z.string().optional(),
  answerVi: z.string().optional(),
  fullSentenceZh: z.string().optional(),
  fullSentencePinyin: z.string().optional(),
  fullSentenceVi: z.string().optional(),
  acceptedVariants: z.array(z.string()).default([]),
  explanationVi: z.string().min(1),
  evidenceQuote: z.string().optional(),
  similarExample: AnnotatedSentenceSchema.optional(),
  targetIds: z.array(z.string()).default([])
});
export type ExerciseItem = z.infer<typeof ExerciseItemSchema>;

export const LessonSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  order: z.number().int().positive(),
  topicId: z.string().min(1),
  titleVi: z.string().min(1),
  titleZh: z.string().min(1),
  unitKind: z.enum(["core", "cumulative_review", "level_bridge"]).optional(),
  titlePinyin: z.string().optional(),
  topicLabelVi: z.string().optional(),
  situationVi: z.string().optional(),
  estimatedMinutes: z.number().int().positive().optional(),
  coveredLessonIds: z.array(z.string()).optional(),
  objectivesVi: z.array(z.string()).min(1),
  prerequisites: z.array(z.string()).default([]),
  newVocabIds: z.array(z.string()).default([]),
  newHanziChars: z.array(z.string()).default([]),
  newGrammarIds: z.array(z.string()).default([]),
  reviewVocabIds: z.array(z.string()).default([]),
  lectureSteps: z.object({
    warmUpReviewVi: z.string().min(1),
    coreExplanationVi: z.string().min(1),
    simpleExamples: z.array(ExampleSentenceSchema).min(1),
    componentBreakdownVi: z.string().min(1),
    commonMistakesVi: z.array(z.string()).min(1),
    realWorldTaskVi: z.string().min(1)
  }),
  dialogue: z.object({
    titleVi: z.string().min(1),
    contextVi: z.string().min(1),
    lines: z
      .array(
        z.object({
          speaker: z.string(),
          zh: z.string(),
          pinyin: z.string(),
          vi: z.string()
        })
      )
      .min(2)
  }),
  guidedDrills: z.array(ExerciseItemSchema).min(1),
  independentDrills: z.array(ExerciseItemSchema).min(1),
  transferDrills: z.array(ExerciseItemSchema).min(1),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type Lesson = z.infer<typeof LessonSchema>;

export const ReadingGenreSchema = z.enum([
  "dialogue",
  "short_story",
  "chat_message",
  "letter",
  "notice",
  "email",
  "diary",
  "introduction",
  "manual",
  "news_article",
  "argumentative_essay",
  "popular_science",
  "culture",
  "multi_chapter_story"
]);
export type ReadingGenre = z.infer<typeof ReadingGenreSchema>;

export const ReadingSentenceSchema = z.object({
  index: z.number().int().nonnegative(),
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  vi: z.string().min(1),
  segments: z.array(z.string()).min(1)
});

export const ReadingQuestionSchema = z.object({
  id: z.string().min(1),
  questionType: z.enum([
    "detail",
    "main_idea",
    "inference",
    "word_in_context",
    "fill_blank",
    "sentence_order",
    "choose_title",
    "author_stance",
    "summary"
  ]),
  promptVi: z.string().min(1),
  promptZh: z.string().optional(),
  options: z.array(z.string()).min(2),
  optionsMeta: z.array(AnnotatedOptionSchema).optional(),
  correctIndex: z.number().int().nonnegative(),
  evidenceSentenceIndex: z.number().int().nonnegative(),
  evidenceQuoteZh: z.string().min(1),
  evidenceQuotePinyin: z.string().optional(),
  evidenceQuoteVi: z.string().optional(),
  explanationVi: z.string().min(1)
});

export const ReadingPassageSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  genre: ReadingGenreSchema,
  topicId: z.string().min(1),
  seriesId: z.string().optional(),
  chapterNumber: z.number().int().positive().optional(),
  titleZh: z.string().min(1),
  titlePinyin: z.string().min(1),
  titleVi: z.string().min(1),
  charCount: z.number().int().positive(),
  sentences: z.array(ReadingSentenceSchema).min(1),
  keyVocabIds: z.array(z.string()).default([]),
  questions: z.array(ReadingQuestionSchema).min(1),
  assetId: z.string().optional(),
  assetPath: z.string().optional(),
  difficultSentencesVi: z.array(z.object({ sentenceIndex: z.number().int().nonnegative(), noteVi: z.string() })).default([]),
  retellPromptVi: z.string().optional(),
  discussionPromptVi: z.string().optional(),
  provenance: ProvenanceSchema
});
export type ReadingPassage = z.infer<typeof ReadingPassageSchema>;

export const LessonRichSchema = LessonSchema.extend({
  grammarNotes: z
    .array(
      z.object({
        grammarId: z.string().min(1),
        bridgeNoteVi: z.string().min(1),
        lessonExample: AnnotatedSentenceSchema
      })
    )
    .optional(),
  practicalPhrases: z
    .array(
      z.object({
        id: z.string().min(1),
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1),
        situationVi: z.string().min(1)
      })
    )
    .optional(),
  dialogues: z
    .array(
      z.object({
        id: z.string().min(1),
        titleVi: z.string().min(1),
        contextVi: z.string().min(1),
        roles: z.array(z.string()).min(2),
        lines: z
          .array(
            z.object({
              speaker: z.string().min(1),
              zh: z.string().min(1),
              pinyin: z.string().min(1),
              vi: z.string().min(1)
            })
          )
          .min(2),
        variationsVi: z.array(z.string()).optional()
      })
    )
    .optional(),
  listeningSection: z
    .object({
      audioType: z.enum(["tts", "human"]).default("tts"),
      items: z
        .array(
          z.object({
            id: z.string().min(1),
            kind: z.enum(["word", "sentence", "dialogue_check", "picture_match"]),
            promptVi: z.string().min(1),
            audioTextZh: z.string().min(1),
            audioPinyin: z.string().min(1),
            audioVi: z.string().min(1),
            options: z.array(z.string()).min(2),
            optionsMeta: z.array(AnnotatedOptionSchema).optional(),
            correctIndex: z.number().int().nonnegative(),
            explanationVi: z.string().min(1),
            toneSandhiNoteVi: z.string().optional()
          })
        )
        .min(1)
    })
    .optional(),
  speakingSection: z
    .object({
      prompts: z
        .array(
          z.object({
            id: z.string().min(1),
            zh: z.string().min(1),
            pinyin: z.string().min(1),
            vi: z.string().min(1),
            isAdvanced: z.boolean().default(false),
            keywordHints: z.array(
              z.object({
                zh: z.string().min(1),
                pinyin: z.string().min(1),
                vi: z.string().min(1)
              })
            ),
            simpleModel: AnnotatedSentenceSchema,
            extendedModel: AnnotatedSentenceSchema.optional(),
            sentenceFrameZh: z.string().min(1),
            sentenceFramePinyin: z.string().min(1),
            sentenceFrameVi: z.string().min(1),
            personalizeHintVi: z.string().min(1)
          })
        )
        .min(1)
    })
    .optional(),
  readingSection: z
    .object({
      id: z.string().min(1),
      genre: ReadingGenreSchema,
      titleZh: z.string().min(1),
      titlePinyin: z.string().min(1),
      titleVi: z.string().min(1),
      charCount: z.number().int().positive(),
      sentences: z
        .array(
          z.object({
            index: z.number().int().nonnegative(),
            zh: z.string().min(1),
            pinyin: z.string().min(1),
            vi: z.string().min(1),
            chunks: z.array(z.string()).min(1),
            simpleZhGloss: z.string().optional()
          })
        )
        .min(1),
      keyPhrases: z.array(AnnotatedSentenceSchema).default([]),
      supplementVocabNotes: z
        .array(
          z.object({
            word: z.string().min(1),
            pinyin: z.string().min(1),
            vi: z.string().min(1),
            wordHskLevel: HskLevelSchema.optional()
          })
        )
        .default([]),
      grammarInContext: z
        .array(
          z.object({
            grammarId: z.string().min(1),
            pattern: z.string().min(1),
            sentenceIndex: z.number().int().nonnegative(),
            noteVi: z.string().min(1)
          })
        )
        .default([]),
      questions: z.array(ReadingQuestionSchema).min(1),
      retellPromptVi: z.string().min(1)
    })
    .optional(),
  writingSection: z
    .object({
      tasks: z
        .array(
          z.object({
            id: z.string().min(1),
            kind: z.enum([
              "make_sentence",
              "contrast_usage",
              "short_paragraph",
              "experience",
              "opinion",
              "summary",
              "argument"
            ]),
            promptVi: z.string().min(1),
            targetWords: z.array(z.string()).default([]),
            targetGrammarIds: z.array(z.string()).default([]),
            minChars: z.number().int().nonnegative().default(5),
            maxChars: z.number().int().positive().default(300),
            sampleAnswers: z.array(AnnotatedSentenceSchema).min(1),
            acceptedPatterns: z.array(z.string()).default([]),
            rubricHintsVi: z.array(z.string()).default([]),
            geminiUltraPromptVi: z.string().min(1)
          })
        )
        .min(1)
    })
    .optional()
});
export type LessonRich = z.infer<typeof LessonRichSchema>;

export const WritingTaskTypeSchema = z.enum([
  "char_copy",
  "word_build",
  "phrase_build",
  "make_sentence",
  "reorder_sentence",
  "translate_vi_zh",
  "fix_sentence",
  "expand_sentence",
  "combine_sentences",
  "paragraph",
  "description",
  "narration",
  "summary",
  "explain_problem",
  "opinion_essay",
  "long_essay",
  "hsk_exam_writing"
]);

export const WritingTaskSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  taskType: WritingTaskTypeSchema,
  topicId: z.string().min(1),
  titleVi: z.string().min(1),
  instructionVi: z.string().min(1),
  sourcePrompt: z.string().optional(),
  targetWords: z.array(z.string()).default([]),
  targetGrammar: z.array(z.string()).default([]),
  outlineHintsVi: z.array(z.string()).default([]),
  minChars: z.number().int().nonnegative().default(0),
  maxChars: z.number().int().positive().default(500),
  timeLimitMinutes: z.number().int().positive().optional(),
  referenceAnswerZh: z.string().min(1),
  referencePinyin: z.string().min(1),
  referenceAnswerVi: z.string().optional(),
  referenceNotesVi: z.string().min(1),
  acceptedPatterns: z.array(z.string()).default([]),
  provenance: ProvenanceSchema
});
export type WritingTask = z.infer<typeof WritingTaskSchema>;

export const TranslationItemSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  topicId: z.string().min(1),
  vi: z.string().min(1),
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  acceptedVariants: z.array(z.string()).default([]),
  keyGrammarId: z.string().optional(),
  hintWords: z.array(z.string()).default([]),
  hintWordsMeta: z.array(z.object({ word: z.string(), pinyin: z.string(), vi: z.string() })).optional(),
  similarExample: AnnotatedSentenceSchema.optional(),
  explanationVi: z.string().min(1),
  provenance: ProvenanceSchema
});
export type TranslationItem = z.infer<typeof TranslationItemSchema>;

export const SpeakingTaskSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  hskkTier: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  taskMode: z.enum([
    "roleplay",
    "listen_repeat",
    "listen_answer",
    "picture_describe",
    "storytelling",
    "topic_monologue",
    "read_aloud",
    "recount",
    "argument"
  ]),
  topicId: z.string().min(1),
  titleVi: z.string().min(1),
  scenarioVi: z.string().min(1),
  promptZh: z.string().min(1),
  promptPinyin: z.string().min(1),
  promptVi: z.string().optional(),
  supportLevelViRatio: z.number().min(0).max(1),
  prepSeconds: z.number().int().nonnegative().default(15),
  speakSeconds: z.number().int().positive().default(45),
  usefulPhrases: z.array(ExampleSentenceSchema).default([]),
  followUpQuestionsZh: z.array(z.string()).default([]),
  followUpQuestionsMeta: z.array(AnnotatedSentenceSchema).optional(),
  sampleResponseZh: z.string().min(1),
  sampleResponsePinyin: z.string().optional(),
  sampleResponseVi: z.string().min(1),
  provenance: ProvenanceSchema
});
export type SpeakingTask = z.infer<typeof SpeakingTaskSchema>;

export const ListeningTaskSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  mode: z.enum([
    "tone_id",
    "word_id",
    "sentence_comp",
    "dialogue_comp",
    "passage_comp",
    "long_talk",
    "dictation",
    "shadowing",
    "hsk_section"
  ]),
  topicId: z.string().min(1),
  titleVi: z.string().min(1),
  audioSourceType: z.enum(["tts", "human"]),
  transcriptZh: z.string().min(1),
  transcriptPinyin: z.string().min(1),
  transcriptVi: z.string().min(1),
  vocabNotes: z.array(z.object({ word: z.string(), pinyin: z.string(), vi: z.string() })).default([]),
  questions: z.array(
    z.object({
      id: z.string(),
      promptVi: z.string(),
      options: z.array(z.string()).min(2),
      optionsMeta: z.array(AnnotatedOptionSchema).optional(),
      correctIndex: z.number().int().nonnegative(),
      evidenceQuoteZh: z.string().optional(),
      evidenceQuotePinyin: z.string().optional(),
      evidenceQuoteVi: z.string().optional(),
      explanationVi: z.string()
    })
  ),
  provenance: ProvenanceSchema
});
export type ListeningTask = z.infer<typeof ListeningTaskSchema>;

export const TopicEntrySchema = z.object({
  id: z.string().min(1),
  domain: z.string().min(1),
  titleVi: z.string().min(1),
  titleZh: z.string().min(1),
  subtopics: z.array(z.string()).min(1),
  levels: z.array(
    z.object({
      hskLevel: HskLevelSchema,
      backgroundVi: z.string().min(1),
      vocabIds: z.array(z.string()),
      grammarIds: z.array(z.string()),
      collocations: z.array(z.string()),
      conversationalSentences: z.array(ExampleSentenceSchema),
      readingIds: z.array(z.string()),
      writingIds: z.array(z.string()),
      speakingIds: z.array(z.string()),
      listeningIds: z.array(z.string())
    })
  ),
  provenance: ProvenanceSchema
});
export type TopicEntry = z.infer<typeof TopicEntrySchema>;

export const SkillDimensionSchema = z.enum([
  "meaning_recall",
  "hanzi_recognition",
  "hanzi_writing",
  "pinyin_recall",
  "tone_accuracy",
  "listening_recognition",
  "contextual_usage",
  "active_production"
]);
export type SkillDimension = z.infer<typeof SkillDimensionSchema>;

export const FSRSCardStateSchema = z.object({
  key: z.string().min(1), // `${entityType}:${entityId}:${dimension}`
  entityType: z.enum(["vocab", "hanzi", "grammar", "confusable", "chunk", "playbook"]),
  entityId: z.string().min(1),
  dimension: SkillDimensionSchema,
  hskLevel: HskLevelSchema,
  stability: z.number().nonnegative(),
  difficulty: z.number().min(1).max(10),
  elapsedDays: z.number().nonnegative(),
  scheduledDays: z.number().nonnegative(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  state: z.enum(["new", "learning", "review", "relearning"]),
  dueAt: z.string(),
  lastReviewAt: z.string().nullable()
});
export type FSRSCardState = z.infer<typeof FSRSCardStateSchema>;

export const ErrorCategorySchema = z.enum([
  "hanzi_mistake",
  "word_choice",
  "measure_word",
  "word_order",
  "grammar_rule",
  "naturalness",
  "register_mismatch",
  "punctuation",
  "tone_or_pinyin",
  "reading_misinterpretation",
  "vietnamese_calque"
]);
export type ErrorCategory = z.infer<typeof ErrorCategorySchema>;

export const ErrorEntrySchema = z.object({
  id: z.string().min(1),
  module: z.enum([
    "placement",
    "vocabulary",
    "hanzi",
    "pronunciation",
    "grammar",
    "sentence_builder",
    "reading",
    "writing",
    "speaking",
    "listening",
    "exam",
    "tutor",
    "playbook",
    "discovery",
    "think_in_chinese",
    "story_reader",
    "watch_speak"
  ]),
  category: ErrorCategorySchema,
  hskLevel: HskLevelSchema,
  originalInput: z.string().min(1),
  originalPinyin: z.string().optional(),
  originalVi: z.string().optional(),
  correctedAnswer: z.string().min(1),
  correctedPinyin: z.string().optional(),
  correctedVi: z.string().optional(),
  sourceSentenceZh: z.string().optional(),
  sourceSentencePinyin: z.string().optional(),
  sourceSentenceVi: z.string().optional(),
  questionId: z.string().optional(),
  explanationVi: z.string().min(1),
  relatedKnowledgeId: z.string().default(""),
  relatedKnowledgeLabel: z.string().default(""),
  occurrences: z.number().int().positive().default(1),
  detectedAt: z.string(),
  nextReviewAt: z.string(),
  status: z.enum(["open", "practicing", "resolved"]).default("open")
});
export type ErrorEntry = z.infer<typeof ErrorEntrySchema>;

export const ExamPoolQuestionSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  skill: z.enum(["listening", "reading", "writing"]),
  partNumber: z.number().int().positive(),
  questionType: z.string().min(1),
  promptVi: z.string().min(1),
  stimulusZh: z.string().min(1),
  pinyin: z.string().default(""),
  stimulusVi: z.string().optional(),
  options: z.array(z.string()),
  optionsMeta: z.array(AnnotatedOptionSchema).optional(),
  correctAnswer: z.string().min(1),
  correctAnswerPinyin: z.string().optional(),
  correctAnswerVi: z.string().optional(),
  fullSentenceZh: z.string().optional(),
  fullSentencePinyin: z.string().optional(),
  fullSentenceVi: z.string().optional(),
  similarExample: AnnotatedSentenceSchema.optional(),
  explanationVi: z.string().min(1),
  errorCategory: ErrorCategorySchema.default("reading_misinterpretation"),
  provenance: ProvenanceSchema
});
export type ExamPoolQuestion = z.infer<typeof ExamPoolQuestionSchema>;

export const VisualAssetCategorySchema = z.enum([
  "vocab",
  "hanzi",
  "grammar",
  "conversation_scene",
  "conversation_comic",
  "speaking",
  "writing",
  "reading",
  "culture",
  "context"
]);
export type VisualAssetCategory = z.infer<typeof VisualAssetCategorySchema>;

export const VisualAssetSchema = z.object({
  id: z.string().min(1),
  path: z.string().startsWith("/assets/"),
  category: VisualAssetCategorySchema,
  subCategory: z.string().default("general"),
  hskLevel: HskLevelSchema,
  mediaType: z.enum(["image/webp", "image/svg+xml"]),
  source: z.string().min(1),
  sourceUrl: z.string().default(""),
  author: z.string().min(1),
  license: z.string().min(1),
  attribution: z.string().min(1),
  altVi: z.string().min(1),
  learningObjectiveVi: z.string().min(1),
  relatedIds: z.array(z.string()).min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().positive(),
  sha256: z.string().length(64),
  verificationStatus: VerificationStatusSchema
});
export type VisualAsset = z.infer<typeof VisualAssetSchema>;

export const IllustratedHanziSchema = z.object({
  id: z.string().min(1),
  char: z.string().length(1),
  hskLevel: HskLevelSchema,
  illustrationKind: z.enum(["pictographic", "ideographic", "pictophonetic", "confusable"]),
  assetId: z.string().min(1),
  assetPath: z.string().startsWith("/assets/"),
  attestedOriginVi: z.string().min(1),
  modernStructureVi: z.string().min(1),
  mnemonicTipVi: z.string().min(1),
  relatedChars: z.array(z.string()).min(1),
  provenance: ProvenanceSchema
});
export type IllustratedHanzi = z.infer<typeof IllustratedHanziSchema>;

export const VisualGrammarSchema = z.object({
  id: z.string().min(1),
  grammarId: z.string().min(1),
  hskLevel: HskLevelSchema,
  topicTag: z.string().min(1),
  titleVi: z.string().min(1),
  assetId: z.string().min(1),
  assetPath: z.string().startsWith("/assets/"),
  explanationVi: z.string().min(1),
  visualPromptVi: z.string().min(1),
  variationPromptVi: z.string().min(1),
  targetWords: z.array(z.string()).default([]),
  sampleAnswerZh: z.string().min(1),
  samplePinyin: z.string().min(1),
  sampleAnswerVi: z.string().optional(),
  provenance: ProvenanceSchema
});
export type VisualGrammar = z.infer<typeof VisualGrammarSchema>;

export const IllustratedConversationSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  kind: z.enum(["scenario", "comic"]),
  situationTag: z.string().min(1),
  titleVi: z.string().min(1),
  contextVi: z.string().min(1),
  assetId: z.string().min(1),
  assetPath: z.string().startsWith("/assets/"),
  keyVocab: z.array(z.object({ word: z.string(), pinyin: z.string(), vi: z.string() })).min(2),
  lines: z.array(
    z.object({
      speaker: z.string(),
      zh: z.string().min(1),
      pinyin: z.string().min(1),
      vi: z.string().min(1),
      panel: z.number().int().positive().default(1)
    })
  ).min(3),
  expressionNotesVi: z.string().min(1),
  question: z.object({
    promptVi: z.string().min(1),
    options: z.array(z.string()).min(2),
    optionsMeta: z.array(AnnotatedOptionSchema).optional(),
    correctIndex: z.number().int().nonnegative(),
    evidenceQuoteZh: z.string().optional(),
    evidenceQuotePinyin: z.string().optional(),
    evidenceQuoteVi: z.string().optional(),
    explanationVi: z.string().min(1)
  }),
  roleplayPromptVi: z.string().min(1),
  acceptedRoleplayReplies: z.array(z.string()).min(2),
  acceptedRoleplayRepliesMeta: z.array(AnnotatedSentenceSchema).optional(),
  provenance: ProvenanceSchema
});
export type IllustratedConversation = z.infer<typeof IllustratedConversationSchema>;

export const PictureSpeakingSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  speakingKind: z.enum([
    "object_naming",
    "action_id",
    "person_place",
    "situation_describe",
    "event_recount",
    "compare_images",
    "emotion_predict",
    "problem_analysis",
    "storytelling",
    "opinion",
    "chart_explain"
  ]),
  examAlignment: z.enum(["practice_only", "hskk_intermediate_part2", "hskk_advanced_part3"]),
  titleVi: z.string().min(1),
  promptVi: z.string().min(1),
  assetId: z.string().min(1),
  assetPath: z.string().startsWith("/assets/"),
  suggestedWords: z.array(z.object({ word: z.string(), pinyin: z.string(), vi: z.string() })).min(2),
  guidingQuestionsZh: z.array(z.string()).min(1),
  guidingQuestionsMeta: z.array(AnnotatedSentenceSchema).optional(),
  sampleResponseZh: z.string().min(1),
  sampleResponsePinyin: z.string().min(1),
  sampleResponseVi: z.string().min(1),
  provenance: ProvenanceSchema
});
export type PictureSpeaking = z.infer<typeof PictureSpeakingSchema>;

export const PictureWritingSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  writingKind: z.enum([
    "write_word",
    "write_sentence",
    "describe_person",
    "describe_place",
    "describe_action",
    "sequence_order",
    "storytelling",
    "paragraph",
    "situation_analysis",
    "opinion_writing"
  ]),
  titleVi: z.string().min(1),
  instructionVi: z.string().min(1),
  assetId: z.string().min(1),
  assetPath: z.string().startsWith("/assets/"),
  sequencePanels: z.array(z.object({ label: z.string(), captionVi: z.string() })).default([]),
  correctSequence: z.array(z.string()).default([]),
  scaffoldStepsVi: z.array(z.string()).min(2),
  targetWords: z.array(z.string()).default([]),
  minChars: z.number().int().nonnegative(),
  referenceAnswerZh: z.string().min(1),
  referencePinyin: z.string().min(1),
  referenceAnswerVi: z.string().optional(),
  referenceNotesVi: z.string().min(1),
  provenance: ProvenanceSchema
});
export type PictureWriting = z.infer<typeof PictureWritingSchema>;

export const CultureExplorerItemSchema = z.object({
  id: z.string().min(1),
  domain: z.enum([
    "cuisine",
    "festivals",
    "daily_life",
    "school",
    "transport",
    "architecture",
    "geography",
    "history",
    "art",
    "literature",
    "customs",
    "technology",
    "cities",
    "rural"
  ]),
  hskLevel: HskLevelSchema,
  titleVi: z.string().min(1),
  titleZh: z.string().min(1),
  titlePinyin: z.string().min(1),
  assetId: z.string().min(1),
  assetPath: z.string().startsWith("/assets/"),
  locationOrEraVi: z.string().min(1),
  summaryVi: z.string().min(1),
  chineseText: z.string().min(1),
  chinesePinyin: z.string().min(1),
  chineseTranslationVi: z.string().min(1),
  keyVocab: z.array(z.object({ word: z.string(), pinyin: z.string(), vi: z.string() })).min(2),
  questions: z.array(
    z.object({
      id: z.string(),
      promptVi: z.string().min(1),
      options: z.array(z.string()).min(2),
      optionsMeta: z.array(AnnotatedOptionSchema).optional(),
      correctIndex: z.number().int().nonnegative(),
      evidenceQuoteZh: z.string().optional(),
      evidenceQuotePinyin: z.string().optional(),
      evidenceQuoteVi: z.string().optional(),
      explanationVi: z.string().min(1)
    })
  ).min(1),
  provenance: ProvenanceSchema
});
export type CultureExplorerItem = z.infer<typeof CultureExplorerItemSchema>;


export const SupportPresetSchema = z.enum([
  "full_bilingual",
  "hanzi_first",
  "chinese_immersion",
  "listening_first",
  "independent_practice"
]);
export type SupportPreset = z.infer<typeof SupportPresetSchema>;

export const PlaybookTierVariantSchema = z.object({
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  labelVi: z.string().min(1),
  patternZh: z.string().min(1),
  fixedParts: z.array(z.string()).default([]),
  slots: z.array(TemplateSlotSchema).default([]),
  exampleZh: z.string().min(1),
  examplePinyin: z.string().min(1),
  exampleVi: z.string().min(1),
  notesVi: z.string().default("")
});

export const SentencePlaybookGroupSchema = z.object({
  id: z.string().min(1),
  functionTag: z.string().min(1),
  functionLabelVi: z.string().min(1),
  titleVi: z.string().min(1),
  hskRange: z.tuple([HskLevelSchema, HskLevelSchema]),
  primaryHskLevel: HskLevelSchema,
  isCorePriority: z.boolean().optional(),
  priorityCategory: z.string().optional(),
  contentRevision: z.number().int().positive().optional(),
  coreRuleVi: z.string().min(1),
  usageConditionVi: z.string().min(1),
  commonMistakeVi: z.string().min(1),
  wrongZh: z.string().min(1),
  wrongPinyin: z.string().min(1),
  correctZh: z.string().min(1),
  correctPinyin: z.string().min(1),
  correctVi: z.string().min(1),
  tiers: z.tuple([
    PlaybookTierVariantSchema,
    PlaybookTierVariantSchema,
    PlaybookTierVariantSchema
  ]),
  variationDrill: ExerciseItemSchema,
  provenance: ProvenanceSchema
});
export type SentencePlaybookGroup = z.infer<typeof SentencePlaybookGroupSchema>;

export const GrammarPlaybookItemSchema = z.object({
  id: z.string().min(1),
  familyTag: z.string().min(1),
  titleVi: z.string().min(1),
  patternFormula: z.string().min(1),
  hskLevel: HskLevelSchema,
  relatedGrammarIds: z.array(z.string()).default([]),
  situationVi: z.string().min(1),
  memorableFrameZh: z.string().min(1),
  memorableFramePinyin: z.string().min(1),
  memorableFrameVi: z.string().min(1),
  examples: z.array(AnnotatedSentenceSchema).min(2),
  variationWaysVi: z.array(z.string()).min(1),
  vietnameseTrapVi: z.string().min(1),
  comparison: z.object({
    vsPattern: z.string().min(1),
    diffVi: z.string().min(1),
    example: AnnotatedSentenceSchema
  }),
  practicePromptVi: z.string().min(1),
  targetTokens: z.array(z.string()).default([]),
  sampleAnswer: AnnotatedSentenceSchema,
  provenance: ProvenanceSchema
});
export type GrammarPlaybookItem = z.infer<typeof GrammarPlaybookItemSchema>;

export const SpeakingWritingPlaybookSchema = z.object({
  id: z.string().min(1),
  domain: z.enum(["speaking", "hsk_writing", "hskk"]),
  subType: z.string().min(1),
  hskLevel: HskLevelSchema,
  hskkTier: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  examAlignmentNoteVi: z.string().min(1),
  titleVi: z.string().min(1),
  approachVi: z.string().min(1),
  outlineStepsVi: z.array(z.string()).min(2),
  timeBudgetSeconds: z.number().int().positive(),
  tiers: z
    .array(
      z.object({
        tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        frameZh: z.string().min(1),
        modelZh: z.string().min(1),
        modelPinyin: z.string().min(1),
        modelVi: z.string().min(1)
      })
    )
    .min(1),
  keyPhrases: z.array(AnnotatedSentenceSchema).min(2),
  commonMistakesVi: z.array(z.string()).min(1),
  variationPromptVi: z.string().min(1),
  provenance: ProvenanceSchema
});
export type SpeakingWritingPlaybook = z.infer<typeof SpeakingWritingPlaybookSchema>;

export const PersonalStoryTemplateSchema = z.object({
  id: z.string().min(1),
  categoryTag: z.string().min(1),
  categoryLabelVi: z.string().min(1),
  titleVi: z.string().min(1),
  hskLevel: HskLevelSchema,
  isCorePriority: z.boolean().optional(),
  isConfirmedUserContext: z.boolean(),
  contentRevision: z.number().int().positive().optional(),
  placeholderGuideVi: z.string().default(""),
  summaryVi: z.string().min(1),
  keywords: z.array(z.object({ zh: z.string().min(1), pinyin: z.string().min(1), vi: z.string().min(1) })).min(2),
  outlineVi: z.array(z.string()).min(3),
  easyVersion: AnnotatedSentenceSchema,
  upgradedVersion: AnnotatedSentenceSchema,
  reusableChunks: z
    .array(
      z.object({
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1),
        usageVi: z.string().min(1)
      })
    )
    .min(2),
  applicableQuestions: z.array(AnnotatedSentenceSchema).min(1),
  variationAngles: z
    .array(
      z.object({
        focusVi: z.string().min(1),
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1)
      })
    )
    .min(1),
  blindRetellCuesVi: z.array(z.string()).min(2),
  provenance: ProvenanceSchema
});
export type PersonalStoryTemplate = z.infer<typeof PersonalStoryTemplateSchema>;

export const ConversationPlaybookScenarioSchema = z.object({
  id: z.string().min(1),
  situationTag: z.string().min(1),
  titleVi: z.string().min(1),
  hskLevel: HskLevelSchema,
  register: z.enum(["casual", "polite", "formal"]),
  contextVi: z.string().min(1),
  keywords: z.array(z.object({ zh: z.string().min(1), pinyin: z.string().min(1), vi: z.string().min(1) })).min(2),
  opener: AnnotatedSentenceSchema,
  lines: z
    .array(
      z.object({
        speaker: z.string().min(1),
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1)
      })
    )
    .min(3),
  alternativeReplies: z.array(AnnotatedSentenceSchema).min(1),
  unexpectedTurn: z.object({
    situationVi: z.string().min(1),
    speakerLine: AnnotatedSentenceSchema,
    suggestedReply: AnnotatedSentenceSchema
  }),
  rescuePhrase: AnnotatedSentenceSchema,
  speakingPromptVi: z.string().min(1),
  provenance: ProvenanceSchema
});
export type ConversationPlaybookScenario = z.infer<typeof ConversationPlaybookScenarioSchema>;

export const EmergencyPhraseSchema = z.object({
  id: z.string().min(1),
  category: z.enum(["repeat", "slow_down", "meaning", "thinking_time", "clarify", "repair"]),
  register: z.enum(["casual", "polite", "formal"]),
  isCorePriority: z.boolean().optional(),
  contentRevision: z.number().int().positive().optional(),
  contextVi: z.string().min(1),
  examPolicyNoteVi: z.string().min(1),
  allowedInExam: z.boolean(),
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  vi: z.string().min(1),
  variants: z.array(AnnotatedSentenceSchema).default([]),
  provenance: ProvenanceSchema
});
export type EmergencyPhrase = z.infer<typeof EmergencyPhraseSchema>;

export const IdeaBankItemSchema = z.object({
  id: z.string().min(1),
  topicTag: z.string().min(1),
  topicLabelVi: z.string().min(1),
  hskLevel: HskLevelSchema,
  coreIdeaVi: z.string().min(1),
  simple: AnnotatedSentenceSchema,
  upgraded: AnnotatedSentenceSchema,
  expansionHintVi: z.string().min(1),
  relatedWords: z.array(z.object({ zh: z.string().min(1), pinyin: z.string().min(1), vi: z.string().min(1) })).min(2),
  grammarPattern: z.string().min(1),
  applicablePromptsVi: z.array(z.string()).min(1),
  provenance: ProvenanceSchema
});
export type IdeaBankItem = z.infer<typeof IdeaBankItemSchema>;

export const StorySentenceSchema = z.object({
  index: z.number().int().nonnegative(),
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  vi: z.string().min(1),
  simpleZh: z.string().optional(),
  simplePinyin: z.string().optional(),
  chunks: z
    .array(
      z.object({
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1),
        noteVi: z.string().optional()
      })
    )
    .optional()
});
export type StorySentence = z.infer<typeof StorySentenceSchema>;

export const StoryItemSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["short", "serial_chapter"]),
  seriesId: z.string().optional(),
  chapterNumber: z.number().int().positive().optional(),
  genre: z.string().min(1),
  topicTag: z.string().min(1),
  hskLevel: HskLevelSchema,
  estimatedMinutes: z.number().int().positive(),
  titleZh: z.string().min(1),
  titlePinyin: z.string().min(1),
  titleVi: z.string().min(1),
  introVi: z.string().min(1),
  characters: z.array(
    z.object({
      nameZh: z.string().min(1),
      namePinyin: z.string().min(1),
      roleVi: z.string().min(1)
    })
  ),
  settingVi: z.string().min(1),
  sentences: z.array(StorySentenceSchema).min(2),
  gradedEditions: z
    .array(
      z.object({
        band: z.enum(["hsk1_2", "hsk3_4", "hsk5_6"]),
        hskLevel: HskLevelSchema,
        sentences: z.array(StorySentenceSchema).min(2)
      })
    )
    .optional(),
  keyChunks: z
    .array(
      z.object({
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1),
        explanationVi: z.string().min(1)
      })
    )
    .min(2),
  prevChapterSummary: AnnotatedSentenceSchema.optional(),
  assetId: z.string().optional(),
  assetPath: z.string().optional(),
  optionalQuestions: z.array(ReadingQuestionSchema).default([]),
  optionalRetellPrompt: AnnotatedSentenceSchema.extend({
    cuesVi: z.array(z.string()).default([])
  }),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type StoryItem = z.infer<typeof StoryItemSchema>;

export const SerialStoryBibleSchema = z.object({
  seriesId: z.string().min(1),
  titleZh: z.string().min(1),
  titlePinyin: z.string().min(1),
  titleVi: z.string().min(1),
  genre: z.string().min(1),
  primaryHskLevel: HskLevelSchema,
  totalChapters: z.number().int().positive(),
  premiseVi: z.string().min(1),
  characters: z.array(
    z.object({
      nameZh: z.string().min(1),
      namePinyin: z.string().min(1),
      traitsVi: z.string().min(1),
      relationVi: z.string().min(1)
    })
  ),
  settingVi: z.string().min(1),
  timelineSummaryVi: z.string().min(1),
  coreConflictVi: z.string().min(1),
  continuityFactsVi: z.array(z.string()).min(1),
  chapterIds: z.array(z.string()).min(2),
  provenance: ProvenanceSchema
});
export type SerialStoryBible = z.infer<typeof SerialStoryBibleSchema>;

export const KnowledgeArticleSchema = z.object({
  id: z.string().min(1),
  collection: z.enum(["world", "what_if", "culture_discovery"]),
  domainTag: z.string().min(1),
  domainLabelVi: z.string().min(1),
  hskLevel: HskLevelSchema,
  titleZh: z.string().min(1),
  titlePinyin: z.string().min(1),
  titleVi: z.string().min(1),
  premiseVi: z.string().min(1),
  coreSentences: z.array(StorySentenceSchema).min(2),
  deeperScienceOrContextVi: z.string().min(1),
  deeperSentences: z.array(AnnotatedSentenceSchema).optional(),
  keyChunks: z.array(z.object({ zh: z.string().min(1), pinyin: z.string().min(1), vi: z.string().min(1) })).min(2),
  assetId: z.string().optional(),
  assetPath: z.string().optional(),
  sourceLabel: z.string().min(1),
  sourceUrl: z.string().optional(),
  discussionPrompt: AnnotatedSentenceSchema,
  optionalQuestion: ReadingQuestionSchema.optional(),
  optionalQuestions: z.array(ReadingQuestionSchema).optional(),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type KnowledgeArticle = z.infer<typeof KnowledgeArticleSchema>;

export const CuratedVideoSchema = z.object({
  id: z.string().min(1),
  youtubeVideoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  canonicalUrl: z.string().url(),
  titleZh: z.string().min(1),
  titleVi: z.string().min(1),
  channelName: z.string().min(1),
  durationSeconds: z.number().int().positive().nullable(),
  durationLabel: z.string().min(1),
  topicTag: z.string().min(1),
  language: z.enum(["mandarin", "chinese_unverified"]),
  accentOrDialectNoteVi: z.string().optional(),
  hskLevel: HskLevelSchema,
  levelBasis: z.enum(["content_audited", "title_explicit_hsk", "channel_estimated"]).default("channel_estimated"),
  speechRate: z.enum(["slow", "moderate", "natural", "unverified"]),
  embeddable: z.boolean(),
  availabilityStatus: z.enum(["verified_oembed", "fallback_external"]),
  verificationLevel: z.enum(["oembed_only", "content_verified"]).default("oembed_only"),
  practiceMaterialOrigin: z.enum(["hanpath_original_for_topic", "verified_video_topic"]).optional(),
  captionType: z.enum([
    "manual_zh_hans",
    "manual_zh_hant",
    "auto_zh",
    "manual_vi",
    "auto_translated",
    "none",
    "unverified_in_iframe"
  ]),
  captionNoteVi: z.string().min(1),
  introVi: z.string().min(1),
  scaffoldSummary: AnnotatedSentenceSchema,
  keyChunks: z.array(z.object({ zh: z.string().min(1), pinyin: z.string().min(1), vi: z.string().min(1) })).min(2),
  comprehensionQuestions: z
    .array(
      z.object({
        id: z.string().min(1),
        promptVi: z.string().min(1),
        options: z.array(z.string()).min(2),
        correctIndex: z.number().int().nonnegative(),
        explanationVi: z.string().min(1)
      })
    )
    .default([]),
  speakingPrompts: z.array(AnnotatedSentenceSchema).min(1),
  lastCheckedAt: z.string().min(1),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type CuratedVideo = z.infer<typeof CuratedVideoSchema>;

export const ThinkInChineseSceneSchema = z.object({
  id: z.string().min(1),
  hskLevel: HskLevelSchema,
  topicTag: z.string().min(1),
  assetId: z.string().optional(),
  assetPath: z.string().optional(),
  contextVi: z.string().min(1),
  original: AnnotatedSentenceSchema,
  simpleChinese: AnnotatedSentenceSchema.extend({
    appropriateMinLevel: HskLevelSchema
  }).optional(),
  meaningChunks: z
    .array(
      z.object({
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        meaningVi: z.string().min(1),
        roleNoteVi: z.string().min(1)
      })
    )
    .min(2),
  sandhiOrPronunciationNoteVi: z.string().optional(),
  contrastPair: z
    .object({
      situationAVi: z.string().min(1),
      sentenceA: AnnotatedSentenceSchema,
      situationBVi: z.string().min(1),
      sentenceB: AnnotatedSentenceSchema
    })
    .optional(),
  meaningCheck: z.object({
    promptVi: z.string().min(1),
    options: z.array(z.string()).min(2),
    optionsMeta: z.array(AnnotatedOptionSchema).optional(),
    correctIndex: z.number().int().nonnegative(),
    explanationVi: z.string().min(1),
    similarExample: AnnotatedSentenceSchema
  }),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type ThinkInChineseScene = z.infer<typeof ThinkInChineseSceneSchema>;

export const ContextualChunkSchema = z.object({
  id: z.string().min(1),
  zh: z.string().min(1),
  pinyin: z.string().min(1),
  idiomaticVi: z.string().min(1),
  literalTrapVi: z.string().optional(),
  category: z.enum([
    "verb_object",
    "resultative",
    "directional",
    "time_place",
    "emotion",
    "cause_effect",
    "conversational",
    "idiom",
    "collocation"
  ]),
  hskLevel: HskLevelSchema,
  topicTag: z.string().min(1),
  primaryExample: AnnotatedSentenceSchema,
  transferExample: AnnotatedSentenceSchema,
  provenance: ProvenanceSchema
});
export type ContextualChunk = z.infer<typeof ContextualChunkSchema>;

export const MeaningExerciseSchema = z.object({
  id: z.string().min(1),
  exerciseKind: z.enum([
    "image_to_sentence",
    "audio_to_scene",
    "sentence_to_situation",
    "paraphrase",
    "chronology",
    "cause_effect",
    "emotion",
    "predict_next",
    "main_idea",
    "inference",
    "dialogue_reply",
    "chunk_fill",
    "minimal_pair_contrast"
  ]),
  hskLevel: HskLevelSchema,
  topicTag: z.string().min(1),
  assetId: z.string().optional(),
  assetPath: z.string().optional(),
  audioFirst: z.boolean().optional(),
  promptVi: z.string().min(1),
  stimulusZh: z.string().optional(),
  stimulusPinyin: z.string().optional(),
  stimulusVi: z.string().optional(),
  options: z.array(z.string()).min(2),
  optionsMeta: z.array(AnnotatedOptionSchema),
  correctIndex: z.number().int().nonnegative(),
  explanationVi: z.string().min(1),
  similarExample: AnnotatedSentenceSchema,
  provenance: ProvenanceSchema
});
export type MeaningExercise = z.infer<typeof MeaningExerciseSchema>;

export const ShadowingToneItemSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["shadowing", "tone_in_context", "minimal_pair", "retell"]),
  hskLevel: HskLevelSchema,
  topicTag: z.string().min(1),
  focusTag: z.string().min(1),
  focusTipVi: z.string().min(1),
  zh: z.string().min(1),
  phrasedZh: z.string().min(1),
  pinyin: z.string().min(1),
  sandhiNoteVi: z.string().optional(),
  vi: z.string().min(1),
  slowRate: z.number().positive(),
  naturalRate: z.number().positive(),
  contrastPair: AnnotatedSentenceSchema.optional(),
  retellScaffold: z
    .object({
      cuesVi: z.array(z.string()).min(1),
      frameZh: z.string().min(1),
      sample: AnnotatedSentenceSchema
    })
    .optional(),
  sourceType: z.enum(["story", "serial_chapter", "conversation", "video", "world", "what_if", "situation"]).optional(),
  sourceId: z.string().optional(),
  sourceTitleVi: z.string().optional(),
  questionZh: z.string().optional(),
  questionPinyin: z.string().optional(),
  questionVi: z.string().optional(),
  keywords: z.array(z.object({ zh: z.string().min(1), pinyin: z.string().min(1), vi: z.string().min(1) })).optional(),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type ShadowingToneItem = z.infer<typeof ShadowingToneItemSchema>;

export const SituationalDialogueItemSchema = z.object({
  id: z.string().min(1),
  groupId: z.string().min(1),
  situationTag: z.string().min(1),
  titleVi: z.string().min(1),
  hskLevel: HskLevelSchema,
  register: z.enum(["casual", "polite", "formal"]),
  settingVi: z.string().min(1),
  turns: z
    .array(
      z.object({
        speaker: z.string().min(1),
        zh: z.string().min(1),
        pinyin: z.string().min(1),
        vi: z.string().min(1)
      })
    )
    .min(3),
  keyChunks: z.array(z.object({ zh: z.string().min(1), pinyin: z.string().min(1), vi: z.string().min(1) })).min(2),
  questions: z.array(ReadingQuestionSchema).min(1),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type SituationalDialogueItem = z.infer<typeof SituationalDialogueItemSchema>;

export const WritingSpeakingModelSchema = z.object({
  id: z.string().min(1),
  domain: z.enum(["speaking", "hsk_writing", "hskk"]),
  topicTag: z.string().min(1),
  hskLevel: HskLevelSchema,
  promptZh: z.string().min(1),
  promptPinyin: z.string().min(1),
  promptVi: z.string().min(1),
  outlineVi: z.array(z.string()).min(2),
  model: AnnotatedSentenceSchema,
  keyPhrases: z.array(AnnotatedSentenceSchema).min(2),
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type WritingSpeakingModel = z.infer<typeof WritingSpeakingModelSchema>;

export const PlaybookMemoryDrillSchema = z.object({
  id: z.string().min(1),
  groupId: z.string().min(1),
  functionTag: z.string().min(1),
  hskLevel: HskLevelSchema,
  promptVi: z.string().min(1),
  options: z.array(z.string()).min(2),
  optionsMeta: z.array(AnnotatedOptionSchema).min(2),
  correctIndex: z.number().int().nonnegative(),
  explanationVi: z.string().min(1),
  similarExample: AnnotatedSentenceSchema,
  contentRevision: z.number().int().positive().optional(),
  provenance: ProvenanceSchema
});
export type PlaybookMemoryDrill = z.infer<typeof PlaybookMemoryDrillSchema>;