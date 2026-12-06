import React, { useEffect, useMemo, useState } from "react";
import { BookMarked, Clock, EyeOff, History, RotateCcw } from "lucide-react";
import { db, type WritingSubmissionRecord } from "@db/hanpathDb";
import {
  computeWordDiffTokens,
  countHanziChars,
  evaluateChineseWriting,
  type WritingEvaluationReport
} from "@domain/writing-evaluator/writingEvaluator";
import { checkExerciseAnswer } from "@domain/curriculum/lessonEngine";
import type { HskLevel, TranslationItem, VocabEntry, WritingTask } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { PictureWritingPanel } from "@ui/components/PictureWritingPanel";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";

export const WritingStudioPage: React.FC = () => {
  const [tab, setTab] = useState<"compose" | "translate" | "picture">("compose");
  const [tasks, setTasks] = useState<WritingTask[]>([]);
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [vocab, setVocab] = useState<VocabEntry[]>([]);
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string>("");
  const [examMode, setExamMode] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>("");
  const [pinyinQuery, setPinyinQuery] = useState<string>("");
  const [report, setReport] = useState<WritingEvaluationReport | null>(null);
  const [history, setHistory] = useState<WritingSubmissionRecord[]>([]);
  const [seconds, setSeconds] = useState<number>(0);
  const [trIdx, setTrIdx] = useState<number>(0);
  const [trInput, setTrInput] = useState<string>("");
  const [trOutcome, setTrOutcome] = useState<"exact" | "unverified_variant" | "error" | null>(null);
  const [trCopiedPrompt, setTrCopiedPrompt] = useState(false);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetch("/data/writings.json").then((r) => r.json() as Promise<WritingTask[]>),
      fetch("/data/translations.json").then((r) => r.json() as Promise<TranslationItem[]>),
      fetch("/data/vocab/hsk-all.json").then((r) => r.json() as Promise<VocabEntry[]>),
      db.writingSubmissions.orderBy("createdAt").reverse().toArray()
    ]).then(([ws, trs, vb, hist]) => {
      setTasks(ws);
      setTranslations(trs);
      setVocab(vb);
      setHistory(hist);
      if (ws[0]) setSelectedId(ws[0].id);
    });
  }, []);

  const filteredTasks = useMemo(
    () => tasks.filter((t) => levelFilter === 0 || t.hskLevel === levelFilter),
    [tasks, levelFilter]
  );

  const currentTask = useMemo(
    () => tasks.find((t) => t.id === selectedId) ?? filteredTasks[0] ?? null,
    [tasks, filteredTasks, selectedId]
  );

  // Nạp nháp từ localStorage theo taskId và đếm giờ
  useEffect(() => {
    if (!currentTask) return;
    const savedDraft = localStorage.getItem(`hanpath_draft_${currentTask.id}`) ?? "";
    setDraft(savedDraft);
    setReport(null);
    setSeconds(0);
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [currentTask]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (currentTask) {
      localStorage.setItem(`hanpath_draft_${currentTask.id}`, val);
    }
  };

  // Bộ gợi ý Pinyin -> chữ Hán tích hợp ngay trên web
  const imeCandidates = useMemo(() => {
    const q = pinyinQuery.trim().toLowerCase().replace(/\s+/g, "");
    if (!q) return [];
    return vocab
      .filter((v) => v.pinyinPlain.replace(/\s+/g, "").toLowerCase().startsWith(q))
      .slice(0, 8);
  }, [pinyinQuery, vocab]);

  const handleSubmitWriting = async () => {
    if (!currentTask || !draft.trim()) return;
    const evalRes = evaluateChineseWriting(draft, currentTask);
    setReport(evalRes);

    const now = new Date().toISOString();
    const record: WritingSubmissionRecord = {
      id: `ws-${Date.now()}`,
      taskId: currentTask.id,
      hskLevel: currentTask.hskLevel,
      mode: examMode ? "exam" : "practice",
      draftText: draft,
      submittedText: draft,
      correctedText: evalRes.correctedText,
      charCount: evalRes.charCount,
      durationSeconds: seconds,
      diagnostics: evalRes.diagnostics.map((d) => ({
        category: d.category,
        original: d.original,
        minimalFix: d.minimalFix,
        explanationVi: d.explanationVi,
        naturalAlternative: d.naturalAlternative
      })),
      aiFeedbackSource: "local_rule_engine",
      createdAt: now,
      updatedAt: now
    };
    await db.writingSubmissions.put(record);
    setHistory((prev) => [record, ...prev]);

    // Tự động lưu lỗi thực tế vào Sổ tay lỗi sai
    for (const d of evalRes.diagnostics) {
      await db.errors.put({
        id: `err-wr-${currentTask.id}-${d.category}`,
        module: "writing",
        category:
          d.category === "missing_content" || d.category === "cohesion"
            ? "grammar_rule"
            : d.category,
        hskLevel: currentTask.hskLevel,
        originalInput: d.original,
        correctedAnswer: d.minimalFix,
        explanationVi: d.explanationVi,
        relatedKnowledgeId: currentTask.id,
        relatedKnowledgeLabel: currentTask.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const currentTr = translations[trIdx % Math.max(1, translations.length)] ?? null;
  const handleCheckTranslation = async () => {
    if (!currentTr) return;
    const ok = checkExerciseAnswer(
      {
        id: currentTr.id,
        type: "translation_vi_zh",
        promptVi: currentTr.vi,
        answer: currentTr.zh,
        acceptedVariants: currentTr.acceptedVariants,
        explanationVi: currentTr.explanationVi,
        targetIds: []
      },
      trInput
    );
    if (ok) {
      setTrOutcome("exact");
      return;
    }

    const trimmedInput = trInput.trim();
    const evalRes = evaluateChineseWriting(trimmedInput, {
      hskLevel: currentTr.hskLevel,
      targetWords: [],
      minChars: 2,
      taskType: "translate_vi_zh"
    });
    const hanziCnt = countHanziChars(trimmedInput);
    const hasHintCoverage =
      currentTr.hintWords.length === 0 ||
      currentTr.hintWords.some((hw) => trimmedInput.includes(hw));

    if (evalRes.isCleanPass && hanziCnt >= 3 && hasHintCoverage) {
      setTrOutcome("unverified_variant");
      return;
    }

    setTrOutcome("error");
    const now = new Date().toISOString();
    await db.errors.put({
      id: `err-tr-${currentTr.id}`,
      module: "writing",
      category: "vietnamese_calque",
      hskLevel: currentTr.hskLevel,
      originalInput: trInput || "(bỏ trống)",
      correctedAnswer: currentTr.zh,
      correctedPinyin: currentTr.pinyin,
      correctedVi: currentTr.vi,
      explanationVi: evalRes.diagnostics[0]?.explanationVi ?? currentTr.explanationVi,
      relatedKnowledgeId: currentTr.keyGrammarId ?? currentTr.id,
      relatedKnowledgeLabel: `Dịch câu HSK ${currentTr.hskLevel}`,
      occurrences: 1,
      detectedAt: now,
      nextReviewAt: now,
      status: "open"
    });
  };

  const charCount = countHanziChars(draft);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Xưởng luyện viết"
        subtitle="Từ đặt câu, sửa câu sai, mở rộng câu đến viết đoạn văn và luyện dịch Việt sang Trung, kèm bộ chữa 10 nhóm lỗi tiếng Việt."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={tab === "compose" ? "primary" : "secondary"}
              onClick={() => setTab("compose")}
            >
              Bài viết ({tasks.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "translate" ? "primary" : "secondary"}
              onClick={() => setTab("translate")}
            >
              Luyện dịch ({translations.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "picture" ? "primary" : "secondary"}
              onClick={() => setTab("picture")}
            >
              Luyện viết theo tranh (200)
            </Button>
          </div>
        }
      />

      {tab === "compose" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={levelFilter === 0 ? "primary" : "secondary"}
              onClick={() => setLevelFilter(0)}
            >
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

            <label className="ml-auto flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium">
              <input
                type="checkbox"
                checked={examMode}
                onChange={(e) => setExamMode(e.target.checked)}
                className="accent-[var(--accent-seal)]"
              />
              <EyeOff className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              Chế độ thi (tắt gợi ý và bộ gõ Pinyin)
            </label>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
              {filteredTasks.slice(0, 80).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                    currentTask?.id === t.id
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="jade">HSK {t.hskLevel}</Badge>
                    <span className="text-[11px] text-[var(--text-muted)]">{t.taskType}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold">{t.titleVi}</p>
                </button>
              ))}
            </div>

            <div className="space-y-4 lg:col-span-8">
              {currentTask ? (
                <>
                  <Card className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                      <div>
                        <h2 className="text-base font-bold">{currentTask.titleVi}</h2>
                        <p className="mt-1 text-sm text-[var(--text-secondary)]">
                          {currentTask.instructionVi}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <Badge tone="neutral">
                          <Clock className="h-3 w-3" /> {Math.floor(seconds / 60)}:
                          {String(seconds % 60).padStart(2, "0")}
                        </Badge>
                        <Badge tone={charCount >= currentTask.minChars ? "jade" : "amber"}>
                          {charCount} chữ Hán {currentTask.minChars > 0 ? `(tối thiểu ${currentTask.minChars})` : ""}
                        </Badge>
                      </div>
                    </div>

                    {!examMode && (
                      <div className="grid gap-3 md:grid-cols-2">
                        {currentTask.targetWords.length > 0 && (
                          <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                            <p className="font-semibold text-[var(--brand-jade)]">Từ gợi ý bắt buộc</p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {currentTask.targetWords.map((w) => (
                                <Badge key={w} tone={draft.includes(w) ? "jade" : "neutral"}>
                                  {w}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {currentTask.outlineHintsVi.length > 0 && (
                          <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                            <p className="font-semibold">Dàn ý gợi ý</p>
                            <ul className="mt-1 list-disc pl-4 text-[var(--text-secondary)]">
                              {currentTask.outlineHintsVi.map((h) => (
                                <li key={h}>{h}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Bộ gõ Pinyin hỗ trợ chọn chữ ngay trong trang khi không ở Exam Mode */}
                    {!examMode && (
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                        <label className="block text-xs font-medium" htmlFor="web-ime-input">
                          Hỗ trợ nhập chữ Hán bằng Pinyin (nếu máy chưa cài bộ gõ tiếng Trung)
                        </label>
                        <input
                          id="web-ime-input"
                          type="text"
                          value={pinyinQuery}
                          onChange={(e) => setPinyinQuery(e.target.value)}
                          placeholder="Gõ pinyin không dấu (ví dụ: xuexi, hanyu) rồi bấm vào chữ để chèn..."
                          className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                        />
                        {imeCandidates.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {imeCandidates.map((cand) => (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => {
                                  handleDraftChange(draft + cand.simplified);
                                  setPinyinQuery("");
                                }}
                                className="cursor-pointer rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-xs hover:border-[var(--brand-jade)]"
                              >
                                <span className="font-hanzi text-sm font-bold">{cand.simplified}</span>{" "}
                                <span className="text-[var(--text-muted)]">({cand.pinyinDisplay})</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <textarea
                      rows={5}
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      placeholder="Nhập bài viết tiếng Trung của em vào đây (tự động lưu nháp)..."
                      aria-label="Trình soạn thảo bài viết tiếng Trung"
                      className="font-hanzi w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-lg leading-relaxed"
                    />

                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => void handleSubmitWriting()} disabled={!draft.trim()}>
                        Chấm bài và chữa lỗi chi tiết
                      </Button>
                      {!examMode && (
                        <Button
                          variant="secondary"
                          onClick={() => setPlaybookOpen(true)}
                        >
                          <BookMarked className="h-3.5 w-3.5" />
                          Mở Playbook hỗ trợ
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        onClick={() => {
                          handleDraftChange("");
                          setReport(null);
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Luyện viết lại từ đầu
                      </Button>
                    </div>
                  </Card>

                  {report && (
                    <Card className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold">Kết quả chữa bài chi tiết</h3>
                        <Badge tone={report.isCleanPass ? "jade" : "seal"}>
                          {report.isCleanPass ? "Đạt chuẩn cơ bản" : `${report.diagnostics.length} điểm cần sửa`}
                        </Badge>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)]">{report.summaryVi}</p>

                      {report.correctedText !== draft.trim() && (
                        <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs space-y-1">
                          <p className="font-semibold">So sánh trước và sau khi sửa tối thiểu:</p>
                          <p className="font-hanzi text-base">
                            {computeWordDiffTokens(draft.trim(), report.correctedText).map((tok, i) => (
                              <span
                                key={i}
                                className={
                                  tok.kind === "removed"
                                    ? "bg-rose-200/70 line-through dark:bg-rose-900/60"
                                    : tok.kind === "added"
                                    ? "bg-emerald-200/70 font-semibold dark:bg-emerald-900/60"
                                    : ""
                                }
                              >
                                {tok.text}
                              </span>
                            ))}
                          </p>
                        </div>
                      )}

                      {report.diagnostics.map((d, idx) => (
                        <CorrectiveFeedbackCard
                          key={idx}
                          isCorrect={false}
                          categoryLabelVi={d.categoryLabelVi}
                          userAnswer={d.original}
                          correctAnswer={d.minimalFix !== d.original ? d.minimalFix : undefined}
                          correctAnswerPinyin={d.minimalFix !== d.original ? d.minimalFixPinyin : undefined}
                          correctAnswerVi={
                            d.minimalFix !== d.original
                              ? "Câu đã sửa tối thiểu theo quy tắc ngữ pháp."
                              : undefined
                          }
                          explanationVi={d.explanationVi}
                          similarExamples={
                            d.similarExample
                              ? [
                                  {
                                    zh: d.similarExample,
                                    pinyin: d.similarExamplePinyin ?? "",
                                    vi: d.similarExampleVi ?? d.naturalAlternative
                                  }
                                ]
                              : undefined
                          }
                          onRetry={() => {
                            setReport(null);
                          }}
                          retryLabelVi="Sửa lại đoạn vừa viết"
                        />
                      ))}

                      {!examMode && (
                        <ChineseTextBlock
                          label="Bài mẫu tham khảo"
                          zh={currentTask.referenceAnswerZh}
                          pinyin={currentTask.referencePinyin}
                          vi={currentTask.referenceAnswerVi ?? currentTask.referenceNotesVi}
                          mode="full"
                          allowModeToggle
                          tone="jade"
                          showAudio
                        />
                      )}
                    </Card>
                  )}

                  {history.length > 0 && (
                    <Card padding="sm">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                        <History className="h-3.5 w-3.5" /> Lịch sử bài viết gần đây
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {history.slice(0, 5).map((h) => (
                          <li key={h.id} className="flex justify-between rounded bg-[var(--bg-canvas)] px-2.5 py-1.5">
                            <span className="font-hanzi truncate max-w-[70%]">{h.submittedText}</span>
                            <span className="text-[var(--text-muted)]">
                              {h.charCount} chữ · {h.diagnostics.length} lỗi
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  )}
                </>
              ) : (
                <Card>Chọn một bài viết bên trái để bắt đầu.</Card>
              )}
            </div>
          </div>
        </>
      )}

      {tab === "translate" && currentTr && (
        <Card className="mx-auto max-w-2xl space-y-4">
          <div className="flex items-center justify-between">
            <Badge tone="jade">HSK {currentTr.hskLevel}</Badge>
            <span className="text-xs text-[var(--text-muted)]">
              Câu {(trIdx % translations.length) + 1}/{translations.length}
            </span>
          </div>
          <p className="text-base font-semibold">Dịch câu sau sang tiếng Trung:</p>
          <p className="rounded-lg bg-[var(--bg-canvas)] p-3.5 text-base">{currentTr.vi}</p>

          {!examMode && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="text-[var(--text-muted)]">Từ gợi ý:</span>
              {(currentTr.hintWordsMeta ?? currentTr.hintWords.map((w) => ({ word: w, pinyin: "", vi: "" }))).map((hm) => (
                <Badge key={hm.word} tone="neutral">
                  <span className="font-hanzi text-sm">{hm.word}</span>
                  {hm.pinyin ? ` (${hm.pinyin})` : ""}
                  {hm.vi ? `: ${hm.vi}` : ""}
                </Badge>
              ))}
            </div>
          )}

          <input
            type="text"
            value={trInput}
            onChange={(e) => setTrInput(e.target.value)}
            placeholder="Nhập câu dịch tiếng Trung..."
            className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-lg"
          />

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void handleCheckTranslation()} disabled={!trInput.trim()}>
              Kiểm tra bản dịch
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setTrIdx((i) => i + 1);
                setTrInput("");
                setTrOutcome(null);
                setTrCopiedPrompt(false);
              }}
            >
              Câu tiếp theo
            </Button>
          </div>

          {trOutcome !== null && (
            <div className="space-y-2">
              {trOutcome === "unverified_variant" && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-950 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200 space-y-2">
                  <p className="font-semibold">
                    Câu của bạn hợp lệ về cấu trúc cơ bản và diễn đạt khác đáp án mẫu (chưa nằm trong danh sách mẫu đối chiếu sẵn).
                  </p>
                  <p>
                    Hãy đối chiếu câu bạn viết với đáp án tham khảo bên dưới hoặc gửi sang Gemini Ultra để nhận xét sắc thái tự nhiên.
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const prompt = `Tôi đang luyện dịch HSK ${currentTr.hskLevel}.\nCâu tiếng Việt: ${currentTr.vi}\nCâu tôi dịch: ${trInput.trim()}\nĐáp án tham khảo: ${currentTr.zh} (${currentTr.pinyin})\nHãy nhận xét câu của tôi có tự nhiên bằng tiếng Trung không, nếu cần sửa thì kèm đủ chữ Hán, Hanyu Pinyin và giải thích bằng tiếng Việt.`;
                      void navigator.clipboard?.writeText(prompt);
                      setTrCopiedPrompt(true);
                    }}
                  >
                    {trCopiedPrompt ? "Đã sao chép prompt Gemini Ultra" : "Sao chép prompt hỏi Gemini Ultra"}
                  </Button>
                </div>
              )}

              <CorrectiveFeedbackCard
                isCorrect={trOutcome === "exact"}
                promptVi={currentTr.vi}
                userAnswer={trInput.trim()}
                correctAnswer={currentTr.zh}
                correctAnswerPinyin={currentTr.pinyin}
                correctAnswerVi={currentTr.vi}
                explanationVi={currentTr.explanationVi}
                similarExamples={currentTr.similarExample ? [currentTr.similarExample] : undefined}
                onRetry={() => {
                  setTrInput("");
                  setTrOutcome(null);
                  setTrCopiedPrompt(false);
                }}
              />
            </div>
          )}
        </Card>
      )}

      {tab === "picture" && <PictureWritingPanel />}
      <PlaybookQuickDrawer
        open={playbookOpen && !examMode}
        onClose={() => setPlaybookOpen(false)}
        examLock={examMode}
        initialFocus="sentence"
        onInsertChinese={(zh) => handleDraftChange(draft ? `${draft} ${zh}` : zh)}
      />
    </div>
  );
};
