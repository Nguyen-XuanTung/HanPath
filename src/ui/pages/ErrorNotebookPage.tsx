import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, BookMarked, CheckCircle2, GitBranch, Plus, RefreshCw } from "lucide-react";
import { db } from "@db/hanpathDb";
import {
  ERROR_CATEGORY_LABELS_VI,
  applyRemediationOutcome,
  buildRemedialLesson,
  generateTransferDrills,
  summarizeErrors,
  type TransferDrill
} from "@domain/error-notebook/errorRemediationEngine";
import type { ErrorCategory, ErrorEntry, HskLevel, VocabEntry } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

export const ErrorNotebookPage: React.FC = () => {
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [vocabPool, setVocabPool] = useState<VocabEntry[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | ErrorEntry["status"]>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ErrorCategory>("all");
  const [levelFilter, setLevelFilter] = useState<"all" | HskLevel>("all");

  // Luyện khắc phục bằng bài tập chuyển hóa
  const [activeError, setActiveError] = useState<ErrorEntry | null>(null);
  const [drills, setDrills] = useState<TransferDrill[]>([]);
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});
  const [drillFeedback, setDrillFeedback] = useState<string | null>(null);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  // Ghi nhận lỗi thủ công
  const [manualInput, setManualInput] = useState("");
  const [manualCorrect, setManualCorrect] = useState("");
  const [manualExplain, setManualExplain] = useState("");
  const [manualCategory, setManualCategory] = useState<ErrorCategory>("measure_word");

  const reloadErrors = async () => {
    const list = await db.errors.orderBy("detectedAt").reverse().toArray();
    setErrors(list);
  };

  useEffect(() => {
    void reloadErrors();
    void fetch("/data/vocab/hsk-all.json")
      .then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : []))
      .then((v) => setVocabPool(v.slice(0, 600)))
      .catch(() => setVocabPool([]));
  }, []);

  const summary = useMemo(() => summarizeErrors(errors), [errors]);

  const filtered = useMemo(
    () =>
      errors.filter((e) => {
        if (statusFilter !== "all" && e.status !== statusFilter) return false;
        if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
        if (levelFilter !== "all" && e.hskLevel !== levelFilter) return false;
        return true;
      }),
    [errors, statusFilter, categoryFilter, levelFilter]
  );

  const handleStartRemediation = useCallback((err: ErrorEntry) => {
    setActiveError(err);
    setDrills(generateTransferDrills(err, vocabPool));
    setDrillAnswers({});
    setDrillFeedback(null);
  }, [vocabPool]);

  const [query] = useSearchParams();
  const requested = query.get("entry");
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (!requested) { opened.current = null; return; }
    if (opened.current === requested) return;
    const match = errors.find(e => e.id === requested && e.status !== "resolved");
    if (!match) return;
    opened.current = requested;
    handleStartRemediation(match);
    const frame = requestAnimationFrame(() => document.getElementById("adaptive-error-drill")?.scrollIntoView?.({block:"start"}));
    return () => cancelAnimationFrame(frame);
  }, [requested, errors, handleStartRemediation]);

  const handleSubmitDrills = async () => {
    if (!activeError) return;
    const passedAll = drills.every((d) => drillAnswers[d.id] === d.correctAnswer);
    const updated = applyRemediationOutcome(activeError, passedAll);
    await db.errors.put(updated);
    await reloadErrors();
    setActiveError(updated);

    if (passedAll) {
      setDrillFeedback(
        updated.status === "resolved"
          ? "Chính xác toàn bộ! Lỗi này đã chuyển sang trạng thái Đã khắc phục."
          : "Tốt lắm! Em đã vượt qua lượt luyện đầu tiên. Lỗi chuyển sang Đang củng cố để ôn thêm một lần nữa trước khi đóng hẳn."
      );
    } else {
      setDrillFeedback("Vẫn còn câu chưa đúng quy tắc. Hãy đọc giải thích bên dưới và thử lại.");
    }
  };

  const handleAddManualError = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim() || !manualCorrect.trim()) return;
    const now = new Date().toISOString();
    const entry: ErrorEntry = {
      id: `err-manual-${Date.now()}`,
      module: "writing",
      category: manualCategory,
      hskLevel: 2,
      originalInput: manualInput.trim(),
      correctedAnswer: manualCorrect.trim(),
      explanationVi:
        manualExplain.trim() || "Lỗi được thêm thủ công để hệ thống sinh bài luyện chuyển hóa.",
      relatedKnowledgeId: `manual-${manualCategory}`,
      relatedKnowledgeLabel: ERROR_CATEGORY_LABELS_VI[manualCategory],
      occurrences: 1,
      detectedAt: now,
      nextReviewAt: now,
      status: "open"
    };
    await db.errors.put(entry);
    setManualInput("");
    setManualCorrect("");
    setManualExplain("");
    await reloadErrors();
  };

  const lesson = activeError ? buildRemedialLesson(activeError) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sổ tay lỗi sai thông minh"
        subtitle="Tổng hợp mọi lỗi từ Kiểm tra đầu vào, Đọc, Viết, Ghép câu và Thi thử. Sinh bài tập biến thể mới thay vì lặp lại nguyên văn câu cũ."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPlaybookOpen(true)}>
              <BookMarked className="h-3.5 w-3.5" />
              Mở Playbook hỗ trợ
            </Button>
            <Link to="/workbook">
              <Button variant="secondary" size="sm">
                In bài luyện lỗi khổ A4
              </Button>
            </Link>
          </div>
        }
      />

      {/* Thống kê nhanh */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Tổng số lỗi đã ghi</div>
          <div className="mt-1 text-2xl font-bold">{summary.total}</div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Chưa xử lý</div>
          <div className="mt-1 text-2xl font-bold text-[var(--accent-seal)]">{summary.openCount}</div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Đang củng cố</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{summary.practicingCount}</div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Đã khắc phục</div>
          <div className="mt-1 text-2xl font-bold text-[var(--brand-jade)]">
            {summary.resolvedCount}
          </div>
        </Card>
      </div>

      {/* Bộ lọc */}
      <Card padding="sm" className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Lọc trạng thái lỗi"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | ErrorEntry["status"])}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="open">Chưa xử lý</option>
          <option value="practicing">Đang củng cố</option>
          <option value="resolved">Đã khắc phục</option>
        </select>

        <select
          aria-label="Lọc nhóm lỗi"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as "all" | ErrorCategory)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
        >
          <option value="all">Mọi nhóm lỗi</option>
          {Object.entries(ERROR_CATEGORY_LABELS_VI).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc cấp độ HSK"
          value={levelFilter}
          onChange={(e) =>
            setLevelFilter(e.target.value === "all" ? "all" : (Number(e.target.value) as HskLevel))
          }
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
        >
          <option value="all">HSK 1 đến 6</option>
          {[1, 2, 3, 4, 5, 6].map((lv) => (
            <option key={lv} value={lv}>
              HSK {lv}
            </option>
          ))}
        </select>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* Danh sách lỗi */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <Card className="space-y-2 text-sm text-[var(--text-secondary)]">
              <p>Chưa có lỗi nào khớp bộ lọc hiện tại.</p>
              <p className="text-xs text-[var(--text-muted)]">
                Lỗi sẽ tự động lưu vào đây khi em làm sai trong Kiểm tra đầu vào, Luyện viết, Ghép câu, Đọc hiểu hoặc Thi thử.
              </p>
            </Card>
          ) : (
            filtered.map((err) => (
              <Card
                key={err.id}
                className={`space-y-2 ${
                  activeError?.id === err.id ? "border-[var(--brand-jade)]" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={err.status === "resolved" ? "jade" : err.status === "practicing" ? "amber" : "seal"}>
                      {err.status === "resolved"
                        ? "Đã khắc phục"
                        : err.status === "practicing"
                          ? "Đang củng cố"
                          : "Cần sửa"}
                    </Badge>
                    <Badge tone="neutral">HSK {err.hskLevel}</Badge>
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {ERROR_CATEGORY_LABELS_VI[err.category]}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    Lặp {err.occurrences} lần
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <ChineseTextBlock
                    label="Đã viết / chọn"
                    zh={err.originalInput}
                    pinyin={err.originalPinyin}
                    vi={err.originalVi}
                    mode="full"
                    tone="seal"
                    size="sm"
                  />
                  <ChineseTextBlock
                    label="Đáp án đúng"
                    zh={err.correctedAnswer}
                    pinyin={err.correctedPinyin}
                    vi={err.correctedVi}
                    mode="full"
                    tone="jade"
                    showAudio
                    size="sm"
                  />
                </div>

                {err.sourceSentenceZh && (
                  <ChineseTextBlock
                    label="Ngữ cảnh gốc"
                    zh={err.sourceSentenceZh}
                    pinyin={err.sourceSentencePinyin}
                    vi={err.sourceSentenceVi}
                    mode="full"
                    showAudio
                    size="sm"
                  />
                )}

                <p className="text-xs text-[var(--text-secondary)]">{err.explanationVi}</p>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setKnowledgeSentence(err.correctedAnswer)}
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    Truy ngược kiến thức gốc
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => handleStartRemediation(err)}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Luyện 3 bài tập biến thể mới
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Khung khắc phục & bài tập chuyển hóa + form thêm nhanh */}
        <div className="space-y-5">
          <span id="adaptive-error-drill" />
          {activeError && lesson ? (
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{lesson.titleVi}</h2>
                <Badge tone="jade">Chống học vẹt</Badge>
              </div>
              <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs">
                <p>
                  <strong>Nguyên nhân hay gặp ở người Việt: </strong>
                  {lesson.rootCauseVi}
                </p>
                <p>
                  <strong>Cấu trúc chuẩn: </strong>
                  {lesson.structuralRuleVi}
                </p>
                <p>
                  <strong>Mẹo nhớ ngắn: </strong>
                  {lesson.contrastiveTipVi}
                </p>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  3 câu luyện chuyển hóa (dùng ngữ cảnh và từ vựng mới)
                </div>
                {drills.map((d, idx) => (
                  <div
                    key={d.id}
                    className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3"
                  >
                    <div className="text-xs font-medium">
                      Câu {idx + 1}: {d.promptVi}
                    </div>
                    <ChineseTextBlock
                      zh={d.promptZh}
                      pinyin={d.promptPinyin}
                      vi={d.promptZhVi}
                      mode="full"
                      size="sm"
                    />
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {d.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setDrillAnswers((prev) => ({ ...prev, [d.id]: opt }))
                          }
                          className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors ${
                            drillAnswers[d.id] === opt
                              ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50 font-medium"
                              : "border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {drillFeedback && (
                      <CorrectiveFeedbackCard
                        isCorrect={drillAnswers[d.id] === d.correctAnswer}
                        userAnswer={drillAnswers[d.id] ?? ""}
                        correctAnswer={d.correctAnswer}
                        correctAnswerPinyin={d.answerPinyin}
                        correctAnswerVi={d.answerVi}
                        fullSentenceZh={d.fullSentenceZh}
                        fullSentencePinyin={d.fullSentencePinyin}
                        fullSentenceVi={d.fullSentenceVi}
                        optionsMeta={d.optionsMeta}
                        explanationVi={d.explanationVi}
                        similarExamples={d.similarExample ? [d.similarExample] : undefined}
                        onRetry={() => {
                          setDrillAnswers((prev) => {
                            const next = { ...prev };
                            delete next[d.id];
                            return next;
                          });
                          setDrillFeedback(null);
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>

              {drillFeedback && (
                <div className="flex items-center gap-2 rounded-lg bg-[var(--bg-subtle)] p-3 text-xs font-medium">
                  <CheckCircle2 className="h-4 w-4 text-[var(--brand-jade)] shrink-0" />
                  <span>{drillFeedback}</span>
                </div>
              )}

              <Button
                onClick={() => void handleSubmitDrills()}
                disabled={drills.some((d) => !drillAnswers[d.id])}
              >
                Kiểm tra bài chuyển hóa
              </Button>
            </Card>
          ) : (
            <Card className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="h-4 w-4 text-[var(--brand-jade)]" />
                <span>Chọn một lỗi bên trái để luyện khắc phục</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                HanPath không kiểm tra lại bằng câu em vừa làm sai mà thay bằng 3 tình huống mới cùng cấu trúc để đảm bảo em hiểu thật sự.
              </p>
            </Card>
          )}

          {/* Ghi nhận lỗi thủ công từ việc học bên ngoài */}
          <Card>
            <h3 className="text-sm font-semibold">Ghi thêm lỗi gặp khi tự học</h3>
            <form onSubmit={(e) => void handleAddManualError(e)} className="mt-3 space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Câu hoặc từ em viết nhầm"
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={manualCorrect}
                  onChange={(e) => setManualCorrect(e.target.value)}
                  placeholder="Cách sửa đúng"
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  aria-label="Nhóm lỗi"
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value as ErrorCategory)}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                >
                  {Object.entries(ERROR_CATEGORY_LABELS_VI).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={manualExplain}
                  onChange={(e) => setManualExplain(e.target.value)}
                  placeholder="Ghi chú nguyên nhân ngắn gọn"
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" />
                Lưu vào Sổ tay lỗi sai
              </Button>
            </form>
          </Card>
        </div>
      </div>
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
