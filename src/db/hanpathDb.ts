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
  supportPreset?:
    | "full_bilingual"
    | "hanzi_first"
    | "chinese_immersion"
    | "listening_first"
    | "independent_practice";
  showPinyinDefault?: boolean;
  showViDefault?: boolean;
  favoriteTopics?: string[];
  mutedTopics?: string[];
  readerBgMode?: "paper" | "sepia" | "dark";
  readerLineSpacing?: "compact" | "relaxed" | "spacious";
  themeMode: "light" | "dark" | "system";
  reducedMotion: boolean;
  fontScale: number;
  aiMode: "offline" | "manual_ultra" | "gemini_api";
  supabaseSyncEnabled: boolean;
  supabaseUrl: string;
  /**
   * What the learner studied before HanPath. "hsk2_2010": the HSK 2.0 levels 1-2 lists, so lessons from HSK 3.0
   * level 3 point out the level 1-2 words those lists lacked. Absent: not asked yet.
   */
  priorStudy?: "hsk2_2010" | "none";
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
  studyMode?: "full" | "quick" | "review";
  completedSections?: string[];
  sectionPositions?: Record<string, number>;
  migratedFromLegacyIds?: string[];
  partiallyMigrated?: boolean;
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
  entityType: "vocab" | "hanzi" | "grammar" | "reading" | "topic" | "general" | "story" | "video" | "world" | "what_if" | "playbook" | "chunk";
  entityId: string;
  title: string;
  content: string;
  tags: string[];
  updatedAt: string;
}

export interface BookmarkRecord {
  id: string;
  entityType: "vocab" | "hanzi" | "grammar" | "reading" | "topic" | "confusable" | "story" | "video" | "world" | "what_if" | "playbook" | "chunk";
  entityId: string;
  label: string;
  collection: string;
  createdAt: string;
}

export interface UserTemplateRecord {
  id: string;
  sourceTemplateId: string;
  category:
    | "sentence"
    | "grammar"
    | "speaking"
    | "writing"
    | "hskk"
    | "personal_story"
    | "conversation"
    | "custom";
  hskLevel: HskLevel;
  titleVi: string;
  zh: string;
  pinyin: string;
  vi: string;
  notes: string;
  customSlots: Array<{
    slotKey: string;
    filledZh: string;
    filledPinyin?: string;
    filledVi?: string;
  }>;
  familiarWords: string[];
  isFavorite: boolean;
  isFallback: boolean;
  archived: boolean;
  previousVersions: Array<{
    savedAt: string;
    zh: string;
    pinyin: string;
    vi: string;
    notes: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ContentStateRecord {
  key: string;
  contentType: "story" | "serial" | "video" | "world" | "what_if" | "culture" | "playbook";
  contentId: string;
  hskLevel: HskLevel;
  consumptionStatus: "unread" | "reading" | "read" | "unwatched" | "watching" | "watched";
  practiceStatus: "none" | "practiced" | "comprehension_checked";
  bookmarked: boolean;
  wantRevisit: boolean;
  collection: string;
  seenContentRevision?: number;
  lastPosition: {
    scrollRatio?: number;
    sentenceIndex?: number;
    videoSeconds?: number;
    chapterNumber?: number;
    gradedBand?: string;
  };
  updatedAt: string;
}

export interface OfflinePackRecord {
  packId: string;
  titleVi: string;
  kind: "stories" | "world" | "playbook" | "chunks" | "grammar";
  urls: string[];
  bytes: number;
  downloadedAt: string;
}

export interface GrammarProgressRecord {
  grammarId: string;
  hskLevel: HskLevel;
  status: "unseen" | "studying" | "understood" | "practiced" | "needs_review";
  saved: boolean;
  competencies: {
    recognized: boolean;
    understoodMeaning: boolean;
    choseUsageCorrectly: boolean;
    builtOwnSentence: boolean;
    distinguishedSimilar: boolean;
    usedInDialogue: boolean;
  };
  practiceAttempts: number;
  practiceCorrect: number;
  manualOverrideStatus?: boolean;
  seenContentRevision?: number;
  lastVisitedAt: string;
  updatedAt: string;
}

export interface PersonalVocabRecord {
  entityKey: string; // `${entityType}:${entityId}`
  entityType: "vocab" | "hanzi";
  entityId: string;
  hskLevel: HskLevel;
  isHard: boolean;
  priorityLearn: boolean;
  customMnemonic: string;
  personalNote: string;
  savedExampleIds: string[];
  ownSentences: Array<{
    id: string;
    zh: string;
    pinyin?: string;
    vi?: string;
    createdAt: string;
  }>;
  customTags: string[];
  updatedAt: string;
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
  userTemplates!: Table<UserTemplateRecord, string>;
  contentStates!: Table<ContentStateRecord, string>;
  offlinePacks!: Table<OfflinePackRecord, string>;
  grammarProgress!: Table<GrammarProgressRecord, string>;
  personalVocab!: Table<PersonalVocabRecord, string>;

  // Device-only binding, account-scoped sync cursor and pending operation. Never exported.
  syncState!: Table<{ id: string }, string>;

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
    this.version(2).stores({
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
      studyLogs: "++id, dateKey, module",
      userTemplates: "id, sourceTemplateId, category, hskLevel, isFavorite, isFallback, archived, updatedAt",
      contentStates: "key, contentType, contentId, consumptionStatus, bookmarked, wantRevisit, updatedAt",
      offlinePacks: "packId, kind, downloadedAt"
    });
    this.version(3).stores({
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
      studyLogs: "++id, dateKey, module",
      userTemplates: "id, sourceTemplateId, category, hskLevel, isFavorite, isFallback, archived, updatedAt",
      contentStates: "key, contentType, contentId, consumptionStatus, bookmarked, wantRevisit, updatedAt",
      offlinePacks: "packId, kind, downloadedAt",
      grammarProgress: "grammarId, status, hskLevel, saved, updatedAt"
    });
    this.version(4).stores({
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
      studyLogs: "++id, dateKey, module",
      userTemplates: "id, sourceTemplateId, category, hskLevel, isFavorite, isFallback, archived, updatedAt",
      contentStates: "key, contentType, contentId, consumptionStatus, bookmarked, wantRevisit, updatedAt",
      offlinePacks: "packId, kind, downloadedAt",
      grammarProgress: "grammarId, status, hskLevel, saved, updatedAt",
      personalVocab: "entityKey, entityType, entityId, hskLevel, isHard, priorityLearn, updatedAt"
    });
    this.version(5).stores({syncState: 'id'});
  }
}

export const db = new HanPathDatabase();

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: "primary",
  targetLevel: 6,
  currentEstimatedLevel: 1,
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
