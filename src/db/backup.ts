import { z } from "zod";
import {
  db,
  type BookmarkRecord,
  type CustomDictionaryRecord,
  type ExamAttemptRecord,
  type ExternalListeningRecord,
  type HanPathDatabase,
  type HanziPracticeRecord,
  type LessonProgressRecord,
  type PersonalNoteRecord,
  type PlacementResultRecord,
  type ReadingHistoryRecord,
  type StudySessionLog,
  type UserPreferences,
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
  themeMode: z.enum(["light", "dark", "system"]),
  reducedMotion: z.boolean(),
  fontScale: z.number(),
  aiMode: z.enum(["offline", "manual_ultra", "gemini_api"]),
  supabaseSyncEnabled: z.boolean(),
  supabaseUrl: z.string(),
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
  score: z.number()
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
  entityType: z.enum(["vocab", "hanzi", "grammar", "reading", "topic", "general"]),
  entityId: z.string(),
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()),
  updatedAt: z.string()
});

const BookmarkRecordSchema: z.ZodType<BookmarkRecord> = z.object({
  id: z.string(),
  entityType: z.enum(["vocab", "hanzi", "grammar", "reading", "topic", "confusable"]),
  entityId: z.string(),
  label: z.string(),
  collection: z.string(),
  createdAt: z.string()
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
    studyLogs: z.array(StudySessionLogSchema)
  })
});

export type BackupPayload = z.infer<typeof BackupPayloadSchema>;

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
    studyLogs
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
    database.studyLogs.toArray()
  ]);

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
      studyLogs
    }
  };
}

export async function importBackup(
  rawJson: unknown,
  database: HanPathDatabase = db
): Promise<{ importedRecords: number }> {
  const parsed = BackupPayloadSchema.parse(rawJson);
  const d = parsed.data;

  await database.transaction(
    "rw",
    [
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
      database.studyLogs
    ],
    async () => {
      await Promise.all([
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
        database.studyLogs.clear()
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
    d.studyLogs.length;

  return { importedRecords };
}
