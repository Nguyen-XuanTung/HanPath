import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BookMarked, GitBranch, Plus, RefreshCw, Volume2 } from "lucide-react";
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
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";
import { PinyinText } from "@ui/components/Primitives";
import { speakOnce } from "@ui/components/learn/speech";
import "@ui/components/learn/learn.css";
import "./pages.css";

export const ErrorNotebookPage: React.FC = () => {
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [vocabPool, setVocabPool] = useState<VocabEntry[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | ErrorEntry["status"]>("active");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ErrorCategory>("all");
  const [levelFilter, setLevelFilter] = useState<"all" | HskLevel>("all");

  // Luyện khắc phục bằng bài tập chuyển hóa
  const [activeError, setActiveError] = useState<ErrorEntry | null>(null);
  const [drills, setDrills] = useState<TransferDrill[]>([]);
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});
  const [drillFeedback, setDrillFeedback] = useState<string | null>(null);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [playbookOpen, setPlaybookOpen] = useState(false);
  const drillHeadingRef = useRef<HTMLHeadingElement>(null);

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
        if (statusFilter === "active" ? e.status === "resolved" : statusFilter !== "all" && e.status !== statusFilter) return false;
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
          ? "Đúng cả 3 câu. Lỗi này đã khắc phục."
          : "Đúng cả 3 câu. Lỗi chuyển sang Đang củng cố: đúng thêm một lượt nữa thì đóng."
      );
    } else {
      setDrillFeedback("Còn câu chưa đúng. Đọc phần giải thích dưới từng câu rồi thử lại.");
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

  const statusVi: Record<ErrorEntry["status"], string> = {
    open: "Cần sửa",
    practicing: "Đang củng cố",
    resolved: "Đã khắc phục"
  };
  const activeCount = summary.openCount + summary.practicingCount;
  const metaParts = [
    summary.openCount ? `${summary.openCount} lỗi cần sửa` : "",
    summary.practicingCount ? `${summary.practicingCount} đang củng cố` : "",
    summary.resolvedCount ? `${summary.resolvedCount} đã khắc phục` : ""
  ].filter(Boolean);

  // Exam answers store the gloss inside the answer, "哪 (nào)": show the Chinese alone when the gloss is shown below.
  const bare = (zh: string, vi?: string): string => {
    const m = /^(.+?)\s*\(([^()]+)\)$/.exec(zh);
    return m?.[1] && m[2] && vi && m[2].trim() === vi.trim() ? m[1] : zh;
  };
  const isBlank = (s: string) => !s.trim() || s.trim().toLowerCase() === "(bỏ trống)";
  const hasCjk = (s: string) => /[\u3400-\u9fff]/.test(s);

  const startDrill = (err: ErrorEntry) => {
    handleStartRemediation(err);
    requestAnimationFrame(() => {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        || document.documentElement.dataset.reducedMotion === "true";
      document.getElementById("adaptive-error-drill")?.scrollIntoView?.({ block: "start", behavior: reduce ? "auto" : "smooth" });
      drillHeadingRef.current?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="hp-page hp-errors-page">
      <header className="hp-page-head">
        <div>
          <h1>Sổ tay lỗi sai</h1>
          <p className="hp-page-meta">
            {errors.length === 0
              ? "Lỗi trong Kiểm tra đầu vào, Luyện viết, Ghép câu, Đọc hiểu và Thi thử tự lưu vào đây."
              : metaParts.join(" · ")}
          </p>
        </div>
        <div className="hp-page-actions">
          <button type="button" className="hp-textbtn" onClick={() => setPlaybookOpen(true)}>
            <BookMarked size={16} aria-hidden="true" />
            Mở Playbook hỗ trợ
          </button>
          <Link to="/workbook" className="hp-link">In bài luyện A4</Link>
        </div>
      </header>

      <div className={`hp-err-grid${activeError ? " has-drill" : ""}`}>
        <section className="hp-err-list" aria-label="Danh sách lỗi">
          {errors.length > 0 && (
            <div className="hp-err-filters">
              <div className="hp-toggles" role="group" aria-label="Lọc trạng thái lỗi">
                <button type="button" aria-pressed={statusFilter === "active"} onClick={() => setStatusFilter("active")}>
                  Cần luyện ({activeCount})
                </button>
                <button type="button" aria-pressed={statusFilter === "resolved"} onClick={() => setStatusFilter("resolved")}>
                  Đã khắc phục ({summary.resolvedCount})
                </button>
                <button type="button" aria-pressed={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
                  Tất cả
                </button>
              </div>
              <div className="hp-err-selects">
                <select
                  aria-label="Lọc nhóm lỗi"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as "all" | ErrorCategory)}
                  className="hp-input"
                >
                  <option value="all">Mọi nhóm lỗi</option>
                  {Object.entries(ERROR_CATEGORY_LABELS_VI).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <select
                  aria-label="Lọc cấp độ HSK"
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value === "all" ? "all" : (Number(e.target.value) as HskLevel))}
                  className="hp-input"
                >
                  <option value="all">Mọi cấp</option>
                  {[1, 2, 3, 4, 5, 6].map((lv) => (
                    <option key={lv} value={lv}>HSK {lv}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="hp-empty">
              {errors.length === 0 ? (
                <>
                  <b>Chưa có lỗi nào.</b>
                  Khi làm sai một câu, lỗi đó được ghi lại cùng đáp án đúng. Bạn cũng có thể tự ghi lỗi gặp khi học ngoài app ở mục bên dưới.
                </>
              ) : statusFilter === "active" && categoryFilter === "all" && levelFilter === "all" ? (
                <><b>Không còn lỗi cần luyện.</b>Mọi lỗi đã ghi đều đã khắc phục.</>
              ) : (
                <>Không có lỗi khớp bộ lọc.</>
              )}
            </div>
          ) : (
            <ol className="hp-err-items">
              {filtered.map((err) => {
                const wrong = bare(err.originalInput, err.originalVi);
                const right = bare(err.correctedAnswer, err.correctedVi);
                return (
                  <li key={err.id} className={`hp-err${activeError?.id === err.id ? " is-active" : ""}`}>
                    <p className="hp-err-top">
                      <span className={`hp-err-status is-${err.status}`}>{statusVi[err.status]}</span>
                      <span>{ERROR_CATEGORY_LABELS_VI[err.category]}</span>
                      <span>HSK {err.hskLevel}</span>
                      {err.occurrences > 1 && <span>lặp {err.occurrences} lần</span>}
                    </p>
                    <div className="hp-err-pair">
                      <div className="hp-err-wrong">
                        <span className="hp-err-label">Bạn viết</span>
                        {isBlank(err.originalInput) ? (
                          <span className="hp-err-blank">Bỏ trống</span>
                        ) : (
                          <>
                            <s lang={hasCjk(wrong) ? "zh-Hans" : undefined} className={hasCjk(wrong) ? "hp-zh" : undefined}>{wrong}</s>
                            {err.originalPinyin && <span className="hp-err-py">{err.originalPinyin}</span>}
                          </>
                        )}
                      </div>
                      <div className="hp-err-right">
                        <span className="hp-err-label">Đáp án đúng</span>
                        <div className="hp-err-answer">
                          <span lang={hasCjk(right) ? "zh-Hans" : undefined} className={hasCjk(right) ? "hp-zh" : undefined}>{right}</span>
                          {hasCjk(right) && (
                            <button type="button" className="hp-icon-btn" aria-label={`Nghe ${right}`} onClick={() => speakOnce(right, 0.85)}>
                              <Volume2 size={18} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        {err.correctedPinyin && <PinyinText pinyin={err.correctedPinyin} className="hp-err-py" />}
                        {err.correctedVi && <span className="hp-err-vi">{err.correctedVi}</span>}
                      </div>
                    </div>

                    {err.sourceSentenceZh && (
                      <div className="hp-err-context">
                        <span className="hp-err-label">Câu gốc</span>
                        <p lang="zh-Hans" className="hp-zh">
                          {err.sourceSentenceZh}
                          <button type="button" className="hp-icon-btn" aria-label="Nghe câu gốc" onClick={() => speakOnce(err.sourceSentenceZh ?? "", 0.85)}>
                            <Volume2 size={17} aria-hidden="true" />
                          </button>
                        </p>
                        {err.sourceSentenceVi && <p className="hp-err-vi">{err.sourceSentenceVi}</p>}
                      </div>
                    )}

                    <p className="hp-err-why">{err.explanationVi}</p>

                    {err.status !== "resolved" || activeError?.id === err.id ? (
                      <div className="hp-err-actions">
                        <button type="button" className="hp-btn" onClick={() => startDrill(err)}>
                          <RefreshCw size={16} aria-hidden="true" />
                          Luyện 3 bài tập biến thể mới
                        </button>
                        <button type="button" className="hp-textbtn" onClick={() => setKnowledgeSentence(err.correctedAnswer)}>
                          <GitBranch size={16} aria-hidden="true" />
                          Truy ngược kiến thức gốc
                        </button>
                      </div>
                    ) : (
                      <div className="hp-err-actions">
                        <button type="button" className="hp-textbtn" onClick={() => startDrill(err)}>
                          <RefreshCw size={16} aria-hidden="true" />
                          Luyện 3 bài tập biến thể mới
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="hp-err-side" id="adaptive-error-drill">
          {activeError && lesson ? (
            <section className="hp-sheet hp-err-drill" aria-labelledby="err-drill-title">
              <p className="hp-err-kicker">Chống học vẹt</p>
              <h2 id="err-drill-title" ref={drillHeadingRef} tabIndex={-1}>{lesson.titleVi}</h2>
              <dl className="hp-err-rule">
                <div><dt>Vì sao người Việt hay sai</dt><dd>{lesson.rootCauseVi}</dd></div>
                <div><dt>Cấu trúc đúng</dt><dd>{lesson.structuralRuleVi}</dd></div>
                <div className="is-tip"><dt>Cách nhớ</dt><dd>{lesson.contrastiveTipVi}</dd></div>
              </dl>

              <h3 className="hp-err-drills-title">
                3 câu luyện chuyển hóa
                <small>cùng cấu trúc, ngữ cảnh và từ khác câu đã sai</small>
              </h3>
              <ol className="hp-err-drills">
                {drills.map((d, idx) => (
                  <li key={d.id}>
                    <p className="hp-err-drill-ask"><b>Câu {idx + 1}.</b> {d.promptVi}</p>
                    <p lang="zh-Hans" className="hp-zh hp-err-drill-zh">{d.promptZh}</p>
                    {d.promptPinyin && <PinyinText pinyin={d.promptPinyin} className="hp-err-py" />}
                    {d.promptZhVi && <p className="hp-err-vi">{d.promptZhVi}</p>}
                    <div className="hp-choices" role="group" aria-label={`Chọn đáp án câu ${idx + 1}`}>
                      {d.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          aria-pressed={drillAnswers[d.id] === opt}
                          lang={hasCjk(opt) ? "zh-Hans" : undefined}
                          className={`hp-choice${hasCjk(opt) ? " is-zh" : ""}`}
                          onClick={() => setDrillAnswers((prev) => ({ ...prev, [d.id]: opt }))}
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
                  </li>
                ))}
              </ol>

              {drillFeedback && <p className="hp-status" role="status">{drillFeedback}</p>}

              <button
                type="button"
                className="hp-btn"
                onClick={() => void handleSubmitDrills()}
                disabled={drills.some((d) => !drillAnswers[d.id])}
              >
                Kiểm tra bài chuyển hóa
              </button>
            </section>
          ) : errors.length > 0 ? (
            <p className="hp-err-hint">
              Chọn <b>Luyện 3 bài tập biến thể mới</b> ở một lỗi. Bài luyện không hỏi lại câu đã sai mà dùng 3 câu mới cùng cấu trúc.
            </p>
          ) : null}
        </div>

        <section className="hp-err-add" aria-labelledby="err-add-title">
          <h2 id="err-add-title" className="hp-section-title">Ghi lỗi tự gặp khi học</h2>
          <form onSubmit={(e) => void handleAddManualError(e)} className="hp-form">
            <div className="hp-form-row">
              <label className="hp-field">
                <span className="hp-label">Bạn đã viết</span>
                <input
                  type="text"
                  lang="zh-Hans"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="一个书"
                  className="hp-input is-zh"
                />
              </label>
              <label className="hp-field">
                <span className="hp-label">Sửa lại thành</span>
                <input
                  type="text"
                  lang="zh-Hans"
                  value={manualCorrect}
                  onChange={(e) => setManualCorrect(e.target.value)}
                  placeholder="一本书"
                  className="hp-input is-zh"
                />
              </label>
            </div>
            <div className="hp-form-row">
              <label className="hp-field">
                <span className="hp-label">Nhóm lỗi</span>
                <select
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value as ErrorCategory)}
                  className="hp-input"
                >
                  {Object.entries(ERROR_CATEGORY_LABELS_VI).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="hp-field">
                <span className="hp-label">Vì sao sai <small>(không bắt buộc)</small></span>
                <input
                  type="text"
                  value={manualExplain}
                  onChange={(e) => setManualExplain(e.target.value)}
                  placeholder="书 dùng lượng từ 本"
                  className="hp-input"
                />
              </label>
            </div>
            <div>
              <button type="submit" className="hp-btn-ghost" disabled={!manualInput.trim() || !manualCorrect.trim()}>
                <Plus size={16} aria-hidden="true" />
                Lưu vào Sổ tay lỗi sai
              </button>
            </div>
          </form>
        </section>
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
