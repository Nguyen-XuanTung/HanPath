import type { GrammarProgressRecord, HanPathDatabase } from "@db/hanpathDb";
import { validateTemplateComposition } from "@domain/playbook/templateSlotValidator";
import type { GrammarExercise, GrammarPoint, HskLevel } from "@domain/schemas";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";

export interface GrammarEvaluationResult {
  isCorrect: boolean;
  normalizedUserAnswer: string;
  canonicalAnswer: string;
  explanationVi: string;
  ruleToRememberVi: string;
  contextValidityNoteVi?: string;
  honestyDisclaimerVi?: string;
}

function normalizeZhAnswer(text: string): string {
  return (text || "")
    .trim()
    .replace(/[\s，。？！：、“”‘’（）()《》.,?!:-]/g, "")
    .toLowerCase();
}

export function isFreeProductionExercise(type: GrammarExercise["exerciseType"]): boolean {
  return (
    type === "make_sentence_image" ||
    type === "make_sentence_situation" ||
    type === "mini_story_prompt"
  );
}

/**
 * Chấm bài luyện ngữ pháp đa dạng (16 dạng bài).
 * Đối với các câu tự đặt tự do, kết hợp kiểm tra quy tắc và ghi rõ giới hạn đánh giá offline.
 */
export function evaluateGrammarExercise(
  exercise: GrammarExercise,
  userInput: string | string[],
  grammarPoint?: GrammarPoint
): GrammarEvaluationResult {
  const canonicalAnswer = Array.isArray(exercise.answer)
    ? exercise.answer.join("")
    : exercise.answer;

  const rawUser = Array.isArray(userInput) ? userInput.join("") : userInput;
  const trimmedUser = rawUser.trim();

  if (!trimmedUser) {
    return {
      isCorrect: false,
      normalizedUserAnswer: "",
      canonicalAnswer,
      explanationVi: exercise.explanationVi,
      ruleToRememberVi: exercise.ruleToRememberVi,
      contextValidityNoteVi: exercise.contextValidityNoteVi
    };
  }

  // Các bài tự viết câu / kể chuyện ngắn theo tình huống hoặc hình ảnh
  if (isFreeProductionExercise(exercise.exerciseType)) {
    const writingEval = evaluateChineseWriting(trimmedUser, {
      hskLevel: exercise.hskLevel,
      targetWords: exercise.requiredTokens,
      minChars: exercise.exerciseType === "mini_story_prompt" ? 12 : 5,
      taskType: "make_sentence"
    });
    const slotEval = validateTemplateComposition({
      sentenceZh: trimmedUser,
      hskLevel: exercise.hskLevel
    });

    const missingTokens = exercise.requiredTokens.filter((tok) => tok && !trimmedUser.includes(tok));
    const issues: string[] = [
      ...writingEval.diagnostics.map((d) => d.explanationVi),
      ...slotEval.issuesVi
    ];
    if (missingTokens.length > 0) {
      issues.push(
        `Câu tự đặt cần sử dụng cấu trúc mục tiêu: ${missingTokens.join(", ")}.`
      );
    }

    const ok = issues.length === 0;
    return {
      isCorrect: ok,
      normalizedUserAnswer: trimmedUser,
      canonicalAnswer,
      explanationVi: ok
        ? `Câu tự đặt đạt kiểm tra quy tắc cơ bản và chứa đúng cấu trúc mục tiêu (${exercise.requiredTokens.join(", ") || grammarPoint?.pattern || "ngữ pháp"}). ${exercise.explanationVi}`
        : `${issues.join(" ")} ${exercise.explanationVi}`,
      ruleToRememberVi: exercise.ruleToRememberVi,
      contextValidityNoteVi: exercise.contextValidityNoteVi,
      honestyDisclaimerVi:
        "Lưu ý trung thực: Bộ kiểm tra offline đánh giá trật tự phổ biến, lượng từ, dấu câu và từ khóa bắt buộc, không thể khẳng định chắc chắn sắc thái tự nhiên cho mọi câu tiếng Trung viết tự do."
    };
  }

  // Đối chiếu đáp án trắc nghiệm / điền từ / sắp xếp từ / sửa lỗi / dịch
  const normUser = normalizeZhAnswer(trimmedUser);
  const validAnswers = [canonicalAnswer, ...(exercise.acceptedVariants ?? [])]
    .map(normalizeZhAnswer)
    .filter(Boolean);

  if (validAnswers.includes(normUser)) {
    return {
      isCorrect: true,
      normalizedUserAnswer: trimmedUser,
      canonicalAnswer,
      explanationVi: exercise.explanationVi,
      ruleToRememberVi: exercise.ruleToRememberVi,
      contextValidityNoteVi: exercise.contextValidityNoteVi
    };
  }

  // Trường hợp viết cả câu hoàn chỉnh có chứa đáp án chuẩn (ví dụ ở bài điền từ)
  const normFull = normalizeZhAnswer(exercise.fullSentenceZh);
  if (normFull && normUser === normFull) {
    return {
      isCorrect: true,
      normalizedUserAnswer: trimmedUser,
      canonicalAnswer,
      explanationVi: exercise.explanationVi,
      ruleToRememberVi: exercise.ruleToRememberVi,
      contextValidityNoteVi: exercise.contextValidityNoteVi
    };
  }

  // Bổ sung chẩn đoán nếu câu tự nhập có lỗi quy tắc tiếng Việt cụ thể
  const writingDiag = evaluateChineseWriting(trimmedUser, {
    hskLevel: exercise.hskLevel,
    targetWords: [],
    minChars: 1,
    taskType: "make_sentence"
  });
  const matchedOptionMeta = exercise.optionsMeta?.find(
    (o) => normalizeZhAnswer(o.text) === normUser
  );
  const specificHint =
    matchedOptionMeta?.whyWrongVi ||
    writingDiag.diagnostics[0]?.explanationVi ||
    "";

  return {
    isCorrect: false,
    normalizedUserAnswer: trimmedUser,
    canonicalAnswer,
    explanationVi: specificHint
      ? `${specificHint} ${exercise.explanationVi}`
      : exercise.explanationVi,
    ruleToRememberVi: exercise.ruleToRememberVi,
    contextValidityNoteVi: exercise.contextValidityNoteVi
  };
}

export function createDefaultGrammarProgress(
  grammarId: string,
  hskLevel: HskLevel,
  nowIso: string = new Date().toISOString()
): GrammarProgressRecord {
  return {
    grammarId,
    hskLevel,
    status: "unseen",
    saved: false,
    competencies: {
      recognized: false,
      understoodMeaning: false,
      choseUsageCorrectly: false,
      builtOwnSentence: false,
      distinguishedSimilar: false,
      usedInDialogue: false
    },
    practiceAttempts: 0,
    practiceCorrect: 0,
    manualOverrideStatus: false,
    lastVisitedAt: nowIso,
    updatedAt: nowIso
  };
}

/**
 * Cập nhật tiến độ và 6 năng lực ngữ pháp một cách trung thực sau khi làm bài luyện.
 * Mở bài học chỉ chuyển trạng thái sang "studying", trả lời đúng 1 câu không đánh dấu thành thạo toàn bộ.
 */
export async function updateGrammarProgressAfterPractice(params: {
  database: HanPathDatabase;
  grammarId: string;
  hskLevel: HskLevel;
  exerciseType: GrammarExercise["exerciseType"];
  isCorrect: boolean;
  nowIso?: string;
}): Promise<GrammarProgressRecord> {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const existing =
    (await params.database.grammarProgress.get(params.grammarId)) ??
    createDefaultGrammarProgress(params.grammarId, params.hskLevel, nowIso);

  const comp = { ...existing.competencies };
  if (params.isCorrect) {
    if (
      params.exerciseType === "listen_identify_structure" ||
      params.exerciseType === "find_error" ||
      params.exerciseType === "read_choose_image"
    ) {
      comp.recognized = true;
    } else if (
      params.exerciseType === "choose_situation" ||
      params.exerciseType === "translate_context"
    ) {
      comp.understoodMeaning = true;
    } else if (
      params.exerciseType === "choose_structure" ||
      params.exerciseType === "fill_blank" ||
      params.exerciseType === "word_order" ||
      params.exerciseType === "fix_sentence" ||
      params.exerciseType === "affirm_to_neg" ||
      params.exerciseType === "rewrite_sentence"
    ) {
      comp.choseUsageCorrectly = true;
    } else if (params.exerciseType === "compare_expressions") {
      comp.distinguishedSimilar = true;
    } else if (params.exerciseType === "complete_dialogue") {
      comp.usedInDialogue = true;
    } else if (isFreeProductionExercise(params.exerciseType)) {
      comp.builtOwnSentence = true;
    }
  }

  const nextAttempts = existing.practiceAttempts + 1;
  const nextCorrect = existing.practiceCorrect + (params.isCorrect ? 1 : 0);

  let nextStatus = existing.status;
  if (!existing.manualOverrideStatus) {
    if (!params.isCorrect && nextAttempts >= 2 && nextCorrect / nextAttempts < 0.5) {
      nextStatus = "needs_review";
    } else if (nextCorrect >= 3 && (comp.builtOwnSentence || comp.usedInDialogue)) {
      nextStatus = "practiced";
    } else if (nextCorrect >= 1 && existing.status === "unseen") {
      nextStatus = "studying";
    } else if (existing.status === "unseen") {
      nextStatus = "studying";
    }
  }

  const updated: GrammarProgressRecord = {
    ...existing,
    status: nextStatus,
    competencies: comp,
    practiceAttempts: nextAttempts,
    practiceCorrect: nextCorrect,
    lastVisitedAt: nowIso,
    updatedAt: nowIso
  };
  await params.database.grammarProgress.put(updated);
  return updated;
}
