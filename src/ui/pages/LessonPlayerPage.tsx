import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookMarked, BookOpen, CheckCircle2, GitBranch } from "lucide-react";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { checkExerciseAnswer, LESSON_STEPS_META } from "@domain/curriculum/lessonEngine";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { detectGrammarInText } from "@domain/grammar/grammarContextDetector";
import type { GrammarPoint, HskLevel, Lesson, VocabEntry } from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { loadVocabForLevels } from "@infra/data/vocabLoader";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { LessonRescueSection, RESCUE_BUTTONS, type RescueToolKey } from "@ui/components/LessonRescueSection";

export const LessonPlayerPage: React.FC = () => {
  const { prefs } = useAppState();
  const { lessonId } = useParams();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [vocabMap, setVocabMap] = useState<Map<string, VocabEntry>>(new Map());
  const [grammarMap, setGrammarMap] = useState<Map<string, GrammarPoint>>(new Map());
  const [grammarList, setGrammarList] = useState<GrammarPoint[]>([]);
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rescueTool, setRescueTool] = useState<RescueToolKey | null>(null);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      fetch("/data/lessons.json")
        .then((r) => (r.ok ? (r.json() as Promise<Lesson[]>) : []))
        .catch(() => [] as Lesson[]),
      lessonId ? db.lessonProgress.get(lessonId) : Promise.resolve(undefined)
    ]).then(async ([lessons, savedProgress]) => {
      const found = lessons.find((l) => l.id === lessonId) ?? null;
      const levelsNeeded: HskLevel[] = found
        ? Array.from(new Set<HskLevel>([1, found.hskLevel]))
        : [prefs.currentEstimatedLevel];
      const vocabs = await loadVocabForLevels(levelsNeeded);
      const grams = await loadGrammarIndex().catch(() => [] as GrammarPoint[]);
      if (!active) return;
      setLesson(found);
      setVocabMap(new Map(vocabs.map((v) => [v.id, v])));
      setGrammarList(grams);
      setGrammarMap(new Map(grams.map((g) => [g.id, g])));
      if (savedProgress && found) {
        setStep(Math.min(10, Math.max(1, savedProgress.currentStep)));
        setCompleted(savedProgress.completedAt !== null);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [lessonId, prefs.currentEstimatedLevel]);

  const persistStepProgress = async (nextStep: number) => {
    setStep(nextStep);
    if (!lesson) return;
    const prev = await db.lessonProgress.get(lesson.id);
    const doneSteps = Array.from(new Set([...(prev?.completedSteps ?? []), step])).sort((a, b) => a - b);
    await db.lessonProgress.put({
      lessonId: lesson.id,
      hskLevel: lesson.hskLevel,
      currentStep: nextStep,
      completedSteps: doneSteps,
      completedAt: prev?.completedAt ?? null,
      lastStudiedAt: new Date().toISOString(),
      score: prev?.score ?? 0
    });
  };

  const handleCheckDrill = async (drillId: string, item: Lesson["guidedDrills"][number]) => {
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

  const handleFinishLesson = async () => {
    if (!lesson) return;
    const now = new Date().toISOString();
    await db.lessonProgress.put({
      lessonId: lesson.id,
      hskLevel: lesson.hskLevel,
      currentStep: 10,
      completedSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      completedAt: now,
      lastStudiedAt: now,
      score: 100
    });

    // Đưa từ mới vào hàng đợi FSRS đủ các chiều kỹ năng áp dụng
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
        if (!exists) {
          await db.fsrsCards.put(card);
        }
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
          subtitle={`Mã bài học "${lessonId ?? ""}" chưa có trong kho bài giảng hoặc đang thuộc đợt biên soạn tiếp theo.`}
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${lesson.titleVi} (${lesson.titleZh})`}
        subtitle={`HSK ${lesson.hskLevel} · Bước ${step}/10: ${currentMeta.titleVi}`}
        actions={
          <Link to={`/hsk/${lesson.hskLevel}`}>
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Về Học viện HSK {lesson.hskLevel}
            </Button>
          </Link>
        }
      />

      {/* Thanh 10 bước */}
      <div className="flex flex-wrap gap-1.5">
        {LESSON_STEPS_META.map((m) => (
          <button
            key={m.stepNumber}
            type="button"
            onClick={() => void persistStepProgress(m.stepNumber)}
            className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium ${
              m.stepNumber === step
                ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                : m.stepNumber < step
                ? "border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {m.stepNumber}. {m.titleVi}
          </button>
        ))}
      </div>

      <Card className="space-y-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">{currentMeta.purposeVi}</p>

        {step === 1 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Ôn kiến thức liên quan</h2>
            <p className="text-sm">{lesson.lectureSteps.warmUpReviewVi}</p>
            <div className="flex flex-wrap gap-2">
              {lesson.newVocabIds.map((vid) => {
                const v = vocabMap.get(vid);
                return (
                  <Badge key={vid} tone="jade">
                    {v ? `${v.simplified} (${v.pinyinDisplay}) - ${v.viMeaning}` : vid}
                  </Badge>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Giải thích bản chất</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">
              {lesson.lectureSteps.coreExplanationVi}
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Ví dụ đơn giản</h2>
            {lesson.lectureSteps.simpleExamples.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-hanzi text-xl">{ex.zh}</p>
                  <PinyinText pinyin={ex.pinyin} className="text-xs font-medium" />
                  <p className="mt-1 text-sm">{ex.vi}</p>
                </div>
                <AudioButton textZh={ex.zh} label="Nghe" />
              </div>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Phân tích từng phần và giới hạn sử dụng</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">
              {lesson.lectureSteps.componentBreakdownVi}
            </p>
          </div>
        )}

        {(step === 5 || step === 6 || step === 8) && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">{currentMeta.titleVi}</h2>
            {(step === 5
              ? lesson.guidedDrills
              : step === 6
              ? lesson.independentDrills
              : lesson.transferDrills
            ).map((dr) => {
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
                  <div className="flex items-center gap-2">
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
        )}

        {step === 7 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Lỗi thường gặp cần tránh</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm">
              {lesson.lectureSteps.commonMistakesVi.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {step === 9 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">{lesson.dialogue.titleVi}</h2>
            <p className="text-xs text-[var(--text-muted)]">{lesson.dialogue.contextVi}</p>
            <div className="space-y-2">
              {lesson.dialogue.lines.map((ln, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <span className="text-xs font-semibold text-[var(--brand-jade)]">{ln.speaker}</span>
                    <p className="font-hanzi text-lg">{ln.zh}</p>
                    <PinyinText pinyin={ln.pinyin} className="text-xs" />
                    <p className="text-sm text-[var(--text-secondary)]">{ln.vi}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <AudioButton textZh={ln.zh} label="Nghe" />
                    <Button size="sm" variant="secondary" onClick={() => setKnowledgeSentence(ln.zh)}>
                      <GitBranch className="h-3.5 w-3.5" />
                      Truy ngược tiên quyết
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <p className="rounded-lg bg-[var(--brand-jade-soft)]/50 p-3 text-xs">
              Nhiệm vụ thực tế: {lesson.lectureSteps.realWorldTaskVi}
            </p>
          </div>
        )}

        {step === 10 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Hoàn thành bài học và lên lịch ôn FSRS</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Khi bấm xác nhận hoàn thành, {lesson.newVocabIds.length} từ vựng mới của bài sẽ được đưa vào hàng đợi ôn tập FSRS để nhắc lại đúng thời điểm sắp quên.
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

      {/* Ngữ pháp của bài học (tách trọng tâm mới và ôn lại từ hội thoại) */}
      {(() => {
        const focusPoints = lesson.newGrammarIds
          .map((gid) => grammarMap.get(gid))
          .filter((g): g is GrammarPoint => Boolean(g));
        const dialogueText = lesson.dialogue?.lines.map((l) => l.zh).join(" ") ?? "";
        const detected = dialogueText
          ? detectGrammarInText(dialogueText, grammarList, lesson.hskLevel, 8)
              .map((m) => grammarMap.get(m.grammarId))
              .filter((g): g is GrammarPoint => Boolean(g))
          : [];
        const focusIdSet = new Set(focusPoints.map((g) => g.id));
        const reviewPoints = detected.filter(
          (g) => g.hskLevel < lesson.hskLevel && !focusIdSet.has(g.id)
        );
        if (focusPoints.length === 0 && reviewPoints.length === 0) return null;
        return (
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--brand-jade)]">
                <BookOpen className="h-4 w-4" />
                Ngữ pháp của bài
              </h2>
              <Link to={`/grammar?level=${lesson.hskLevel}`} className="text-xs font-medium text-[var(--brand-jade)] hover:underline">
                Mở toàn bộ Cẩm nang HSK {lesson.hskLevel}
              </Link>
            </div>
            {focusPoints.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">Cấu trúc trọng tâm của bài:</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {focusPoints.map((gp) => (
                    <Link
                      key={gp.id}
                      to={`/grammar?id=${gp.id}`}
                      className="rounded-lg border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/25 p-2.5 text-xs hover:border-[var(--brand-jade)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-hanzi font-bold text-[var(--text-primary)]">
                          {gp.hanziHeadword ?? gp.pattern}
                        </span>
                        <Badge tone="jade">HSK {gp.hskLevel}</Badge>
                      </div>
                      <p className="mt-0.5 text-[var(--text-secondary)]">{gp.simpleMeaningVi}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {reviewPoints.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Cấu trúc cũ xuất hiện trong hội thoại (cần ôn lại):</p>
                <div className="flex flex-wrap gap-1.5">
                  {reviewPoints.map((gp) => (
                    <Link
                      key={gp.id}
                      to={`/grammar?id=${gp.id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs hover:border-[var(--brand-jade)]"
                    >
                      <span className="font-hanzi font-semibold text-[var(--text-primary)]">
                        {gp.hanziHeadword ?? gp.pattern}
                      </span>
                      <span className="text-[var(--text-muted)]">(HSK {gp.hskLevel})</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </Card>
        );
      })()}

      {/* Thanh 7 nút Dạy lại kiến thức hoạt động hoàn toàn offline */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Cần hỗ trợ thêm ở phần này? Bấm nút bên dưới để học lại tức thì (100% offline):
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={rescueTool === "not_understood" ? "primary" : "secondary"} onClick={() => setRescueTool((r) => (r === "not_understood" ? null : "not_understood"))}>
            Tôi chưa hiểu
          </Button>
          <Button size="sm" variant={rescueTool === "reexplain" ? "primary" : "secondary"} onClick={() => setRescueTool((r) => (r === "reexplain" ? null : "reexplain"))}>
            Giải thích lại
          </Button>
          <Button size="sm" variant={rescueTool === "easier_example" ? "primary" : "secondary"} onClick={() => setRescueTool((r) => (r === "easier_example" ? null : "easier_example"))}>
            Cho ví dụ dễ hơn
          </Button>
          <Button size="sm" variant={rescueTool === "more_visuals" ? "primary" : "secondary"} onClick={() => setRescueTool((r) => (r === "more_visuals" ? null : "more_visuals"))}>
            Cho thêm hình minh họa
          </Button>
          <Button size="sm" variant={rescueTool === "why_wrong" ? "primary" : "secondary"} onClick={() => setRescueTool((r) => (r === "why_wrong" ? null : "why_wrong"))}>
            Tại sao câu này sai?
          </Button>
          <Button size="sm" variant={rescueTool === "practice_more" ? "primary" : "secondary"} onClick={() => setRescueTool((r) => (r === "practice_more" ? null : "practice_more"))}>
            Luyện thêm
          </Button>
          <Button size="sm" variant={rescueTool === "related_review" ? "primary" : "secondary"} onClick={() => setRescueTool((r) => (r === "related_review" ? null : "related_review"))}>
            Ôn kiến thức liên quan
          </Button>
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
      <PlaybookQuickDrawer
        open={playbookOpen}
        onClose={() => setPlaybookOpen(false)}
        examLock={false}
        initialFocus="sentence"
      />
    </div>
  );
};
