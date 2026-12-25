import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, GitBranch, Sparkles } from "lucide-react";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import {
  buildDailyChineseSession,
  DAILY_CHINESE_STEPS,
  DAILY_DURATION_PRESETS,
  type DailyChinesePlan
} from "@domain/daily-chinese/dailySessionEngine";
import { loadVocabForIds, loadVocabForLevels } from "@infra/data/vocabLoader";
import { loadHanziSlim } from "@infra/data/learnData";
import { evaluateEntityMastery, scheduleFSRSReview } from "@domain/fsrs/fsrsEngine";
import { scheduleLearnedWords } from "@domain/fsrs/learnedWords";
import { findFocusLesson, type FocusLesson } from "@ui/components/learn/focusLesson";
import { ReadAloud } from "@ui/components/learn/ReadAloud";
import { GrammarFocus, useLessonGrammar } from "@ui/components/learn/GrammarFocus";
import { Reflexes } from "@ui/components/learn/Reflexes";
import { lessonDialogueLines, lessonReadingLines } from "@ui/components/learn/practiceSets";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type {
  ErrorEntry,
  FSRSCardState,
  GrammarPoint,
  HanziEntry,
  HskLevel,
  VocabEntry,
  IllustratedConversation,
  Lesson,
  ReadingPassage,
  SpeakingTask,
  TopicEntry,
  WritingTask
} from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { HanziStrokePad } from "@ui/components/HanziStrokePad";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { AudioButton, Badge, Button, Card, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

const DAILY_PROGRESS_STORAGE_KEY = "hanpath_daily_progress_v1";

interface StoredDailyProgress {
  dateKey: string;
  durationMins: number;
  stepIdx: number;
  stepTitleVi: string;
  totalSteps: number;
  writingDraft: string;
  speakingDraft: string;
  exitAnswers: Record<string, string>;
  finished: boolean;
}

type DailyDatasets = Parameters<typeof buildDailyChineseSession>[0]["datasets"];

/** Lesson words, words due for review and their characters: a few hundred KB. */
async function lessonDatasets(focus: FocusLesson, cards: FSRSCardState[], level: HskLevel): Promise<DailyDatasets> {
  const now = new Date().toISOString();
  const due = cards.filter((c) => c.entityType === "vocab" && c.dueAt <= now).sort((a, b) => a.dueAt.localeCompare(b.dueAt)).map((c) => c.entityId);
  const vocabs: VocabEntry[] = await loadVocabForIds([...new Set([...focus.lesson.newVocabIds, ...due.slice(0, 40)])], level);
  const byId = new Map(vocabs.map((v) => [v.id, v]));
  const chars = [...new Set(focus.newIds.flatMap((id) => byId.get(id)?.componentChars ?? []))];
  const slim = chars.length ? await loadHanziSlim(chars).catch(() => new Map()) : new Map();
  const hanzis = [...slim.values()].filter((h) => h.r && h.n).map((h) => ({
    char: h.c, pinyin: h.py.split(", "), radical: h.r, strokeCount: h.n as number, viMeaning: h.vi || h.c, recognitionLevel: level
  }));
  return { topics: [], vocabs, hanzis, grammars: [], lessons: [], conversations: [], readings: [], writings: [], speakings: [] };
}

/** Without any lesson: the original day-theme session from the catalogue files. */
async function themeDatasets(cards: FSRSCardState[], level: HskLevel): Promise<DailyDatasets> {
  const neededLevels = new Set<HskLevel>([level]);
  for (const c of cards) if (c.hskLevel >= 1 && c.hskLevel <= 6) neededLevels.add(c.hskLevel);
  const [vocabs, topics, hanzis, grammars, lessons, conversations, readings, writings, speakings] = await Promise.all([
    loadVocabForLevels(Array.from(neededLevels)),
    fetch("/data/topics.json").then((r) => r.json() as Promise<TopicEntry[]>),
    fetch("/data/hanzi/hsk-all.json").then((r) => r.json() as Promise<HanziEntry[]>),
    fetch("/data/grammar/hsk1-6.json").then((r) => r.json() as Promise<GrammarPoint[]>),
    fetch("/data/lessons.json").then((r) => r.json() as Promise<Lesson[]>),
    fetch("/data/visual/conversations.json").then((r) => (r.ok ? (r.json() as Promise<IllustratedConversation[]>) : [])).catch(() => [] as IllustratedConversation[]),
    fetch("/data/readings.json").then((r) => r.json() as Promise<ReadingPassage[]>),
    fetch("/data/writings.json").then((r) => r.json() as Promise<WritingTask[]>),
    fetch("/data/speakings.json").then((r) => r.json() as Promise<SpeakingTask[]>)
  ]);
  return { topics, vocabs, hanzis, grammars, lessons, conversations, readings, writings, speakings };
}

/** Grammar step of a lesson-based session: the lesson's own handbook point. */
function LessonGrammarStep({ focus }: { focus: FocusLesson }) {
  const g = useLessonGrammar(focus.lesson, focus.overlay);
  if (g === undefined) return <p className="text-sm text-[var(--text-secondary)]">Đang mở ngữ pháp của bài…</p>;
  if (!g) return <p className="text-sm">Bài này chưa có mục ngữ pháp trong cẩm nang. <Link className="underline" to={"/lessons/" + focus.lesson.id}>Mở bài học</Link></p>;
  return <GrammarFocus g={g} level={focus.lesson.level as HskLevel} overlay={focus.overlay} from={"/study-plan?mode=daily"} />;
}

export const DailyChineseSession: React.FC = () => {
  const { prefs } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();
  const dateKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const initialDuration = useMemo(() => {
    const paramMins = Number(searchParams.get("mins"));
    if (Number.isFinite(paramMins) && paramMins >= 5 && paramMins <= 180) {
      return paramMins;
    }
    try {
      const raw = window.localStorage.getItem(DAILY_PROGRESS_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<StoredDailyProgress>;
        if (saved.dateKey === dateKey && typeof saved.durationMins === "number") {
          return saved.durationMins;
        }
      }
    } catch {
      // Bỏ qua nếu môi trường chặn localStorage
    }
    return prefs.dailyMinutes;
  }, [dateKey, prefs.dailyMinutes, searchParams]);

  const [sessionMins, setSessionMins] = useState<number>(initialDuration);
  const [forceAllSteps, setForceAllSteps] = useState(false);
  const [plan, setPlan] = useState<DailyChinesePlan | null>(null);
  const [focus, setFocus] = useState<FocusLesson | null>(null);
  const [cardsMap, setCardsMap] = useState<Map<string, FSRSCardState[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);
  const [showPinyinOverride, setShowPinyinOverride] = useState<boolean | null>(null);
  const [showViOverride, setShowViOverride] = useState<boolean | null>(null);
  const [writingDraft, setWritingDraft] = useState("");
  const [writingEval, setWritingEval] = useState<ReturnType<typeof evaluateChineseWriting> | null>(null);
  const [speakingDraft, setSpeakingDraft] = useState("");
  const [speakingSaved, setSpeakingSaved] = useState(false);
  const [exitAnswers, setExitAnswers] = useState<Record<string, string>>({});
  const [sessionFinished, setSessionFinished] = useState(false);
  const [resumedNotice, setResumedNotice] = useState(false);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);

  useEffect(() => {
    const paramMins = Number(searchParams.get("mins"));
    if (Number.isFinite(paramMins) && paramMins >= 5 && paramMins <= 180) {
      setSessionMins(paramMins);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      db.fsrsCards.toArray(),
      db.errors.toArray(),
      findFocusLesson(db, prefs.currentEstimatedLevel).catch(() => null)
    ]).then(async ([cards, errors, lessonFocus]) => {
      // With a lesson in progress the session uses that lesson only: its words, the words
      // due for review, and their characters. No day theme, no large catalogue files.
      const datasets = lessonFocus ? await lessonDatasets(lessonFocus, cards, prefs.currentEstimatedLevel) : await themeDatasets(cards, prefs.currentEstimatedLevel);
      if (!active) return;
      setFocus(lessonFocus);
      const grouped = new Map<string, FSRSCardState[]>();
      for (const c of cards) {
        const arr = grouped.get(c.entityId) ?? [];
        arr.push(c);
        grouped.set(c.entityId, arr);
      }
      setCardsMap(grouped);

      const built = buildDailyChineseSession({
        dateKey,
        currentLevel: prefs.currentEstimatedLevel,
        dailyMinutes: sessionMins,
        includeListening: prefs.includeListening,
        fsrsCards: cards,
        errors,
        focus: lessonFocus ? { vocabIds: lessonFocus.newIds } : undefined,
        datasets
      });
      setPlan(built);
      restoreProgress(built);
      setLoading(false);
    });
    function restoreProgress(built: DailyChinesePlan) {
      try {
        const raw = window.localStorage.getItem(DAILY_PROGRESS_STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<StoredDailyProgress>;
          if (saved.dateKey === dateKey) {
            const maxIdx = Math.max(0, built.activeSteps.length - 1);
            if (typeof saved.stepIdx === "number" && saved.stepIdx > 0) {
              setStepIdx(Math.min(maxIdx, saved.stepIdx));
              setResumedNotice(true);
            } else {
              setStepIdx(0);
            }
            if (typeof saved.writingDraft === "string") setWritingDraft(saved.writingDraft);
            if (typeof saved.speakingDraft === "string") setSpeakingDraft(saved.speakingDraft);
            if (saved.exitAnswers && typeof saved.exitAnswers === "object") {
              setExitAnswers(saved.exitAnswers);
            }
            setSessionFinished(Boolean(saved.finished));
          }
        }
      } catch {
        // Bỏ qua nếu môi trường chặn localStorage
      }
    }
    return () => {
      active = false;
    };
  }, [dateKey, prefs.currentEstimatedLevel, prefs.includeListening, sessionMins]);

  const effectiveSteps = useMemo(() => {
    if (!plan) return DAILY_CHINESE_STEPS;
    return forceAllSteps ? DAILY_CHINESE_STEPS : plan.activeSteps;
  }, [forceAllSteps, plan]);

  useEffect(() => {
    if (!plan || loading) return;
    const step = effectiveSteps[Math.min(stepIdx, effectiveSteps.length - 1)] ?? effectiveSteps[0]!;
    try {
      const payload: StoredDailyProgress = {
        dateKey,
        durationMins: sessionMins,
        stepIdx: Math.min(stepIdx, effectiveSteps.length - 1),
        stepTitleVi: step.titleVi,
        totalSteps: effectiveSteps.length,
        writingDraft,
        speakingDraft,
        exitAnswers,
        finished: sessionFinished
      };
      window.localStorage.setItem(DAILY_PROGRESS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Bỏ qua nếu môi trường chặn localStorage
    }
  }, [
    dateKey,
    effectiveSteps,
    exitAnswers,
    loading,
    plan,
    sessionFinished,
    sessionMins,
    speakingDraft,
    stepIdx,
    writingDraft
  ]);

  if (loading || !plan) {
    return <Card>Đang tổng hợp buổi học Daily Chinese hôm nay...</Card>;
  }

  const safeIdx = Math.min(stepIdx, Math.max(0, effectiveSteps.length - 1));
  const effectiveShowPinyin = showPinyinOverride ?? plan.scaffold.showPinyinByDefault;
  const effectiveShowVi = showViOverride ?? plan.scaffold.showViHintsByDefault;
  const currentStep = effectiveSteps[safeIdx] ?? effectiveSteps[0]!;

  const shouldShowWordPinyin = (vocabId: string) => {
    if (showPinyinOverride !== null) return showPinyinOverride;
    if (plan.scaffold.pinyinOpacityMode === "full") return true;
    if (plan.scaffold.pinyinOpacityMode === "hidden_on_demand") return false;
    const mastery = evaluateEntityMastery(cardsMap.get(vocabId) ?? []);
    return mastery === "unseen" || mastery === "exposed";
  };

  const handleCheckWriting = () => {
    const res = evaluateChineseWriting(writingDraft, {
      hskLevel: plan.hskLevel,
      targetWords: plan.sharedTargetWords,
      minChars: Math.max(8, Math.min(25, plan.writingItem?.minChars || 10)),
      taskType: "make_sentence"
    });
    setWritingEval(res);
  };

  const handleFinishSession = async () => {
    const now = new Date();
    const nowIso = now.toISOString();

    // One meaning card per new word, never replacing an existing card (same rule as lessons).
    await scheduleLearnedWords(db, plan.targetVocabs.map((v) => ({ id: v.id, level: v.hskLevel })), nowIso);

    let correctExit = 0;
    for (const q of plan.exitQuestions) {
      const picked = exitAnswers[q.id];
      const ok = picked === q.correctAnswer;
      if (ok) {
        correctExit++;
      } else {
        const errEntry: ErrorEntry = {
          id: `err-daily-${plan.dateKey}-${q.id}`,
          module: "vocabulary",
          category: q.kind === "tone" ? "tone_or_pinyin" : "word_choice",
          hskLevel: plan.hskLevel,
          originalInput: picked || "(bỏ trống)",
          correctedAnswer: q.correctAnswer,
          correctedPinyin: q.kind === "meaning" ? undefined : undefined,
          sourceSentenceZh: q.stimulusZh,
          questionId: q.id,
          explanationVi: q.explanationVi,
          relatedKnowledgeId: q.targetVocabId,
          relatedKnowledgeLabel: q.stimulusZh,
          occurrences: 1,
          detectedAt: nowIso,
          nextReviewAt: nowIso,
          status: "open"
        };
        await db.errors.put(errEntry);
      }

      const cardKey = `vocab:${q.targetVocabId}:meaning_recall`;
      const existing = await db.fsrsCards.get(cardKey);
      if (existing) {
        await db.fsrsCards.put(scheduleFSRSReview(existing, ok ? 3 : 1, now));
      }
    }

    await db.studyLogs.add({
      dateKey: plan.dateKey,
      minutes: Math.min(prefs.dailyMinutes, 35),
      module: "daily_chinese",
      itemsReviewed: plan.dueCards.length + plan.targetVocabs.length + plan.exitQuestions.length,
      correctCount: correctExit
    });
    setSessionFinished(true);
  };

  return (
    <div className="space-y-5">
      {/* Header chủ đề ngày + bộ chọn thời lượng 5 đến 90 phút */}
      <Card className="space-y-3 border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/25">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="jade">
                <Sparkles className="h-3 w-3" />
                Daily Chinese · {plan.dateKey}
              </Badge>
              <Badge tone="neutral">HSK {plan.hskLevel}</Badge>
              <Badge tone={plan.budget.throttledByBacklog ? "seal" : "amber"}>
                {plan.budget.throttledByBacklog
                  ? `Đang giảm bài mới (${plan.budget.dueCount} thẻ đến hạn)`
                  : `${sessionMins} phút · ${effectiveSteps.length} bước`}
              </Badge>
              {resumedNotice && (
                <Badge tone="jade">Đã khôi phục tiến độ hôm nay</Badge>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold">
              {focus
                ? <>Bài đang học: <Link className="underline underline-offset-4" to={"/lessons/" + focus.lesson.id}>{focus.lesson.titleVi}</Link></>
                : plan.themeTopic ? <>Chủ đề hôm nay: {plan.themeTopic.titleVi} ({plan.themeTopic.titleZh})</> : "Buổi học hôm nay"}
            </h2>
            {focus && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {focus.newIds.length ? `Nhóm “${focus.groups[focus.groupIndex]?.titleVi ?? ""}”: ${plan.targetVocabs.length} từ mới hôm nay.` : "Bạn đã có thẻ ôn cho mọi từ của bài này; hôm nay ôn lại và đọc thêm."}
            </p>}
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Chế độ gợi ý: {plan.scaffold.stageLabelVi}. Từ khóa: {plan.sharedTargetWords.join(" · ")}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowPinyinOverride(!effectiveShowPinyin)}
            >
              {effectiveShowPinyin ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {effectiveShowPinyin ? "Ẩn Pinyin" : "Hiện Pinyin"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowViOverride(!effectiveShowVi)}
            >
              {effectiveShowVi ? "Ẩn gợi ý Việt" : "Hiện gợi ý Việt"}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Thời lượng:</span>
          {DAILY_DURATION_PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setForceAllSteps(false);
                setStepIdx(0);
                setSessionMins(m);
                setSearchParams({ mode: "daily", mins: String(m) });
              }}
              className={`min-h-[32px] cursor-pointer rounded-md border px-2.5 py-0.5 text-xs font-medium ${
                sessionMins === m
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {m} phút
            </button>
          ))}
          {effectiveSteps.length < DAILY_CHINESE_STEPS.length && (
            <button
              type="button"
              onClick={() => setForceAllSteps(true)}
              className="ml-auto cursor-pointer text-xs font-medium text-[var(--brand-jade)] underline"
            >
              Mở rộng đủ 9 bước
            </button>
          )}
        </div>
      </Card>

      {/* Thanh các bước trong phiên hiện tại */}
      <div className="flex flex-wrap gap-1.5">
        {effectiveSteps.map((st, idx) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setStepIdx(idx)}
            className={`min-h-[34px] cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              idx === safeIdx
                ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                : idx < safeIdx
                ? "border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {idx + 1}. {st.titleVi}
          </button>
        ))}
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
          <h3 className="text-base font-semibold">
            Bước {safeIdx + 1}/{effectiveSteps.length}: {currentStep.titleVi}
          </h3>
          {!plan.includeListening && (
            <Badge tone="neutral">Đang tắt nghe bắt buộc (tự luyện ngoài)</Badge>
          )}
        </div>

        {currentStep.id === "review" && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">{plan.budget.reasonVi}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-xs font-semibold">Thẻ đến hạn ưu tiên ({plan.dueCards.length})</p>
                {plan.dueVocabs.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-sm">
                    {plan.dueVocabs.slice(0, 5).map((v) => (
                      <li key={v.id} className="flex items-center justify-between">
                        <span className="font-hanzi font-medium">{v.simplified}</span>
                        <span className="text-xs text-[var(--text-muted)]">{v.viMeaning.split(";")[0]}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Hiện chưa có thẻ quá hạn; có thể chuyển sang bước từ vựng mới.</p>
                )}
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-xs font-semibold">Lỗi cũ cần nhắc lại ({plan.openErrors.length})</p>
                {plan.openErrors.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs">
                    {plan.openErrors.slice(0, 3).map((err) => (
                      <li key={err.id}>
                        <span className="font-semibold text-[var(--brand-jade)]">{err.correctedAnswer}</span>: {err.explanationVi}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Chưa có lỗi tồn đọng chưa xử lý.</p>
                )}
              </div>
            </div>
            <Link to="/review" className="inline-block text-xs font-semibold text-[var(--brand-jade)] hover:underline">
              Mở phiên ôn thẻ đến hạn
            </Link>
          </div>
        )}

        {currentStep.id === "vocab" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {plan.targetVocabs.map((v) => (
              <div key={v.id} className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-hanzi text-2xl font-bold">{v.simplified}</span>
                    {shouldShowWordPinyin(v.id) && <PinyinText pinyin={v.pinyinDisplay} className="mt-0.5 block text-xs" />}
                    {effectiveShowVi && <p className="mt-1 text-sm font-medium">{v.viMeaning}</p>}
                  </div>
                  {plan.includeListening && <AudioButton textZh={v.simplified} label="Nghe" />}
                </div>
                {v.assetPath && (
                  <div className="max-w-[160px]">
                    <VisualAssetFigure assetId={v.assetId} assetPath={v.assetPath} altVi={v.simplified} showAttribution={false} aspectClass="aspect-square" />
                  </div>
                )}
                {v.basicExample && (
                  <div className="rounded bg-[var(--bg-surface)] p-2 text-xs">
                    <p className="font-hanzi text-sm">{v.basicExample.zh}</p>
                    {effectiveShowPinyin && <PinyinText pinyin={v.basicExample.pinyin} />}
                    {effectiveShowVi && <p className="text-[var(--text-secondary)]">{v.basicExample.vi}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {currentStep.id === "hanzi" && (
          <div className="grid gap-4 md:grid-cols-2">
            {plan.targetHanzi.slice(0, 2).map((hz) => (
              <div key={hz.char} className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-hanzi text-3xl font-bold">{hz.char}</span>
                    <span className="ml-2 text-xs text-[var(--brand-jade)]">{hz.pinyin.join(", ")}</span>
                  </div>
                  <Badge tone="neutral">Bộ {hz.radical} · {hz.strokeCount} nét</Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{hz.viMeaning}</p>
                <HanziStrokePad char={hz.char} levelHint={hz.recognitionLevel} mode="trace" />
              </div>
            ))}
          </div>
        )}

        {currentStep.id === "grammar" && focus && <LessonGrammarStep focus={focus} />}
        {currentStep.id === "grammar" && !focus && plan.targetGrammar && (
          <div className="space-y-3">
            <div className="rounded-lg bg-[var(--bg-canvas)] p-3">
              <p className="font-semibold">{plan.targetGrammar!.title} ({plan.targetGrammar!.pattern})</p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{plan.targetGrammar!.simpleMeaningVi}</p>
              <p className="mt-1 font-mono text-xs text-[var(--brand-jade)]">{plan.targetGrammar!.structureFormula}</p>
            </div>
            {plan.targetGrammar!.easyExamples[0] && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <div>
                  <p className="font-hanzi text-lg">{plan.targetGrammar!.easyExamples[0].zh}</p>
                  {effectiveShowPinyin && <PinyinText pinyin={plan.targetGrammar!.easyExamples[0].pinyin} className="text-xs" />}
                  {effectiveShowVi && <p className="text-xs text-[var(--text-secondary)]">{plan.targetGrammar!.easyExamples[0].vi}</p>}
                </div>
                <Button size="sm" variant="secondary" onClick={() => setKnowledgeSentence(plan.targetGrammar!.easyExamples[0]!.zh)}>
                  <GitBranch className="h-3.5 w-3.5" />
                  Truy ngược tiên quyết
                </Button>
              </div>
            )}
          </div>
        )}

        {currentStep.id === "dialogue" && focus && (
          <ReadAloud setId={"lesson:" + focus.lesson.id} title={"Hội thoại: " + focus.lesson.titleVi}
            sentences={lessonDialogueLines(focus.lesson, focus.overlay)} level={focus.lesson.level as HskLevel} from="/study-plan?mode=daily" />
        )}
        {currentStep.id === "dialogue" && !focus && plan.dialogueItem && (
          <div className="space-y-3">
            <p className="text-sm font-semibold">{plan.dialogueKind === "visual_conversation" ? (plan.dialogueItem! as IllustratedConversation).titleVi : (plan.dialogueItem! as Lesson).dialogue.titleVi}</p>
            {(plan.dialogueKind === "visual_conversation"
              ? (plan.dialogueItem! as IllustratedConversation).lines
              : (plan.dialogueItem! as Lesson).dialogue.lines
            ).map((ln, idx) => (
              <div key={idx} className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center">
                <div>
                  <span className="text-xs font-semibold text-[var(--brand-jade)]">{ln.speaker}</span>
                  <p className="font-hanzi text-lg">{ln.zh}</p>
                  {effectiveShowPinyin && <PinyinText pinyin={ln.pinyin} className="text-xs" />}
                  {effectiveShowVi && <p className="text-xs text-[var(--text-secondary)]">{ln.vi}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {plan.includeListening && <AudioButton textZh={ln.zh} label="Nghe" />}
                  <Button size="sm" variant="secondary" onClick={() => setKnowledgeSentence(ln.zh)}>
                    <GitBranch className="h-3.5 w-3.5" />
                    Tiên quyết
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {currentStep.id === "reading" && focus && (
          <ReadAloud setId={"lesson:" + focus.lesson.id} title={"Bài đọc: " + focus.lesson.titleVi}
            sentences={lessonReadingLines(focus.lesson, focus.overlay)} level={focus.lesson.level as HskLevel} from="/study-plan?mode=daily" />
        )}
        {currentStep.id === "reading" && !focus && plan.readingItem && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{plan.readingItem!.titleVi} ({plan.readingItem!.titleZh})</p>
              <Badge tone="neutral">{plan.readingItem!.charCount} chữ</Badge>
            </div>
            <div className="space-y-2">
              {plan.readingItem!.sentences.slice(0, 6).map((s) => (
                <div key={s.index} className="flex flex-col justify-between gap-2 rounded-lg bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-hanzi text-lg">{s.zh}</p>
                    {effectiveShowPinyin && <PinyinText pinyin={s.pinyin} className="text-xs" />}
                    {effectiveShowVi && <p className="text-xs text-[var(--text-secondary)]">{s.vi}</p>}
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setKnowledgeSentence(s.zh)}>
                    <GitBranch className="h-3.5 w-3.5" />
                    Truy ngược
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {currentStep.id === "writing" && (
          <div className="space-y-3">
            <p className="text-sm">{plan.writingItem?.instructionVi ?? "Viết 1 đến 3 câu ngắn về chính bạn, dùng các từ mới hôm nay."}</p>
            <p className="text-xs text-[var(--brand-jade)]">
              Từ mục tiêu cần dùng: {plan.sharedTargetWords.join(", ")}
            </p>
            <textarea
              rows={3}
              value={writingDraft}
              onChange={(e) => setWritingDraft(e.target.value)}
              placeholder="Viết 1 đến 3 câu tiếng Trung lồng ghép từ vựng chủ đề hôm nay..."
              className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-base"
            />
            <Button size="sm" onClick={handleCheckWriting} disabled={!writingDraft.trim()}>
              Chấm câu viết cục bộ
            </Button>
            {writingEval && (
              <div className="space-y-3">
                <CorrectiveFeedbackCard
                  isCorrect={writingEval.isCleanPass}
                  categoryLabelVi={
                    writingEval.isCleanPass ? "Đạt chuẩn cơ bản" : writingEval.diagnostics[0]?.categoryLabelVi
                  }
                  userAnswer={writingDraft.trim()}
                  correctAnswer={
                    !writingEval.isCleanPass && writingEval.correctedText !== writingDraft.trim()
                      ? writingEval.correctedText
                      : undefined
                  }
                  explanationVi={
                    writingEval.diagnostics[0]?.explanationVi ?? writingEval.summaryVi
                  }
                  similarExamples={plan.writingItem ? [
                    {
                      zh: plan.writingItem.referenceAnswerZh,
                      pinyin: plan.writingItem.referencePinyin,
                      vi:
                        plan.writingItem.referenceAnswerVi ??
                        plan.writingItem.referenceNotesVi
                    }
                  ] : undefined}
                  onOpenKnowledgeMap={(zh) => setKnowledgeSentence(zh)}
                  onRetry={() => {
                    setWritingDraft("");
                    setWritingEval(null);
                  }}
                />
                {writingEval.diagnostics.length > 1 && (
                  <div className="space-y-2">
                    {writingEval.diagnostics.slice(1).map((d, i) => (
                      <ChineseTextBlock
                        key={i}
                        label={`Gợi ý sửa thêm (${d.categoryLabelVi})`}
                        zh={d.minimalFix}
                        pinyin={d.minimalFixPinyin}
                        vi={d.explanationVi}
                        mode="full"
                        size="sm"
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {currentStep.id === "speaking" && focus && (focus.overlay?.reflexes?.length
          ? <div className="space-y-2"><p className="text-sm">Đọc tình huống, tự nói thành tiếng, rồi mới mở câu mẫu để so.</p><Reflexes items={focus.overlay.reflexes.slice(0, sessionMins <= 30 ? 4 : 8)} /></div>
          : <p className="text-sm">Bài này chưa có phần tự nói. <Link className="underline" to={"/lessons/" + focus.lesson.id}>Mở bài học</Link></p>)}
        {currentStep.id === "speaking" && !focus && plan.speakingItem && (
          <div className="space-y-3">
            <p className="text-sm font-semibold">{plan.speakingItem!.titleVi}</p>
            <p className="text-xs text-[var(--text-secondary)]">{plan.speakingItem!.scenarioVi}</p>
            <div className="rounded-lg bg-[var(--bg-canvas)] p-3">
              <p className="font-hanzi text-lg">{plan.speakingItem!.promptZh}</p>
              {effectiveShowPinyin && <PinyinText pinyin={plan.speakingItem!.promptPinyin} className="text-xs" />}
              {plan.includeListening && <AudioButton textZh={plan.speakingItem!.promptZh} label="Nghe gợi ý nói (TTS)" />}
            </div>
            <textarea
              rows={2}
              value={speakingDraft}
              onChange={(e) => setSpeakingDraft(e.target.value)}
              placeholder="Gõ lại câu bạn vừa tự nói thành tiếng để lưu nhật ký..."
              className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 text-sm"
            />
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setSpeakingSaved(true)} disabled={!speakingDraft.trim()}>
                Xác nhận đã luyện nói
              </Button>
              {speakingSaved && <Badge tone="jade">Đã ghi nhận lượt nói</Badge>}
            </div>
          </div>
        )}

        {currentStep.id === "exit_check" && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Hoàn thành 3 câu kiểm tra ngắn tổng hợp nghĩa, thanh điệu và chuyển hóa ngữ cảnh trước khi kết thúc buổi học.
            </p>
            {plan.exitQuestions.map((q, i) => (
              <div key={q.id} className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="text-xs font-semibold">Câu {i + 1}: {q.promptVi}</p>
                <p className="font-hanzi text-2xl">{q.stimulusZh}</p>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setExitAnswers((p) => ({ ...p, [q.id]: opt }))}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${
                        exitAnswers[q.id] === opt
                          ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                          : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {sessionFinished && (() => {
                  const vMatch = plan.targetVocabs.find((v) => v.id === q.targetVocabId);
                  return (
                    <CorrectiveFeedbackCard
                      isCorrect={exitAnswers[q.id] === q.correctAnswer}
                      promptVi={q.promptVi}
                      stimulusZh={q.stimulusZh}
                      stimulusPinyin={vMatch?.pinyinDisplay}
                      stimulusVi={vMatch?.viMeaning}
                      userAnswer={exitAnswers[q.id] || "(bỏ trống)"}
                      correctAnswer={q.correctAnswer}
                      correctAnswerPinyin={q.kind === "tone" ? vMatch?.pinyinDisplay : undefined}
                      correctAnswerVi={q.kind === "meaning" ? q.correctAnswer : vMatch?.viMeaning}
                      explanationVi={q.explanationVi}
                      similarExamples={
                        vMatch?.basicExample
                          ? [
                              {
                                zh: vMatch.basicExample.zh,
                                pinyin: vMatch.basicExample.pinyin,
                                vi: vMatch.basicExample.vi
                              }
                            ]
                          : undefined
                      }
                      onOpenKnowledgeMap={(zh) => setKnowledgeSentence(zh)}
                    />
                  );
                })()}
              </div>
            ))}
            {sessionFinished ? (
              <div className="flex items-center gap-2 rounded-lg bg-[var(--brand-jade-soft)]/50 p-3 text-sm font-semibold text-[var(--brand-jade)]">
                <CheckCircle2 className="h-5 w-5" />
                Đã xong buổi học hôm nay. Từ mới đã vào lịch ôn.
              </div>
            ) : (
              <Button onClick={() => void handleFinishSession()}>
                Hoàn thành buổi học và đưa từ mới vào lịch ôn
              </Button>
            )}
          </div>
        )}

        <div className="flex justify-between border-t border-[var(--border-subtle)] pt-3">
          <Button size="sm" variant="secondary" disabled={safeIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Bước trước
          </Button>
          <Button size="sm" disabled={safeIdx >= effectiveSteps.length - 1} onClick={() => setStepIdx((i) => Math.min(effectiveSteps.length - 1, i + 1))}>
            Bước tiếp theo
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </Card>

      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
    </div>
  );
};
