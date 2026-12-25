import { isHanPathCache } from "./cacheOwnership";
import { z } from "zod";
import {
  db,
  type BookmarkRecord,
  type ContentStateRecord,
  type CustomDictionaryRecord,
  type ExamAttemptRecord,
  type ExternalListeningRecord,
  type GrammarProgressRecord,
  type HanPathDatabase,
  type HanziPracticeRecord,
  type LessonProgressRecord,
  type OfflinePackRecord,
  type PersonalNoteRecord,
  type PersonalVocabRecord,
  type PlacementResultRecord,
  type ReadingHistoryRecord,
  type SpeakingSessionRecord,
  type StudySessionLog,
  type UserPreferences,
  type UserTemplateRecord,
  type WritingSubmissionRecord
} from "./hanpathDb";
import {
  ErrorEntrySchema,
  FSRSCardStateSchema,
  HskLevelSchema,
  SkillDimensionSchema
} from "@domain/schemas";

const UserPreferencesSchema: z.ZodType<UserPreferences> = z.object({
  id: z.literal("primary"),
  targetLevel: HskLevelSchema,
  currentEstimatedLevel: HskLevelSchema,
  dailyMinutes: z.number(),
  targetMonths: z.number(),
  includeListening: z.boolean(),
  scriptVariant: z.enum(["simplified", "traditional"]),
  chineseTextMode: z.enum(["hanzi_only", "hanzi_pinyin", "hanzi_vi", "full"]).optional(),
  supportPreset: z
    .enum([
      "full_bilingual",
      "hanzi_first",
      "chinese_immersion",
      "listening_first",
      "independent_practice"
    ])
    .optional(),
  showPinyinDefault: z.boolean().optional(),
  showViDefault: z.boolean().optional(),
  favoriteTopics: z.array(z.string()).optional(),
  mutedTopics: z.array(z.string()).optional(),
  readerBgMode: z.enum(["paper", "sepia", "dark"]).optional(),
  readerLineSpacing: z.enum(["compact", "relaxed", "spacious"]).optional(),
  themeMode: z.enum(["light", "dark", "system"]),
  reducedMotion: z.boolean(),
  fontScale: z.number(),
  aiMode: z.enum(["offline", "manual_ultra", "gemini_api"]),
  supabaseSyncEnabled: z.boolean(),
  supabaseUrl: z.string(),
  priorStudy: z.enum(["hsk2_2010", "none"]).optional(),
  updatedAt: z.string()
});

const PlacementResultRecordSchema: z.ZodType<PlacementResultRecord> = z.object({
  id: z.string(),
  takenAt: z.string(),
  estimatedLevel: HskLevelSchema,
  skipGrantedToLevel: HskLevelSchema,
  skillScores: z.record(z.string(), z.number()),
  foundationalGaps: z.array(
    z.object({
      level: HskLevelSchema,
      area: z.string(),
      descriptionVi: z.string(),
      recommendedIds: z.array(z.string())
    })
  ),
  totalQuestions: z.number(),
  correctCount: z.number()
});

const LessonProgressRecordSchema: z.ZodType<LessonProgressRecord> = z.object({
  lessonId: z.string(),
  hskLevel: HskLevelSchema,
  currentStep: z.number(),
  completedSteps: z.array(z.number()),
  completedAt: z.string().nullable(),
  lastStudiedAt: z.string(),
  score: z.number(),
  studyMode: z.enum(["full", "quick", "review"]).optional(),
  completedSections: z.array(z.string()).optional(),
  sectionPositions: z.record(z.string(), z.number()).optional(),
  migratedFromLegacyIds: z.array(z.string()).optional(),
  partiallyMigrated: z.boolean().optional()
});

const PersonalVocabRecordSchema: z.ZodType<PersonalVocabRecord> = z.object({
  entityKey: z.string(),
  entityType: z.enum(["vocab", "hanzi"]),
  entityId: z.string(),
  hskLevel: HskLevelSchema,
  isHard: z.boolean(),
  priorityLearn: z.boolean(),
  customMnemonic: z.string(),
  personalNote: z.string(),
  savedExampleIds: z.array(z.string()),
  ownSentences: z.array(
    z.object({
      id: z.string(),
      zh: z.string(),
      pinyin: z.string().optional(),
      vi: z.string().optional(),
      createdAt: z.string()
    })
  ),
  customTags: z.array(z.string()),
  updatedAt: z.string()
});

const HanziPracticeRecordSchema: z.ZodType<HanziPracticeRecord> = z.object({
  id: z.number().optional(),
  char: z.string(),
  mode: z.enum(["animation", "trace", "faded", "step", "blind"]),
  mistakes: z.number(),
  strokeCount: z.number(),
  completed: z.boolean(),
  practicedAt: z.string()
});

const WritingSubmissionRecordSchema: z.ZodType<WritingSubmissionRecord> = z.object({
  id: z.string(),
  taskId: z.string(),
  hskLevel: HskLevelSchema,
  mode: z.enum(["practice", "exam"]),
  draftText: z.string(),
  submittedText: z.string(),
  correctedText: z.string(),
  charCount: z.number(),
  durationSeconds: z.number(),
  diagnostics: z.array(
    z.object({
      category: z.string(),
      original: z.string(),
      minimalFix: z.string(),
      explanationVi: z.string(),
      naturalAlternative: z.string()
    })
  ),
  aiFeedbackSource: z.enum(["local_rule_engine", "gemini_ultra_manual", "gemini_api_estimate"]),
  createdAt: z.string(),
  updatedAt: z.string()
});

const ReadingHistoryRecordSchema: z.ZodType<ReadingHistoryRecord> = z.object({
  passageId: z.string(),
  hskLevel: HskLevelSchema,
  completed: z.boolean(),
  cpm: z.number(),
  quizScore: z.number(),
  quizTotal: z.number(),
  highlights: z.array(
    z.object({
      sentenceIndex: z.number(),
      text: z.string(),
      note: z.string().optional()
    })
  ),
  customSegments: z.record(z.coerce.number(), z.array(z.string())).optional(),
  lastReadAt: z.string()
});

const ExamAttemptRecordSchema: z.ZodType<ExamAttemptRecord> = z.object({
  id: z.string(),
  examId: z.string(),
  examVersion: z.string(),
  hskLevel: HskLevelSchema,
  mode: z.enum(["computer", "paper_sim"]),
  scores: z.object({
    listening: z.number(),
    reading: z.number(),
    writing: z.number(),
    total: z.number()
  }),
  passedReference: z.boolean(),
  durationSeconds: z.number(),
  wrongQuestionIds: z.array(z.string()),
  takenAt: z.string()
});

const ExternalListeningRecordSchema: z.ZodType<ExternalListeningRecord> = z.object({
  id: z.string(),
  sourceLabel: z.string(),
  hskLevel: HskLevelSchema,
  minutes: z.number(),
  comprehensionEstimatePct: z.number(),
  notes: z.string(),
  recordedAt: z.string()
});

const CustomDictionaryRecordSchema: z.ZodType<CustomDictionaryRecord> = z.object({
  id: z.string(),
  simplified: z.string(),
  traditional: z.string(),
  pinyin: z.string(),
  viMeaning: z.string(),
  notes: z.string(),
  createdAt: z.string()
});

const PersonalNoteRecordSchema: z.ZodType<PersonalNoteRecord> = z.object({
  id: z.string(),
  entityType: z.enum([
    "vocab",
    "hanzi",
    "grammar",
    "reading",
    "topic",
    "general",
    "story",
    "video",
    "world",
    "what_if",
    "playbook",
    "chunk"
  ]),
  entityId: z.string(),
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()),
  updatedAt: z.string()
});

const BookmarkRecordSchema: z.ZodType<BookmarkRecord> = z.object({
  id: z.string(),
  entityType: z.enum([
    "vocab",
    "hanzi",
    "grammar",
    "reading",
    "topic",
    "confusable",
    "story",
    "video",
    "world",
    "what_if",
    "playbook",
    "chunk"
  ]),
  entityId: z.string(),
  label: z.string(),
  collection: z.string(),
  createdAt: z.string()
});

const UserTemplateRecordSchema: z.ZodType<UserTemplateRecord> = z.object({
  id: z.string(),
  sourceTemplateId: z.string(),
  category: z.enum([
    "sentence",
    "grammar",
    "speaking",
    "writing",
    "hskk",
    "personal_story",
    "conversation",
    "custom"
  ]),
  hskLevel: HskLevelSchema,
  titleVi: z.string(),
  zh: z.string(),
  pinyin: z.string(),
  vi: z.string(),
  notes: z.string(),
  customSlots: z.array(
    z.object({
      slotKey: z.string(),
      filledZh: z.string(),
      filledPinyin: z.string().optional(),
      filledVi: z.string().optional()
    })
  ),
  familiarWords: z.array(z.string()),
  isFavorite: z.boolean(),
  isFallback: z.boolean(),
  archived: z.boolean(),
  previousVersions: z.array(
    z.object({
      savedAt: z.string(),
      zh: z.string(),
      pinyin: z.string(),
      vi: z.string(),
      notes: z.string()
    })
  ),
  createdAt: z.string(),
  updatedAt: z.string()
});

const ContentStateRecordSchema: z.ZodType<ContentStateRecord> = z.object({
  key: z.string(),
  contentType: z.enum(["story", "serial", "video", "world", "what_if", "culture", "playbook"]),
  contentId: z.string(),
  hskLevel: HskLevelSchema,
  consumptionStatus: z.enum(["unread", "reading", "read", "unwatched", "watching", "watched"]),
  practiceStatus: z.enum(["none", "practiced", "comprehension_checked"]),
  bookmarked: z.boolean(),
  wantRevisit: z.boolean(),
  collection: z.string(),
  seenContentRevision: z.number().optional(),
  lastPosition: z.object({
    scrollRatio: z.number().optional(),
    sentenceIndex: z.number().optional(),
    videoSeconds: z.number().optional(),
    chapterNumber: z.number().optional(),
    gradedBand: z.string().optional()
  }),
  updatedAt: z.string()
});

const OfflinePackRecordSchema: z.ZodType<OfflinePackRecord> = z.object({
  packId: z.string(),
  titleVi: z.string(),
  kind: z.enum(["stories", "world", "playbook", "chunks", "grammar"]),
  urls: z.array(z.string()),
  bytes: z.number(),
  downloadedAt: z.string()
});

const GrammarProgressRecordSchema: z.ZodType<GrammarProgressRecord> = z.object({
  grammarId: z.string(),
  hskLevel: HskLevelSchema,
  status: z.enum(["unseen", "studying", "understood", "practiced", "needs_review"]),
  saved: z.boolean(),
  competencies: z.object({
    recognized: z.boolean(),
    understoodMeaning: z.boolean(),
    choseUsageCorrectly: z.boolean(),
    builtOwnSentence: z.boolean(),
    distinguishedSimilar: z.boolean(),
    usedInDialogue: z.boolean()
  }),
  practiceAttempts: z.number(),
  practiceCorrect: z.number(),
  manualOverrideStatus: z.boolean().optional(),
  seenContentRevision: z.number().optional(),
  lastVisitedAt: z.string(),
  updatedAt: z.string()
});

const StudySessionLogSchema: z.ZodType<StudySessionLog> = z.object({
  id: z.number().optional(),
  dateKey: z.string(),
  minutes: z.number(),
  module: z.string(),
  itemsReviewed: z.number(),
  correctCount: z.number(),
  skillDimension: SkillDimensionSchema.optional()
});

export type SpeakingSessionSummary = Omit<SpeakingSessionRecord, "audioBlob">;

const SpeakingSessionSummarySchema: z.ZodType<SpeakingSessionSummary> = z.object({
  id: z.string(),
  taskId: z.string(),
  hskLevel: HskLevelSchema,
  mode: z.enum(["practice", "exam"]),
  transcript: z.string(),
  transcriptSource: z.enum(["web_speech", "manual_input"]),
  durationSeconds: z.number(),
  turns: z.array(
    z.object({
      role: z.enum(["tutor", "learner"]),
      textZh: z.string(),
      feedbackVi: z.string().optional()
    })
  ),
  createdAt: z.string()
});

export const BackupPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  appName: z.literal("HanPath"),
  data: z.object({
    preferences: z.array(UserPreferencesSchema),
    fsrsCards: z.array(FSRSCardStateSchema),
    errors: z.array(ErrorEntrySchema),
    placements: z.array(PlacementResultRecordSchema),
    lessonProgress: z.array(LessonProgressRecordSchema),
    hanziPractice: z.array(HanziPracticeRecordSchema),
    writingSubmissions: z.array(WritingSubmissionRecordSchema),
    readingHistory: z.array(ReadingHistoryRecordSchema),
    examAttempts: z.array(ExamAttemptRecordSchema),
    externalListening: z.array(ExternalListeningRecordSchema),
    customDictionary: z.array(CustomDictionaryRecordSchema),
    notes: z.array(PersonalNoteRecordSchema),
    bookmarks: z.array(BookmarkRecordSchema),
    studyLogs: z.array(StudySessionLogSchema),
    speakingSessions: z.array(SpeakingSessionSummarySchema).optional(),
    userTemplates: z.array(UserTemplateRecordSchema).optional(),
    contentStates: z.array(ContentStateRecordSchema).optional(),
    offlinePacks: z.array(OfflinePackRecordSchema).optional(),
    grammarProgress: z.array(GrammarProgressRecordSchema).optional(),
    personalVocab: z.array(PersonalVocabRecordSchema).optional()
  })
});

export type BackupPayload = z.infer<typeof BackupPayloadSchema>;

function stripAudioFromSpeakingSession(record: SpeakingSessionRecord): SpeakingSessionSummary {
  return {
    id: record.id,
    taskId: record.taskId,
    hskLevel: record.hskLevel,
    mode: record.mode,
    transcript: record.transcript,
    transcriptSource: record.transcriptSource,
    durationSeconds: record.durationSeconds,
    turns: record.turns,
    createdAt: record.createdAt
  };
}

export async function exportBackup(database: HanPathDatabase = db): Promise<BackupPayload> {
  const [
    preferences,
    fsrsCards,
    errors,
    placements,
    lessonProgress,
    hanziPractice,
    writingSubmissions,
    readingHistory,
    examAttempts,
    externalListening,
    customDictionary,
    notes,
    bookmarks,
    studyLogs,
    speakingRaw,
    userTemplates,
    contentStates,
    offlinePacks,
    grammarProgress,
    personalVocab
  ] = await Promise.all([
    database.preferences.toArray(),
    database.fsrsCards.toArray(),
    database.errors.toArray(),
    database.placements.toArray(),
    database.lessonProgress.toArray(),
    database.hanziPractice.toArray(),
    database.writingSubmissions.toArray(),
    database.readingHistory.toArray(),
    database.examAttempts.toArray(),
    database.externalListening.toArray(),
    database.customDictionary.toArray(),
    database.notes.toArray(),
    database.bookmarks.toArray(),
    database.studyLogs.toArray(),
    database.speakingSessions.toArray(),
    database.userTemplates.toArray(),
    database.contentStates.toArray(),
    database.offlinePacks.toArray(),
    database.grammarProgress.toArray(),
    database.personalVocab.toArray()
  ]);

  const speakingSessions = speakingRaw.map(stripAudioFromSpeakingSession);

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    appName: "HanPath",
    data: {
      preferences,
      fsrsCards,
      errors,
      placements,
      lessonProgress,
      hanziPractice,
      writingSubmissions,
      readingHistory,
      examAttempts,
      externalListening,
      customDictionary,
      notes,
      bookmarks,
      studyLogs,
      ...(speakingSessions.length > 0 ? { speakingSessions } : {}),
      ...(userTemplates.length > 0 ? { userTemplates } : {}),
      ...(contentStates.length > 0 ? { contentStates } : {}),
      ...(offlinePacks.length > 0 ? { offlinePacks } : {}),
      ...(grammarProgress.length > 0 ? { grammarProgress } : {}),
      ...(personalVocab.length > 0 ? { personalVocab } : {})
    }
  };
}

const TABLE_LABELS_VI: Record<keyof BackupPayload["data"], string> = {
  preferences: "Cài đặt",
  fsrsCards: "Thẻ ôn tập",
  errors: "Sổ tay lỗi sai",
  placements: "Kiểm tra đầu vào",
  lessonProgress: "Tiến độ bài học",
  hanziPractice: "Luyện viết chữ",
  writingSubmissions: "Bài viết",
  readingHistory: "Lịch sử đọc",
  examAttempts: "Bài thi thử",
  externalListening: "Nghe ngoài ứng dụng",
  customDictionary: "Từ điển riêng",
  notes: "Ghi chú",
  bookmarks: "Đánh dấu",
  studyLogs: "Nhật ký học",
  speakingSessions: "Luyện nói",
  userTemplates: "Câu đã lưu và mẫu câu",
  contentStates: "Trạng thái truyện và nội dung",
  offlinePacks: "Gói ngoại tuyến",
  grammarProgress: "Tiến độ ngữ pháp",
  personalVocab: "Từ của tôi"
};
const UNCHANGED = "Dữ liệu đang có trên máy chưa bị thay đổi.";

/** Thrown when a file cannot be restored. The message is shown to the learner as is. */
export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackupFormatError";
  }
}

/** Reads and checks a backup file before anything is written, with a message the learner can act on. */
export function parseBackup(rawJson: unknown): BackupPayload {
  let input = rawJson;
  if (typeof rawJson === "string") {
    try {
      input = JSON.parse(rawJson) as unknown;
    } catch {
      throw new BackupFormatError(`Không đọc được tệp: nội dung không phải JSON. Hãy chọn tệp .hanpath.json do HanPath xuất. ${UNCHANGED}`);
    }
  }
  const head = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  if (head.appName !== "HanPath" || !head.data || typeof head.data !== "object") {
    throw new BackupFormatError(`Tệp này không phải bản sao lưu HanPath. Hãy chọn tệp .hanpath.json xuất từ mục Sao lưu. ${UNCHANGED}`);
  }
  if (typeof head.schemaVersion === "number" && head.schemaVersion > 1) {
    throw new BackupFormatError(`Tệp được tạo bởi phiên bản HanPath mới hơn bản đang chạy. Hãy tải lại trang để cập nhật rồi khôi phục lại. ${UNCHANGED}`);
  }
  const result = BackupPayloadSchema.safeParse(input);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  const [scope, table, index, ...field] = issue.path;
  if (scope === "data" && typeof table === "string" && table in TABLE_LABELS_VI) {
    const where = typeof index === "number"
      ? `bản ghi ${index + 1}${field.length ? ", trường " + field.join(".") : ""}`
      : "phần dữ liệu không đúng dạng";
    throw new BackupFormatError(`Tệp sao lưu bị hỏng ở mục "${TABLE_LABELS_VI[table as keyof typeof TABLE_LABELS_VI]}" (${where}). Không khôi phục phần nào. ${UNCHANGED}`);
  }
  throw new BackupFormatError(`Tệp sao lưu thiếu hoặc sai thông tin ${issue.path.join(".") || "đầu tệp"}. Không khôi phục phần nào. ${UNCHANGED}`);
}

export async function importBackup(
  rawJson: unknown,
  database: HanPathDatabase = db
): Promise<{ importedRecords: number }> {
  const parsed = parseBackup(rawJson);
  const d = parsed.data;
  const speakingSessions = d.speakingSessions;
  const userTemplates = d.userTemplates;
  const contentStates = d.contentStates;
  const offlinePacks = d.offlinePacks;
  const grammarProgress = d.grammarProgress;
  const personalVocab = d.personalVocab;

  await database.transaction(
    "rw",
    [
      database.syncState,
      database.preferences,
      database.fsrsCards,
      database.errors,
      database.placements,
      database.lessonProgress,
      database.hanziPractice,
      database.writingSubmissions,
      database.readingHistory,
      database.examAttempts,
      database.externalListening,
      database.customDictionary,
      database.notes,
      database.bookmarks,
      database.studyLogs,
      database.speakingSessions,
      database.userTemplates,
      database.contentStates,
      database.offlinePacks,
      database.grammarProgress,
      database.personalVocab
    ],
    async () => {
      await Promise.all([
        // A restored profile must not inherit another account's outbox.
        database.syncState.clear(),
        database.preferences.clear(),
        database.fsrsCards.clear(),
        database.errors.clear(),
        database.placements.clear(),
        database.lessonProgress.clear(),
        database.hanziPractice.clear(),
        database.writingSubmissions.clear(),
        database.readingHistory.clear(),
        database.examAttempts.clear(),
        database.externalListening.clear(),
        database.customDictionary.clear(),
        database.notes.clear(),
        database.bookmarks.clear(),
        database.studyLogs.clear(),
        ...(speakingSessions !== undefined ? [database.speakingSessions.clear()] : []),
        ...(userTemplates !== undefined ? [database.userTemplates.clear()] : []),
        ...(contentStates !== undefined ? [database.contentStates.clear()] : []),
        ...(offlinePacks !== undefined ? [database.offlinePacks.clear()] : []),
        ...(grammarProgress !== undefined ? [database.grammarProgress.clear()] : []),
        ...(personalVocab !== undefined ? [database.personalVocab.clear()] : [])
      ]);

      if (d.preferences.length) await database.preferences.bulkPut(d.preferences);
      if (d.fsrsCards.length) await database.fsrsCards.bulkPut(d.fsrsCards);
      if (d.errors.length) await database.errors.bulkPut(d.errors);
      if (d.placements.length) await database.placements.bulkPut(d.placements);
      if (d.lessonProgress.length) await database.lessonProgress.bulkPut(d.lessonProgress);
      if (d.hanziPractice.length) await database.hanziPractice.bulkPut(d.hanziPractice);
      if (d.writingSubmissions.length) await database.writingSubmissions.bulkPut(d.writingSubmissions);
      if (d.readingHistory.length) await database.readingHistory.bulkPut(d.readingHistory);
      if (d.examAttempts.length) await database.examAttempts.bulkPut(d.examAttempts);
      if (d.externalListening.length) await database.externalListening.bulkPut(d.externalListening);
      if (d.customDictionary.length) await database.customDictionary.bulkPut(d.customDictionary);
      if (d.notes.length) await database.notes.bulkPut(d.notes);
      if (d.bookmarks.length) await database.bookmarks.bulkPut(d.bookmarks);
      if (d.studyLogs.length) await database.studyLogs.bulkPut(d.studyLogs);
      if (speakingSessions?.length) await database.speakingSessions.bulkPut(speakingSessions);
      if (userTemplates?.length) await database.userTemplates.bulkPut(userTemplates);
      if (contentStates?.length) await database.contentStates.bulkPut(contentStates);
      if (offlinePacks?.length) await database.offlinePacks.bulkPut(offlinePacks);
      if (grammarProgress?.length) await database.grammarProgress.bulkPut(grammarProgress);
      if (personalVocab?.length) await database.personalVocab.bulkPut(personalVocab);
    }
  );

  const importedRecords =
    d.preferences.length +
    d.fsrsCards.length +
    d.errors.length +
    d.placements.length +
    d.lessonProgress.length +
    d.hanziPractice.length +
    d.writingSubmissions.length +
    d.readingHistory.length +
    d.examAttempts.length +
    d.externalListening.length +
    d.customDictionary.length +
    d.notes.length +
    d.bookmarks.length +
    d.studyLogs.length +
    (speakingSessions?.length ?? 0) +
    (userTemplates?.length ?? 0) +
    (contentStates?.length ?? 0) +
    (offlinePacks?.length ?? 0) +
    (grammarProgress?.length ?? 0) +
    (personalVocab?.length ?? 0);

  return { importedRecords };
}

/**
 * Xóa toàn bộ dữ liệu học tập trong IndexedDB, bộ nhớ đồng bộ cục bộ và PWA Cache Storage
 * khi người dùng sử dụng trên thiết bị không đáng tin cậy.
 */
export async function clearAllLocalData(database: HanPathDatabase = db): Promise<void> {
  await database.transaction("rw", database.tables, async () => {
    await Promise.all(database.tables.map((t) => t.clear()));
  });

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem("hanpath_sync_pending");
      window.localStorage.removeItem("hanpath_last_sync_at");
      window.localStorage.removeItem("hanpath_sync_version");
    } catch {
      // Bỏ qua nếu môi trường chặn localStorage
    }
    if ("caches" in window) {
      try {
        const names = await window.caches.keys();
        await Promise.all(
          names
            .filter(isHanPathCache)
            .map((name) => window.caches.delete(name))
        );
      } catch {
        // Bỏ qua nếu trình duyệt hạn chế Cache API
      }
    }
  }
}
