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
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { HanziStrokePad } from "@ui/components/HanziStrokePad";
import { speakOnce } from "@ui/components/learn/speech";
import { useAppState } from "@ui/context/AppStateContext";
import "@ui/components/learn/learn.css";
import "./pages.css";

type CenterTab = "mock_60" | "hskk" | "specs";

const HSK_TIPS_VI: Record<HskLevel, { strategyVi: string; trapsVi: string }> = {
  1: {
    strategyVi: "Đọc lướt câu hỏi trước khi nghe, bám từ khóa số đếm, thời gian và địa điểm.",
    trapsVi: "Bẫy thường gặp là câu hỏi phủ định dùng 不 hoặc 没 và nhầm lẫn thanh điệu chữ đơn."
  },
  2: {
    strategyVi: "Ở phần đọc và sắp xếp câu, tìm chủ ngữ cùng động từ chính rồi mới ghép trạng ngữ thời gian.",
    trapsVi: "Dễ mắc bẫy lượng từ như 二 và 两, vị trí từ chỉ thời gian và bổ ngữ kết quả."
  },
  3: {
    strategyVi: "Xác định khung câu chữ 把, 被 và cặp liên từ 因为...所以..., 虽然...但是... để loại nhanh phương án sai.",
    trapsVi: "Hay bẫy đảo ngược chủ thể và đối tượng trong câu bị động hoặc câu so sánh dùng 比."
  },
  4: {
    strategyVi: "Đoạn văn dài cần đọc câu đầu và câu kết để chốt ý chính trước khi soi chi tiết.",
    trapsVi: "Bẫy chọn từ gần nghĩa khác sắc thái ngữ cảnh như 合适 với 适合 hoặc 经历 với 经验."
  },
  5: {
    strategyVi: "Ưu tiên xử lý nhóm điền từ ngữ cảnh theo cụm cố định trước, để dành bài viết đoạn ở cuối.",
    trapsVi: "Dễ nhầm thành ngữ bốn chữ gần âm và câu hỏi suy luận ngầm ý tác giả."
  },
  6: {
    strategyVi: "Với phần tìm câu bệnh, kiểm tra chủ vị thiếu thành phần, lặp nghĩa và lỗi phối hợp từ.",
    trapsVi: "Phần viết tóm tắt 10 phút đọc cần nhớ nhân vật, sự kiện, bước ngoặt và tránh bình luận thêm."
  }
};

const HSKK_PROMPTS: Record<
  "beginner" | "intermediate" | "advanced",
  Array<{ id: string; partTitle: string; promptZh: string; promptPinyin: string; promptVi: string; guideVi: string }>
> = {
  beginner: [
    {
      id: "hskk-b-1",
      partTitle: "Phần 1: Nghe và nhắc lại",
      promptZh: "我每天早上七点半坐地铁去公司上班。",
      promptPinyin: "wǒ měitiān zǎoshang qī diǎn bàn zuò dìtiě qù gōngsī shàngbān.",
      promptVi: "Mỗi sáng tôi đi tàu điện ngầm đến công ty làm việc lúc 7 giờ rưỡi.",
      guideVi: "Giữ nhịp rõ cụm 每天早上 / 七点半 / 坐地铁."
    },
    {
      id: "hskk-b-2",
      partTitle: "Phần 3: Trả lời theo chủ đề",
      promptZh: "请介绍一下你最喜欢的季节以及原因。",
      promptPinyin: "qǐng jièshào yíxià nǐ zuì xǐhuan de jìjié yǐjí yuányīn.",
      promptVi: "Hãy giới thiệu mùa em thích nhất trong năm và nêu lý do (nói khoảng 45 giây).",
      guideVi: "Nêu tên mùa, thời tiết ra sao, và hoạt động thường làm."
    }
  ],
  intermediate: [
    {
      id: "hskk-i-1",
      partTitle: "Phần 2: Mô tả tình huống / tranh",
      promptZh: "两位同事正在办公室讨论下周出差的安排。",
      promptPinyin: "liǎng wèi tóngshì zhèngzài bàngōngshì tǎolùn xià zhōu chūchāi de ānpái.",
      promptVi: "Hai đồng nghiệp đang thảo luận kế hoạch đi công tác tuần tới trong văn phòng.",
      guideVi: "Nêu ai, đang ở đâu, làm gì và dự đoán kết quả."
    },
    {
      id: "hskk-i-2",
      partTitle: "Phần 3: Trả lời câu hỏi mở rộng",
      promptZh: "你觉得周末在家休息好，还是出去旅游好？为什么？",
      promptPinyin: "nǐ juéde zhōumò zài jiā xiūxi hǎo, háishi chūqù lǚyóu hǎo? Wèishénme?",
      promptVi: "Bạn thấy cuối tuần nghỉ ngơi ở nhà tốt hơn hay đi du lịch tốt hơn? Tại sao?",
      guideVi: "Dùng cặp liên từ 虽然...但是... hoặc 一方面...另一方面...."
    }
  ],
  advanced: [
    {
      id: "hskk-a-1",
      partTitle: "Phần 1: Nghe và thuật lại nội dung",
      promptZh: "近年来，越来越多人开始把阅读纸质书当作放松心情和深度思考的方式。",
      promptPinyin: "jìnniánlái, yuèláiyuè duō rén kāishǐ bǎ yuèdú zhǐzhì shū dàngzuò fàngsōng xīnqíng hé shēndù sīkǎo de fāngshì.",
      promptVi: "Những năm gần đây, ngày càng nhiều người coi việc đọc sách giấy là cách thư giãn tinh thần và suy nghĩ sâu.",
      guideVi: "Không cần nhớ từng chữ, ưu tiên tóm tắt đúng quan hệ nguyên nhân kết quả."
    },
    {
      id: "hskk-a-2",
      partTitle: "Phần 3: Trình bày quan điểm",
      promptZh: "有人认为工作效率比工作时间更重要，你怎么看？",
      promptPinyin: "yǒurén rènwéi gōngzuò xiàolǜ bǐ gōngzuò shíjiān gèng zhòngyào, nǐ zěnme kàn?",
      promptVi: "Có người cho rằng hiệu suất công việc quan trọng hơn thời gian làm việc, bạn nghĩ sao?",
      guideVi: "Trình bày luận điểm rõ ràng, đưa ít nhất một ví dụ thực tế và câu kết."
    }
  ]
};

export const ExamCenterPage: React.FC = () => {
  const { prefs, loaded } = useAppState();
  const [tab, setTab] = useState<CenterTab>("mock_60");
  const [pool, setPool] = useState<ExamPoolQuestion[]>([]);
  const [unseenPool, setUnseenPool] = useState<ExamPoolQuestion[]>([]);
  const [priorAttempts, setPriorAttempts] = useState<ExamAttemptRecord[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<HskLevel>(prefs.currentEstimatedLevel);
  const [examMode, setExamMode] = useState<"computer" | "paper_sim">("computer");
  const [sectionOnly, setSectionOnly] = useState<"all" | "listening" | "reading" | "writing">("all");
  const [quickSkill, setQuickSkill] = useState<"reading" | "writing" | "listening">("reading");

  // Trạng thái phòng thi đang làm
  const [activeExam, setActiveExam] = useState<ComposedMockExam | null>(null);
  const [activeSkillTab, setActiveSkillTab] = useState<"listening" | "reading" | "writing">("listening");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [listenPlayCounts, setListenPlayCounts] = useState<Record<string, number>>({});
  const [gradedResult, setGradedResult] = useState<GradedMockExamResult | null>(null);
  const [savedToErrorNotebook, setSavedToErrorNotebook] = useState(false);
  const [retryState, setRetryState] = useState<
    Record<string, { open: boolean; val: string; ok: boolean | null }>
  >({});

  // HSKK Simulator
  const [hskkTier, setHskkTier] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [hskkRecording, setHskkRecording] = useState(false);
  const [hskkMicError, setHskkMicError] = useState<string | null>(null);
  const [hskkAudioUrl, setHskkAudioUrl] = useState<string | null>(null);
  const [hskkNotes, setHskkNotes] = useState<Record<string, string>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);

  // The level starts from the learner's level once preferences are read (a direct load renders before that).
  const levelTouched = useRef(false);
  useEffect(() => {
    if (loaded && !levelTouched.current) setSelectedLevel(prefs.currentEstimatedLevel);
  }, [loaded, prefs.currentEstimatedLevel]);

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
    setRetryState({});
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

  const handleStartQuickTypeDrill = () => {
    const candidates = pool.filter((q) => q.hskLevel === selectedLevel && q.skill === quickSkill);
    const chosen = (candidates.length > 0 ? candidates : pool.filter((q) => q.hskLevel === selectedLevel)).slice(0, 10);
    if (chosen.length === 0) return;
    const skillLabel =
      quickSkill === "reading" ? "Đọc hiểu" : quickSkill === "writing" ? "Viết câu" : "Nghe hiểu";
    startComposedExam({
      examVersion: "hanpath-quick-drill",
      disclaimerVi: EXAM_DISCLAIMER_VI,
      descriptor: {
        examId: `hsk${selectedLevel}-quick-${quickSkill}`,
        hskLevel: selectedLevel,
        setNumber: 0,
        titleVi: `Luyện nhanh 10 câu ${skillLabel} HSK ${selectedLevel}`,
        totalQuestions: chosen.length,
        totalMinutes: 10,
        maxScore: 100,
        passReferenceScore: 60
      },
      sections: [
        {
          sectionSpec: {
            id: `quick-${quickSkill}`,
            skill: quickSkill,
            titleVi: `Luyện nhanh ${skillLabel}`,
            parts: [
              {
                partNumber: 1,
                descriptionVi: `Luyện nhanh 10 câu ${skillLabel} HSK ${selectedLevel}`,
                questionCount: chosen.length,
                questionType: chosen[0]?.questionType ?? "multiple_choice"
              }
            ],
            questionCount: chosen.length,
            durationMinutes: 10,
            maxScore: 100
          },
          questions: chosen
        }
      ],
      allQuestions: chosen
    });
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
        "Không mở được micro (có thể quyền bị từ chối). Bạn vẫn có thể chuẩn bị bài nói và ghi dàn ý vào ô bên dưới."
      );
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const levelSpec = HSK_3_0_SPEC.levels[selectedLevel];
  const hasCjk = (s: string) => /[\u3400-\u9fff]/.test(s);
  const answeredCount = activeExam ? Object.values(answers).filter((v) => v.trim().length > 0).length : 0;
  const unseenRetake = checkExamRetakeStatus(`hsk${selectedLevel}-unseen-assessment`, priorAttempts);
  const activeWarning = activeExam ? checkExamRetakeStatus(activeExam.descriptor.examId, priorAttempts).warningVi : undefined;
  const wrongIds = gradedResult ? new Set(gradedResult.wrongQuestions.map((w) => w.id)) : null;

  const leaveExam = () => {
    if (!gradedResult && answeredCount > 0 && !window.confirm("Thoát đề? Các câu đã làm sẽ không được chấm.")) return;
    setActiveExam(null);
    setGradedResult(null);
  };

  return (
    <div className="hp-page hp-exams">
      {!activeExam && (
        <>
          <header className="hp-page-head">
            <div>
              <h1>Trung tâm luyện thi HSK 3.0</h1>
              <p className="hp-page-meta">Đề thi thử theo đề cương HSK 3.0 (11/2025), thi nói HSKK và bảng đối chiếu với chuẩn cũ.</p>
            </div>
          </header>
          <div className="hp-toggles hp-exam-tabs" role="group" aria-label="Phần của trung tâm luyện thi">
            <button type="button" aria-pressed={tab === "mock_60"} onClick={() => setTab("mock_60")}>
              <FileCheck2 size={16} aria-hidden="true" />Đề thi thử
            </button>
            <button type="button" aria-pressed={tab === "hskk"} onClick={() => setTab("hskk")}>
              <Mic size={16} aria-hidden="true" />Thi nói HSKK
            </button>
            <button type="button" aria-pressed={tab === "specs"} onClick={() => setTab("specs")}>
              <Scale size={16} aria-hidden="true" />HSK 3.0 và 2.0
            </button>
          </div>
        </>
      )}

      {tab === "mock_60" && !activeExam && (
        <div className="hp-exam-lobby">
          <div className="hp-chips" role="group" aria-label="Cấp HSK">
            {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
              <button key={lv} type="button" className="hp-chip" aria-pressed={selectedLevel === lv} onClick={() => { levelTouched.current = true; setSelectedLevel(lv); }}>
                HSK {lv}
              </button>
            ))}
          </div>
          <p className="hp-meta hp-exam-spec">
            HSK {selectedLevel}: {levelSpec.totalQuestions} câu, {levelSpec.totalMinutes} phút, thang điểm tham khảo {levelSpec.maxScore} (đạt từ {levelSpec.passReferenceScore}). {levelSpec.computerVsPaperNotesVi}
          </p>

          <section className="hp-sheet hp-exam-quick" aria-labelledby="exam-quick-title">
            <div>
              <h2 id="exam-quick-title">Luyện nhanh theo kỹ năng</h2>
              <p className="hp-meta">10 câu HSK {selectedLevel}, khoảng 10 phút, chấm và chữa ngay sau khi nộp.</p>
            </div>
            <div className="hp-exam-quick-go">
              <label className="hp-field">
                <span className="hp-label">Kỹ năng</span>
                <select
                  aria-label="Chọn kỹ năng luyện nhanh 10 câu"
                  value={quickSkill}
                  onChange={(e) => setQuickSkill(e.target.value as "reading" | "writing" | "listening")}
                  className="hp-input"
                >
                  <option value="reading">Đọc</option>
                  {selectedLevel >= 2 && <option value="writing">Viết</option>}
                  <option value="listening">Nghe</option>
                </select>
              </label>
              <button type="button" className="hp-btn" disabled={pool.length === 0} onClick={handleStartQuickTypeDrill}>
                Luyện nhanh 10 câu
              </button>
            </div>
          </section>

          <section className="hp-section" aria-labelledby="exam-sets-title">
            <div className="hp-exam-sets-head">
              <h2 id="exam-sets-title" className="hp-section-title">Đề thi thử HSK {selectedLevel}</h2>
              <div className="hp-exam-options">
                <label className="hp-field">
                  <span className="hp-label">Hình thức</span>
                  <select
                    aria-label="Hình thức mô phỏng thi"
                    value={examMode}
                    onChange={(e) => setExamMode(e.target.value as "computer" | "paper_sim")}
                    className="hp-input"
                  >
                    <option value="computer">Thi trên máy (gõ pinyin)</option>
                    <option value="paper_sim">Mô phỏng thi giấy (có ô viết chữ)</option>
                  </select>
                </label>
                <label className="hp-field">
                  <span className="hp-label">Phạm vi</span>
                  <select
                    aria-label="Phạm vi đề"
                    value={sectionOnly}
                    onChange={(e) => setSectionOnly(e.target.value as "all" | "listening" | "reading" | "writing")}
                    className="hp-input"
                  >
                    <option value="all">Toàn bài ({levelSpec.totalQuestions} câu)</option>
                    <option value="listening">Chỉ phần Nghe</option>
                    <option value="reading">Chỉ phần Đọc</option>
                    {selectedLevel >= 2 && <option value="writing">Chỉ phần Viết</option>}
                  </select>
                </label>
              </div>
            </div>
            <ol className="hp-exam-sets">
              {setsForLevel.map((s) => {
                const retake = checkExamRetakeStatus(s.examId, priorAttempts);
                return (
                  <li key={s.examId}>
                    <span className="hp-exam-set-no" aria-hidden="true">{String(s.setNumber).padStart(2, "0")}</span>
                    <span className="hp-item-text">
                      <b>{s.titleVi}</b>
                      <small className="hp-meta">
                        {s.totalQuestions} câu · {s.totalMinutes} phút{retake.isRetake ? ` · đã làm ${retake.previousAttempts} lần` : ""}
                      </small>
                    </span>
                    <button type="button" className="hp-btn-ghost" disabled={pool.length === 0} onClick={() => handleStartExam(s.setNumber)}>
                      {retake.isRetake ? "Làm lại đề này" : "Bắt đầu làm đề"}
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="hp-section hp-exam-unseen" aria-labelledby="exam-unseen-title">
            <div>
              <h2 id="exam-unseen-title">Đề đánh giá độc lập HSK {selectedLevel}</h2>
              <p className="hp-meta">
                Câu hỏi từ một ngân hàng riêng, không có trong 60 đề thi thử và bài luyện hằng ngày: đo được bạn dùng được kiến thức ở câu chưa gặp hay chưa.
                {unseenRetake.isRetake ? ` Bạn đã làm ${unseenRetake.previousAttempts} lần.` : ""}
              </p>
            </div>
            <button type="button" className="hp-btn-ghost" onClick={handleStartUnseenAssessment} disabled={unseenPool.length === 0}>
              Làm đề đánh giá độc lập
            </button>
          </section>

          <details className="hp-exam-tips">
            <summary>Chiến thuật làm bài và bẫy thường gặp ở HSK {selectedLevel}</summary>
            <p><b>Chiến thuật.</b> {HSK_TIPS_VI[selectedLevel].strategyVi}</p>
            <p><b>Bẫy thường gặp.</b> {HSK_TIPS_VI[selectedLevel].trapsVi}</p>
          </details>

          <p className="hp-exam-disclaimer">{EXAM_DISCLAIMER_VI}</p>
        </div>
      )}

      {tab === "mock_60" && activeExam && (
        <div className="hp-exam-room">
          {activeWarning && !gradedResult && <p className="hp-callout">{activeWarning}</p>}

          <div className="hp-exam-bar">
            <div className="hp-exam-bar-text">
              <b>{activeExam.descriptor.titleVi}</b>
              <span className="hp-meta">
                {examMode === "computer" ? "Thi trên máy" : "Mô phỏng thi giấy"} · đã trả lời {answeredCount}/{activeExam.allQuestions.length}
              </span>
            </div>
            <span className="hp-exam-timer" role="timer" aria-label={`Thời gian còn lại ${formatTimer(secondsLeft)}`}>
              <Clock size={16} aria-hidden="true" />
              {formatTimer(secondsLeft)}
            </span>
            <div className="hp-exam-bar-actions">
              {!gradedResult && (
                <button type="button" className="hp-btn" onClick={() => void handleSubmitExam()}>
                  Nộp bài và chấm điểm
                </button>
              )}
              <button type="button" className="hp-btn-ghost" onClick={leaveExam}>
                Thoát đề
              </button>
            </div>
          </div>

          {gradedResult && (
            <section className="hp-sheet hp-exam-result" aria-labelledby="exam-result-title">
              <h2 id="exam-result-title">
                Kết quả ước lượng: {gradedResult.scores.total}/{activeExam.descriptor.maxScore}
              </h2>
              <p className={gradedResult.passedReference ? "hp-exam-pass" : "hp-exam-fail"}>
                {gradedResult.passedReference ? "Đạt mốc tham khảo nội bộ" : "Chưa đạt mốc tham khảo"}
              </p>
              <ul className="hp-exam-diag">
                {gradedResult.sectionDiagnostics.map((sd) => (
                  <li key={sd.skill}>
                    <span>{sd.titleVi}</span>
                    <b>{sd.score}/{sd.maxScore}</b>
                    <small className="hp-meta">đúng {sd.correctCount}/{sd.totalCount} câu</small>
                  </li>
                ))}
              </ul>
              {gradedResult.wrongQuestions.length > 0 && (
                <div className="hp-exam-result-next">
                  <button
                    type="button"
                    className="hp-btn"
                    disabled={savedToErrorNotebook}
                    onClick={() => void handlePushErrorsToNotebook()}
                  >
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {savedToErrorNotebook
                      ? "Đã chuyển toàn bộ câu sai vào Sổ tay lỗi sai"
                      : `Đưa ${gradedResult.wrongQuestions.length} câu sai vào Sổ tay lỗi sai`}
                  </button>
                  <Link to="/errors" className="hp-link">Mở Sổ tay lỗi sai</Link>
                </div>
              )}
              <p className="hp-exam-disclaimer">{gradedResult.disclaimerVi}</p>
            </section>
          )}

          {activeExam.sections.length > 1 && (
            <div className="hp-toggles hp-exam-tabs" role="group" aria-label="Phần thi">
              {activeExam.sections.map((sec) => (
                <button
                  key={sec.sectionSpec.id}
                  type="button"
                  aria-pressed={activeSkillTab === sec.sectionSpec.skill}
                  onClick={() => setActiveSkillTab(sec.sectionSpec.skill)}
                >
                  {sec.sectionSpec.titleVi} ({sec.questions.length})
                </button>
              ))}
            </div>
          )}

          <ol className="hp-exam-qs">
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
                const rState = retryState[q.id];

                return (
                  <li key={q.id} className="hp-exam-q">
                    <p className="hp-exam-q-no">Câu {idx + 1}<span>Phần {q.partNumber}</span></p>
                    <p className="hp-exam-q-ask">{q.promptVi}</p>

                    {isListening ? (
                      <div className="hp-exam-listen">
                        <button
                          type="button"
                          className="hp-btn-ghost"
                          disabled={!gradedResult && played >= 2}
                          onClick={() => handlePlayListeningPrompt(q)}
                        >
                          <Volume2 size={17} aria-hidden="true" />
                          {gradedResult ? "Nghe lại câu này" : played >= 2 ? "Đã nghe đủ 2 lượt" : `Nghe (còn ${2 - played} lượt)`}
                        </button>
                        {gradedResult && (
                          <ChineseTextBlock
                            label="Lời nghe"
                            zh={q.stimulusZh}
                            pinyin={q.pinyin}
                            vi={q.stimulusVi}
                            mode="full"
                            allowModeToggle
                            showAudio
                            size="sm"
                          />
                        )}
                      </div>
                    ) : (
                      <ChineseTextBlock
                        zh={q.stimulusZh}
                        pinyin={gradedResult ? q.pinyin : undefined}
                        vi={gradedResult ? q.stimulusVi : undefined}
                        examLock={!gradedResult}
                        mode={gradedResult ? "full" : "hanzi_only"}
                        allowModeToggle={Boolean(gradedResult)}
                        showAudio={Boolean(gradedResult)}
                        size="md"
                      />
                    )}

                    {q.options.length > 0 ? (
                      <div className="hp-choices" role="group" aria-label={`Đáp án câu ${idx + 1}`}>
                        {q.options.map((opt) => {
                          const mark = gradedResult
                            ? opt.trim() === q.correctAnswer.trim() ? " is-right" : userVal === opt ? " is-wrong" : ""
                            : "";
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={Boolean(gradedResult)}
                              aria-pressed={userVal === opt}
                              lang={hasCjk(opt) ? "zh-Hans" : undefined}
                              className={`hp-choice${hasCjk(opt) ? " is-zh" : ""}${mark}`}
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    ) : isEssay ? (
                      <textarea
                        rows={5}
                        lang="zh-Hans"
                        aria-label={`Bài viết câu ${idx + 1}`}
                        disabled={Boolean(gradedResult)}
                        value={userVal}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Viết bằng tiếng Trung..."
                        className="hp-input is-zh"
                      />
                    ) : (
                      <div className="hp-exam-fill">
                        <input
                          type="text"
                          lang="zh-Hans"
                          aria-label={`Câu trả lời câu ${idx + 1}`}
                          disabled={Boolean(gradedResult)}
                          value={userVal}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder={isHanziFill ? "Một chữ Hán" : "Câu trả lời"}
                          className="hp-input is-zh"
                        />
                        {examMode === "paper_sim" && isHanziFill && q.correctAnswer.length === 1 && (
                          <div className="hp-exam-pad">
                            <p className="hp-meta">Ô viết nháp (mô phỏng thi giấy)</p>
                            <HanziStrokePad char={q.correctAnswer} levelHint={selectedLevel} mode="blind" />
                          </div>
                        )}
                      </div>
                    )}

                    {gradedResult && wrongIds && (
                      <>
                        <CorrectiveFeedbackCard
                          isCorrect={!wrongIds.has(q.id)}
                          promptVi={q.promptVi}
                          stimulusZh={q.stimulusZh}
                          stimulusPinyin={q.pinyin}
                          stimulusVi={q.stimulusVi}
                          userAnswer={userVal || "(bỏ trống)"}
                          correctAnswer={q.correctAnswer}
                          correctAnswerPinyin={q.correctAnswerPinyin}
                          correctAnswerVi={q.correctAnswerVi}
                          fullSentenceZh={q.fullSentenceZh}
                          fullSentencePinyin={q.fullSentencePinyin}
                          fullSentenceVi={q.fullSentenceVi}
                          optionsMeta={q.optionsMeta}
                          explanationVi={q.explanationVi}
                          similarExamples={q.similarExample ? [q.similarExample] : undefined}
                          retryLabelVi="Luyện lại câu này"
                          onRetry={() => setRetryState((prev) => ({ ...prev, [q.id]: { open: true, val: "", ok: null } }))}
                          links={[
                            { labelVi: "Ôn từ liên quan", to: `/vocabulary?q=${encodeURIComponent(q.correctAnswer.slice(0, 4))}` },
                            { labelVi: "Xem mẫu ngữ pháp", to: "/grammar" },
                            { labelVi: `Bài học HSK ${selectedLevel}`, to: `/hsk/${selectedLevel}` }
                          ]}
                        />

                        {rState?.open && (
                          <div className="hp-exam-retry">
                            <p className="hp-exam-retry-title">Luyện lại trực tiếp câu hỏi này:</p>
                            {q.options.length > 0 ? (
                              <div className="hp-choices">
                                {q.options.map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    aria-pressed={rState.val === opt}
                                    lang={hasCjk(opt) ? "zh-Hans" : undefined}
                                    className={`hp-choice${hasCjk(opt) ? " is-zh" : ""}${rState.val === opt ? (rState.ok ? " is-right" : " is-wrong") : ""}`}
                                    onClick={() => {
                                      const ok = opt.trim() === q.correctAnswer.trim();
                                      setRetryState((prev) => ({ ...prev, [q.id]: { open: true, val: opt, ok } }));
                                    }}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <div className="hp-exam-retry-row">
                                <input
                                  type="text"
                                  lang="zh-Hans"
                                  aria-label="Gõ lại đáp án"
                                  value={rState.val}
                                  onChange={(e) => setRetryState((prev) => ({ ...prev, [q.id]: { open: true, val: e.target.value, ok: null } }))}
                                  placeholder="Gõ lại đáp án đúng"
                                  className="hp-input is-zh"
                                />
                                <button
                                  type="button"
                                  className="hp-btn-ghost"
                                  onClick={() => {
                                    const ok = rState.val.replace(/\s+/g, "") === q.correctAnswer.replace(/\s+/g, "");
                                    setRetryState((prev) => ({ ...prev, [q.id]: { open: true, val: rState.val, ok } }));
                                  }}
                                >
                                  Kiểm tra lại
                                </button>
                              </div>
                            )}
                            {rState.ok !== null && (
                              <p role="status" className={rState.ok ? "hp-exam-pass" : "hp-exam-fail"}>
                                {rState.ok ? "Đúng rồi." : "Chưa khớp. Xem lại đáp án và pinyin ở trên rồi thử lại."}
                              </p>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
          </ol>
        </div>
      )}

      {tab === "hskk" && !activeExam && (
        <div className="hp-exam-hskk">
          <div className="hp-chips" role="group" aria-label="Cấp HSKK">
            {(["beginner", "intermediate", "advanced"] as const).map((tier) => (
              <button key={tier} type="button" className="hp-chip" aria-pressed={hskkTier === tier} onClick={() => setHskkTier(tier)}>
                {HSK_3_0_SPEC.hskkTiers[tier].titleVi}
              </button>
            ))}
          </div>
          <p className="hp-meta">
            {HSK_3_0_SPEC.hskkTiers[hskkTier].totalMinutes} phút, đạt từ {HSK_3_0_SPEC.hskkTiers[hskkTier].passScore}/{HSK_3_0_SPEC.hskkTiers[hskkTier].maxScore}.
            {" "}Gồm: {HSK_3_0_SPEC.hskkTiers[hskkTier].parts.map((p) => `phần ${p.partNumber} ${p.titleVi.toLowerCase()} (${p.itemCount} mục)`).join("; ")}.
          </p>

          <div className="hp-exam-record">
            <button type="button" className={hskkRecording ? "hp-chip is-rec" : "hp-btn"} onClick={() => void handleToggleHskkMic()}>
              <Mic size={16} aria-hidden="true" />
              {hskkRecording ? "Dừng ghi âm câu trả lời" : "Ghi âm phần trả lời nói"}
            </button>
            {hskkAudioUrl && <audio controls src={hskkAudioUrl} />}
          </div>
          {hskkMicError && <p className="hp-callout" role="alert">{hskkMicError}</p>}

          <div className="hp-exam-prompts">
            {HSKK_PROMPTS[hskkTier].map((item) => (
              <section key={item.id} className="hp-sheet-quiet hp-exam-prompt" aria-label={item.partTitle}>
                <div className="hp-exam-prompt-head">
                  <p className="hp-exam-q-no">{item.partTitle}</p>
                  <button type="button" className="hp-say" aria-label="Nghe đề" onClick={() => speakOnce(item.promptZh, 0.85)}>
                    <Volume2 size={20} aria-hidden="true" />
                  </button>
                </div>
                <ChineseTextBlock
                  zh={item.promptZh}
                  pinyin={item.promptPinyin}
                  vi={item.promptVi}
                  mode="full"
                  allowModeToggle
                  size="sm"
                />
                <p className="hp-meta">Gợi ý: {item.guideVi}</p>
                <label className="hp-field">
                  <span className="hp-label">Dàn ý hoặc câu bạn đã nói</span>
                  <textarea
                    rows={3}
                    lang="zh-Hans"
                    value={hskkNotes[item.id] ?? ""}
                    onChange={(e) => setHskkNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    className="hp-input is-zh"
                  />
                </label>
              </section>
            ))}
          </div>
        </div>
      )}

      {tab === "specs" && !activeExam && (
        <section className="hp-exam-specs" aria-labelledby="exam-specs-title">
          <h2 id="exam-specs-title" className="hp-section-title">HSK 3.0 (11/2025) và HSK 2.0 (2012), số tích lũy đến mỗi cấp</h2>
          <p className="hp-meta">HanPath theo đề cương HSK 3.0; số từ của chuẩn cũ chỉ để đối chiếu.</p>
          <div className="hp-table-wrap" role="region" aria-label="Bảng đối chiếu HSK 3.0 và HSK 2.0" tabIndex={0}>
            <table className="hp-table">
              <thead>
                <tr>
                  <th scope="col">Cấp</th>
                  <th scope="col">Từ HSK 3.0</th>
                  <th scope="col">Từ HSK 2.0</th>
                  <th scope="col">Chữ nhận diện</th>
                  <th scope="col">Chữ viết tay</th>
                  <th scope="col">Câu / phút</th>
                  <th scope="col">HSKK đi kèm</th>
                </tr>
              </thead>
              <tbody>
                {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => {
                  const sp = HSK_3_0_SPEC.levels[lv];
                  return (
                    <tr key={lv}>
                      <th scope="row">HSK {lv}</th>
                      <td><b>{sp.cumulativeVocab.toLocaleString("vi-VN")}</b></td>
                      <td>{HSK_2_0_REFERENCE.cumulativeVocab[lv].toLocaleString("vi-VN")}</td>
                      <td>{sp.cumulativeRecognitionChars.toLocaleString("vi-VN")}</td>
                      <td>{sp.cumulativeWritingChars.toLocaleString("vi-VN")}</td>
                      <td>{sp.totalQuestions} / {sp.totalMinutes}</td>
                      <td>{sp.pairedHskk}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="hp-exam-disclaimer">
            Nguồn: {HSK_3_0_SPEC.sourceUrl} (phiên bản {HSK_3_0_SPEC.version}).
          </p>
        </section>
      )}
    </div>
  );
};
