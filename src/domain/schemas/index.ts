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
  provenance: ProvenanceSchema
});
export type VocabEntry = z.infer<typeof VocabEntrySchema>;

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
  provenance: ProvenanceSchema
});
export type HanziEntry = z.infer<typeof HanziEntrySchema>;

export const StrokeCharDataSchema = z.object({
  strokes: z.array(z.string()).min(1),
  medians: z.array(z.array(z.tuple([z.number(), z.number()]))).min(1),
  radStrokes: z.array(z.number().int().nonnegative()).optional()
});
export type StrokeCharData = z.infer<typeof StrokeCharDataSchema>;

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
  category: z.string().min(1),
  subcategory: z.string().default(""),
  title: z.string().min(1),
  pattern: z.string().min(1),
  prerequisites: z.array(z.string()).default([]),
  simpleMeaningVi: z.string().min(1),
  whenToUseVi: z.string().min(1),
  whenNotToUseVi: z.string().min(1),
  structureFormula: z.string().min(1),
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
  provenance: ProvenanceSchema
});
export type GrammarPoint = z.infer<typeof GrammarPointSchema>;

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
  entityType: z.enum(["vocab", "hanzi", "grammar", "confusable"]),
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
    "tutor"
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
  "culture"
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
