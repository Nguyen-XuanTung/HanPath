import React, { useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { db } from "@db/hanpathDb";
import {
  evaluateSentenceBuilderOrder,
  ROLE_STYLE_MAP,
  SENTENCE_BUILDER_EXERCISES,
  type ConstituentRole,
  type SentenceToken
} from "@domain/sentence-builder/sentenceBuilderEngine";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

function scrambleTokens(tokens: SentenceToken[], seed: number): SentenceToken[] {
  const arr = [...tokens];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed + i * 3) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j]!;
    arr[j] = tmp!;
  }
  return arr;
}

export const SentenceBuilderPage: React.FC = () => {
  const [exIdx, setExIdx] = useState(0);
  const current = SENTENCE_BUILDER_EXERCISES[exIdx] ?? SENTENCE_BUILDER_EXERCISES[0]!;
  const [arranged, setArranged] = useState<SentenceToken[]>(() =>
    scrambleTokens(current.tokens, 1)
  );
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [result, setResult] = useState<{
    isValid: boolean;
    builtSentence: string;
    explanationVi: string;
  } | null>(null);

  const loadExercise = (idx: number) => {
    const target = SENTENCE_BUILDER_EXERCISES[idx] ?? SENTENCE_BUILDER_EXERCISES[0]!;
    setExIdx(idx);
    setArranged(scrambleTokens(target.tokens, idx + 1));
    setResult(null);
  };

  const moveToken = (from: number, to: number) => {
    if (to < 0 || to >= arranged.length) return;
    const copy = [...arranged];
    const [moved] = copy.splice(from, 1);
    if (!moved) return;
    copy.splice(to, 0, moved);
    setArranged(copy);
    setResult(null);
  };

  const handleCheck = async () => {
    const evalRes = evaluateSentenceBuilderOrder(current, arranged);
    setResult(evalRes);
    if (!evalRes.isValid) {
      const now = new Date().toISOString();
      const firstAccepted = current.acceptedOrders[0];
      await db.errors.put({
        id: `err-sb-${current.id}`,
        module: "sentence_builder",
        category: "word_order",
        hskLevel: current.hskLevel,
        originalInput: evalRes.builtSentence,
        correctedAnswer: firstAccepted?.sentenceZh ?? "",
        sourceSentenceZh: firstAccepted?.sentenceZh,
        sourceSentenceVi: current.instructionVi,
        explanationVi: evalRes.explanationVi,
        relatedKnowledgeId: current.id,
        relatedKnowledgeLabel: current.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Xưởng ghép câu tiếng Trung"
        subtitle="Kéo thả hoặc dùng phím mũi tên sắp xếp thành phần câu, tô màu vai trò ngữ pháp và chấp nhận nhiều trật tự diễn đạt hợp lệ."
      />

      <div className="flex flex-wrap gap-2">
        {SENTENCE_BUILDER_EXERCISES.map((ex, idx) => (
          <Button
            key={ex.id}
            size="sm"
            variant={idx === exIdx ? "primary" : "secondary"}
            onClick={() => loadExercise(idx)}
          >
            HSK {ex.hskLevel}: {ex.titleVi}
          </Button>
        ))}
      </div>

      {/* Chú thích màu vai trò thành phần câu */}
      <Card padding="sm" className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--text-muted)]">Vai trò thành phần:</span>
        {(Object.keys(ROLE_STYLE_MAP) as ConstituentRole[]).map((role) => (
          <span
            key={role}
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${ROLE_STYLE_MAP[role].badgeClass}`}
          >
            {ROLE_STYLE_MAP[role].labelVi}
          </span>
        ))}
      </Card>

      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Badge tone="jade">HSK {current.hskLevel}</Badge>
            <h2 className="mt-1.5 text-base font-bold">{current.titleVi}</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{current.instructionVi}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => loadExercise(exIdx)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Xáo trộn lại
          </Button>
        </div>

        {/* Vùng kéo thả / sắp xếp */}
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4">
          <p className="mb-3 text-xs text-[var(--text-muted)]">
            Kéo thả các thẻ hoặc bấm nút mũi tên để đổi vị trí:
          </p>
          <div className="flex flex-wrap gap-2.5">
            {arranged.map((tok, idx) => {
              const roleMeta = ROLE_STYLE_MAP[tok.role];
              return (
                <div
                  key={tok.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null) {
                      moveToken(dragIdx, idx);
                      setDragIdx(null);
                    }
                  }}
                  className={`flex cursor-grab flex-col items-center rounded-xl border px-3.5 py-2.5 shadow-xs ${roleMeta.badgeClass}`}
                >
                  <span className="text-[10px] font-semibold opacity-80">{roleMeta.labelVi}</span>
                  <span className="font-hanzi text-2xl font-bold">{tok.zh}</span>
                  <span className="text-[11px] opacity-80">{tok.pinyin}</span>
                  <div className="mt-1.5 flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveToken(idx, idx - 1)}
                      aria-label={`Đưa ${tok.zh} sang trái`}
                      className="cursor-pointer rounded border border-current/25 p-0.5 disabled:opacity-30"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === arranged.length - 1}
                      onClick={() => moveToken(idx, idx + 1)}
                      aria-label={`Đưa ${tok.zh} sang phải`}
                      className="cursor-pointer rounded border border-current/25 p-0.5 disabled:opacity-30"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm">
            Câu hiện tại:{" "}
            <span className="font-hanzi text-xl font-bold text-[var(--text-primary)]">
              {arranged.map((t) => t.zh).join("")}。
            </span>
          </div>
          <div className="flex gap-2">
            <AudioButton textZh={arranged.map((t) => t.zh).join("")} label="Nghe câu đang ghép" />
            <Button onClick={() => void handleCheck()}>Kiểm tra trật tự câu</Button>
          </div>
        </div>

        {result && (
          <div className="space-y-3">
            <CorrectiveFeedbackCard
              isCorrect={result.isValid}
              promptVi={current.instructionVi}
              userAnswer={result.builtSentence}
              correctAnswer={current.acceptedOrders[0]?.sentenceZh}
              explanationVi={result.explanationVi}
              onRetry={() => loadExercise(exIdx)}
              retryLabelVi="Xáo trộn làm lại"
            />
            {current.acceptedOrders.length > 1 && (
              <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                <p className="font-semibold">Các cách sắp xếp hợp lệ và sự khác biệt trọng tâm:</p>
                {current.acceptedOrders.map((o) => (
                  <ChineseTextBlock
                    key={o.sentenceZh}
                    zh={`${o.sentenceZh}。`}
                    vi={o.focusExplanationVi}
                    mode="full"
                    showAudio
                    size="sm"
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};
