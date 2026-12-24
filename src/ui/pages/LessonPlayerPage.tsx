import { CourseLesson, LegacyCourseLinks } from '@ui/components/curriculumV3/CourseLesson';
import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  GitBranch,
  Headphones,
  MessageSquare,
  PenLine,
  Sparkles,
  Volume2
} from "lucide-react";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { checkExerciseAnswer, LESSON_STEPS_META } from "@domain/curriculum/lessonEngine";
import { evaluateEntityMastery, seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { detectGrammarInText } from "@domain/grammar/grammarContextDetector";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type {
  ExampleSentence,
  FSRSCardState,
  GrammarPoint,
  HanziEntry,
  HskLevel,
  LessonRich,
  VocabEntry,
  VocabExtendedExample
} from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { loadHanziAll } from "@infra/data/hanziLoader";
import { loadRichLessonById } from "@infra/data/lessonLoader";
import { loadVocabForLevels } from "@infra/data/vocabLoader";
import { CharacterBreakdownView } from "@ui/components/CharacterBreakdownView";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { LessonRescueSection, RESCUE_BUTTONS, type RescueToolKey } from "@ui/components/LessonRescueSection";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";

type StudyMode = "full" | "quick" | "review";

export const LessonPlayerPage: React.FC = () => {
  const { lessonId = "" } = useParams();
  if (lessonId.startsWith("hp3-") || lessonId.startsWith("nhsk2026-")) return <CourseLesson key={lessonId} id={lessonId}/>;
  return <><LegacyCourseLinks id={lessonId}/><LegacyLessonPlayer key={lessonId}/></>;
};
const LegacyLessonPlayer: React.FC = () => {
  const { prefs } = useAppState();
  const { lessonId } = useParams();
  const [searchParams] = useSearchParams();

  const [lesson, setLesson] = useState<LessonRich | null>(null);
  const [redirectedFromLegacy, setRedirectedFromLegacy] = useState<string | null>(null);
  const [vocabMap, setVocabMap] = useState<Map<string, VocabEntry>>(new Map());
  const [hanziMap, setHanziMap] = useState<Map<string, HanziEntry>>(new Map());
  const [grammarMap, setGrammarMap] = useState<Map<string, GrammarPoint>>(new Map());
  const [grammarList, setGrammarList] = useState<GrammarPoint[]>([]);
  const [fsrsCards, setFsrsCards] = useState<FSRSCardState[]>([]);

  const [studyMode, setStudyMode] = useState<StudyMode>("full");
  const [step, setStep] = useState(1);
  const [completedSections, setCompletedSections] = useState<number[]>([]);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);

  // Interactive section states
  const [expandedWordId, setExpandedWordId] = useState<string | null>(null);
  const [expandedHanziChar, setExpandedHanziChar] = useState<string | null>(null);
  const [roleplaySpeaker, setRoleplaySpeaker] = useState<string | null>(null);
  const [revealedRoleLines, setRevealedRoleLines] = useState<Record<string, boolean>>({});
  const [ttsRate, setTtsRate] = useState<number>(0.9);
  const [listenAnswers, setListenAnswers] = useState<Record<string, number>>({});
  const [shownSpeakingModels, setShownSpeakingModels] = useState<Record<string, boolean>>({});
  const [speakingDrafts, setSpeakingDrafts] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState("");

  // Think in Chinese Reading controls
  const [justRead, setJustRead] = useState(false);
  const [showReadingChunks, setShowReadingChunks] = useState(true);
  const [showReadingSimpleZh, setShowReadingSimpleZh] = useState(false);
  const [showReadingPinyin, setShowReadingPinyin] = useState(true);
  const [showReadingVi, setShowReadingVi] = useState(true);
  const [readingAnswers, setReadingAnswers] = useState<Record<string, number>>({});

  // Writing & Review states
  const [writingDrafts, setWritingDrafts] = useState<Record<string, string>>({});
  const [writingReports, setWritingReports] = useState<
    Record<string, ReturnType<typeof evaluateChineseWriting>>
  >({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [rescueTool, setRescueTool] = useState<RescueToolKey | null>(null);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const stepQuery = Number(searchParams.get("step"));
    void Promise.all([
      lessonId ? loadRichLessonById(lessonId) : Promise.resolve({ lesson: null, resolvedId: "", redirectedFromLegacyId: null }),
      db.fsrsCards.toArray(),
      loadHanziAll(),
      loadGrammarIndex().catch(() => [] as GrammarPoint[])
    ]).then(async ([resolved, allCards, allHanzi, grams]) => {
      const found = resolved.lesson;
      const levelsNeeded: HskLevel[] = found
        ? Array.from(new Set<HskLevel>([1, Math.max(1, found.hskLevel - 1) as HskLevel, found.hskLevel]))
        : [prefs.currentEstimatedLevel];
      const [vocabs, savedProgress] = await Promise.all([
        loadVocabForLevels(levelsNeeded),
        found ? db.lessonProgress.get(found.id) : Promise.resolve(undefined)
      ]);
      if (!active) return;

      setLesson(found);
      setRedirectedFromLegacy(resolved.redirectedFromLegacyId);
      setVocabMap(new Map(vocabs.map((v) => [v.id, v])));
      setHanziMap(new Map(allHanzi.map((h) => [h.char, h])));
      setGrammarList(grams);
      setGrammarMap(new Map(grams.map((g) => [g.id, g])));
      setFsrsCards(allCards);

      if (stepQuery >= 1 && stepQuery <= 10) {
        setStep(stepQuery);
      } else if (savedProgress && found) {
        setStep(Math.min(10, Math.max(1, savedProgress.currentStep)));
      } else {
        setStep(1);
      }
      if (savedProgress) {
        setCompleted(savedProgress.completedAt !== null);
        setCompletedSections(savedProgress.completedSteps ?? []);
        if (savedProgress.studyMode) setStudyMode(savedProgress.studyMode);
      } else {
        setCompleted(false);
        setCompletedSections([]);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [lessonId, prefs.currentEstimatedLevel, searchParams]);

  const cardsByVocab = useMemo(() => {
    const map = new Map<string, FSRSCardState[]>();
    for (const c of fsrsCards) {
      if (c.entityType !== "vocab") continue;
      const arr = map.get(c.entityId) ?? [];
      arr.push(c);
      map.set(c.entityId, arr);
    }
    return map;
  }, [fsrsCards]);

  const visibleStepNumbers = useMemo(() => {
    if (studyMode === "quick") return [1, 2, 3, 5, 10];
    if (studyMode === "review") return [1, 3, 6, 7, 10];
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  }, [studyMode]);

  const persistStepProgress = async (nextStep: number, nextMode: StudyMode = studyMode) => {
    setStep(nextStep);
    if (!lesson) return;
    const prev = await db.lessonProgress.get(lesson.id);
    const doneSteps = Array.from(new Set([...(prev?.completedSteps ?? []), step])).sort(
      (a, b) => a - b
    );
    setCompletedSections(doneSteps);
    await db.lessonProgress.put({
      lessonId: lesson.id,
      hskLevel: lesson.hskLevel,
      currentStep: nextStep,
      completedSteps: doneSteps,
      completedAt: prev?.completedAt ?? null,
      lastStudiedAt: new Date().toISOString(),
      score: prev?.score ?? 0,
      studyMode: nextMode,
      completedSections: doneSteps.map((s) => `step-${s}`),
      migratedFromLegacyIds: prev?.migratedFromLegacyIds,
      partiallyMigrated: prev?.partiallyMigrated
    });
  };

  const handleModeChange = (mode: StudyMode) => {
    setStudyMode(mode);
    const allowed =
      mode === "quick" ? [1, 2, 3, 5, 10] : mode === "review" ? [1, 3, 6, 7, 10] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const target = allowed.includes(step) ? step : allowed[0]!;
    void persistStepProgress(target, mode);
  };

  const speakChineseTts = (textZh: string, rate = ttsRate) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !textZh) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(textZh);
    utter.lang = "zh-CN";
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  };

  const handleCheckDrill = async (drillId: string, item: LessonRich["guidedDrills"][number]) => {
    const val = answers[drillId] ?? "";
    const ok = checkExerciseAnswer(item, val);
    setChecked((prev) => ({ ...prev, [drillId]: ok }));
    if (!ok && lesson) {
      const now = new Date().toISOString();
      const ansStr = Array.isArray(item.answer) ? item.answer[0] ?? "" : item.answer;
      const optMeta = item.optionsMeta?.find((o) => o.text === val);
      await db.errors.put({
        id: `err-lesson-${lesson.id}-${drillId}`,
        module: "grammar",
        category: "grammar_rule",
        hskLevel: lesson.hskLevel,
        originalInput: val || "(bỏ trống)",
        originalPinyin: optMeta?.pinyin,
        originalVi: optMeta?.vi,
        correctedAnswer: Array.isArray(item.answer) ? item.answer.join(" / ") : item.answer,
        correctedPinyin: item.answerPinyin,
        correctedVi: item.answerVi,
        sourceSentenceZh: item.fullSentenceZh ?? item.promptZh,
        sourceSentencePinyin: item.fullSentencePinyin ?? item.promptPinyin,
        sourceSentenceVi: item.fullSentenceVi ?? item.promptZhVi,
        questionId: drillId,
        explanationVi: item.explanationVi || `Đáp án chuẩn: ${ansStr}`,
        relatedKnowledgeId: lesson.id,
        relatedKnowledgeLabel: lesson.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const handleSaveSpeakingToPlaybook = async (promptId: string, zh: string, pinyin: string, vi: string) => {
    if (!lesson) return;
    const now = new Date().toISOString();
    await db.userTemplates.put({
      id: `tpl-spk-${lesson.id}-${promptId}`,
      sourceTemplateId: promptId,
      category: "speaking",
      hskLevel: lesson.hskLevel,
      titleVi: `${lesson.titleVi}: Câu trả lời cá nhân`,
      zh,
      pinyin,
      vi,
      notes: `Từ bài ${lesson.titleVi}`,
      customSlots: [],
      familiarWords: [],
      isFavorite: true,
      isFallback: false,
      archived: false,
      previousVersions: [],
      createdAt: now,
      updatedAt: now
    });
    setSavedNotice("Đã lưu mẫu Speaking vào My Chinese Playbook.");
  };

  const handleFinishLesson = async () => {
    if (!lesson) return;
    const now = new Date().toISOString();
    const prev = await db.lessonProgress.get(lesson.id);
    await db.lessonProgress.put({
      lessonId: lesson.id,
      hskLevel: lesson.hskLevel,
      currentStep: 10,
      completedSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      completedAt: now,
      lastStudiedAt: now,
      score: 100,
      studyMode,
      completedSections: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => `step-${s}`),
      migratedFromLegacyIds: prev?.migratedFromLegacyIds,
      partiallyMigrated: false
    });

    for (const vid of lesson.newVocabIds) {
      const cards = seedEntityDimensions({
        entityType: "vocab",
        entityId: vid,
        hskLevel: lesson.hskLevel,
        includeListening: prefs.includeListening,
        includeWriting: lesson.hskLevel >= 2,
        nowIso: now
      });
      for (const card of cards) {
        const exists = await db.fsrsCards.get(card.key);
        if (!exists) await db.fsrsCards.put(card);
      }
    }
    for (const ch of lesson.newHanziChars) {
      const hEntry = hanziMap.get(ch);
      const cards = seedEntityDimensions({
        entityType: "hanzi",
        entityId: ch,
        hskLevel: hEntry?.recognitionLevel ?? lesson.hskLevel,
        includeListening: false,
        includeWriting: Boolean(hEntry?.writingLevel),
        nowIso: now
      });
      for (const card of cards) {
        const exists = await db.fsrsCards.get(card.key);
        if (!exists) await db.fsrsCards.put(card);
      }
    }
    setCompleted(true);
  };

  if (loading) {
    return <Card>Đang tải nội dung bài học...</Card>;
  }

  if (!lesson) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Không tìm thấy bài học"
          subtitle={`Mã bài học "${lessonId ?? ""}" chưa có trong kho bài giảng.`}
        />
        <Link to="/hsk/1">
          <Button variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Quay về Học viện HSK 1
          </Button>
        </Link>
      </div>
    );
  }

  const currentMeta = LESSON_STEPS_META[step - 1] ?? LESSON_STEPS_META[0]!;
  const lessonVocabs = lesson.newVocabIds
    .map((id) => vocabMap.get(id))
    .filter((x): x is VocabEntry => Boolean(x));
  const reviewVocabs = lesson.reviewVocabIds
    .map((id) => vocabMap.get(id))
    .filter((x): x is VocabEntry => Boolean(x));
  const weakReviewVocabs = [...lessonVocabs, ...reviewVocabs].filter((v) => {
    const mastery = evaluateEntityMastery(cardsByVocab.get(v.id) ?? []);
    return mastery !== "active_mastered";
  });
  const displayedVocabs = studyMode === "review" ? weakReviewVocabs : lessonVocabs;

  const focusGrammarPoints = lesson.newGrammarIds
    .map((gid) => grammarMap.get(gid))
    .filter((g): g is GrammarPoint => Boolean(g));
  const allDialogues =
    lesson.dialogues && lesson.dialogues.length > 0
      ? lesson.dialogues
      : [{ id: "dlg-1", ...lesson.dialogue, roles: Array.from(new Set(lesson.dialogue.lines.map((l) => l.speaker))) }];

  const readingFullZh = lesson.readingSection?.sentences.map((s) => s.zh).join("") ?? "";

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${lesson.titleVi} (${lesson.titleZh})`}
        subtitle={`HSK ${lesson.hskLevel} · Bước ${step}/10: ${currentMeta.titleVi}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/workbook">
              <Button variant="secondary" size="sm">
                Xuất cẩm nang A4
              </Button>
            </Link>
            <Link to={`/hsk/${lesson.hskLevel}`}>
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Về Học viện HSK {lesson.hskLevel}
              </Button>
            </Link>
          </div>
        }
      />

      {redirectedFromLegacy && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-[var(--text-primary)]">
          Đang chuyển từ bài cũ <code className="font-semibold">{redirectedFromLegacy}</code> sang bài học chủ đề mới{" "}
          <code className="font-semibold">{lesson.id}</code>. Tiến độ cũ và lịch sử FSRS của bạn vẫn được bảo toàn nguyên vẹn.
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="rounded-lg border border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] px-3.5 py-2 text-xs font-medium text-[var(--brand-jade)]"
        >
          {savedNotice}
        </div>
      )}

      {/* Chuyển 3 chế độ học + Thanh 10 phần mở tự do */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Chế độ học:</span>
            {(
              [
                ["full", "Học đầy đủ (10 phần)"],
                ["quick", "Học nhanh"],
                ["review", "Ôn tập kiến thức yếu"]
              ] as Array<[StudyMode, string]>
            ).map(([mId, mLabel]) => (
              <Button
                key={mId}
                size="sm"
                variant={studyMode === mId ? "primary" : "secondary"}
                onClick={() => handleModeChange(mId)}
              >
                {mLabel}
              </Button>
            ))}
          </div>
          {lesson.estimatedMinutes && (
            <Badge tone="neutral">Ước tính ~{studyMode === "quick" ? Math.max(8, Math.round(lesson.estimatedMinutes / 2)) : lesson.estimatedMinutes} phút</Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LESSON_STEPS_META.map((m) => {
            const inMode = visibleStepNumbers.includes(m.stepNumber);
            const isDoneSec = completedSections.includes(m.stepNumber);
            return (
              <button
                key={m.stepNumber}
                type="button"
                onClick={() => void persistStepProgress(m.stepNumber)}
                className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  m.stepNumber === step
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                    : isDoneSec
                      ? "border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                      : inMode
                        ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        : "border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]"
                }`}
              >
                {m.stepNumber}. {m.titleVi}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">{currentMeta.purposeVi}</p>

        {/* PHẦN 1: GIỚI THIỆU */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              {lesson.titlePinyin && <PinyinText pinyin={lesson.titlePinyin} className="text-sm font-semibold" />}
              {lesson.situationVi && (
                <p className="text-sm text-[var(--text-primary)]">
                  <strong>Bối cảnh:</strong> {lesson.situationVi}
                </p>
              )}
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--brand-jade)]">Mục tiêu sau bài học:</p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
                  {lesson.objectivesVi.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Ôn nhanh kiến thức cũ liên quan</h2>
              <p className="text-sm text-[var(--text-secondary)]">{lesson.lectureSteps.warmUpReviewVi}</p>
              {reviewVocabs.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {reviewVocabs.map((rv) => (
                    <Badge key={rv.id} tone="amber">
                      Ôn lại: {rv.simplified} ({rv.pinyinDisplay}) - {rv.viMeaning}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {lessonVocabs.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Từ mới chính trong bài ({lessonVocabs.length} từ)</h3>
                <div className="flex flex-wrap gap-2">
                  {lessonVocabs.map((v) => (
                    <Badge key={v.id} tone="jade">
                      {v.simplified} ({v.pinyinDisplay}) - {v.viMeaning}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PHẦN 2: TỪ VỰNG VÀ CÂU */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                {studyMode === "review"
                  ? `Từ cần ôn trong bài (${displayedVocabs.length} từ)`
                  : `Từ vựng mới và phân tích (${displayedVocabs.length} từ)`}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Bấm vào từng từ để mở cấu tạo chữ Hán, phân tích từ ghép và 3+ câu ví dụ.
              </p>
            </div>

            <div className="space-y-3">
              {displayedVocabs.map((v) => {
                const isExp = expandedWordId === v.id;
                const rawExs: Array<VocabExtendedExample | ExampleSentence> =
                  v.examples && v.examples.length > 0
                    ? v.examples
                    : [v.basicExample, v.advancedExample].filter((e): e is ExampleSentence => Boolean(e));
                const wordChars = Array.from(v.simplified).filter((ch) => hanziMap.has(ch));
                const activeHz = expandedHanziChar && wordChars.includes(expandedHanziChar) ? expandedHanziChar : wordChars[0];
                const hzEntry = activeHz ? hanziMap.get(activeHz) : null;

                return (
                  <div
                    key={v.id}
                    className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-hanzi text-2xl font-bold">{v.simplified}</span>
                          <PinyinText pinyin={v.pinyinDisplay} className="text-sm font-semibold" />
                          <Badge tone="neutral">{v.posVi}</Badge>
                        </div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{v.viMeaning}</p>
                        {v.memoryTipVi && (
                          <p className="text-xs text-amber-700 dark:text-amber-300">
                            <strong>Mẹo nhớ:</strong> {v.memoryTipVi}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <AudioButton textZh={v.simplified} label="Nghe" />
                        <Button
                          size="sm"
                          variant={isExp ? "primary" : "secondary"}
                          onClick={() => setExpandedWordId(isExp ? null : v.id)}
                        >
                          {isExp ? "Thu gọn" : "Chiết tự & Ví dụ"}
                        </Button>
                      </div>
                    </div>

                    {isExp && (
                      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                        {v.compoundAnalysis && (
                          <p className="text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">Ghép từ:</strong>{" "}
                            {v.compoundAnalysis.summaryVi}
                          </p>
                        )}
                        {v.collocations.length > 0 && (
                          <p className="text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">Cụm hay dùng:</strong>{" "}
                            <span className="font-hanzi">{v.collocations.join(" · ")}</span>
                          </p>
                        )}
                        <div className="space-y-1.5">
                          {rawExs.map((ex, i) => (
                            <div
                              key={ex.id ?? i}
                              className="flex items-start justify-between gap-2 rounded-lg bg-[var(--bg-surface)] p-2.5"
                            >
                              <div>
                                <p className="font-hanzi text-base text-[var(--text-primary)]">{ex.zh}</p>
                                <PinyinText pinyin={ex.pinyin} className="text-[11px]" />
                                <p className="text-[var(--text-secondary)]">{ex.vi}</p>
                              </div>
                              <AudioButton textZh={ex.zh} label="Nghe" />
                            </div>
                          ))}
                        </div>
                        {wordChars.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold">Phân tích chữ Hán:</span>
                              {wordChars.map((ch) => (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => setExpandedHanziChar(ch)}
                                  className={`cursor-pointer rounded border px-2 py-0.5 font-hanzi text-sm ${
                                    activeHz === ch
                                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-bold"
                                      : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                                  }`}
                                >
                                  {ch}
                                </button>
                              ))}
                            </div>
                            {hzEntry && <CharacterBreakdownView hanzi={hzEntry} compact />}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PHẦN 3: NGỮ PHÁP */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Ngữ pháp gắn liền từ vựng của bài</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
              {lesson.lectureSteps.coreExplanationVi}
            </p>
            <p className="whitespace-pre-line rounded-lg bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
              <strong>Lưu ý cấu tạo và giới hạn sử dụng:</strong> {lesson.lectureSteps.componentBreakdownVi}
            </p>

            {lesson.grammarNotes && lesson.grammarNotes.length > 0 && (
              <div className="space-y-2.5">
                {lesson.grammarNotes.map((gn) => {
                  const gp = grammarMap.get(gn.grammarId);
                  return (
                    <div
                      key={gn.grammarId}
                      className="space-y-1.5 rounded-xl border border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/15 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-hanzi text-sm font-bold text-[var(--brand-jade)]">
                          {gp?.title ?? gn.grammarId} {gp?.pattern ? `(${gp.pattern})` : ""}
                        </span>
                        <Link
                          to={`/grammar?id=${gn.grammarId}`}
                          className="font-semibold text-[var(--brand-jade)] hover:underline"
                        >
                          Mở Grammar Academy
                        </Link>
                      </div>
                      <p className="text-[var(--text-primary)]">{gn.bridgeNoteVi}</p>
                      <div className="rounded bg-[var(--bg-surface)] p-2">
                        <p className="font-hanzi text-base">{gn.lessonExample.zh}</p>
                        <PinyinText pinyin={gn.lessonExample.pinyin} className="text-[11px]" />
                        <p className="text-[var(--text-secondary)]">{gn.lessonExample.vi}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {lesson.lectureSteps.simpleExamples.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Ví dụ minh họa trọng tâm</h3>
                {lesson.lectureSteps.simpleExamples.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-hanzi text-lg">{ex.zh}</p>
                      <PinyinText pinyin={ex.pinyin} className="text-xs font-medium" />
                      <p className="mt-0.5 text-sm">{ex.vi}</p>
                    </div>
                    <AudioButton textZh={ex.zh} label="Nghe" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PHẦN 4: CỤM TỪ THỰC DỤNG */}
        {step === 4 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Cụm từ thực dụng và câu nói tự nhiên</h2>
            {lesson.practicalPhrases && lesson.practicalPhrases.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                {lesson.practicalPhrases.map((pp) => (
                  <div
                    key={pp.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                  >
                    <div>
                      <p className="font-hanzi text-lg font-semibold text-[var(--text-primary)]">{pp.zh}</p>
                      <PinyinText pinyin={pp.pinyin} className="text-xs font-medium" />
                      <p className="mt-0.5 text-sm text-[var(--text-primary)]">{pp.vi}</p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">Tình huống: {pp.situationVi}</p>
                    </div>
                    <div className="flex justify-end">
                      <AudioButton textZh={pp.zh} label="Nghe" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">
                Các cụm từ thực dụng được tổng hợp từ từ vựng bài học trong Phần 2.
              </p>
            )}
          </div>
        )}

        {/* PHẦN 5: HỘI THOẠI THỰC TẾ + ROLEPLAY */}
        {step === 5 && (
          <div className="space-y-4">
            {allDialogues.map((dlg, dIdx) => {
              const roles = dlg.roles.length > 0 ? dlg.roles : Array.from(new Set(dlg.lines.map((l) => l.speaker)));
              return (
                <div key={dlg.id ?? dIdx} className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold">{dlg.titleVi}</h2>
                      <p className="text-xs text-[var(--text-muted)]">{dlg.contextVi}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-[var(--text-muted)]">Đóng vai:</span>
                      <Button
                        size="sm"
                        variant={roleplaySpeaker === null ? "primary" : "secondary"}
                        onClick={() => setRoleplaySpeaker(null)}
                      >
                        Xem cả 2 vai
                      </Button>
                      {roles.map((r) => (
                        <Button
                          key={r}
                          size="sm"
                          variant={roleplaySpeaker === r ? "primary" : "secondary"}
                          onClick={() => setRoleplaySpeaker(r)}
                        >
                          Tôi đóng vai {r}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {dlg.lines.map((ln, idx) => {
                      const lineKey = `${dlg.id}-${idx}`;
                      const isMasked = roleplaySpeaker === ln.speaker && !revealedRoleLines[lineKey];
                      return (
                        <div
                          key={idx}
                          className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-[var(--brand-jade)]">{ln.speaker}</span>
                            {isMasked ? (
                              <div className="mt-1 space-y-1">
                                <p className="text-xs italic text-[var(--text-muted)]">
                                  (Lượt của bạn: hãy tự nói câu tiếng Trung theo gợi ý nghĩa bên dưới)
                                </p>
                                <p className="text-sm font-medium text-[var(--text-primary)]">{ln.vi}</p>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setRevealedRoleLines((p) => ({ ...p, [lineKey]: true }))}
                                >
                                  Xem gợi ý đáp án
                                </Button>
                              </div>
                            ) : (
                              <>
                                <p className="font-hanzi text-lg">{ln.zh}</p>
                                <PinyinText pinyin={ln.pinyin} className="text-xs" />
                                <p className="text-sm text-[var(--text-secondary)]">{ln.vi}</p>
                              </>
                            )}
                          </div>
                          {!isMasked && (
                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              <AudioButton textZh={ln.zh} label="Nghe" />
                              <Button size="sm" variant="secondary" onClick={() => setKnowledgeSentence(ln.zh)}>
                                <GitBranch className="h-3.5 w-3.5" />
                                Truy ngược
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {"variationsVi" in dlg && dlg.variationsVi && dlg.variationsVi.length > 0 && (
                    <div className="rounded-lg bg-[var(--brand-jade-soft)]/30 p-2.5 text-xs">
                      <p className="font-semibold text-[var(--brand-jade)]">Biến thể tình huống giao tiếp:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
                        {dlg.variationsVi.map((vStr, vi) => (
                          <li key={vi}>{vStr}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
            <p className="rounded-lg bg-[var(--brand-jade-soft)]/40 p-3 text-xs">
              Nhiệm vụ thực tế: {lesson.lectureSteps.realWorldTaskVi}
            </p>
          </div>
        )}

        {/* PHẦN 6: LISTENING */}
        {step === 6 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Headphones className="h-4 w-4 text-[var(--brand-jade)]" />
                <h2 className="text-base font-semibold">Luyện nghe và nhận diện</h2>
                <Badge tone="neutral">Giọng tổng hợp trình duyệt (TTS)</Badge>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span>Tốc độ:</span>
                {[0.75, 0.9, 1.1].map((r) => (
                  <Button
                    key={r}
                    size="sm"
                    variant={ttsRate === r ? "primary" : "secondary"}
                    onClick={() => setTtsRate(r)}
                  >
                    {r}x
                  </Button>
                ))}
              </div>
            </div>

            {lesson.listeningSection?.items?.length ? (
              <div className="space-y-3">
                {lesson.listeningSection.items.map((item) => {
                  const picked = listenAnswers[item.id];
                  const isAnswered = picked !== undefined;
                  const isRight = picked === item.correctIndex;
                  return (
                    <div
                      key={item.id}
                      className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-[var(--text-primary)]">{item.promptVi}</p>
                        <Button size="sm" variant="secondary" onClick={() => speakChineseTts(item.audioTextZh, ttsRate)}>
                          <Volume2 className="h-3.5 w-3.5" />
                          Phát âm thanh TTS ({ttsRate}x)
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.options.map((opt, idx) => (
                          <Button
                            key={`${item.id}-${idx}`}
                            size="sm"
                            variant={
                              isAnswered
                                ? idx === item.correctIndex
                                  ? "primary"
                                  : picked === idx
                                    ? "danger"
                                    : "secondary"
                                : "secondary"
                            }
                            onClick={() => setListenAnswers((p) => ({ ...p, [item.id]: idx }))}
                          >
                            {opt}
                          </Button>
                        ))}
                      </div>
                      {isAnswered && (
                        <CorrectiveFeedbackCard
                          isCorrect={isRight}
                          promptVi={item.promptVi}
                          stimulusZh={item.audioTextZh}
                          stimulusPinyin={item.audioPinyin}
                          stimulusVi={item.audioVi}
                          userAnswer={item.options[picked]}
                          correctAnswer={item.options[item.correctIndex]}
                          optionsMeta={item.optionsMeta}
                          explanationVi={item.explanationVi}
                          ruleToRememberVi={item.toneSandhiNoteVi}
                          onRetry={() =>
                            setListenAnswers((p) => {
                              const cp = { ...p };
                              delete cp[item.id];
                              return cp;
                            })
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">
                Sử dụng các nút nghe trên câu ví dụ và hội thoại để luyện nghe nhắc lại (TTS).
              </p>
            )}
          </div>
        )}

        {/* PHẦN 7: SPEAKING */}
        {step === 7 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[var(--brand-jade)]" />
                <h2 className="text-base font-semibold">Câu hỏi Speaking và khung tự nói</h2>
              </div>
              <Link to="/pronunciation-lab" className="text-xs font-medium text-[var(--brand-jade)] hover:underline">
                Mở Lab Thanh điệu (F0)
              </Link>
            </div>

            {lesson.speakingSection?.prompts?.length ? (
              <div className="space-y-3">
                {lesson.speakingSection.prompts.map((sp) => {
                  const showModel = Boolean(shownSpeakingModels[sp.id]);
                  const myResp = speakingDrafts[sp.id] ?? "";
                  return (
                    <div
                      key={sp.id}
                      className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-hanzi text-lg font-bold text-[var(--text-primary)]">{sp.zh}</p>
                            {sp.isAdvanced && <Badge tone="amber">Mở rộng nâng cao</Badge>}
                          </div>
                          <PinyinText pinyin={sp.pinyin} className="text-xs" />
                          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{sp.vi}</p>
                        </div>
                        <AudioButton textZh={sp.zh} label="Nghe hỏi" />
                      </div>

                      {sp.keywordHints.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--text-muted)]">Từ khóa gợi ý:</span>
                          {sp.keywordHints.map((kw, ki) => (
                            <Badge key={ki} tone="neutral">
                              {kw.zh} ({kw.pinyin}): {kw.vi}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                        <p className="font-semibold text-[var(--brand-jade)]">Khung câu biến tấu theo bản thân:</p>
                        <p className="font-hanzi text-sm">{sp.sentenceFrameZh}</p>
                        <PinyinText pinyin={sp.sentenceFramePinyin} className="text-[11px]" />
                        <p className="text-[var(--text-secondary)]">{sp.sentenceFrameVi}</p>
                        <p className="mt-1 text-[11px] text-[var(--text-muted)]">{sp.personalizeHintVi}</p>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={myResp}
                          onChange={(e) => setSpeakingDrafts((p) => ({ ...p, [sp.id]: e.target.value }))}
                          placeholder="Ghi nháp câu trả lời theo ý riêng của bạn..."
                          className="font-hanzi flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            void handleSaveSpeakingToPlaybook(
                              sp.id,
                              myResp.trim() || sp.simpleModel.zh,
                              sp.simpleModel.pinyin,
                              sp.simpleModel.vi
                            )
                          }
                        >
                          <BookMarked className="h-3.5 w-3.5" />
                          Lưu vào Playbook
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setShownSpeakingModels((p) => ({ ...p, [sp.id]: !showModel }))}
                        >
                          {showModel ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          {showModel ? "Ẩn câu mẫu" : "Xem câu mẫu"}
                        </Button>
                      </div>

                      {showModel && (
                        <div className="space-y-2 rounded-lg bg-[var(--brand-jade-soft)]/25 p-2.5">
                          <div>
                            <p className="font-semibold text-[var(--brand-jade)]">Câu mẫu đơn giản:</p>
                            <p className="font-hanzi text-base">{sp.simpleModel.zh}</p>
                            <PinyinText pinyin={sp.simpleModel.pinyin} className="text-[11px]" />
                            <p className="text-[var(--text-secondary)]">{sp.simpleModel.vi}</p>
                          </div>
                          {sp.extendedModel && (
                            <div className="border-t border-[var(--border-subtle)] pt-1.5">
                              <p className="font-semibold text-[var(--text-primary)]">Câu mẫu mở rộng:</p>
                              <p className="font-hanzi text-base">{sp.extendedModel.zh}</p>
                              <PinyinText pinyin={sp.extendedModel.pinyin} className="text-[11px]" />
                              <p className="text-[var(--text-secondary)]">{sp.extendedModel.vi}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">Đang cập nhật câu hỏi Speaking cho bài này.</p>
            )}
          </div>
        )}

        {/* PHẦN 8: READING (THINK IN CHINESE + JUST READ) */}
        {step === 8 && (
          <div className="space-y-4">
            {lesson.readingSection ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-hanzi text-xl font-bold">{lesson.readingSection.titleZh}</h2>
                    {!justRead && (
                      <>
                        <PinyinText pinyin={lesson.readingSection.titlePinyin} className="text-xs" />
                        <p className="text-sm font-medium text-[var(--text-secondary)]">
                          {lesson.readingSection.titleVi} ({lesson.readingSection.charCount} chữ)
                        </p>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <AudioButton textZh={readingFullZh} label="Nghe cả bài" />
                    <Button
                      size="sm"
                      variant={justRead ? "primary" : "secondary"}
                      onClick={() => setJustRead((v) => !v)}
                    >
                      {justRead ? "Thoát Just Read" : "Just Read (Chỉ đọc)"}
                    </Button>
                  </div>
                </div>

                {!justRead && (
                  <div className="flex flex-wrap gap-2 rounded-lg bg-[var(--bg-canvas)] p-2.5 text-xs">
                    <label className="flex cursor-pointer items-center gap-1">
                      <input type="checkbox" checked={showReadingChunks} onChange={(e) => setShowReadingChunks(e.target.checked)} />
                      Chia cụm nghĩa
                    </label>
                    <label className="flex cursor-pointer items-center gap-1">
                      <input type="checkbox" checked={showReadingSimpleZh} onChange={(e) => setShowReadingSimpleZh(e.target.checked)} />
                      Tiếng Trung đơn giản hơn
                    </label>
                    <label className="flex cursor-pointer items-center gap-1">
                      <input type="checkbox" checked={showReadingPinyin} onChange={(e) => setShowReadingPinyin(e.target.checked)} />
                      Hiện Pinyin
                    </label>
                    <label className="flex cursor-pointer items-center gap-1">
                      <input type="checkbox" checked={showReadingVi} onChange={(e) => setShowReadingVi(e.target.checked)} />
                      Hiện nghĩa Việt
                    </label>
                  </div>
                )}

                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  {lesson.readingSection.sentences.map((s) => (
                    <div key={s.index} className="space-y-1 border-b border-[var(--border-subtle)]/60 pb-2.5 last:border-b-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-hanzi text-lg leading-relaxed text-[var(--text-primary)]">
                          {showReadingChunks && !justRead ? s.chunks.join("  /  ") : s.zh}
                        </p>
                        {!justRead && <AudioButton textZh={s.zh} label="Nghe" />}
                      </div>
                      {!justRead && showReadingSimpleZh && s.simpleZhGloss && (
                        <p className="rounded bg-[var(--brand-jade-soft)]/25 px-2 py-0.5 text-xs text-[var(--brand-jade)]">
                          Diễn giải dễ hơn: <span className="font-hanzi">{s.simpleZhGloss}</span>
                        </p>
                      )}
                      {!justRead && showReadingPinyin && <PinyinText pinyin={s.pinyin} className="text-xs" />}
                      {!justRead && showReadingVi && <p className="text-sm text-[var(--text-secondary)]">{s.vi}</p>}
                    </div>
                  ))}
                </div>

                {!justRead && lesson.readingSection.supplementVocabNotes.length > 0 && (
                  <div className="space-y-1.5 rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="font-semibold text-[var(--text-primary)]">Chú thích từ bổ trợ trong bài đọc:</p>
                    <div className="flex flex-wrap gap-2">
                      {lesson.readingSection.supplementVocabNotes.map((sn, i) => (
                        <Badge key={i} tone="neutral">
                          {sn.word} ({sn.pinyin}): {sn.vi}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {!justRead && lesson.readingSection.questions.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold">Câu hỏi đọc hiểu nội dung</h3>
                    {lesson.readingSection.questions.map((q) => {
                      const picked = readingAnswers[q.id];
                      const answered = picked !== undefined;
                      const ok = picked === q.correctIndex;
                      return (
                        <div
                          key={q.id}
                          className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                        >
                          <p className="text-sm font-medium">{q.promptVi}</p>
                          <div className="flex flex-wrap gap-2">
                            {q.options.map((opt, idx) => (
                              <Button
                                key={`${q.id}-${idx}`}
                                size="sm"
                                variant={
                                  answered
                                    ? idx === q.correctIndex
                                      ? "primary"
                                      : picked === idx
                                        ? "danger"
                                        : "secondary"
                                    : "secondary"
                                }
                                onClick={() => setReadingAnswers((p) => ({ ...p, [q.id]: idx }))}
                              >
                                {opt}
                              </Button>
                            ))}
                          </div>
                          {answered && (
                            <CorrectiveFeedbackCard
                              isCorrect={ok}
                              promptVi={q.promptVi}
                              userAnswer={q.options[picked]}
                              correctAnswer={q.options[q.correctIndex]}
                              optionsMeta={q.optionsMeta}
                              evidenceQuote={
                                q.evidenceQuoteZh
                                  ? {
                                      zh: q.evidenceQuoteZh,
                                      pinyin: q.evidenceQuotePinyin ?? "",
                                      vi: q.evidenceQuoteVi ?? ""
                                    }
                                  : undefined
                              }
                              explanationVi={q.explanationVi}
                            />
                          )}
                        </div>
                      );
                    })}
                    <p className="rounded-lg bg-[var(--brand-jade-soft)]/30 p-3 text-xs">
                      <strong>Gợi ý kể lại bài đọc:</strong> {lesson.readingSection.retellPromptVi}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">Bài đọc đang được cập nhật.</p>
            )}
          </div>
        )}

        {/* PHẦN 9: WRITING */}
        {step === 9 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <PenLine className="h-4 w-4 text-[var(--brand-jade)]" />
              <h2 className="text-base font-semibold">Viết câu và vận dụng ngữ cảnh</h2>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Hệ thống chấp nhận nhiều câu đúng hợp lệ. Phản hồi offline kiểm tra chữ Hán, từ khóa mục tiêu và lỗi thường gặp của người Việt; với câu mở tự do, bạn có thể sao chép gợi ý kiểm tra bằng Gemini Ultra.
            </p>

            {lesson.writingSection?.tasks?.length ? (
              <div className="space-y-4">
                {lesson.writingSection.tasks.map((wt) => {
                  const val = writingDrafts[wt.id] ?? "";
                  const rep = writingReports[wt.id];
                  return (
                    <div
                      key={wt.id}
                      className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs"
                    >
                      <p className="text-sm font-medium text-[var(--text-primary)]">{wt.promptVi}</p>
                      {wt.targetWords.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          <span className="text-[var(--text-muted)]">Từ gợi ý:</span>
                          {wt.targetWords.map((tw) => (
                            <Badge key={tw} tone="jade">
                              {tw}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <textarea
                        rows={3}
                        value={val}
                        onChange={(e) => setWritingDrafts((p) => ({ ...p, [wt.id]: e.target.value }))}
                        placeholder="Viết câu hoặc đoạn ngắn tiếng Trung của bạn vào đây..."
                        className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-base"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={!val.trim()}
                          onClick={() => {
                            const report = evaluateChineseWriting(val, {
                              hskLevel: lesson.hskLevel,
                              targetWords: wt.targetWords,
                              minChars: wt.minChars,
                              taskType: "make_sentence"
                            });
                            setWritingReports((p) => ({ ...p, [wt.id]: report }));
                          }}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Kiểm tra sơ bộ offline
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const promptText = `${wt.geminiUltraPromptVi}\n\nBài viết của tôi:\n${val || "(chưa nhập)"}`;
                            void navigator.clipboard?.writeText(promptText);
                            setSavedNotice("Đã sao chép prompt chấm bài chi tiết cho Gemini Ultra.");
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Sao chép prompt Gemini Ultra
                        </Button>
                      </div>
                      {rep && (
                        <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                          <p className="font-semibold text-[var(--brand-jade)]">{rep.summaryVi}</p>
                          {rep.diagnostics.map((d, di) => (
                            <p key={di} className="text-[var(--text-secondary)]">
                              · <strong>{d.categoryLabelVi}:</strong> {d.explanationVi} (Gợi ý: {d.minimalFix})
                            </p>
                          ))}
                        </div>
                      )}
                      <details className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                        <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
                          Xem các phương án tham khảo ({wt.sampleAnswers.length} mẫu)
                        </summary>
                        <div className="mt-2 space-y-2">
                          {wt.sampleAnswers.map((sa, si) => (
                            <div key={si}>
                              <p className="font-hanzi text-base">{sa.zh}</p>
                              <PinyinText pinyin={sa.pinyin} className="text-[11px]" />
                              <p className="text-[var(--text-secondary)]">{sa.vi}</p>
                            </div>
                          ))}
                        </div>
                      </details>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">Hãy tự đặt 2-3 câu sử dụng từ mới và ngữ pháp của bài.</p>
            )}
          </div>
        )}

        {/* PHẦN 10: ÔN TẬP TỔNG HỢP + CHỮA LỖI + FSRS */}
        {step === 10 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Ôn tập tổng hợp, chữa lỗi và lên lịch FSRS</h2>

            {[
              { title: "Bài tập có hướng dẫn", list: lesson.guidedDrills },
              { title: "Bài tập tự vận dụng", list: lesson.independentDrills },
              { title: "Bài tập chuyển hóa ngữ cảnh", list: lesson.transferDrills }
            ].map(
              (group) =>
                group.list.length > 0 && (
                  <div key={group.title} className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{group.title}</h3>
                    {group.list.map((dr) => {
                      const val = answers[dr.id] ?? "";
                      const status = checked[dr.id];
                      return (
                        <div
                          key={dr.id}
                          className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                        >
                          <p className="text-sm font-medium">{dr.promptVi}</p>
                          {dr.promptZh && <p className="font-hanzi text-lg">{dr.promptZh}</p>}
                          {dr.options ? (
                            <div className="flex flex-wrap gap-2">
                              {dr.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setAnswers((p) => ({ ...p, [dr.id]: opt }))}
                                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${
                                    val === opt
                                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-medium"
                                      : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <input
                              type="text"
                              value={val}
                              onChange={(e) => setAnswers((p) => ({ ...p, [dr.id]: e.target.value }))}
                              placeholder="Nhập câu trả lời bằng tiếng Trung..."
                              className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-base"
                            />
                          )}
                          <div>
                            <Button size="sm" onClick={() => void handleCheckDrill(dr.id, dr)}>
                              Kiểm tra
                            </Button>
                          </div>
                          {status !== undefined && (
                            <CorrectiveFeedbackCard
                              isCorrect={status}
                              promptVi={dr.promptVi}
                              stimulusZh={dr.promptZh}
                              stimulusPinyin={dr.promptPinyin}
                              stimulusVi={dr.promptZhVi}
                              userAnswer={val || "(bỏ trống)"}
                              correctAnswer={Array.isArray(dr.answer) ? dr.answer[0] ?? "" : dr.answer}
                              correctAnswerPinyin={dr.answerPinyin}
                              correctAnswerVi={dr.answerVi}
                              fullSentenceZh={dr.fullSentenceZh}
                              fullSentencePinyin={dr.fullSentencePinyin}
                              fullSentenceVi={dr.fullSentenceVi}
                              optionsMeta={dr.optionsMeta}
                              explanationVi={dr.explanationVi}
                              similarExamples={dr.similarExample ? [dr.similarExample] : undefined}
                              onOpenKnowledgeMap={(zh) => setKnowledgeSentence(zh)}
                              onRetry={() => {
                                setChecked((p) => {
                                  const next = { ...p };
                                  delete next[dr.id];
                                  return next;
                                });
                                setAnswers((p) => {
                                  const next = { ...p };
                                  delete next[dr.id];
                                  return next;
                                });
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
            )}

            <div className="space-y-3 rounded-xl border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/20 p-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Khi xác nhận hoàn thành bài học, {lesson.newVocabIds.length} từ vựng và {lesson.newHanziChars.length} chữ Hán mới sẽ được đưa vào hàng đợi FSRS 8 chiều.
              </p>
              {completed ? (
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--brand-jade)]">
                  <CheckCircle2 className="h-5 w-5" />
                  Đã hoàn thành bài học và lên lịch ôn tập.
                </div>
              ) : (
                <Button onClick={() => void handleFinishLesson()}>
                  Hoàn thành bài học và lưu lịch ôn
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-between border-t border-[var(--border-subtle)] pt-4">
          <Button
            variant="secondary"
            size="sm"
            disabled={step === 1}
            onClick={() => void persistStepProgress(Math.max(1, step - 1))}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Bước trước
          </Button>
          <Button
            size="sm"
            disabled={step === 10}
            onClick={() => void persistStepProgress(Math.min(10, step + 1))}
          >
            Bước tiếp theo
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </Card>

      {/* Liên kết Ngữ pháp trọng tâm & ôn lại */}
      {(() => {
        const dialogueText = lesson.dialogue?.lines.map((l) => l.zh).join(" ") ?? "";
        const detected = dialogueText
          ? detectGrammarInText(dialogueText, grammarList, lesson.hskLevel, 8)
              .map((m) => grammarMap.get(m.grammarId))
              .filter((g): g is GrammarPoint => Boolean(g))
          : [];
        const focusIdSet = new Set(focusGrammarPoints.map((g) => g.id));
        const reviewPoints = detected.filter((g) => g.hskLevel < lesson.hskLevel && !focusIdSet.has(g.id));
        if (focusGrammarPoints.length === 0 && reviewPoints.length === 0) return null;
        return (
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--brand-jade)]">
                <BookOpen className="h-4 w-4" />
                Ngữ pháp liên kết Grammar Academy
              </h2>
              <Link to={`/grammar?level=${lesson.hskLevel}`} className="text-xs font-medium text-[var(--brand-jade)] hover:underline">
                Mở Cẩm nang HSK {lesson.hskLevel}
              </Link>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {focusGrammarPoints.map((gp) => (
                <Link
                  key={gp.id}
                  to={`/grammar?id=${gp.id}`}
                  className="rounded-lg border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/25 p-2.5 text-xs hover:border-[var(--brand-jade)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hanzi font-bold text-[var(--text-primary)]">{gp.hanziHeadword ?? gp.pattern}</span>
                    <Badge tone="jade">HSK {gp.hskLevel}</Badge>
                  </div>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{gp.simpleMeaningVi}</p>
                </Link>
              ))}
            </div>
            {reviewPoints.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {reviewPoints.map((gp) => (
                  <Link
                    key={gp.id}
                    to={`/grammar?id=${gp.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs hover:border-[var(--brand-jade)]"
                  >
                    <span className="font-hanzi font-semibold">{gp.hanziHeadword ?? gp.pattern}</span>
                    <span className="text-[var(--text-muted)]">(HSK {gp.hskLevel})</span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        );
      })()}

      {/* Thanh 7 nút Dạy lại kiến thức offline */}
      <Card className="space-y-3">
        <p className="text-xs font-semibold text-[var(--text-secondary)]">
          Cần hỗ trợ thêm ở phần này? Bấm nút bên dưới để học lại tức thì (100% offline):
        </p>
        <div className="flex flex-wrap gap-2">
          {RESCUE_BUTTONS.map((btn) => (
            <Button
              key={btn.key}
              size="sm"
              variant={rescueTool === btn.key ? "primary" : "secondary"}
              onClick={() => setRescueTool((r) => (r === btn.key ? null : btn.key))}
            >
              {btn.label}
            </Button>
          ))}
          <Button size="sm" variant="secondary" onClick={() => setPlaybookOpen(true)}>
            <BookMarked className="h-3.5 w-3.5" />
            Mở Playbook mẫu câu
          </Button>
        </div>
        {RESCUE_BUTTONS.length === 7 && rescueTool && (
          <LessonRescueSection activeTool={rescueTool} lesson={lesson} vocabMap={vocabMap} />
        )}
      </Card>

      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
      <PlaybookQuickDrawer open={playbookOpen} onClose={() => setPlaybookOpen(false)} examLock={false} initialFocus="sentence" />
    </div>
  );
};
