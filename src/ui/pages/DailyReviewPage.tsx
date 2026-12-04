import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Filter } from "lucide-react";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import {
  computeAdaptiveQueueBudget,
  scheduleFSRSReview,
  SKILL_DIMENSION_LABELS_VI,
  type FSRSGrade
} from "@domain/fsrs/fsrsEngine";
import type { ConfusableGroup, ErrorEntry, FSRSCardState, HanziEntry, VocabEntry } from "@domain/schemas";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

type ReviewDeckFilter =
  | "due_today"
  | "new_cards"
  | "hard_cards"
  | "lapsed_cards"
  | "confusable_items"
  | "same_radical"
  | "same_level"
  | "homophones"
  | "error_history"
  | "visual_cards";

const DECK_OPTIONS: Array<{ id: ReviewDeckFilter; labelVi: string }> = [
  { id: "due_today", labelVi: "Đến hạn hôm nay" },
  { id: "new_cards", labelVi: "Từ mới" },
  { id: "hard_cards", labelVi: "Từ khó" },
  { id: "lapsed_cards", labelVi: "Từ đã quên" },
  { id: "confusable_items", labelVi: "Từ dễ nhầm" },
  { id: "same_radical", labelVi: "Từ cùng bộ thủ" },
  { id: "same_level", labelVi: "Theo cấp độ đang học" },
  { id: "homophones", labelVi: "Từ đồng âm" },
  { id: "error_history", labelVi: "Chữ viết sai & lỗi ngữ pháp" },
  { id: "visual_cards", labelVi: "Từ vựng có hình ảnh" }
];

export const DailyReviewPage: React.FC = () => {
  const { prefs } = useAppState();
  const [deck, setDeck] = useState<ReviewDeckFilter>("due_today");
  const [cards, setCards] = useState<FSRSCardState[]>([]);
  const [vocabMap, setVocabMap] = useState<Map<string, VocabEntry>>(new Map());
  const [hanziMap, setHanziMap] = useState<Map<string, HanziEntry>>(new Map());
  const [confusables, setConfusables] = useState<ConfusableGroup[]>([]);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [recallInput, setRecallInput] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);

  useEffect(() => {
    void Promise.all([
      db.fsrsCards.toArray(),
      db.errors.toArray(),
      fetch("/data/vocab/hsk-all.json").then((r) => r.json() as Promise<VocabEntry[]>),
      fetch("/data/hanzi/hsk-all.json").then((r) => r.json() as Promise<HanziEntry[]>),
      fetch("/data/confusables.json")
        .then((r) => (r.ok ? (r.json() as Promise<ConfusableGroup[]>) : []))
        .catch(() => [] as ConfusableGroup[])
    ]).then(([c, errs, vocabs, hanzis, confs]) => {
      setCards(c);
      setErrors(errs);
      setVocabMap(new Map(vocabs.map((v) => [v.id, v])));
      setHanziMap(new Map(hanzis.map((h) => [h.char, h])));
      setConfusables(confs);
    });
  }, []);

  const nowIso = new Date().toISOString();
  const budget = useMemo(
    () =>
      computeAdaptiveQueueBudget({
        allCards: cards,
        dailyMinutes: prefs.dailyMinutes,
        recentErrorRate: cards.length ? Math.min(1, errors.length / Math.max(10, cards.length)) : 0,
        nowIso
      }),
    [cards, prefs.dailyMinutes, errors.length, nowIso]
  );

  const filteredQueue = useMemo(() => {
    const confWords = new Set(confusables.flatMap((g) => g.items));
    const errIds = new Set(errors.map((e) => e.relatedKnowledgeId));

    // Đếm từ đồng âm (cùng pinyinPlain)
    const pyFreq = new Map<string, number>();
    for (const v of vocabMap.values()) {
      pyFreq.set(v.pinyinPlain, (pyFreq.get(v.pinyinPlain) ?? 0) + 1);
    }

    return cards.filter((c) => {
      const v = c.entityType === "vocab" ? vocabMap.get(c.entityId) : undefined;
      switch (deck) {
        case "due_today":
          return c.dueAt <= nowIso;
        case "new_cards":
          return c.state === "new" || c.reps === 0;
        case "hard_cards":
          return c.difficulty >= 6.5;
        case "lapsed_cards":
          return c.lapses > 0 || c.state === "relearning";
        case "confusable_items":
          return v ? confWords.has(v.simplified) : false;
        case "same_radical": {
          const ch = v?.componentChars[0];
          const hz = ch ? hanziMap.get(ch) : undefined;
          return Boolean(hz && (hz.radical === "氵" || hz.radical === "讠" || hz.radical === "亻" || hz.radical === "口" || hz.radical === "心" || hz.radical === "忄"));
        }
        case "same_level":
          return c.hskLevel === prefs.currentEstimatedLevel;
        case "homophones":
          return v ? (pyFreq.get(v.pinyinPlain) ?? 0) > 1 : false;
        case "error_history":
          return errIds.has(c.entityId) || c.lapses > 0;
        case "visual_cards":
          return Boolean(v?.assetPath);
      }
    });
  }, [cards, deck, nowIso, confusables, errors, vocabMap, hanziMap, prefs.currentEstimatedLevel]);

  const currentCard = filteredQueue[0] ?? null;
  const currentVocab =
    currentCard && currentCard.entityType === "vocab"
      ? vocabMap.get(currentCard.entityId)
      : undefined;

  const handleGrade = async (grade: FSRSGrade) => {
    if (!currentCard) return;
    const now = new Date();
    const updated = scheduleFSRSReview(currentCard, grade, now);
    await db.fsrsCards.put(updated);
    await db.studyLogs.add({
      dateKey: now.toISOString().slice(0, 10),
      minutes: 1,
      module: "review",
      itemsReviewed: 1,
      correctCount: grade >= 2 ? 1 : 0,
      skillDimension: currentCard.dimension
    });

    if (grade === 1 && currentVocab) {
      await db.errors.put({
        id: `err-rev-${currentVocab.id}-${currentCard.dimension}`,
        module: "vocabulary",
        category: currentCard.dimension === "tone_accuracy" ? "tone_or_pinyin" : "word_choice",
        hskLevel: currentVocab.hskLevel,
        originalInput: recallInput || "(quên khi ôn tập)",
        correctedAnswer: `${currentVocab.simplified} (${currentVocab.pinyinDisplay})`,
        explanationVi: `Ôn lại chiều "${SKILL_DIMENSION_LABELS_VI[currentCard.dimension]}": ${currentVocab.viMeaning}`,
        relatedKnowledgeId: currentVocab.id,
        relatedKnowledgeLabel: currentVocab.simplified,
        occurrences: 1,
        detectedAt: now.toISOString(),
        nextReviewAt: now.toISOString(),
        status: "open"
      });
    }

    setCards((prev) => prev.map((c) => (c.key === updated.key ? updated : c)));
    setRecallInput("");
    setRevealed(false);
    setSessionCount((n) => n + 1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ôn tập thông minh FSRS"
        subtitle="Lập lịch giãn cách theo 8 chiều kỹ năng độc lập. Cần kiểm chứng chủ động qua nhiều lần ôn cách ngày trước khi đánh dấu thành thạo."
        actions={
          <Badge tone={budget.throttledByBacklog ? "seal" : "jade"}>
            Đến hạn: {budget.dueCount} · Đã ôn phiên này: {sessionCount}
          </Badge>
        }
      />

      <Card padding="sm" className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
          <Filter className="h-3.5 w-3.5" />
          Bộ lọc ôn tập (9 nhóm):
        </span>
        {DECK_OPTIONS.map((opt) => (
          <Button
            key={opt.id}
            size="sm"
            variant={deck === opt.id ? "primary" : "secondary"}
            onClick={() => {
              setDeck(opt.id);
              setRevealed(false);
              setRecallInput("");
            }}
          >
            {opt.labelVi}
          </Button>
        ))}
      </Card>

      {currentCard && currentVocab ? (
        <Card className="mx-auto max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Badge tone="jade">HSK {currentCard.hskLevel}</Badge>
              <Badge tone="neutral">{SKILL_DIMENSION_LABELS_VI[currentCard.dimension]}</Badge>
              <Badge tone="amber">
                Độ ổn định: {currentCard.stability.toFixed(1)} ngày · Lặp: {currentCard.reps}
              </Badge>
            </div>
            <span className="text-xs text-[var(--text-muted)]">Còn {filteredQueue.length} thẻ</span>
          </div>

          <div className="space-y-2 text-center">
            {currentCard.dimension === "hanzi_recognition" ||
            currentCard.dimension === "active_production" ? (
              <>
                <p className="text-xs text-[var(--text-muted)]">
                  {currentCard.dimension === "active_production"
                    ? "Hãy tự đặt một câu ngắn bằng tiếng Trung có từ sau rồi kiểm tra:"
                    : "Nhớ lại chữ Hán và Pinyin từ nghĩa tiếng Việt sau:"}
                </p>
                <p className="text-xl font-semibold">{currentVocab.viMeaning}</p>
              </>
            ) : (
              <>
                <p className="font-hanzi text-5xl font-medium">{currentVocab.simplified}</p>
                <AudioButton textZh={currentVocab.simplified} label="Nghe âm mẫu" />
              </>
            )}
            {currentVocab.assetPath && (
              <div className="mx-auto max-w-xs pt-2 text-left">
                <VisualAssetFigure
                  assetId={currentVocab.assetId}
                  assetPath={currentVocab.assetPath}
                  altVi={`Gợi ý trực quan cho ${currentVocab.simplified}`}
                  showAttribution={revealed}
                  aspectClass="aspect-[4/3]"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium" htmlFor="review-recall-input">
              Gõ câu trả lời hoặc tự kiểm tra trí nhớ trước khi lật đáp án
            </label>
            <input
              id="review-recall-input"
              type="text"
              value={recallInput}
              onChange={(e) => setRecallInput(e.target.value)}
              placeholder="Gõ nghĩa, pinyin hoặc câu đặt thử..."
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />
          </div>

          {!revealed ? (
            <div className="flex justify-center">
              <Button onClick={() => setRevealed(true)}>Hiện đáp án và chấm mức nhớ</Button>
            </div>
          ) : (
            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
              <div className="rounded-lg bg-[var(--bg-canvas)] p-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-hanzi text-3xl font-medium">{currentVocab.simplified}</span>
                  <PinyinText pinyin={currentVocab.pinyinDisplay} className="text-base font-semibold" />
                  <span className="text-xs text-[var(--text-muted)]">{currentVocab.posVi}</span>
                </div>
                <p className="mt-1 text-base font-medium">{currentVocab.viMeaning}</p>
                {currentVocab.hanViet && (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Hán Việt: {currentVocab.hanViet}
                    {currentVocab.hanVietWarning ? ` (${currentVocab.hanVietWarning})` : ""}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    [1, "Quên (10 phút)", "danger"],
                    [2, "Khó", "secondary"],
                    [3, "Nhớ tốt", "primary"],
                    [4, "Rất dễ", "secondary"]
                  ] as Array<[FSRSGrade, string, "danger" | "secondary" | "primary"]>
                ).map(([g, label, variant]) => {
                  const preview = scheduleFSRSReview(currentCard, g);
                  return (
                    <Button
                      key={g}
                      variant={variant}
                      size="sm"
                      onClick={() => void handleGrade(g)}
                      className="flex-col py-2.5"
                    >
                      <span>{label}</span>
                      <span className="text-[10px] opacity-80">
                        {preview.scheduledDays === 0 ? "hôm nay" : `+${preview.scheduledDays} ngày`}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card className="mx-auto max-w-xl text-center space-y-3">
          <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--brand-jade)]" />
          <h2 className="text-base font-semibold">Không còn thẻ nào trong bộ lọc hiện tại</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {cards.length === 0
              ? "Em chưa đưa từ nào vào hàng đợi FSRS. Hãy vào Học viện từ vựng hoặc hoàn thành một bài học để bắt đầu."
              : "Em đã xử lý hết các thẻ thuộc bộ lọc này. Có thể chọn bộ lọc khác hoặc quay lại Học viện từ vựng."}
          </p>
        </Card>
      )}
    </div>
  );
};
