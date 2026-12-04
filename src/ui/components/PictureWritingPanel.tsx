import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { db } from "@db/hanpathDb";
import {
  computeWordDiffTokens,
  countHanziChars,
  evaluateChineseWriting
} from "@domain/writing-evaluator/writingEvaluator";
import type { HskLevel, PictureWriting } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { Badge, Button, Card } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

export const PictureWritingPanel: React.FC<{ initialLevel?: HskLevel | 0 }> = ({
  initialLevel = 0
}) => {
  const [items, setItems] = useState<PictureWriting[]>([]);
  const [levelFilter, setLevelFilter] = useState<HskLevel | 0>(initialLevel);
  const [selectedId, setSelectedId] = useState<string>("");
  const [chosenOrder, setChosenOrder] = useState<string[]>([]);
  const [orderChecked, setOrderChecked] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");
  const [rewriteDraft, setRewriteDraft] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [correctedText, setCorrectedText] = useState("");
  const [diagMessages, setDiagMessages] = useState<string[]>([]);
  const [isCleanPass, setIsCleanPass] = useState(true);

  useEffect(() => {
    fetch("/data/visual/picture-writing.json")
      .then((r) => r.json() as Promise<PictureWriting[]>)
      .then((rows) => {
        setItems(rows);
        if (rows[0]) setSelectedId(rows[0].id);
      })
      .catch(() => setItems([]));
  }, []);

  const filtered = useMemo(() => {
    return items.filter((item) => levelFilter === 0 || item.hskLevel === levelFilter);
  }, [items, levelFilter]);

  const current = useMemo(
    () => filtered.find((x) => x.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  useEffect(() => {
    setChosenOrder([]);
    setOrderChecked(null);
    setDraft("");
    setRewriteDraft("");
    setSubmitted(false);
    setCorrectedText("");
    setDiagMessages([]);
  }, [current?.id]);

  const handleTogglePanelLabel = (lbl: string) => {
    setOrderChecked(null);
    setChosenOrder((prev) => (prev.includes(lbl) ? prev.filter((x) => x !== lbl) : [...prev, lbl]));
  };

  const handleCheckOrder = () => {
    if (!current || current.correctSequence.length === 0) return;
    const ok =
      chosenOrder.length === current.correctSequence.length &&
      chosenOrder.every((lbl, i) => lbl === current.correctSequence[i]);
    setOrderChecked(ok);
  };

  const handleSubmitWriting = async () => {
    if (!current || !draft.trim()) return;
    const text = draft.trim();
    const res = evaluateChineseWriting(text, {
      targetWords: current.targetWords,
      minChars: current.minChars,
      hskLevel: current.hskLevel,
      taskType: current.writingKind === "paragraph" ? "paragraph" : "description"
    });
    setCorrectedText(res.correctedText);
    setRewriteDraft(res.correctedText);
    setIsCleanPass(res.isCleanPass);
    setDiagMessages(
      res.diagnostics.length > 0
        ? res.diagnostics.map((d) => d.explanationVi)
        : ["Bố cục và cách dùng từ phù hợp mục tiêu. Em có thể đối chiếu thêm với bài mẫu vừa mở khóa."]
    );
    setSubmitted(true);

    const now = new Date().toISOString();
    await db.writingSubmissions.put({
      id: `pic-wr-sub-${Date.now()}`,
      taskId: current.id,
      hskLevel: current.hskLevel,
      mode: "practice",
      draftText: text,
      submittedText: text,
      correctedText: res.correctedText,
      charCount: res.charCount,
      durationSeconds: 60,
      diagnostics: res.diagnostics.map((d) => ({
        category: d.category,
        original: d.original,
        minimalFix: d.minimalFix,
        explanationVi: d.explanationVi,
        naturalAlternative: d.naturalAlternative
      })),
      aiFeedbackSource: "local_rule_engine",
      createdAt: now,
      updatedAt: now
    });

    for (const d of res.diagnostics) {
      await db.errors.put({
        id: `err-pwr-${current.id}-${d.category}`,
        module: "writing",
        category:
          d.category === "missing_content" || d.category === "cohesion"
            ? "grammar_rule"
            : d.category,
        hskLevel: current.hskLevel,
        originalInput: d.original,
        correctedAnswer: d.minimalFix,
        explanationVi: d.explanationVi,
        relatedKnowledgeId: current.id,
        relatedKnowledgeLabel: current.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const diffTokens = useMemo(() => {
    if (!submitted || !draft.trim() || !rewriteDraft.trim()) return [];
    return computeWordDiffTokens(draft.trim(), rewriteDraft.trim());
  }, [submitted, draft, rewriteDraft]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={levelFilter === 0 ? "primary" : "secondary"} onClick={() => setLevelFilter(0)}>
          Tất cả cấp
        </Button>
        {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
          <Button
            key={lv}
            size="sm"
            variant={levelFilter === lv ? "primary" : "secondary"}
            onClick={() => setLevelFilter(lv)}
          >
            HSK {lv}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.slice(0, 80).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                current?.id === item.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <Badge tone="jade">HSK {item.hskLevel}</Badge>
                <span className="text-[11px] text-[var(--text-muted)]">{item.writingKind}</span>
              </div>
              <p className="mt-1 text-sm font-semibold">{item.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="space-y-4 lg:col-span-8">
          {current ? (
            <Card className="space-y-4">
              <div className="border-b border-[var(--border-subtle)] pb-3">
                <h2 className="text-base font-bold">{current.titleVi}</h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{current.instructionVi}</p>
              </div>

              <VisualAssetFigure
                assetId={current.assetId}
                assetPath={current.assetPath}
                altVi={current.titleVi}
                aspectClass="aspect-[16/10] max-w-xl"
              />

              {current.sequencePanels.length > 0 && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
                  <p className="text-xs font-semibold">
                    Bước 1: Bấm chọn thứ tự 4 khung tranh đúng trình tự diễn biến ({chosenOrder.join(" -> ") || "chưa chọn"}):
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {current.sequencePanels.map((p) => {
                      const pos = chosenOrder.indexOf(p.label);
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => handleTogglePanelLabel(p.label)}
                          className={`rounded-lg border p-2 text-left text-xs ${
                            pos >= 0
                              ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40 font-semibold"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                          }`}
                        >
                          <span>{p.captionVi}</span>
                          {pos >= 0 && <span className="ml-2 text-[var(--brand-jade)]">(#{pos + 1})</span>}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={handleCheckOrder} disabled={chosenOrder.length < 4}>
                      Kiểm tra thứ tự tranh
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setChosenOrder([]); setOrderChecked(null); }}>
                      Chọn lại
                    </Button>
                    {orderChecked !== null && (
                      <span className={`text-xs font-semibold ${orderChecked ? "text-[var(--brand-jade)]" : "text-[var(--accent-seal)]"}`}>
                        {orderChecked
                          ? "Đúng trình tự rồi! Giờ em viết thành đoạn văn nối các khung bên dưới."
                          : `Chưa khớp. Gợi ý trình tự hợp lý là: ${current.correctSequence.join(" -> ")}`}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-[var(--bg-canvas)] p-3 text-xs space-y-1">
                <p className="font-semibold text-[var(--text-secondary)]">Các bước dàn ý gợi ý:</p>
                {current.scaffoldStepsVi.map((st, i) => (
                  <p key={st}>
                    {i + 1}. {st}
                  </p>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span>Từ mục tiêu: {current.targetWords.join(", ")}</span>
                  <span>
                    Số chữ Hán: <strong>{countHanziChars(draft)}</strong> / tối thiểu {current.minChars}
                  </span>
                </div>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={4}
                  placeholder="Viết câu hoặc đoạn văn tiếng Trung mô tả bức tranh..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-hanzi text-base"
                />
                <Button size="sm" onClick={() => void handleSubmitWriting()} disabled={!draft.trim()}>
                  <CheckCircle2 className="h-4 w-4" />
                  Nộp bài để xem nhận xét và mở khóa bài mẫu
                </Button>
              </div>

              {submitted && (
                <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
                  <CorrectiveFeedbackCard
                    isCorrect={isCleanPass}
                    userAnswer={draft.trim()}
                    correctAnswer={!isCleanPass && correctedText !== draft.trim() ? correctedText : undefined}
                    explanationVi={diagMessages.join(" ")}
                    similarExamples={[
                      {
                        zh: current.referenceAnswerZh,
                        pinyin: current.referencePinyin,
                        vi: current.referenceAnswerVi ?? current.referenceNotesVi
                      }
                    ]}
                    onRetry={() => {
                      setDraft("");
                      setSubmitted(false);
                    }}
                  />

                  <ChineseTextBlock
                    label="Bài mẫu tham khảo (mở khóa sau khi nộp)"
                    zh={current.referenceAnswerZh}
                    pinyin={current.referencePinyin}
                    vi={current.referenceAnswerVi ?? current.referenceNotesVi}
                    mode="full"
                    allowModeToggle
                    tone="jade"
                    showAudio
                  />

                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold">
                      <RefreshCw className="h-3.5 w-3.5 text-[var(--brand-jade)]" />
                      Viết lại câu hoàn chỉnh hơn và so sánh thay đổi (Word Diff):
                    </p>
                    <textarea
                      value={rewriteDraft}
                      onChange={(e) => setRewriteDraft(e.target.value)}
                      rows={3}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-hanzi text-base"
                    />
                    {diffTokens.length > 0 && (
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-hanzi text-sm leading-relaxed">
                        {diffTokens.map((tok, i) => (
                          <span
                            key={i}
                            className={
                              tok.kind === "added"
                                ? "bg-emerald-100 text-emerald-800 px-0.5"
                                : tok.kind === "removed"
                                  ? "bg-rose-100 text-rose-700 line-through px-0.5"
                                  : ""
                            }
                          >
                            {tok.text}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <Card>Chưa có bài viết theo tranh phù hợp bộ lọc.</Card>
          )}
        </div>
      </div>
    </div>
  );
};
