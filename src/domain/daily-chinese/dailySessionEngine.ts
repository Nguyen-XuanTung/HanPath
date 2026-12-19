import {
  computeAdaptiveQueueBudget,
  extractTonePattern,
  type DailyQueueBudget
} from "@domain/fsrs/fsrsEngine";
import type {
  ErrorEntry,
  FSRSCardState,
  GrammarPoint,
  HanziEntry,
  HskLevel,
  IllustratedConversation,
  Lesson,
  ReadingPassage,
  SpeakingTask,
  TopicEntry,
  VocabEntry,
  WritingTask
} from "@domain/schemas";

export interface ScaffoldPolicy {
  pinyinOpacityMode: "full" | "new_only" | "hidden_on_demand";
  showPinyinByDefault: boolean;
  showViHintsByDefault: boolean;
  levelMasteryRatio: number;
  stageLabelVi: string;
}

export type DailyChineseStepId =
  | "review"
  | "vocab"
  | "hanzi"
  | "grammar"
  | "dialogue"
  | "reading"
  | "writing"
  | "speaking"
  | "exit_check";

export interface DailyChineseStepMeta {
  id: DailyChineseStepId;
  order: number;
  titleVi: string;
}

export const DAILY_DURATION_PRESETS = [5, 10, 15, 30, 60, 90] as const;

export const DAILY_CHINESE_STEPS: DailyChineseStepMeta[] = [
  { id: "review", order: 1, titleVi: "Ôn kiến thức cũ" },
  { id: "vocab", order: 2, titleVi: "Từ vựng mới" },
  { id: "hanzi", order: 3, titleVi: "Chữ Hán" },
  { id: "grammar", order: 4, titleVi: "Ngữ pháp" },
  { id: "dialogue", order: 5, titleVi: "Hội thoại" },
  { id: "reading", order: 6, titleVi: "Bài đọc" },
  { id: "writing", order: 7, titleVi: "Luyện viết" },
  { id: "speaking", order: 8, titleVi: "Luyện nói" },
  { id: "exit_check", order: 9, titleVi: "Kiểm tra cuối buổi" }
];

export function getDailyStepsForDuration(minutes: number): DailyChineseStepMeta[] {
  if (minutes <= 5) {
    return DAILY_CHINESE_STEPS.filter((s) =>
      s.id === "review" || s.id === "vocab" || s.id === "exit_check"
    );
  }
  if (minutes <= 10) {
    return DAILY_CHINESE_STEPS.filter((s) =>
      s.id === "review" || s.id === "vocab" || s.id === "grammar" || s.id === "exit_check"
    );
  }
  if (minutes <= 15) {
    return DAILY_CHINESE_STEPS.filter((s) =>
      s.id === "review" ||
      s.id === "vocab" ||
      s.id === "hanzi" ||
      s.id === "grammar" ||
      s.id === "exit_check"
    );
  }
  return DAILY_CHINESE_STEPS;
}

export interface DailyExitQuestion {
  id: string;
  kind: "meaning" | "tone" | "context_transfer";
  promptVi: string;
  stimulusZh: string;
  options: string[];
  correctAnswer: string;
  explanationVi: string;
  targetVocabId: string;
}

/** The character fields a daily session shows; the slim character files provide them. */
export type DailyHanzi = Pick<HanziEntry, "char" | "pinyin" | "radical" | "strokeCount" | "viMeaning" | "recognitionLevel">;

export interface DailyChinesePlan {
  dateKey: string;
  sessionMinutes: number;
  activeSteps: DailyChineseStepMeta[];
  hskLevel: HskLevel;
  includeListening: boolean;
  /** Absent when the session follows the learner's lesson instead of a day theme. */
  themeTopic?: TopicEntry;
  budget: DailyQueueBudget;
  scaffold: ScaffoldPolicy;
  dueCards: FSRSCardState[];
  dueVocabs: VocabEntry[];
  openErrors: ErrorEntry[];
  targetVocabs: VocabEntry[];
  targetHanzi: DailyHanzi[];
  targetGrammar?: GrammarPoint;
  dialogueItem?: IllustratedConversation | Lesson;
  dialogueKind: "visual_conversation" | "lesson";
  readingItem?: ReadingPassage;
  writingItem?: WritingTask;
  speakingItem?: SpeakingTask;
  exitQuestions: DailyExitQuestion[];
  sharedTargetWords: string[];
}

function hashDateKey(dateKey: string): number {
  let h = 0;
  for (let i = 0; i < dateKey.length; i++) {
    h = (h * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function computeScaffoldPolicy(
  hskLevel: HskLevel,
  fsrsCards: FSRSCardState[]
): ScaffoldPolicy {
  const levelCards = fsrsCards.filter((c) => c.hskLevel <= hskLevel);
  const stableCards = levelCards.filter((c) => c.reps >= 2 && c.stability >= 7);
  const ratio =
    levelCards.length > 0 ? Number((stableCards.length / levelCards.length).toFixed(2)) : 0;

  if (hskLevel >= 5 || (hskLevel >= 3 && ratio >= 0.72)) {
    return {
      pinyinOpacityMode: "hidden_on_demand",
      showPinyinByDefault: false,
      showViHintsByDefault: false,
      levelMasteryRatio: ratio,
      stageLabelVi: "Giảm tối đa gợi ý: ẩn mặc định Pinyin và nghĩa Việt để đọc hiểu trực tiếp"
    };
  }

  if (hskLevel >= 3 || ratio >= 0.4) {
    return {
      pinyinOpacityMode: "new_only",
      showPinyinByDefault: false,
      showViHintsByDefault: true,
      levelMasteryRatio: ratio,
      stageLabelVi: "Giảm dần gợi ý: chỉ hiện Pinyin ở từ mới hoặc từ còn yếu"
    };
  }

  return {
    pinyinOpacityMode: "full",
    showPinyinByDefault: true,
    showViHintsByDefault: true,
    levelMasteryRatio: ratio,
    stageLabelVi: "Hỗ trợ đầy đủ Pinyin và nghĩa tiếng Việt cho giai đoạn nền tảng"
  };
}

export function buildDailyChineseSession(params: {
  dateKey: string;
  currentLevel: HskLevel;
  dailyMinutes: number;
  includeListening: boolean;
  fsrsCards: FSRSCardState[];
  errors: ErrorEntry[];
  /** The lesson the learner is on: its next words (in order) and its grammar point. */
  focus?: { vocabIds: string[]; grammarIds?: string[] };
  datasets: {
    topics: TopicEntry[];
    vocabs: VocabEntry[];
    hanzis: DailyHanzi[];
    grammars: GrammarPoint[];
    lessons: Lesson[];
    conversations: IllustratedConversation[];
    readings: ReadingPassage[];
    writings: WritingTask[];
    speakings: SpeakingTask[];
  };
}): DailyChinesePlan {
  const { dateKey, currentLevel, dailyMinutes, includeListening, fsrsCards, errors, datasets, focus } = params;
  const seed = hashDateKey(dateKey) + currentLevel * 17;
  const nowIso = `${dateKey}T12:00:00.000Z`;

  const dueLimit =
    dailyMinutes <= 5
      ? 5
      : dailyMinutes <= 10
        ? 8
        : dailyMinutes <= 15
          ? 10
          : dailyMinutes <= 30
            ? 12
            : dailyMinutes <= 60
              ? 16
              : 20;
  const openErrors = errors.filter((e) => e.status !== "resolved");
  const dueCards = fsrsCards
    .filter((c) => c.dueAt <= nowIso)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .slice(0, dueLimit);

  const errorRate = fsrsCards.length
    ? Math.min(1, openErrors.length / Math.max(10, fsrsCards.length))
    : 0;
  const budget = computeAdaptiveQueueBudget({
    allCards: fsrsCards,
    dailyMinutes,
    recentErrorRate: errorRate,
    nowIso
  });

  const scaffold = computeScaffoldPolicy(currentLevel, fsrsCards);

  const levelTopics = datasets.topics.filter((t) =>
    t.levels.some((lv) => lv.hskLevel === currentLevel)
  );
  const topicPool = levelTopics.length > 0 ? levelTopics : datasets.topics;
  const themeTopic = focus ? undefined : topicPool[seed % Math.max(1, topicPool.length)];
  const topicLevelBlock = themeTopic?.levels.find((lv) => lv.hskLevel === currentLevel) ?? themeTopic?.levels[0];

  const vocabById = new Map(datasets.vocabs.map((v) => [v.id, v]));
  const dueVocabs = Array.from(
    new Map(
      dueCards
        .filter((c) => c.entityType === "vocab")
        .map((c) => vocabById.get(c.entityId))
        .filter((v): v is VocabEntry => Boolean(v))
        .map((v) => [v.id, v])
    ).values()
  );

  // Số từ mới co giãn theo quỹ thời gian phiên học và giảm mạnh khi tồn đọng cao
  const timeCap =
    dailyMinutes <= 5
      ? 2
      : dailyMinutes <= 15
        ? 3
        : dailyMinutes <= 45
          ? 4
          : dailyMinutes <= 60
            ? 5
            : 6;
  const targetNewCount = budget.throttledByBacklog
    ? Math.min(2, Math.max(1, budget.recommendedNewItems))
    : timeCap;
  const activeSteps = getDailyStepsForDuration(dailyMinutes);

  const levelVocabs = datasets.vocabs.filter((v) => v.hskLevel === currentLevel);
  const topicVocabs = (topicLevelBlock?.vocabIds ?? [])
    .map((id) => vocabById.get(id))
    .filter((v): v is VocabEntry => Boolean(v));
  const focusVocabs = (focus?.vocabIds ?? [])
    .map((id) => vocabById.get(id))
    .filter((v): v is VocabEntry => Boolean(v));
  const candidateVocabs = focusVocabs.length ? focusVocabs : topicVocabs.length >= 3 ? topicVocabs : levelVocabs;
  const targetVocabs: VocabEntry[] = [];
  const usedVids = new Set<string>();
  for (let i = 0; i < candidateVocabs.length && targetVocabs.length < targetNewCount; i++) {
    // The lesson's words keep lesson order; without a lesson the day picks from the theme.
    const v = candidateVocabs[focusVocabs.length ? i : (seed + i) % candidateVocabs.length]!;
    if (!usedVids.has(v.id)) {
      usedVids.add(v.id);
      targetVocabs.push(v);
    }
  }
  while (!focusVocabs.length && targetVocabs.length < targetNewCount && levelVocabs.length > 0) {
    const v = levelVocabs[(seed + targetVocabs.length * 7) % levelVocabs.length]!;
    if (!usedVids.has(v.id)) {
      usedVids.add(v.id);
      targetVocabs.push(v);
    } else {
      break;
    }
  }

  const hanziByChar = new Map(datasets.hanzis.map((h) => [h.char, h]));
  const targetHanzi: DailyHanzi[] = [];
  const seenChars = new Set<string>();
  for (const v of targetVocabs) {
    for (const ch of v.componentChars) {
      const hz = hanziByChar.get(ch);
      if (hz && !seenChars.has(ch)) {
        seenChars.add(ch);
        targetHanzi.push(hz);
        if (targetHanzi.length >= 6) break;
      }
    }
    if (targetHanzi.length >= 6) break;
  }

  const levelGrammars = datasets.grammars.filter((g) => g.hskLevel === currentLevel);
  const topicGrammarId = topicLevelBlock?.grammarIds[0];
  const targetGrammar =
    (focus?.grammarIds ?? []).map((id) => datasets.grammars.find((g) => g.id === id)).find(Boolean) ??
    datasets.grammars.find((g) => g.id === topicGrammarId) ??
    levelGrammars[seed % Math.max(1, levelGrammars.length)] ??
    datasets.grammars[0];

  const sharedWords = targetVocabs.map((v) => v.simplified);
  const levelConvs = datasets.conversations.filter((c) => c.hskLevel === currentLevel);
  const matchedConv =
    levelConvs.find((c) => c.keyVocab.some((kv) => sharedWords.includes(kv.word))) ??
    levelConvs[seed % Math.max(1, levelConvs.length)];
  const levelLessons = datasets.lessons.filter((l) => l.hskLevel === currentLevel);
  const fallbackLesson = levelLessons[seed % Math.max(1, levelLessons.length)] ?? datasets.lessons[0];
  const dialogueItem = matchedConv ?? fallbackLesson;
  const dialogueKind = matchedConv ? "visual_conversation" : "lesson";

  const levelReadings = datasets.readings.filter((r) => r.hskLevel === currentLevel);
  const topicReadingId = topicLevelBlock?.readingIds[0];
  const readingItem =
    datasets.readings.find((r) => r.id === topicReadingId) ??
    levelReadings.find((r) => r.keyVocabIds.some((id) => usedVids.has(id))) ??
    levelReadings[seed % Math.max(1, levelReadings.length)] ??
    datasets.readings[0];

  const levelWritings = datasets.writings.filter((w) => w.hskLevel === currentLevel);
  const baseWriting =
    levelWritings.find((w) => w.topicId === themeTopic?.id) ??
    levelWritings[seed % Math.max(1, levelWritings.length)] ??
    datasets.writings[0];
  const writingItem: WritingTask | undefined = baseWriting && {
    ...baseWriting,
    targetWords: sharedWords.slice(0, 3).length > 0 ? sharedWords.slice(0, 3) : baseWriting.targetWords
  };

  const levelSpeakings = datasets.speakings.filter((s) => s.hskLevel === currentLevel);
  const speakingItem =
    levelSpeakings.find((s) => s.topicId === themeTopic?.id) ??
    levelSpeakings[seed % Math.max(1, levelSpeakings.length)] ??
    datasets.speakings[0];

  // 3 câu kiểm tra cuối buổi gắn trực tiếp với targetVocabs
  const exitQuestions: DailyExitQuestion[] = [];
  const v0 = targetVocabs[0] ?? levelVocabs[0]!;
  const v1 = targetVocabs[1] ?? levelVocabs[1] ?? v0;
  const v2 = targetVocabs[2] ?? levelVocabs[2] ?? v0;

  const distractors0 = levelVocabs
    .filter((v) => v.id !== v0.id)
    .slice(0, 3)
    .map((v) => v.viMeaning.split(";")[0]?.trim() || v.viMeaning);
  const ans0 = v0.viMeaning.split(";")[0]?.trim() || v0.viMeaning;
  exitQuestions.push({
    id: `exit-${dateKey}-1`,
    kind: "meaning",
    promptVi: `Chọn nghĩa tiếng Việt đúng của từ chủ đề hôm nay "${v0.simplified}":`,
    stimulusZh: v0.simplified,
    options: Array.from(new Set([ans0, ...distractors0])).sort(),
    correctAnswer: ans0,
    explanationVi: `${v0.simplified} (${v0.pinyinDisplay}): ${v0.viMeaning}.`,
    targetVocabId: v0.id
  });

  const correctTone = `Thanh ${extractTonePattern(v1.pinyinDisplay)}`;
  const toneOpts = Array.from(
    new Set([correctTone, "Thanh 1-1", "Thanh 2-4", "Thanh 3-2", "Thanh 4-1"])
  ).slice(0, 4);
  exitQuestions.push({
    id: `exit-${dateKey}-2`,
    kind: "tone",
    promptVi: `Từ "${v1.simplified}" (${v1.pinyinPlain}) mang mẫu thanh điệu nào?`,
    stimulusZh: v1.simplified,
    options: toneOpts.sort(),
    correctAnswer: correctTone,
    explanationVi: `Âm đọc chuẩn của ${v1.simplified} là ${v1.pinyinDisplay} (${correctTone}).`,
    targetVocabId: v1.id
  });

  const exZh = v2.basicExample?.zh ?? `今天大家都在讨论${v2.simplified}。`;
  const masked = exZh.includes(v2.simplified) ? exZh.replace(v2.simplified, "（   ）") : `${exZh}（   ）`;
  const ctxDistractors = levelVocabs
    .filter((v) => v.id !== v2.id)
    .slice(0, 3)
    .map((v) => v.simplified);
  exitQuestions.push({
    id: `exit-${dateKey}-3`,
    kind: "context_transfer",
    promptVi: "Chọn từ thích hợp điền vào câu ngữ cảnh sau:",
    stimulusZh: masked,
    options: Array.from(new Set([v2.simplified, ...ctxDistractors])).sort(),
    correctAnswer: v2.simplified,
    explanationVi: `Câu hoàn chỉnh: ${exZh} (${v2.basicExample?.vi ?? v2.viMeaning}).`,
    targetVocabId: v2.id
  });

  const finalExitQuestions = dailyMinutes <= 10 ? exitQuestions.slice(0, 2) : exitQuestions;

  return {
    dateKey,
    sessionMinutes: dailyMinutes,
    activeSteps,
    hskLevel: currentLevel,
    includeListening,
    themeTopic,
    budget,
    scaffold,
    dueCards,
    dueVocabs,
    openErrors,
    targetVocabs,
    targetHanzi,
    targetGrammar,
    dialogueItem,
    dialogueKind,
    readingItem,
    writingItem,
    speakingItem,
    exitQuestions: finalExitQuestions,
    sharedTargetWords: sharedWords
  };
}
