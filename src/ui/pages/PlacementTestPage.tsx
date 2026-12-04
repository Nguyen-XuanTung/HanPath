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
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kiểm tra đầu vào thích ứng"
        subtitle="Đánh giá đủ 12 năng lực từ nhận diện chữ Hán, thanh điệu, lượng từ đến dịch câu và giao tiếp để phát hiện lỗ hổng nền tảng HSK 1 đến 2."
        actions={
          result && (
            <Button variant="secondary" size="sm" onClick={resetTest}>
              <RotateCcw className="h-4 w-4" />
              Làm lại bài kiểm tra
            </Button>
          )
        }
      />

      {!result && currentQuestion && (
        <Card className="mx-auto max-w-2xl space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Badge tone="jade">Câu {answers.length + 1}</Badge>
              <Badge tone="neutral">{PLACEMENT_SKILL_LABELS_VI[currentQuestion.skill]}</Badge>
              <Badge tone="neutral">Mức tham chiếu HSK {currentQuestion.level}</Badge>
            </div>
            <button
              type="button"
              onClick={() => void finishTest(answers)}
              disabled={answers.length < 5}
              className="cursor-pointer text-xs text-[var(--text-muted)] hover:underline disabled:cursor-not-allowed disabled:opacity-40"
            >
              Chấm điểm sớm ({answers.length} câu)
            </button>
          </div>

          <div>
            <p className="text-base font-medium text-[var(--text-primary)]">
              {currentQuestion.promptVi}
            </p>
            {currentQuestion.promptZh && (
              <p className="font-hanzi mt-2 rounded-lg bg-[var(--bg-canvas)] px-4 py-3 text-xl">
                {currentQuestion.promptZh}
              </p>
            )}
          </div>

          {currentQuestion.inputType === "choice" && currentQuestion.options ? (
            <div className="space-y-2">
              {currentQuestion.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleAnswer(opt)}
                  className="w-full cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-left text-sm hover:border-[var(--brand-jade)] hover:bg-[var(--brand-jade-soft)]/40"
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
              className="space-y-3"
            >
              <input
                type="text"
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                placeholder="Nhập câu tiếng Trung bằng chữ Hán..."
                className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2.5 text-lg"
              />
              <Button type="submit" disabled={!draftInput.trim()}>
                Xác nhận câu trả lời
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}
        </Card>
      )}

      {result && (
        <div className="space-y-6">
          <Card className="border-[var(--brand-jade)]">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="jade">Ước lượng: HSK {result.estimatedLevel}</Badge>
                  <Badge tone="neutral">
                    Đúng {result.correctCount}/{result.totalQuestions} câu
                  </Badge>
                </div>
                <h2 className="mt-2 text-lg font-bold">Hồ sơ năng lực chẩn đoán</h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{result.summaryVi}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/study-plan">
                  <Button>
                    Cập nhật kế hoạch học
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/errors">
                  <Button variant="secondary">Xem lỗi đã lưu</Button>
                </Link>
              </div>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="text-base font-semibold">Chi tiết 12 năng lực</h3>
              <div className="mt-4 space-y-2.5">
                {(Object.keys(PLACEMENT_SKILL_LABELS_VI) as PlacementSkillId[]).map((sk) => {
                  const score = result.skillScores[sk] ?? 0;
                  return (
                    <div key={sk} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{PLACEMENT_SKILL_LABELS_VI[sk]}</span>
                        <span className="font-mono-code">{score}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${score}%`,
                            backgroundColor:
                              score >= 75 ? "var(--brand-jade)" : score >= 40 ? "#d97706" : "var(--accent-seal)"
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card>
              <h3 className="text-base font-semibold">
                Lỗ hổng nền tảng cần bổ sung ({result.foundationalGaps.length})
              </h3>
              {result.foundationalGaps.length === 0 ? (
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-[var(--brand-jade-soft)]/50 p-3 text-sm text-[var(--brand-jade)]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Không phát hiện lỗ hổng lớn ở các câu kiểm tra HSK 1 và HSK 2.</span>
                </div>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {result.foundationalGaps.map((g, i) => (
                    <li
                      key={`${g.area}-${i}`}
                      className="rounded-lg border border-[var(--accent-seal)]/40 bg-[var(--accent-seal-soft)]/40 p-3 text-xs"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-seal)]">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>
                          HSK {g.level} · {g.area}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--text-primary)]">{g.descriptionVi}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card>
            <h3 className="text-base font-semibold">Giải thích từng câu đã làm</h3>
            <div className="mt-3 space-y-2">
              {result.questionResults.map((qr, i) => {
                const ok = isPlacementAnswerCorrect(qr.question, qr.userAnswer);
                return (
                  <div
                    key={qr.question.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        Câu {i + 1}: {PLACEMENT_SKILL_LABELS_VI[qr.question.skill]}
                      </span>
                      <Badge tone={ok ? "jade" : "seal"}>{ok ? "Đúng" : "Cần ôn lại"}</Badge>
                    </div>
                    <p className="mt-1 text-[var(--text-primary)]">{qr.question.promptVi}</p>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      Em chọn: <span className="font-medium">{qr.userAnswer}</span> · Đáp án chuẩn:{" "}
                      <span className="font-medium text-[var(--brand-jade)]">
                        {qr.question.acceptedAnswers[0]}
                      </span>
                    </p>
                    <p className="mt-1 text-[var(--text-muted)]">{qr.question.explanationVi}</p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {!result && history.length > 0 && (
        <Card>
          <h2 className="text-sm font-semibold">Lịch sử đánh giá đầu vào gần đây</h2>
          <div className="mt-2 space-y-2 text-xs">
            {history.slice(0, 3).map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
              >
                <span>
                  {new Date(h.takenAt).toLocaleString("vi-VN")} · Ước lượng HSK {h.estimatedLevel} (đúng{" "}
                  {h.correctCount}/{h.totalQuestions})
                </span>
                <Badge tone="neutral">{h.foundationalGaps.length} lỗ hổng nền</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
