import Dexie, { type Table } from "dexie";
import type { ErrorEntry, FSRSCardState, HskLevel, SkillDimension } from "@domain/schemas";

export interface UserPreferences {
  id: "primary";
  targetLevel: HskLevel;
  currentEstimatedLevel: HskLevel;
  dailyMinutes: number;
  targetMonths: number;
  includeListening: boolean;
  scriptVariant: "simplified" | "traditional";
  chineseTextMode?: "hanzi_only" | "hanzi_pinyin" | "hanzi_vi" | "full";
  themeMode: "light" | "dark" | "system";
  reducedMotion: boolean;
  fontScale: number;
  aiMode: "offline" | "manual_ultra" | "gemini_api";
  supabaseSyncEnabled: boolean;
  supabaseUrl: string;
  updatedAt: string;
}

export interface PlacementResultRecord {
  id: string;
  takenAt: string;
  estimatedLevel: HskLevel;
  skipGrantedToLevel: HskLevel;
  skillScores: Record<string, number>;
  foundationalGaps: Array<{
    level: HskLevel;
    area: string;
    descriptionVi: string;
    recommendedIds: string[];
  }>;
  totalQuestions: number;
  correctCount: number;
}

export interface LessonProgressRecord {
  lessonId: string;
  hskLevel: HskLevel;
  currentStep: number;
  completedSteps: number[];
  completedAt: string | null;
  lastStudiedAt: string;
  score: number;
}

export interface HanziPracticeRecord {
  id?: number;
  char: string;
  mode: "animation" | "trace" | "faded" | "step" | "blind";
  mistakes: number;
  strokeCount: number;
  completed: boolean;
  practicedAt: string;
}

export interface WritingSubmissionRecord {
  id: string;
  taskId: string;
  hskLevel: HskLevel;
  mode: "practice" | "exam";
  draftText: string;
  submittedText: string;
  correctedText: string;
  charCount: number;
  durationSeconds: number;
  diagnostics: Array<{
    category: string;
    original: string;
    minimalFix: string;
    explanationVi: string;
    naturalAlternative: string;
  }>;
  aiFeedbackSource: "local_rule_engine" | "gemini_ultra_manual" | "gemini_api_estimate";
  createdAt: string;
  updatedAt: string;
}

export interface SpeakingSessionRecord {
  id: string;
  taskId: string;
  hskLevel: HskLevel;
  mode: "practice" | "exam";
  transcript: string;
  transcriptSource: "web_speech" | "manual_input";
  audioBlob?: Blob;
  durationSeconds: number;
  turns: Array<{ role: "tutor" | "learner"; textZh: string; feedbackVi?: string }>;
  createdAt: string;
}

export interface ReadingHistoryRecord {
  passageId: string;
  hskLevel: HskLevel;
  completed: boolean;
  cpm: number;
  quizScore: number;
  quizTotal: number;
  highlights: Array<{ sentenceIndex: number; text: string; note?: string }>;
  customSegments?: Record<number, string[]>;
  lastReadAt: string;
}

export interface ExamAttemptRecord {
  id: string;
  examId: string;
  examVersion: string;
  hskLevel: HskLevel;
  mode: "computer" | "paper_sim";
  scores: {
    listening: number;
    reading: number;
    writing: number;
    total: number;
  };
  passedReference: boolean;
  durationSeconds: number;
  wrongQuestionIds: string[];
  takenAt: string;
}

export interface ExternalListeningRecord {
  id: string;
  sourceLabel: string;
  hskLevel: HskLevel;
  minutes: number;
  comprehensionEstimatePct: number;
  notes: string;
  recordedAt: string;
}

export interface CustomDictionaryRecord {
  id: string;
  simplified: string;
  traditional: string;
  pinyin: string;
  viMeaning: string;
  notes: string;
  createdAt: string;
}

export interface PersonalNoteRecord {
  id: string;
  entityType: "vocab" | "hanzi" | "grammar" | "reading" | "topic" | "general";
  entityId: string;
  title: string;
  content: string;
  tags: string[];
  updatedAt: string;
}

export interface BookmarkRecord {
  id: string;
  entityType: "vocab" | "hanzi" | "grammar" | "reading" | "topic" | "confusable";
  entityId: string;
  label: string;
  collection: string;
  createdAt: string;
}

export interface StudySessionLog {
  id?: number;
  dateKey: string; // YYYY-MM-DD
  minutes: number;
  module: string;
  itemsReviewed: number;
  correctCount: number;
  skillDimension?: SkillDimension;
}

export class HanPathDatabase extends Dexie {
  preferences!: Table<UserPreferences, string>;
  fsrsCards!: Table<FSRSCardState, string>;
  errors!: Table<ErrorEntry, string>;
  placements!: Table<PlacementResultRecord, string>;
  lessonProgress!: Table<LessonProgressRecord, string>;
  hanziPractice!: Table<HanziPracticeRecord, number>;
  writingSubmissions!: Table<WritingSubmissionRecord, string>;
  speakingSessions!: Table<SpeakingSessionRecord, string>;
  readingHistory!: Table<ReadingHistoryRecord, string>;
  examAttempts!: Table<ExamAttemptRecord, string>;
  externalListening!: Table<ExternalListeningRecord, string>;
  customDictionary!: Table<CustomDictionaryRecord, string>;
  notes!: Table<PersonalNoteRecord, string>;
  bookmarks!: Table<BookmarkRecord, string>;
  studyLogs!: Table<StudySessionLog, number>;

  constructor(name = "hanpath_db") {
    super(name);
    this.version(1).stores({
      preferences: "id",
      fsrsCards: "key, entityType, entityId, dimension, hskLevel, state, dueAt",
      errors: "id, module, category, hskLevel, status, nextReviewAt, detectedAt",
      placements: "id, takenAt",
      lessonProgress: "lessonId, hskLevel, completedAt",
      hanziPractice: "++id, char, mode, practicedAt",
      writingSubmissions: "id, taskId, hskLevel, createdAt",
      speakingSessions: "id, taskId, hskLevel, createdAt",
      readingHistory: "passageId, hskLevel, lastReadAt",
      examAttempts: "id, examId, hskLevel, takenAt",
      externalListening: "id, hskLevel, recordedAt",
      customDictionary: "id, simplified, pinyin",
      notes: "id, entityType, entityId, updatedAt",
      bookmarks: "id, entityType, entityId, collection",
      studyLogs: "++id, dateKey, module"
    });
  }
}

export const db = new HanPathDatabase();

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: "primary",
  targetLevel: 6,
  currentEstimatedLevel: 2,
  dailyMinutes: 45,
  targetMonths: 20,
  includeListening: true,
  scriptVariant: "simplified",
  chineseTextMode: "full",
  themeMode: "light",
  reducedMotion: false,
  fontScale: 1,
  aiMode: "offline",
  supabaseSyncEnabled: false,
  supabaseUrl: "",
  updatedAt: new Date().toISOString()
};

export async function getOrInitPreferences(): Promise<UserPreferences> {
  const existing = await db.preferences.get("primary");
  if (existing) return existing;
  await db.preferences.put(DEFAULT_PREFERENCES);
  return DEFAULT_PREFERENCES;
}
