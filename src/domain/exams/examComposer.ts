import type { ErrorEntry, ExamPoolQuestion, HskLevel } from "@domain/schemas";
import { HSK_3_0_SPEC, type ExamSectionSpec } from "@domain/syllabus/examSpecs";
import { countHanziChars, evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";

export interface MockExamDescriptor {
  examId: string;
  hskLevel: HskLevel;
  setNumber: number;
  titleVi: string;
  totalQuestions: number;
  totalMinutes: number;
  maxScore: number;
  passReferenceScore: number;
}

export interface ComposedExamSection {
  sectionSpec: ExamSectionSpec;
  questions: ExamPoolQuestion[];
}

export interface ComposedMockExam {
  descriptor: MockExamDescriptor;
  examVersion: string;
  disclaimerVi: string;
  sections: ComposedExamSection[];
  allQuestions: ExamPoolQuestion[];
}

export interface GradedMockExamResult {
  examId: string;
  hskLevel: HskLevel;
  scores: {
    listening: number;
    reading: number;
    writing: number;
    total: number;
  };
  passedReference: boolean;
  disclaimerVi: string;
  sectionDiagnostics: Array<{
    skill: "listening" | "reading" | "writing";
    titleVi: string;
    correctCount: number;
    totalCount: number;
    score: number;
    maxScore: number;
  }>;
  wrongQuestions: ExamPoolQuestion[];
  errorEntries: ErrorEntry[];
}

export const EXAM_DISCLAIMER_VI =
  "Điểm số trên HanPath là điểm ước lượng luyện tập nội bộ dựa theo cấu trúc đề cương HSK 3.0 (11/2025), không thay thế bảng điểm chính thức của CTI/Hanban.";

export function listAllMockExamSets(): MockExamDescriptor[] {
  const list: MockExamDescriptor[] = [];
  for (const lv of [1, 2, 3, 4, 5, 6] as HskLevel[]) {
    const spec = HSK_3_0_SPEC.levels[lv];
    for (let setNum = 1; setNum <= 10; setNum++) {
      const padded = String(setNum).padStart(2, "0");
      list.push({
        examId: `hsk${lv}-mock-${padded}`,
        hskLevel: lv,
        setNumber: setNum,
        titleVi: `Đề thi thử HSK ${lv} - Bộ ${padded}`,
        totalQuestions: spec.totalQuestions,
        totalMinutes: spec.totalMinutes,
        maxScore: spec.maxScore,
        passReferenceScore: spec.passReferenceScore
      });
    }
  }
  return list;
}

export function composeMockExam(
  level: HskLevel,
  setNumber: number,
  pool: ExamPoolQuestion[]
): ComposedMockExam {
  const boundedSet = Math.max(1, Math.min(10, setNumber));
  const spec = HSK_3_0_SPEC.levels[level];
  const descriptor =
    listAllMockExamSets().find(
      (d) => d.hskLevel === level && d.setNumber === boundedSet
    ) ?? listAllMockExamSets()[0]!;

  const usedIds = new Set<string>();
  const sections: ComposedExamSection[] = [];
  const allQuestions: ExamPoolQuestion[] = [];

  for (const sec of spec.sections) {
    const secQuestions: ExamPoolQuestion[] = [];
    for (const part of sec.parts) {
      const candidates = pool.filter(
        (q) =>
          q.hskLevel === level &&
          q.skill === sec.skill &&
          q.partNumber === part.partNumber
      );

      if (candidates.length === 0) continue;

      if (candidates.length >= part.questionCount * 10) {
        const offset = (boundedSet - 1) * part.questionCount;
        const slice = candidates.slice(offset, offset + part.questionCount);
        for (const q of slice) {
          if (!usedIds.has(q.id)) {
            usedIds.add(q.id);
            secQuestions.push(q);
            allQuestions.push(q);
          }
        }
      } else {
        const stride = Math.max(
          1,
          Math.floor(Math.max(1, candidates.length - part.questionCount) / 9)
        );
        const start = ((boundedSet - 1) * stride) % candidates.length;

        let picked = 0;
        let cursor = 0;
        while (picked < part.questionCount && cursor < candidates.length * 2) {
          const idx = (start + cursor) % candidates.length;
          const q = candidates[idx]!;
          cursor++;
          if (!usedIds.has(q.id)) {
            usedIds.add(q.id);
            secQuestions.push(q);
            allQuestions.push(q);
            picked++;
          }
        }
      }
    }

    sections.push({
      sectionSpec: sec,
      questions: secQuestions
    });
  }

  return {
    descriptor,
    examVersion: HSK_3_0_SPEC.version,
    disclaimerVi: EXAM_DISCLAIMER_VI,
    sections,
    allQuestions
  };
}

export function composeUnseenAssessmentExam(
  level: HskLevel,
  unseenPool: ExamPoolQuestion[]
): ComposedMockExam {
  const spec = HSK_3_0_SPEC.levels[level];
  const descriptor: MockExamDescriptor = {
    examId: `hsk${level}-unseen-assessment`,
    hskLevel: level,
    setNumber: 0,
    titleVi: `Đề đánh giá độc lập HSK ${level} (chưa từng gặp)`,
    totalQuestions: spec.totalQuestions,
    totalMinutes: spec.totalMinutes,
    maxScore: spec.maxScore,
    passReferenceScore: spec.passReferenceScore
  };

  const sections: ComposedExamSection[] = [];
  const allQuestions: ExamPoolQuestion[] = [];
  for (const sec of spec.sections) {
    const secQuestions: ExamPoolQuestion[] = [];
    for (const part of sec.parts) {
      const partQuestions = unseenPool
        .filter(
          (q) =>
            q.hskLevel === level &&
            q.skill === sec.skill &&
            q.partNumber === part.partNumber
        )
        .slice(0, part.questionCount);
      secQuestions.push(...partQuestions);
      allQuestions.push(...partQuestions);
    }
    sections.push({ sectionSpec: sec, questions: secQuestions });
  }

  return {
    descriptor,
    examVersion: HSK_3_0_SPEC.version,
    disclaimerVi: EXAM_DISCLAIMER_VI,
    sections,
    allQuestions
  };
}

export interface ExamRetakeStatus {
  isRetake: boolean;
  previousAttempts: number;
  lastTakenAt: string | null;
  warningVi: string | null;
}

export function checkExamRetakeStatus(
  examId: string,
  priorAttempts: Array<{ examId: string; takenAt: string }>
): ExamRetakeStatus {
  const matched = priorAttempts
    .filter((a) => a.examId === examId)
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  if (matched.length === 0) {
    return {
      isRetake: false,
      previousAttempts: 0,
      lastTakenAt: null,
      warningVi: null
    };
  }
  const latest = matched[0]!.takenAt;
  return {
    isRetake: true,
    previousAttempts: matched.length,
    lastTakenAt: latest,
    warningVi: `Cảnh báo làm lại đề đã gặp: Bộ đề này đã được làm ${matched.length} lần trước đó (gần nhất: ${latest.slice(0, 10)}). Điểm số lần làm lại có thể cao hơn năng lực thực tế do hiệu ứng quen mặt đề.`
  };
}

function isObjectiveAnswerCorrect(q: ExamPoolQuestion, userAnswer: string): boolean {
  const cleaned = userAnswer.trim();
  if (!cleaned) return false;

  if (q.questionType === "essay" || q.questionType === "summary_essay" || q.questionType === "argument_essay") {
    const minChars = q.hskLevel >= 6 ? 60 : 25;
    const hanziLen = countHanziChars(cleaned);
    const report = evaluateChineseWriting(cleaned, {
      hskLevel: q.hskLevel,
      targetWords: [q.correctAnswer],
      minChars,
      taskType: q.questionType === "summary_essay" ? "summary" : "hsk_exam_writing"
    });
    return hanziLen >= minChars && report.diagnostics.length <= 2;
  }

  return cleaned.replace(/\s+/g, "") === q.correctAnswer.trim().replace(/\s+/g, "");
}

export function gradeMockExam(
  exam: ComposedMockExam,
  answers: Record<string, string>,
  nowIso: string = new Date().toISOString()
): GradedMockExamResult {
  let listeningScore = 0;
  let readingScore = 0;
  let writingScore = 0;
  const wrongQuestions: ExamPoolQuestion[] = [];
  const sectionDiagnostics: GradedMockExamResult["sectionDiagnostics"] = [];

  for (const sec of exam.sections) {
    let correctCount = 0;
    for (const q of sec.questions) {
      const userAns = answers[q.id] ?? "";
      if (isObjectiveAnswerCorrect(q, userAns)) {
        correctCount++;
      } else {
        wrongQuestions.push(q);
      }
    }
    const totalCount = sec.questions.length;
    const score =
      totalCount > 0
        ? Math.round((correctCount / totalCount) * sec.sectionSpec.maxScore)
        : 0;

    if (sec.sectionSpec.skill === "listening") listeningScore = score;
    else if (sec.sectionSpec.skill === "reading") readingScore = score;
    else writingScore = score;

    sectionDiagnostics.push({
      skill: sec.sectionSpec.skill,
      titleVi: sec.sectionSpec.titleVi,
      correctCount,
      totalCount,
      score,
      maxScore: sec.sectionSpec.maxScore
    });
  }

  const total = listeningScore + readingScore + writingScore;
  const errorEntries: ErrorEntry[] = wrongQuestions.map((q, idx) => ({
    id: `err-${exam.descriptor.examId}-${q.id}-${idx}`,
    module: "exam",
    category: q.errorCategory,
    hskLevel: exam.descriptor.hskLevel,
    originalInput: answers[q.id]?.trim() || "(Bỏ trống)",
    originalPinyin: q.optionsMeta?.find((o) => o.text === answers[q.id]?.trim())?.pinyin,
    originalVi: q.optionsMeta?.find((o) => o.text === answers[q.id]?.trim())?.vi,
    correctedAnswer: q.correctAnswer,
    correctedPinyin: q.correctAnswerPinyin,
    correctedVi: q.correctAnswerVi,
    sourceSentenceZh: q.fullSentenceZh ?? q.stimulusZh,
    sourceSentencePinyin: q.fullSentencePinyin ?? q.pinyin,
    sourceSentenceVi: q.fullSentenceVi ?? q.stimulusVi,
    questionId: q.id,
    explanationVi: q.explanationVi,
    relatedKnowledgeId: q.id,
    relatedKnowledgeLabel: `${exam.descriptor.titleVi} (${q.questionType})`,
    occurrences: 1,
    detectedAt: nowIso,
    nextReviewAt: nowIso,
    status: "open"
  }));

  return {
    examId: exam.descriptor.examId,
    hskLevel: exam.descriptor.hskLevel,
    scores: {
      listening: listeningScore,
      reading: readingScore,
      writing: writingScore,
      total
    },
    passedReference: total >= exam.descriptor.passReferenceScore,
    disclaimerVi: exam.disclaimerVi,
    sectionDiagnostics,
    wrongQuestions,
    errorEntries
  };
}
