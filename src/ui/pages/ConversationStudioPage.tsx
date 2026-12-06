import React, { useEffect, useMemo, useState } from "react";
import { BookMarked, Eye, EyeOff, MessageCircle, MessagesSquare } from "lucide-react";
import { db } from "@db/hanpathDb";
import type { HskLevel, IllustratedConversation } from "@domain/schemas";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";
import { useAppState } from "@ui/context/AppStateContext";

export const ConversationStudioPage: React.FC = () => {
  const { prefs } = useAppState();
  const [items, setItems] = useState<IllustratedConversation[]>([]);
  const [kindFilter, setKindFilter] = useState<"all" | "scenario" | "comic">("all");
  const [levelFilter, setLevelFilter] = useState<number>(prefs.currentEstimatedLevel);
  const [selectedId, setSelectedId] = useState<string>("");

  // Bật/tắt Pinyin, nghĩa tiếng Việt, và chế độ Ẩn lời thoại để tự nói theo tranh
  const [showPinyin, setShowPinyin] = useState(true);
  const [showVi, setShowVi] = useState(true);
  const [hideLinesForSpeaking, setHideLinesForSpeaking] = useState(false);

  // Kiểm tra đọc hiểu + nhập vai đa lựa chọn
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [roleplayInput, setRoleplayInput] = useState("");
  const [roleplayFeedback, setRoleplayFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  useEffect(() => {
    void fetch("/data/visual/conversations.json")
      .then((r) => (r.ok ? (r.json() as Promise<IllustratedConversation[]>) : []))
      .then((data) => {
        setItems(data);
        if (data[0]) setSelectedId(data[0].id);
      })
      .catch(() => setItems([]));
  }, []);

  const filtered = useMemo(
    () =>
      items.filter((x) => {
        if (kindFilter !== "all" && x.kind !== kindFilter) return false;
        if (levelFilter > 0 && x.hskLevel !== levelFilter) return false;
        return true;
      }),
    [items, kindFilter, levelFilter]
  );

  const current = useMemo(
    () => items.find((x) => x.id === selectedId) ?? filtered[0] ?? null,
    [items, filtered, selectedId]
  );

  useEffect(() => {
    setQuizChoice(null);
    setRoleplayInput("");
    setRoleplayFeedback(null);
  }, [current?.id]);

  const handleAnswerQuiz = async (idx: number) => {
    setQuizChoice(idx);
    if (!current) return;
    if (idx !== current.question.correctIndex) {
      const now = new Date().toISOString();
      await db.errors.put({
        id: `err-conv-${current.id}`,
        module: "reading",
        category: "reading_misinterpretation",
        hskLevel: current.hskLevel,
        originalInput: current.question.options[idx] ?? "",
        correctedAnswer: current.question.options[current.question.correctIndex] ?? "",
        explanationVi: current.question.explanationVi,
        relatedKnowledgeId: current.id,
        relatedKnowledgeLabel: current.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const handleCheckRoleplay = (replyOverride?: string) => {
    if (!current) return;
    const raw = (replyOverride ?? roleplayInput).trim();
    if (!raw) return;
    setRoleplayInput(raw);

    const exactMatch = current.acceptedRoleplayReplies.some(
      (r) => r.replace(/[。，！？\s]/g, "") === raw.replace(/[。，！？\s]/g, "")
    );
    const hasReasonableCjk = /[\u4e00-\u9fff]{3,}/.test(raw);
    if (exactMatch || hasReasonableCjk) {
      setRoleplayFeedback({
        ok: true,
        msg: exactMatch
          ? "Phản hồi tự nhiên, đúng văn cảnh giao tiếp."
          : "Câu trả lời hợp lý bằng tiếng Trung. Em có thể đối chiếu thêm các cách nói tự nhiên gợi ý bên dưới."
      });
    } else {
      setRoleplayFeedback({
        ok: false,
        msg: "Hãy thử viết câu phản hồi đầy đủ hơn bằng chữ Hán hoặc chọn một trong các gợi ý tự nhiên."
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hội thoại minh họa và truyện tranh"
        subtitle="300 tình huống giao tiếp thực tế và 150 hội thoại truyện tranh 4 khung từ HSK 1 đến HSK 6. Hỗ trợ ẩn lời thoại để tự luyện phản xạ."
        actions={<Badge tone="jade">{items.length} tình huống & truyện tranh</Badge>}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={kindFilter === "all" ? "primary" : "secondary"}
          onClick={() => setKindFilter("all")}
        >
          Tất cả ({items.length})
        </Button>
        <Button
          size="sm"
          variant={kindFilter === "scenario" ? "primary" : "secondary"}
          onClick={() => setKindFilter("scenario")}
        >
          <MessageCircle className="h-3.5 w-3.5" />
          Tình huống minh họa (300)
        </Button>
        <Button
          size="sm"
          variant={kindFilter === "comic" ? "primary" : "secondary"}
          onClick={() => setKindFilter("comic")}
        >
          <MessagesSquare className="h-3.5 w-3.5" />
          Truyện tranh 4 khung (150)
        </Button>

        <div className="ml-auto flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={levelFilter === 0 ? "primary" : "secondary"}
            onClick={() => setLevelFilter(0)}
          >
            HSK 1-6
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
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.slice(0, 90).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                current?.id === c.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone="jade">HSK {c.hskLevel}</Badge>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {c.kind === "comic" ? "Truyện tranh" : "Tình huống"}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold">{c.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="space-y-5 lg:col-span-8">
          {current ? (
            <>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="jade">HSK {current.hskLevel}</Badge>
                      <Badge tone="neutral">
                        {current.kind === "comic" ? "Truyện tranh 4 khung" : "Tình huống giao tiếp"}
                      </Badge>
                    </div>
                    <h2 className="mt-1.5 text-lg font-bold">{current.titleVi}</h2>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{current.contextVi}</p>
                  </div>
                </div>

                {/* Hình ảnh minh họa */}
                <VisualAssetFigure
                  assetId={current.assetId}
                  assetPath={current.assetPath}
                  altVi={current.titleVi}
                  aspectClass="aspect-[16/10]"
                />

                {/* Từ vựng cần biết */}
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-muted)]">Từ vựng trọng tâm:</span>
                  {current.keyVocab.map((kv) => (
                    <Badge key={kv.word} tone="neutral">
                      <span className="font-hanzi text-sm">{kv.word}</span> ({kv.pinyin}): {kv.vi}
                    </Badge>
                  ))}
                </div>

                {/* Công cụ điều khiển hiển thị */}
                <div className="flex flex-wrap items-center gap-2 border-y border-[var(--border-subtle)] py-2.5 text-xs">
                  <Button
                    size="sm"
                    variant={hideLinesForSpeaking ? "primary" : "secondary"}
                    onClick={() => setHideLinesForSpeaking((v) => !v)}
                  >
                    {hideLinesForSpeaking ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {hideLinesForSpeaking ? "Hiện lại lời thoại" : "Ẩn lời thoại để tự nói theo hình"}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setShowPinyin((v) => !v)}>
                    {showPinyin ? "Ẩn Pinyin" : "Hiện Pinyin"}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setShowVi((v) => !v)}>
                    {showVi ? "Ẩn nghĩa Việt" : "Hiện nghĩa Việt"}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setPlaybookOpen(true)}>
                    <BookMarked className="h-3.5 w-3.5" />
                    Mở Playbook
                  </Button>
                </div>

                {/* Hội thoại tiếng Trung */}
                {hideLinesForSpeaking ? (
                  <div className="rounded-xl border border-dashed border-[var(--brand-jade)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-secondary)]">
                    Lời thoại đang được ẩn để em nhìn khung tranh và tự đặt câu nói theo từng lượt (Khung 1 đến {current.lines.length}). Bấm <strong>Hiện lại lời thoại</strong> khi muốn đối chiếu.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {current.lines.map((ln, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Badge tone="neutral">Khung {ln.panel}</Badge>
                            <span className="text-xs font-semibold text-[var(--brand-jade)]">{ln.speaker}</span>
                          </div>
                          <p className="font-hanzi text-lg">{ln.zh}</p>
                          {showPinyin && <PinyinText pinyin={ln.pinyin} className="text-xs" />}
                          {showVi && <p className="text-xs text-[var(--text-secondary)]">{ln.vi}</p>}
                        </div>
                        <AudioButton textZh={ln.zh} label="Nghe" />
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-lg bg-[var(--brand-jade-soft)]/40 p-3 text-xs">
                  <strong className="text-[var(--brand-jade)]">Phân tích cách diễn đạt: </strong>
                  {current.expressionNotesVi}
                </div>
              </Card>

              {/* Câu hỏi kiểm tra + Nhập vai nhiều đáp án hợp lệ */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="space-y-3">
                  <h3 className="text-sm font-semibold">Kiểm tra hiểu tình huống</h3>
                  <p className="text-xs text-[var(--text-primary)]">{current.question.promptVi}</p>
                  <div className="space-y-1.5">
                    {current.question.options.map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => void handleAnswerQuiz(idx)}
                        className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-xs ${
                          quizChoice !== null && idx === current.question.correctIndex
                            ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50 font-semibold"
                            : quizChoice === idx
                              ? "border-[var(--accent-seal)] bg-[var(--accent-seal-soft)]/50"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {quizChoice !== null && (
                    <CorrectiveFeedbackCard
                      isCorrect={quizChoice === current.question.correctIndex}
                      promptVi={current.question.promptVi}
                      userAnswer={current.question.options[quizChoice] ?? ""}
                      correctAnswer={current.question.options[current.question.correctIndex] ?? ""}
                      optionsMeta={current.question.optionsMeta}
                      explanationVi={current.question.explanationVi}
                      evidenceQuote={
                        current.question.evidenceQuoteZh
                          ? {
                              zh: current.question.evidenceQuoteZh,
                              pinyin: current.question.evidenceQuotePinyin ?? "",
                              vi: current.question.evidenceQuoteVi ?? ""
                            }
                          : undefined
                      }
                      onRetry={() => setQuizChoice(null)}
                    />
                  )}
                </Card>

                <Card className="space-y-3">
                  <h3 className="text-sm font-semibold">Nhập vai đa phản hồi tự nhiên</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{current.roleplayPromptVi}</p>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                      Bấm thử một cách nói tự nhiên (chấp nhận nhiều đáp án đúng):
                    </p>
                    {(current.acceptedRoleplayRepliesMeta ??
                      current.acceptedRoleplayReplies.map((r) => ({ zh: r, pinyin: "", vi: "" }))
                    ).map((rep) => (
                      <button
                        key={rep.zh}
                        type="button"
                        onClick={() => handleCheckRoleplay(rep.zh)}
                        className="w-full cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left hover:border-[var(--brand-jade)]"
                      >
                        <p className="font-hanzi text-sm font-semibold">{rep.zh}</p>
                        {rep.pinyin && <PinyinText pinyin={rep.pinyin} className="block text-xs" />}
                        {rep.vi && <p className="text-xs text-[var(--text-secondary)]">{rep.vi}</p>}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={roleplayInput}
                      onChange={(e) => setRoleplayInput(e.target.value)}
                      placeholder="Hoặc tự gõ câu trả lời tiếng Trung khác của em..."
                      className="font-hanzi flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                    />
                    <Button size="sm" onClick={() => handleCheckRoleplay()} disabled={!roleplayInput.trim()}>
                      Gửi
                    </Button>
                  </div>
                  {roleplayFeedback && (
                    <CorrectiveFeedbackCard
                      isCorrect={roleplayFeedback.ok}
                      userAnswer={roleplayInput}
                      correctAnswer={current.acceptedRoleplayReplies[0]}
                      correctAnswerPinyin={current.acceptedRoleplayRepliesMeta?.[0]?.pinyin}
                      correctAnswerVi={current.acceptedRoleplayRepliesMeta?.[0]?.vi}
                      explanationVi={roleplayFeedback.msg}
                      similarExamples={(current.acceptedRoleplayRepliesMeta ?? []).slice(0, 2)}
                      onRetry={() => {
                        setRoleplayInput("");
                        setRoleplayFeedback(null);
                      }}
                    />
                  )}
                </Card>
              </div>
            </>
          ) : (
            <Card>Chọn một tình huống bên trái để bắt đầu.</Card>
          )}
        </div>
      </div>
      <PlaybookQuickDrawer
        open={playbookOpen}
        onClose={() => setPlaybookOpen(false)}
        examLock={false}
        initialFocus="emergency"
        onInsertChinese={(zh) => setRoleplayInput((prev) => (prev ? `${prev} ${zh}` : zh))}
      />
    </div>
  );
};
