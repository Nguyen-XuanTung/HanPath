import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, RotateCcw, AlertCircle } from "lucide-react";
import { db, type PlacementResultRecord } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import {
  evaluatePlacementSession,
  isPlacementAnswerCorrect,
  PLACEMENT_SKILL_LABELS_VI,
  selectNextPlacementQuestion,
  type PlacementAnswerInput,
  type PlacementEvaluationResult,
  type PlacementSkillId
} from "@domain/placement/placementEngine";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import "@ui/components/learn/learn.css";
import "./pages.css";

export const PlacementTestPage: React.FC = () => {
  const { updatePrefs } = useAppState();
  const [answers, setAnswers] = useState<PlacementAnswerInput[]>([]);
  const [draftInput, setDraftInput] = useState("");
  const [result, setResult] = useState<PlacementEvaluationResult | null>(null);
  const [history, setHistory] = useState<PlacementResultRecord[]>([]);

  useEffect(() => {
    void db.placements.orderBy("takenAt").reverse().toArray().then(setHistory);
  }, []);

  const currentQuestion = result ? null : selectNextPlacementQuestion(answers);

  const handleAnswer = (answerVal: string) => {
    if (!currentQuestion || !answerVal.trim()) return;
    const nextAnswers = [...answers, { questionId: currentQuestion.id, userAnswer: answerVal.trim() }];
    setDraftInput("");

    const upcoming = selectNextPlacementQuestion(nextAnswers);
    if (!upcoming) {
      void finishTest(nextAnswers);
    } else {
      setAnswers(nextAnswers);
    }
  };

  const finishTest = async (finalAnswers: PlacementAnswerInput[]) => {
    const evalRes = evaluatePlacementSession(finalAnswers);
    setAnswers(finalAnswers);
    setResult(evalRes);

    const nowIso = new Date().toISOString();
    const record: PlacementResultRecord = {
      id: `pl-${Date.now()}`,
      takenAt: nowIso,
      estimatedLevel: evalRes.estimatedLevel,
      skipGrantedToLevel: evalRes.skipGrantedToLevel,
      skillScores: evalRes.skillScores,
      foundationalGaps: evalRes.foundationalGaps,
      totalQuestions: evalRes.totalQuestions,
      correctCount: evalRes.correctCount
    };

    await db.placements.put(record);
    setHistory((prev) => [record, ...prev]);

    // Tự động lưu các câu sai vào Sổ tay lỗi sai để ôn lại
    for (const qr of evalRes.questionResults) {
      if (!qr.isCorrect) {
        await db.errors.put({
          id: `err-pl-${qr.question.id}`,
          module: "placement",
          category:
            qr.question.skill === "measure_words"
              ? "measure_word"
              : qr.question.skill === "word_order"
              ? "word_order"
              : qr.question.skill === "tone_accuracy" || qr.question.skill === "pinyin_accuracy"
              ? "tone_or_pinyin"
              : "grammar_rule",
          hskLevel: qr.question.level,
          originalInput: qr.userAnswer,
          correctedAnswer: qr.question.acceptedAnswers[0] ?? "",
          sourceSentenceZh: qr.question.promptZh,
          explanationVi: `${qr.question.knowledgeTag}: ${qr.question.explanationVi}`,
          relatedKnowledgeId: qr.question.id,
          relatedKnowledgeLabel: qr.question.knowledgeTag,
          occurrences: 1,
          detectedAt: nowIso,
          nextReviewAt: nowIso,
          status: "open"
        });
      }
    }

    await updatePrefs({ currentEstimatedLevel: evalRes.estimatedLevel });
  };

  const resetTest = () => {
    setAnswers([]);
    setDraftInput("");
    setResult(null);
  };

  const hasCjk = (t: string) => /[\u3400-\u9fff]/.test(t);
  const askedSkills = new Set(result?.questionResults.map((qr) => qr.question.skill) ?? []);
  const scoreTone = (score: number) => (score >= 75 ? "is-good" : score >= 40 ? "is-mid" : "is-low");

  return (
    <div className="hp-page hp-page-narrow hp-placement">
      <header className="hp-page-head">
        <div>
          <h1>Kiểm tra đầu vào</h1>
          <p className="hp-page-meta">
            Câu hỏi đổi độ khó theo câu trả lời, phủ 12 năng lực từ chữ Hán, thanh điệu, lượng từ đến dịch câu. Kết quả đặt lại cấp gợi ý của bạn; câu sai được lưu vào Sổ tay lỗi sai.
          </p>
        </div>
        {result && (
          <div className="hp-page-actions">
            <button type="button" className="hp-textbtn" onClick={resetTest}>
              <RotateCcw size={16} aria-hidden="true" />
              Làm lại bài kiểm tra
            </button>
          </div>
        )}
      </header>

      {!result && currentQuestion && (
        <section className="hp-sheet hp-pl-card" aria-labelledby="pl-question">
          <div className="hp-pl-top">
            <span><b>Câu {answers.length + 1}</b> · {PLACEMENT_SKILL_LABELS_VI[currentQuestion.skill]} · mức HSK {currentQuestion.level}</span>
            <button
              type="button"
              className="hp-textbtn"
              onClick={() => void finishTest(answers)}
              disabled={answers.length < 5}
            >
              {answers.length < 5 ? `Chấm điểm sớm (sau 5 câu)` : `Chấm điểm ngay (${answers.length} câu)`}
            </button>
          </div>

          <p id="pl-question" className="hp-pl-ask">{currentQuestion.promptVi}</p>
          {currentQuestion.promptZh && (
            <p lang="zh-Hans" className="hp-zh hp-pl-zh">{currentQuestion.promptZh}</p>
          )}

          {currentQuestion.inputType === "choice" && currentQuestion.options ? (
            <div className="hp-choices" role="group" aria-label="Chọn đáp án">
              {currentQuestion.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  lang={hasCjk(opt) ? "zh-Hans" : undefined}
                  className={`hp-choice${hasCjk(opt) ? " is-zh" : ""}`}
                  onClick={() => handleAnswer(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAnswer(draftInput);
              }}
              className="hp-form"
            >
              <label className="hp-field">
                <span className="hp-label">Câu trả lời bằng chữ Hán</span>
                <input
                  type="text"
                  lang="zh-Hans"
                  value={draftInput}
                  onChange={(e) => setDraftInput(e.target.value)}
                  className="hp-input is-zh"
                />
              </label>
              <div>
                <button type="submit" className="hp-btn" disabled={!draftInput.trim()}>
                  Xác nhận câu trả lời
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {result && (
        <div className="hp-pl-result">
          <section className="hp-sheet hp-pl-summary" aria-labelledby="pl-summary">
            <p className="hp-pl-level">HSK {result.estimatedLevel}</p>
            <div>
              <h2 id="pl-summary">Ước lượng của bài kiểm tra</h2>
              <p className="hp-meta">Đúng {result.correctCount}/{result.totalQuestions} câu. {result.summaryVi}</p>
              <p className="hp-row">
                <Link to="/" className="hp-btn">
                  Về bài đang học
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/study-plan" className="hp-link">Kế hoạch học</Link>
                <Link to="/errors" className="hp-link">Câu sai đã lưu</Link>
              </p>
            </div>
          </section>

          <div className="hp-pl-grid">
            <section aria-labelledby="pl-skills">
              <h3 id="pl-skills" className="hp-section-title">12 năng lực</h3>
              <ul className="hp-pl-skills">
                {(Object.keys(PLACEMENT_SKILL_LABELS_VI) as PlacementSkillId[]).map((sk) => {
                  const score = result.skillScores[sk] ?? 0;
                  // A skill no question asked about has no score: 0% would read as "knows nothing".
                  if (!askedSkills.has(sk)) {
                    return (
                      <li key={sk} className="is-unasked">
                        <span>{PLACEMENT_SKILL_LABELS_VI[sk]}</span>
                        <small className="hp-meta">chưa hỏi</small>
                      </li>
                    );
                  }
                  return (
                    <li key={sk}>
                      <span>{PLACEMENT_SKILL_LABELS_VI[sk]}</span>
                      <b>{score}%</b>
                      <span className={`hp-pl-meter ${scoreTone(score)}`} aria-hidden="true"><span style={{ width: `${score}%` }} /></span>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section aria-labelledby="pl-gaps">
              <h3 id="pl-gaps" className="hp-section-title">Lỗ hổng nền tảng ({result.foundationalGaps.length})</h3>
              {result.foundationalGaps.length === 0 ? (
                <p className="hp-status">
                  <CheckCircle2 size={16} aria-hidden="true" className="inline align-[-3px]" /> Không thấy lỗ hổng lớn ở các câu HSK 1 và HSK 2.
                </p>
              ) : (
                <ul className="hp-pl-gaps">
                  {result.foundationalGaps.map((g, i) => (
                    <li key={`${g.area}-${i}`}>
                      <b><AlertCircle size={15} aria-hidden="true" /> HSK {g.level} · {g.area}</b>
                      <p>{g.descriptionVi}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <details className="hp-pl-review">
            <summary>Xem lại từng câu ({result.questionResults.length})</summary>
            <div className="hp-pl-review-list">
              {result.questionResults.map((qr, i) => {
                const ok = isPlacementAnswerCorrect(qr.question, qr.userAnswer);
                return (
                  <CorrectiveFeedbackCard
                    key={qr.question.id}
                    isCorrect={ok}
                    categoryLabelVi={`Câu ${i + 1}: ${PLACEMENT_SKILL_LABELS_VI[qr.question.skill]}`}
                    promptVi={qr.question.promptVi}
                    stimulusZh={qr.question.promptZh}
                    userAnswer={qr.userAnswer}
                    correctAnswer={qr.question.acceptedAnswers[0]}
                    explanationVi={qr.question.explanationVi}
                  />
                );
              })}
            </div>
          </details>
        </div>
      )}

      {!result && history.length > 0 && (
        <section className="hp-section" aria-labelledby="pl-history">
          <h2 id="pl-history" className="hp-section-title">Các lần trước</h2>
          <ul className="hp-rows">
            {history.slice(0, 3).map((h) => (
              <li key={h.id} className="hp-pl-hist">
                <span><b>HSK {h.estimatedLevel}</b> · đúng {h.correctCount}/{h.totalQuestions}{h.foundationalGaps.length ? ` · ${h.foundationalGaps.length} lỗ hổng nền` : ""}</span>
                <small className="hp-meta">{new Date(h.takenAt).toLocaleDateString("vi-VN")}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
