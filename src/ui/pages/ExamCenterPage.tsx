import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock, FileCheck2, Mic, Scale, Volume2 } from "lucide-react";
import { db, type ExamAttemptRecord } from "@db/hanpathDb";
import {
  EXAM_DISCLAIMER_VI,
  checkExamRetakeStatus,
  composeMockExam,
  composeUnseenAssessmentExam,
  gradeMockExam,
  listAllMockExamSets,
  type ComposedMockExam,
  type GradedMockExamResult
} from "@domain/exams/examComposer";
import type { ExamPoolQuestion, HskLevel } from "@domain/schemas";
import { HSK_2_0_REFERENCE, HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { HanziStrokePad } from "@ui/components/HanziStrokePad";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { useAppState } from "@ui/context/AppStateContext";

type CenterTab = "mock_60" | "hskk" | "specs";

const HSKK_PROMPTS: Record<
  "beginner" | "intermediate" | "advanced",
  Array<{ id: string; partTitle: string; promptZh: string; promptVi: string; guideVi: string }>
> = {
  beginner: [
    {
      id: "hskk-b-1",
      partTitle: "Phần 1: Nghe và nhắc lại",
      promptZh: "我每天早上七点半坐地铁去公司上班。",
      promptVi: "Nghe câu mẫu rồi nhắc lại chính xác thanh điệu.",
      guideVi: "Giữ nhịp rõ cụm 每天早上 / 七点半 / 坐地铁."
    },
    {
      id: "hskk-b-2",
      partTitle: "Phần 3: Trả lời theo chủ đề",
      promptZh: "请介绍一下你最喜欢的季节以及原因。",
      promptVi: "Giới thiệu mùa em thích nhất trong năm và nêu lý do (nói khoảng 45 giây).",
      guideVi: "Nêu tên mùa, thời tiết ra sao, và hoạt động thường làm."
    }
  ],
  intermediate: [
    {
      id: "hskk-i-1",
      partTitle: "Phần 2: Mô tả tình huống / tranh",
      promptZh: "两位同事正在办公室讨论下周出差的安排。",
      promptVi: "Mô tả hai đồng nghiệp đang trao đổi kế hoạch công tác tuần tới.",
      guideVi: "Nêu ai, đang ở đâu, làm gì và dự đoán kết quả."
    },
    {
      id: "hskk-i-2",
      partTitle: "Phần 3: Trả lời câu hỏi mở rộng",
      promptZh: "你觉得周末在家休息好，还是出去旅游好？为什么？",
      promptVi: "Cuối tuần nghỉ ngơi ở nhà hay đi du lịch tốt hơn? Hãy trình bày khoảng 1 đến 2 phút.",
      guideVi: "Dùng cặp liên từ 虽然...但是... hoặc 一方面...另一方面...."
    }
  ],
  advanced: [
    {
      id: "hskk-a-1",
      partTitle: "Phần 1: Nghe và thuật lại nội dung",
      promptZh: "近年来，越来越多人开始把阅读纸质书当作放松心情和深度思考的方式。",
      promptVi: "Nghe đoạn tin và thuật lại ý chính bằng lời của em.",
      guideVi: "Không cần nhớ từng chữ, ưu tiên tóm tắt đúng quan hệ nguyên nhân kết quả."
    },
    {
      id: "hskk-a-2",
      partTitle: "Phần 3: Trình bày quan điểm",
      promptZh: "有人认为工作效率比工作时间更重要，你怎么看？",
      promptVi: "Nêu quan điểm về việc hiệu suất làm việc quan trọng hơn số giờ làm việc (2.5 phút).",
      guideVi: "Trình bày luận điểm rõ ràng, đưa ít nhất một ví dụ thực tế và câu kết."
    }
  ]
};

export const ExamCenterPage: React.FC = () => {
  const { prefs } = useAppState();
  const [tab, setTab] = useState<CenterTab>("mock_60");
  const [pool, setPool] = useState<ExamPoolQuestion[]>([]);
  const [unseenPool, setUnseenPool] = useState<ExamPoolQuestion[]>([]);
  const [priorAttempts, setPriorAttempts] = useState<ExamAttemptRecord[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<HskLevel>(prefs.currentEstimatedLevel);
  const [examMode, setExamMode] = useState<"computer" | "paper_sim">("computer");
  const [sectionOnly, setSectionOnly] = useState<"all" | "listening" | "reading" | "writing">("all");

  // Trạng thái phòng thi đang làm
  const [activeExam, setActiveExam] = useState<ComposedMockExam | null>(null);
  const [activeSkillTab, setActiveSkillTab] = useState<"listening" | "reading" | "writing">("listening");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [listenPlayCounts, setListenPlayCounts] = useState<Record<string, number>>({});
  const [gradedResult, setGradedResult] = useState<GradedMockExamResult | null>(null);
  const [savedToErrorNotebook, setSavedToErrorNotebook] = useState(false);

  // HSKK Simulator
  const [hskkTier, setHskkTier] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [hskkRecording, setHskkRecording] = useState(false);
  const [hskkMicError, setHskkMicError] = useState<string | null>(null);
  const [hskkAudioUrl, setHskkAudioUrl] = useState<string | null>(null);
  const [hskkNotes, setHskkNotes] = useState<Record<string, string>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    void Promise.all([
      fetch("/data/exam-pool.json")
        .then((r) => (r.ok ? (r.json() as Promise<ExamPoolQuestion[]>) : []))
        .catch(() => [] as ExamPoolQuestion[]),
      fetch("/data/exam-unseen-assessment.json")
        .then((r) => (r.ok ? (r.json() as Promise<ExamPoolQuestion[]>) : []))
        .catch(() => [] as ExamPoolQuestion[]),
      db.examAttempts.toArray()
    ]).then(([items, unseenItems, attempts]) => {
      setPool(items);
      setUnseenPool(unseenItems);
      setPriorAttempts(attempts);
    });
  }, []);

  useEffect(() => {
    if (!activeExam || gradedResult) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeExam, gradedResult]);

  const allSets = useMemo(() => listAllMockExamSets(), []);
  const setsForLevel = useMemo(
    () => allSets.filter((s) => s.hskLevel === selectedLevel),
    [allSets, selectedLevel]
  );

  const startComposedExam = (composed: ComposedMockExam) => {
    const filteredSections =
      sectionOnly === "all"
        ? composed.sections
        : composed.sections.filter((s) => s.sectionSpec.skill === sectionOnly);

    const effectiveExam: ComposedMockExam = {
      ...composed,
      sections: filteredSections,
      allQuestions: filteredSections.flatMap((s) => s.questions)
    };

    setActiveExam(effectiveExam);
    setActiveSkillTab(effectiveExam.sections[0]?.sectionSpec.skill ?? "reading");
    setAnswers({});
    setListenPlayCounts({});
    setGradedResult(null);
    setSavedToErrorNotebook(false);
    setSecondsLeft(
      sectionOnly === "all"
        ? effectiveExam.descriptor.totalMinutes * 60
        : (effectiveExam.sections[0]?.sectionSpec.durationMinutes ?? 20) * 60
    );
  };

  const handleStartExam = (setNumber: number) => {
    if (pool.length === 0) return;
    startComposedExam(composeMockExam(selectedLevel, setNumber, pool));
  };

  const handleStartUnseenAssessment = () => {
    if (unseenPool.length === 0) return;
    startComposedExam(composeUnseenAssessmentExam(selectedLevel, unseenPool));
  };

  const handlePlayListeningPrompt = (q: ExamPoolQuestion) => {
    const played = listenPlayCounts[q.id] ?? 0;
    if (played >= 2) return;
    setListenPlayCounts((prev) => ({ ...prev, [q.id]: played + 1 }));
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(q.stimulusZh);
      u.lang = "zh-CN";
      u.rate = 0.88;
      window.speechSynthesis.speak(u);
    }
  };

  const handleSubmitExam = async () => {
    if (!activeExam) return;
    const totalSecBudget = activeExam.descriptor.totalMinutes * 60;
    const usedSeconds = Math.max(10, totalSecBudget - secondsLeft);
    const result = gradeMockExam(activeExam, answers);
    setGradedResult(result);

    const attemptRec: ExamAttemptRecord = {
      id: `attempt-${result.examId}-${Date.now()}`,
      examId: result.examId,
      examVersion: activeExam.examVersion,
      hskLevel: result.hskLevel,
      mode: examMode,
      scores: result.scores,
      passedReference: result.passedReference,
      durationSeconds: usedSeconds,
      wrongQuestionIds: result.wrongQuestions.map((w) => w.id),
      takenAt: new Date().toISOString()
    };
    await db.examAttempts.put(attemptRec);
    setPriorAttempts((prev) => [attemptRec, ...prev]);
  };

  const handlePushErrorsToNotebook = async () => {
    if (!gradedResult || gradedResult.errorEntries.length === 0) return;
    await db.errors.bulkPut(gradedResult.errorEntries);
    setSavedToErrorNotebook(true);
  };

  const handleToggleHskkMic = async () => {
    setHskkMicError(null);
    if (hskkRecording && recorderRef.current) {
      recorderRef.current.stop();
      setHskkRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        setHskkAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      rec.start();
      recorderRef.current = rec;
      setHskkRecording(true);
    } catch {
      setHskkMicError(
        "Không truy cập được micro (hoặc bị từ chối quyền). Em vẫn có thể chuẩn bị bài nói và ghi chép câu trả lời vào ô bên dưới."
      );
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const levelSpec = HSK_3_0_SPEC.levels[selectedLevel];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trung tâm luyện thi HSK 3.0"
        subtitle="60 bộ đề thi thử bám sát đề cương công bố 11/2025, kèm thi nói HSKK Sơ/Trung/Cao cấp, chế độ thi máy và mô phỏng thi giấy."
        actions={<Badge tone="jade">60 đề thi thử HSK 1 đến 6</Badge>}
      />

      <Card padding="sm" className="border-amber-200 bg-amber-50/70 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
        {EXAM_DISCLAIMER_VI}
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={tab === "mock_60" ? "primary" : "secondary"}
          onClick={() => setTab("mock_60")}
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          60 bộ đề thi thử và Luyện kỹ năng
        </Button>
        <Button
          size="sm"
          variant={tab === "hskk" ? "primary" : "secondary"}
          onClick={() => setTab("hskk")}
        >
          <Mic className="h-3.5 w-3.5" />
          Thi nói HSKK (Sơ / Trung / Cao cấp)
        </Button>
        <Button
          size="sm"
          variant={tab === "specs" ? "primary" : "secondary"}
          onClick={() => setTab("specs")}
        >
          <Scale className="h-3.5 w-3.5" />
          Đối chiếu HSK 3.0 và HSK 2.0
        </Button>
      </div>

      {tab === "mock_60" && (
        <div className="space-y-6">
          {!activeExam ? (
            <>
              {/* Bộ chọn cấp độ, chế độ thi máy/giấy, hình thức luyện */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
                      <Button
                        key={lv}
                        size="sm"
                        variant={selectedLevel === lv ? "primary" : "secondary"}
                        onClick={() => setSelectedLevel(lv)}
                      >
                        HSK {lv}
                      </Button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <select
                      aria-label="Hình thức mô phỏng thi"
                      value={examMode}
                      onChange={(e) => setExamMode(e.target.value as "computer" | "paper_sim")}
                      className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    >
                      <option value="computer">Thi trên máy tính (gõ Pinyin)</option>
                      <option value="paper_sim">Mô phỏng thi trên giấy (bổ sung bảng nét)</option>
                    </select>
                    <select
                      aria-label="Phạm vi đề"
                      value={sectionOnly}
                      onChange={(e) =>
                        setSectionOnly(
                          e.target.value as "all" | "listening" | "reading" | "writing"
                        )
                      }
                      className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    >
                      <option value="all">Toàn bài thi ({levelSpec.totalQuestions} câu)</option>
                      <option value="listening">Chỉ luyện phần Nghe</option>
                      <option value="reading">Chỉ luyện phần Đọc</option>
                      {selectedLevel >= 2 && <option value="writing">Chỉ luyện phần Viết</option>}
                    </select>
                  </div>
                </div>

                <p className="text-xs text-[var(--text-secondary)]">
                  HSK {selectedLevel}: {levelSpec.totalQuestions} câu, {levelSpec.totalMinutes} phút, thang điểm tham khảo {levelSpec.maxScore} (đạt từ {levelSpec.passReferenceScore}).{" "}
                  {levelSpec.computerVsPaperNotesVi}
                </p>

                <div className="flex flex-col gap-3 rounded-xl border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="jade">Đánh giá độc lập</Badge>
                      {checkExamRetakeStatus(`hsk${selectedLevel}-unseen-assessment`, priorAttempts).isRetake && (
                        <Badge tone="amber">
                          Đã làm {checkExamRetakeStatus(`hsk${selectedLevel}-unseen-assessment`, priorAttempts).previousAttempts} lần
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold">
                      Đề đánh giá độc lập HSK {selectedLevel} (chưa từng gặp trong luyện tập)
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Ngân hàng tách biệt hoàn toàn với 60 bộ đề thi thử và bài tập hằng ngày để đo độ chuyển hóa kiến thức thực chất.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={handleStartUnseenAssessment}
                    disabled={unseenPool.length === 0}
                    className="shrink-0"
                  >
                    Làm đề đánh giá độc lập
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {setsForLevel.map((s) => {
                    const retake = checkExamRetakeStatus(s.examId, priorAttempts);
                    return (
                      <Card key={s.examId} padding="sm" className="flex flex-col justify-between gap-2 bg-[var(--bg-subtle)]">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold">{s.titleVi}</span>
                            {retake.isRetake && (
                              <Badge tone="amber">Lần {retake.previousAttempts + 1}</Badge>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            {s.totalQuestions} câu | {s.totalMinutes} phút
                          </div>
                        </div>
                        <Button
                          size="sm"
                          disabled={pool.length === 0}
                          onClick={() => handleStartExam(s.setNumber)}
                        >
                          {retake.isRetake ? "Làm lại đề này" : "Bắt đầu làm đề"}
                        </Button>
                      </Card>
                    );
                  })}
                </div>
              </Card>
            </>
          ) : (
            <div className="space-y-5">
              {checkExamRetakeStatus(activeExam.descriptor.examId, priorAttempts).warningVi && !gradedResult && (
                <Card padding="sm" className="border-amber-400/60 bg-amber-50/70 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  {checkExamRetakeStatus(activeExam.descriptor.examId, priorAttempts).warningVi}
                </Card>
              )}
              {/* Thanh trạng thái phòng thi */}
              <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="jade">{activeExam.descriptor.titleVi}</Badge>
                  <Badge tone="neutral">
                    {examMode === "computer" ? "Thi trên máy" : "Mô phỏng thi giấy"}
                  </Badge>
                  <span className="text-xs text-[var(--text-secondary)]">
                    Đã trả lời {Object.values(answers).filter((v) => v.trim().length > 0).length}/
                    {activeExam.allQuestions.length} câu
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-mono font-semibold">
                    <Clock className="h-3.5 w-3.5" />
                    {formatTimer(secondsLeft)}
                  </span>
                  {!gradedResult && (
                    <Button size="sm" onClick={() => void handleSubmitExam()}>
                      Nộp bài và chấm điểm
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setActiveExam(null);
                      setGradedResult(null);
                    }}
                  >
                    Thoát đề
                  </Button>
                </div>
              </Card>

              {/* Kết quả sau thi */}
              {gradedResult && (
                <Card className="space-y-4 border-[var(--brand-jade)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">
                      Kết quả ước lượng: {gradedResult.scores.total}/{activeExam.descriptor.maxScore}
                    </h2>
                    <Badge tone={gradedResult.passedReference ? "jade" : "seal"}>
                      {gradedResult.passedReference
                        ? "Đạt mốc tham khảo nội bộ"
                        : "Chưa đạt mốc tham khảo"}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{gradedResult.disclaimerVi}</p>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {gradedResult.sectionDiagnostics.map((sd) => (
                      <div
                        key={sd.skill}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs"
                      >
                        <div className="font-semibold">{sd.titleVi}</div>
                        <div className="mt-1 text-lg font-bold text-[var(--brand-jade)]">
                          {sd.score}/{sd.maxScore}
                        </div>
                        <div className="text-[var(--text-muted)]">
                          Đúng {sd.correctCount}/{sd.totalCount} câu
                        </div>
                      </div>
                    ))}
                  </div>

                  {gradedResult.wrongQuestions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        size="sm"
                        disabled={savedToErrorNotebook}
                        onClick={() => void handlePushErrorsToNotebook()}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {savedToErrorNotebook
                          ? "Đã chuyển toàn bộ câu sai vào Sổ tay lỗi sai"
                          : `Đưa ${gradedResult.wrongQuestions.length} câu sai vào Sổ tay lỗi sai`}
                      </Button>
                      <Link to="/errors" className="text-xs font-medium text-[var(--brand-jade)] underline">
                        Mở Sổ tay lỗi sai để luyện sửa ngay
                      </Link>
                    </div>
                  )}
                </Card>
              )}

              {/* Chuyển phần Nghe / Đọc / Viết */}
              <div className="flex flex-wrap gap-2">
                {activeExam.sections.map((sec) => (
                  <Button
                    key={sec.sectionSpec.id}
                    size="sm"
                    variant={activeSkillTab === sec.sectionSpec.skill ? "primary" : "secondary"}
                    onClick={() => setActiveSkillTab(sec.sectionSpec.skill)}
                  >
                    {sec.sectionSpec.titleVi} ({sec.questions.length} câu)
                  </Button>
                ))}
              </div>

              {/* Danh sách câu hỏi của phần đang mở */}
              <div className="space-y-4">
                {activeExam.sections
                  .filter((s) => s.sectionSpec.skill === activeSkillTab)
                  .flatMap((s) => s.questions)
                  .map((q, idx) => {
                    const userVal = answers[q.id] ?? "";
                    const played = listenPlayCounts[q.id] ?? 0;
                    const isListening = q.skill === "listening";
                    const isHanziFill = q.questionType === "hanzi_fill";
                    const isEssay =
                      q.questionType === "essay" ||
                      q.questionType === "summary_essay" ||
                      q.questionType === "argument_essay";

                    return (
                      <Card key={q.id} className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[var(--brand-jade)]">
                            Câu {idx + 1} (Phần {q.partNumber})
                          </span>
                          <span className="text-[var(--text-muted)]">{q.questionType}</span>
                        </div>

                        <p className="text-sm font-medium">{q.promptVi}</p>

                        {isListening ? (
                          <div className="space-y-2 rounded-lg bg-[var(--bg-subtle)] p-3">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={played >= 2}
                              onClick={() => handlePlayListeningPrompt(q)}
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              Phát câu nghe TTS ({played}/2 lượt)
                            </Button>
                            {gradedResult && (
                              <div className="text-xs text-[var(--text-secondary)]">
                                Transcript: <span className="font-zh">{q.stimulusZh}</span> ({q.pinyin})
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-lg bg-[var(--bg-subtle)] p-3 font-zh text-base">
                            {q.stimulusZh}
                          </div>
                        )}

                        {q.options.length > 0 ? (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {q.options.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                disabled={Boolean(gradedResult)}
                                onClick={() =>
                                  setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                                }
                                className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                                  userVal === opt
                                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50 font-medium"
                                    : "border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        ) : isEssay ? (
                          <textarea
                            rows={4}
                            disabled={Boolean(gradedResult)}
                            value={userVal}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Nhập đoạn văn hoặc bài luận tiếng Trung của em..."
                            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm"
                          />
                        ) : (
                          <div className="space-y-3">
                            <input
                              type="text"
                              disabled={Boolean(gradedResult)}
                              value={userVal}
                              onChange={(e) =>
                                setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              placeholder={
                                isHanziFill
                                  ? "Nhập đúng 1 chữ Hán tương ứng..."
                                  : "Nhập câu trả lời..."
                              }
                              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-zh"
                            />
                            {examMode === "paper_sim" && isHanziFill && q.correctAnswer.length === 1 && (
                              <div className="max-w-xs">
                                <div className="mb-1 text-[11px] text-[var(--text-muted)]">
                                  Bảng luyện viết nháp (chế độ mô phỏng giấy)
                                </div>
                                <HanziStrokePad
                                  char={q.correctAnswer}
                                  levelHint={selectedLevel}
                                  mode="blind"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {gradedResult && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 text-xs">
                            <div>
                              <strong>Đáp án chuẩn: </strong>
                              <span className="font-zh text-[var(--brand-jade)]">
                                {q.correctAnswer}
                              </span>
                            </div>
                            <p className="mt-1 text-[var(--text-secondary)]">{q.explanationVi}</p>
                          </div>
                        )}
                      </Card>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "hskk" && (
        <div className="space-y-5">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(["beginner", "intermediate", "advanced"] as const).map((tier) => (
                  <Button
                    key={tier}
                    size="sm"
                    variant={hskkTier === tier ? "primary" : "secondary"}
                    onClick={() => setHskkTier(tier)}
                  >
                    {HSK_3_0_SPEC.hskkTiers[tier].titleVi}
                  </Button>
                ))}
              </div>
              <Badge tone="neutral">
                {HSK_3_0_SPEC.hskkTiers[hskkTier].totalMinutes} phút | Đạt từ{" "}
                {HSK_3_0_SPEC.hskkTiers[hskkTier].passScore}/
                {HSK_3_0_SPEC.hskkTiers[hskkTier].maxScore}
              </Badge>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {HSK_3_0_SPEC.hskkTiers[hskkTier].parts.map((p) => (
                <div
                  key={p.partNumber}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs"
                >
                  <div className="font-semibold">Phần {p.partNumber}: {p.titleVi}</div>
                  <div className="mt-0.5 text-[var(--text-muted)]">{p.itemCount} mục thi</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" onClick={() => void handleToggleHskkMic()}>
                <Mic className="h-3.5 w-3.5" />
                {hskkRecording ? "Dừng ghi âm câu trả lời" : "Ghi âm phần trả lời nói"}
              </Button>
              {hskkAudioUrl && <audio controls src={hskkAudioUrl} className="h-8" />}
            </div>
            {hskkMicError && <p className="text-xs text-[var(--accent-seal)]">{hskkMicError}</p>}
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {HSKK_PROMPTS[hskkTier].map((item) => (
              <Card key={item.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="jade">{item.partTitle}</Badge>
                  <AudioButton textZh={item.promptZh} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{item.promptVi}</p>
                <div className="rounded-lg bg-[var(--bg-subtle)] p-3 font-zh text-base">
                  {item.promptZh}
                </div>
                <p className="text-xs text-[var(--text-muted)]">Gợi ý: {item.guideVi}</p>
                <textarea
                  rows={3}
                  value={hskkNotes[item.id] ?? ""}
                  onChange={(e) =>
                    setHskkNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Ghi dàn ý hoặc nội dung em đã nói bằng tiếng Trung để tự kiểm tra..."
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs"
                />
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "specs" && (
        <Card className="space-y-4">
          <h2 className="text-base font-semibold">
            Bảng đối chiếu chuẩn HSK 3.0 (11/2025) và HSK 2.0 cũ (2012)
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            HanPath sử dụng đề cương kỳ thi HSK mới công bố tháng 11/2025 làm chương trình chính và tách bạch hoàn toàn với số lượng từ của giáo trình HSK 2.0 cũ.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 pr-3">Cấp</th>
                  <th className="py-2 pr-3">Từ HSK 3.0</th>
                  <th className="py-2 pr-3">Từ HSK 2.0 cũ</th>
                  <th className="py-2 pr-3">Chữ nhận diện</th>
                  <th className="py-2 pr-3">Chữ viết tay</th>
                  <th className="py-2 pr-3">Số câu / Phút</th>
                  <th className="py-2">HSKK đi kèm</th>
                </tr>
              </thead>
              <tbody>
                {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => {
                  const sp = HSK_3_0_SPEC.levels[lv];
                  return (
                    <tr key={lv} className="border-b border-[var(--border-subtle)]">
                      <td className="py-2 pr-3 font-semibold">HSK {lv}</td>
                      <td className="py-2 pr-3 font-bold text-[var(--brand-jade)]">
                        {sp.cumulativeVocab.toLocaleString("vi-VN")}
                      </td>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">
                        {HSK_2_0_REFERENCE.cumulativeVocab[lv].toLocaleString("vi-VN")}
                      </td>
                      <td className="py-2 pr-3">{sp.cumulativeRecognitionChars.toLocaleString("vi-VN")}</td>
                      <td className="py-2 pr-3">{sp.cumulativeWritingChars.toLocaleString("vi-VN")}</td>
                      <td className="py-2 pr-3">
                        {sp.totalQuestions} câu / {sp.totalMinutes} phút
                      </td>
                      <td className="py-2">{sp.pairedHskk}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Tham khảo nguồn chính thức tại {HSK_3_0_SPEC.sourceUrl} (phiên bản {HSK_3_0_SPEC.version}).
          </p>
        </Card>
      )}
    </div>
  );
};
