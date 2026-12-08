import React, { useEffect, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { db } from "@db/hanpathDb";
import {
  evaluateGrammarExercise,
  isFreeProductionExercise,
  updateGrammarProgressAfterPractice,
  type GrammarEvaluationResult
} from "@domain/grammar/grammarPracticeEngine";
import type { GrammarExercise, GrammarPoint, HskLevel } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

interface GrammarPracticeViewProps {
  exercises: GrammarExercise[];
  grammarById: Map<string, GrammarPoint>;
  activeHskLevel: HskLevel;
  focusGrammarId?: string;
  onClearFocusGrammar?: () => void;
  onOpenGrammarId: (grammarId: string) => void;
  onOpenKnowledgeMap: (sentenceZh: string) => void;
}

const EXERCISE_TYPE_LABELS_VI: Record<GrammarExercise["exerciseType"], string> = {
  choose_structure: "Chọn cấu trúc đúng",
  fill_blank: "Điền vào chỗ trống",
  word_order: "Sắp xếp thành câu",
  find_error: "Tìm lỗi sai",
  fix_sentence: "Sửa câu sai",
  choose_situation: "Chọn tình huống phù hợp",
  read_choose_image: "Đọc câu chọn ngữ cảnh",
  compare_expressions: "So sánh hai cách diễn đạt",
  affirm_to_neg: "Chuyển khẳng định sang phủ định",
  rewrite_sentence: "Viết lại câu",
  complete_dialogue: "Hoàn thành hội thoại",
  make_sentence_image: "Đặt câu theo hình ảnh",
  make_sentence_situation: "Đặt câu theo tình huống",
  translate_context: "Dịch câu trong ngữ cảnh",
  listen_identify_structure: "Nghe nhận diện cấu trúc",
  mini_story_prompt: "Kể chuyện ngắn với cấu trúc"
};

export const GrammarPracticeView: React.FC<GrammarPracticeViewProps> = ({
  exercises,
  grammarById,
  activeHskLevel,
  focusGrammarId,
  onClearFocusGrammar,
  onOpenGrammarId,
  onOpenKnowledgeMap
}) => {
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [index, setIndex] = useState<number>(0);
  const [textInput, setTextInput] = useState<string>("");
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [tileOrder, setTileOrder] = useState<string[]>([]);
  const [evalResult, setEvalResult] = useState<GrammarEvaluationResult | null>(null);
  const [audioRevealed, setAudioRevealed] = useState(false);

  const filtered = useMemo(() => {
    return exercises.filter((ex) => {
      if (focusGrammarId && ex.grammarId !== focusGrammarId) return false;
      if (typeFilter !== "all" && ex.exerciseType !== typeFilter) return false;
      return true;
    });
  }, [exercises, focusGrammarId, typeFilter]);

  const current = filtered[index % Math.max(1, filtered.length)] ?? null;
  const currentGrammar = current ? grammarById.get(current.grammarId) : undefined;

  useEffect(() => {
    setIndex(0);
  }, [focusGrammarId, typeFilter, activeHskLevel]);

  useEffect(() => {
    setTextInput("");
    setSelectedOption("");
    setTileOrder([]);
    setEvalResult(null);
    setAudioRevealed(false);
  }, [current?.id]);

  const remainingTiles = useMemo(() => {
    if (!current?.wordTiles) return [];
    const usedCounts = new Map<string, number>();
    for (const t of tileOrder) usedCounts.set(t, (usedCounts.get(t) ?? 0) + 1);
    const out: string[] = [];
    const seen = new Map<string, number>();
    for (const tile of current.wordTiles) {
      const c = seen.get(tile) ?? 0;
      if (c < (usedCounts.get(tile) ?? 0)) {
        seen.set(tile, c + 1);
      } else {
        out.push(tile);
      }
    }
    return out;
  }, [current?.wordTiles, tileOrder]);

  const handleSubmit = async () => {
    if (!current) return;
    const rawAnswer =
      current.exerciseType === "word_order" && current.wordTiles?.length
        ? tileOrder.join("")
        : current.options?.length
        ? selectedOption
        : textInput;

    const result = evaluateGrammarExercise(current, rawAnswer, currentGrammar);
    setEvalResult(result);

    await updateGrammarProgressAfterPractice({
      database: db,
      grammarId: current.grammarId,
      hskLevel: current.hskLevel,
      exerciseType: current.exerciseType,
      isCorrect: result.isCorrect
    });

    if (!result.isCorrect) {
      const now = new Date().toISOString();
      const matchedOpt = current.optionsMeta?.find((o) => o.text === rawAnswer);
      await db.errors.put({
        id: `err-gex-${current.id}`,
        module: "grammar",
        category: "grammar_rule",
        hskLevel: current.hskLevel,
        originalInput: rawAnswer || "(bỏ trống)",
        originalPinyin: matchedOpt?.pinyin,
        originalVi: matchedOpt?.vi,
        correctedAnswer: result.canonicalAnswer,
        correctedPinyin: current.answerPinyin || current.fullSentencePinyin,
        correctedVi: current.answerVi || current.fullSentenceVi,
        sourceSentenceZh: current.fullSentenceZh,
        sourceSentencePinyin: current.fullSentencePinyin,
        sourceSentenceVi: current.fullSentenceVi,
        questionId: current.id,
        explanationVi: `${result.explanationVi} Quy tắc: ${result.ruleToRememberVi}`,
        relatedKnowledgeId: current.grammarId,
        relatedKnowledgeLabel: currentGrammar?.title ?? current.grammarId,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const resetCurrent = () => {
    setTextInput("");
    setSelectedOption("");
    setTileOrder([]);
    setEvalResult(null);
  };

  if (filtered.length === 0) {
    return (
      <Card className="space-y-3">
        <p className="text-sm text-[var(--text-secondary)]">
          Chưa có bài luyện khớp bộ lọc hiện tại ở cấp HSK {activeHskLevel}.
        </p>
        {focusGrammarId && onClearFocusGrammar && (
          <Button size="sm" variant="secondary" onClick={onClearFocusGrammar}>
            Xem tất cả bài luyện HSK {activeHskLevel}
          </Button>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="jade">
            HSK {activeHskLevel}: {filtered.length} bài luyện
          </Badge>
          {focusGrammarId && onClearFocusGrammar && (
            <Button size="sm" variant="secondary" onClick={onClearFocusGrammar}>
              Đang lọc: {currentGrammar?.hanziHeadword ?? focusGrammarId} (Bỏ lọc)
            </Button>
          )}
        </div>

        <select
          aria-label="Lọc theo dạng bài luyện ngữ pháp"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">Tất cả 16 dạng bài ({exercises.length})</option>
          {Object.entries(EXERCISE_TYPE_LABELS_VI).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {current && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="jade">{EXERCISE_TYPE_LABELS_VI[current.exerciseType]}</Badge>
              <Badge tone="neutral">
                Câu {(index % filtered.length) + 1}/{filtered.length}
              </Badge>
              {currentGrammar && <Badge tone="amber">{currentGrammar.hanziHeadword}</Badge>}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onOpenGrammarId(current.grammarId)}
              >
                Mở bài ngữ pháp
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={filtered.length <= 1}
                onClick={() => setIndex((i) => i + 1)}
              >
                Câu tiếp theo
              </Button>
            </div>
          </div>

          <p className="text-sm font-semibold text-[var(--text-primary)]">{current.promptVi}</p>

          {current.diagramPath && (
            <div className="max-w-sm">
              <VisualAssetFigure
                assetPath={current.diagramPath}
                altVi="Hình tình huống bài luyện ngữ pháp"
                aspectClass="aspect-[16/10]"
              />
            </div>
          )}

          {current.audioFirst && (current.stimulusZh || current.promptZh) && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <AudioButton
                textZh={current.stimulusZh || current.promptZh || current.fullSentenceZh}
                label="Nghe câu mẫu (TTS)"
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setAudioRevealed((v) => !v)}
              >
                {audioRevealed ? "Ẩn chữ gợi ý" : "Hiện chữ câu nghe"}
              </Button>
            </div>
          )}

          {(!current.audioFirst || audioRevealed || evalResult) &&
            (current.stimulusZh || current.promptZh) && (
              <ChineseTextBlock
                zh={current.stimulusZh || current.promptZh || ""}
                pinyin={current.stimulusPinyin || current.promptPinyin}
                vi={current.stimulusVi || current.promptZhVi}
                mode={evalResult ? "full" : "hanzi_only"}
                allowModeToggle={Boolean(evalResult)}
                showAudio
                size="md"
              />
            )}

          {/* Input theo từng dạng bài */}
          {current.exerciseType === "word_order" && current.wordTiles?.length ? (
            <div className="space-y-2.5">
              <div className="min-h-[46px] rounded-xl border border-[var(--brand-jade)]/45 bg-[var(--bg-canvas)] p-2.5">
                {tileOrder.length === 0 ? (
                  <span className="text-xs text-[var(--text-muted)]">
                    Bấm từng thẻ từ bên dưới để ghép câu đúng trật tự...
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {tileOrder.map((tok, idx) => (
                      <button
                        key={`${tok}-${idx}`}
                        type="button"
                        onClick={() =>
                          setTileOrder((prev) => prev.filter((_, pIdx) => pIdx !== idx))
                        }
                        className="font-hanzi cursor-pointer rounded-lg border border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] px-3 py-1 text-base font-semibold text-[var(--brand-jade)]"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {remainingTiles.map((tok, idx) => (
                  <button
                    key={`${tok}-rem-${idx}`}
                    type="button"
                    onClick={() => setTileOrder((prev) => [...prev, tok])}
                    className="font-hanzi cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-base hover:border-[var(--brand-jade)]"
                  >
                    {tok}
                  </button>
                ))}
                {tileOrder.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => setTileOrder([])}>
                    <RotateCcw className="h-3.5 w-3.5" /> Xếp lại
                  </Button>
                )}
              </div>
            </div>
          ) : current.options && current.options.length > 0 ? (
            <div className="space-y-2">
              {current.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedOption(opt)}
                  className={`block w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                    selectedOption === opt
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/45 font-semibold text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <textarea
                rows={isFreeProductionExercise(current.exerciseType) ? 3 : 2}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Nhập câu trả lời bằng chữ Hán..."
                className="font-hanzi w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-base"
              />
              {current.requiredTokens.length > 0 && (
                <p className="text-xs text-[var(--text-muted)]">
                  Cấu trúc cần dùng trong câu:{" "}
                  <span className="font-hanzi font-semibold text-[var(--brand-jade)]">
                    {current.requiredTokens.join(", ")}
                  </span>
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => void handleSubmit()}
              disabled={
                current.exerciseType === "word_order" && current.wordTiles?.length
                  ? tileOrder.length === 0
                  : current.options?.length
                  ? !selectedOption
                  : !textInput.trim()
              }
            >
              Kiểm tra đáp án
            </Button>
            <Button size="sm" variant="secondary" onClick={resetCurrent}>
              Làm lại câu này
            </Button>
          </div>

          {evalResult && (
            <div className="space-y-2">
              <CorrectiveFeedbackCard
                isCorrect={evalResult.isCorrect}
                categoryLabelVi={EXERCISE_TYPE_LABELS_VI[current.exerciseType]}
                promptVi={current.promptVi}
                stimulusZh={current.stimulusZh || current.promptZh}
                stimulusPinyin={current.stimulusPinyin || current.promptPinyin}
                stimulusVi={current.stimulusVi || current.promptZhVi}
                userAnswer={evalResult.normalizedUserAnswer || "(bỏ trống)"}
                correctAnswer={evalResult.canonicalAnswer}
                correctAnswerPinyin={current.answerPinyin || current.fullSentencePinyin}
                correctAnswerVi={current.answerVi || current.fullSentenceVi}
                fullSentenceZh={current.fullSentenceZh}
                fullSentencePinyin={current.fullSentencePinyin}
                fullSentenceVi={current.fullSentenceVi}
                optionsMeta={current.optionsMeta}
                ruleToRememberVi={evalResult.ruleToRememberVi}
                contextValidityNoteVi={evalResult.contextValidityNoteVi}
                explanationVi={evalResult.explanationVi}
                similarExamples={[current.similarExample]}
                onOpenKnowledgeMap={(zh) => onOpenKnowledgeMap(zh)}
                onRetry={resetCurrent}
                links={[
                  { labelVi: "Mở bài ngữ pháp này", to: `/grammar?id=${current.grammarId}` }
                ]}
              />
              {evalResult.honestyDisclaimerVi && (
                <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                  {evalResult.honestyDisclaimerVi}
                </p>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
