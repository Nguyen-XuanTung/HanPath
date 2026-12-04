import { z } from "zod";
import type { ErrorEntry, HanziEntry, HskLevel, VocabEntry } from "@domain/schemas";
import { ChineseSegmenter, isCjk } from "@domain/segmentation/segmenter";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";

export type TutorMode =
  | "teach_from_scratch"
  | "simplify"
  | "more_examples"
  | "analyze_sentence"
  | "analyze_hanzi"
  | "distinguish_words"
  | "correct_sentence"
  | "practice_translation"
  | "roleplay"
  | "vocab_quiz"
  | "generate_drill"
  | "exam_prep"
  | "review_old_errors";

export const TUTOR_MODES: Array<{ id: TutorMode; labelVi: string; hintVi: string }> = [
  { id: "teach_from_scratch", labelVi: "Dạy lại từ đầu", hintVi: "Giảng chậm bằng tiếng Việt đơn giản, không mặc định đã biết." },
  { id: "simplify", labelVi: "Giải thích đơn giản hơn", hintVi: "Rút gọn khái niệm thành ví dụ đời thường dễ hiểu." },
  { id: "more_examples", labelVi: "Cho ví dụ khác", hintVi: "Ưu tiên dùng từ vựng phù hợp trình độ hiện tại của em." },
  { id: "analyze_sentence", labelVi: "Phân tích câu", hintVi: "Tách từ, Pinyin, nghĩa từng phần, trật tự từ, ngữ pháp và cách nói tương tự." },
  { id: "analyze_hanzi", labelVi: "Phân tích chữ Hán", hintVi: "Chiết tự bộ thủ, thành phần biểu nghĩa, biểu âm và số nét." },
  { id: "distinguish_words", labelVi: "Phân biệt từ", hintVi: "So sánh nghĩa, hoàn cảnh dùng, câu đúng và câu sai." },
  { id: "correct_sentence", labelVi: "Sửa câu (gợi ý tự sửa trước)", hintVi: "Chỉ ra điểm vướng để em tự sửa trước khi xem đáp án đầy đủ." },
  { id: "practice_translation", labelVi: "Luyện dịch", hintVi: "Đặt câu dịch Việt sang Trung đúng trình độ và chữa lỗi." },
  { id: "roleplay", labelVi: "Luyện hội thoại", hintVi: "Đóng vai giao tiếp thực tế và hỏi tiếp nối." },
  { id: "vocab_quiz", labelVi: "Kiểm tra từ vựng", hintVi: "Hỏi ngược nghĩa, đặt câu và ngữ cảnh dùng từ." },
  { id: "generate_drill", labelVi: "Tạo bài tập mới", hintVi: "Sinh bài tập biến thể cho đúng kiến thức đang yếu." },
  { id: "exam_prep", labelVi: "Luyện thi HSK", hintVi: "Gợi ý cách làm bài thi HSK theo chuẩn mới." },
  { id: "review_old_errors", labelVi: "Ôn lỗi cũ", hintVi: "Tổng hợp lỗi hay lặp từ Sổ tay lỗi sai." }
];

export interface TutorLearnerContext {
  currentLevel: HskLevel;
  targetLevel: HskLevel;
  openLessonTitle?: string;
  learnedVocabWords: string[];
  unlearnedSampleWords: string[];
  learnedGrammarTitles: string[];
  recurringErrors: ErrorEntry[];
}

export interface TutorResponse {
  provider: "offline_pedagogical" | "manual_ultra_validated" | "gemini_api";
  summaryVi: string;
  socraticHintVi?: string;
  fullRevealZh?: string;
  sentenceBreakdown?: {
    segments: Array<{ word: string; pinyin: string; meaningVi: string }>;
    wordOrderVi: string;
    grammarNotesVi: string[];
    wholeSentenceVi: string;
    alternativesZh: string[];
  };
  followUpDrillVi?: string;
}

export const ManualUltraResponseSchema = z.object({
  summaryVi: z.string().min(1),
  socraticHintVi: z.string().optional(),
  fullRevealZh: z.string().optional(),
  followUpDrillVi: z.string().optional()
});

export function buildGeminiUltraPrompt(params: {
  mode: TutorMode;
  userQuery: string;
  context: TutorLearnerContext;
}): string {
  const modeMeta = TUTOR_MODES.find((m) => m.id === params.mode);
  const errsText = params.context.recurringErrors
    .slice(0, 5)
    .map((e) => `- ${e.relatedKnowledgeLabel}: "${e.originalInput}" -> "${e.correctedAnswer}"`)
    .join("\n");

  return [
    "Vai trò: Em là gia sư tiếng Trung dạy trực tiếp cho học viên Việt Nam.",
    `Trình độ hiện tại của học viên: HSK ${params.context.currentLevel}, mục tiêu HSK ${params.context.targetLevel} (chuẩn HSK 3.0 công bố 11/2025).`,
    params.context.openLessonTitle ? `Bài học đang mở: ${params.context.openLessonTitle}.` : "",
    `Chế độ yêu cầu: ${modeMeta?.labelVi ?? params.mode} (${modeMeta?.hintVi ?? ""}).`,
    `Từ vựng học viên đã học gần đây: ${params.context.learnedVocabWords.slice(0, 20).join(", ") || "chưa ghi nhận"}.`,
    `Ngữ pháp đã học: ${params.context.learnedGrammarTitles.slice(0, 8).join(", ") || "cơ bản HSK 1-2"}.`,
    errsText ? `Lỗi hay lặp của học viên:\n${errsText}` : "",
    "",
    "Quy tắc phản hồi bắt buộc:",
    "1. Giải thích bằng tiếng Việt tự nhiên như giáo viên, không dùng em dash hoặc en dash, không dùng emoji, không sáo rỗng.",
    "2. Ưu tiên dùng từ vựng trong phạm vi HSK của học viên khi lấy ví dụ.",
    "3. Nếu học viên chỉ hỏi nghĩa một từ đơn, trả lời ngắn gọn đúng trọng tâm.",
    "4. Nếu học viên viết sai câu, gợi ý nguyên nhân để học viên tự sửa trước khi đưa đáp án trọn vẹn.",
    "5. Nếu trả về định dạng JSON để nhập lại vào HanPath, dùng cấu trúc:",
    '{"summaryVi": "...", "socraticHintVi": "...", "fullRevealZh": "...", "followUpDrillVi": "..."}',
    "",
    `Câu hỏi / Bài làm của học viên: ${params.userQuery}`
  ]
    .filter(Boolean)
    .join("\n");
}

export function parseManualUltraPastedResponse(rawText: string): TutorResponse {
  const cleaned = rawText.trim().replace(/\u2014/g, ", ").replace(/\u2013/g, "-");
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = ManualUltraResponseSchema.parse(JSON.parse(jsonMatch[0]));
      return {
        provider: "manual_ultra_validated",
        summaryVi: parsed.summaryVi,
        socraticHintVi: parsed.socraticHintVi,
        fullRevealZh: parsed.fullRevealZh,
        followUpDrillVi: parsed.followUpDrillVi
      };
    } catch {
      // Nếu JSON không khớp schema thì xử lý như văn bản thuần đã kiểm tra không rỗng
    }
  }
  if (!cleaned) {
    throw new Error("Phản hồi dán vào đang trống.");
  }
  return {
    provider: "manual_ultra_validated",
    summaryVi: cleaned
  };
}

export function runOfflinePedagogicalTutor(params: {
  mode: TutorMode;
  userQuery: string;
  context: TutorLearnerContext;
  vocabList: VocabEntry[];
  hanziList: HanziEntry[];
}): TutorResponse {
  const q = params.userQuery.trim();
  const vocabMap = new Map<string, VocabEntry>();
  for (const v of params.vocabList) {
    if (!vocabMap.has(v.simplified)) vocabMap.set(v.simplified, v);
  }
  const hanziMap = new Map(params.hanziList.map((h) => [h.char, h]));

  // Chế độ phân tích chữ Hán
  if (params.mode === "analyze_hanzi") {
    const chars = Array.from(q).filter((c) => isCjk(c));
    const lines = chars.map((ch) => {
      const hz = hanziMap.get(ch);
      if (!hz) return `${ch}: Chữ ngoài danh mục HSK 1 đến 6.`;
      return `${hz.char} (${hz.pinyin.join(", ")}): ${hz.viMeaning}. ${hz.attestedAnalysis}`;
    });
    return {
      provider: "offline_pedagogical",
      summaryVi: lines.length > 0 ? lines.join("\n") : "Hãy nhập ít nhất một chữ Hán cần phân tích cấu tạo."
    };
  }

  // Nếu người học chỉ gõ 1 từ đơn (<= 4 chữ Hán) không ở chế độ câu dài -> trả lời ngắn gọn, không dài dòng!
  const cjkLen = Array.from(q).filter((c) => isCjk(c)).length;
  if (
    cjkLen >= 1 &&
    cjkLen <= 4 &&
    params.mode !== "analyze_sentence" &&
    params.mode !== "correct_sentence"
  ) {
    const hit = vocabMap.get(q);
    if (hit) {
      return {
        provider: "offline_pedagogical",
        summaryVi: `${hit.simplified} (${hit.pinyinDisplay}, ${hit.posVi}, HSK ${hit.hskLevel}): ${hit.viMeaning}.${
          hit.hanVietWarning ? ` Lưu ý: ${hit.hanVietWarning}` : ""
        }`
      };
    }
  }

  // Chế độ sửa câu / luyện dịch -> gợi ý tự sửa trước
  if (params.mode === "correct_sentence" || params.mode === "practice_translation") {
    const evalRes = evaluateChineseWriting(q, {
      hskLevel: params.context.currentLevel,
      targetWords: [],
      minChars: 0,
      taskType: "fix_sentence"
    });
    if (evalRes.diagnostics.length === 0) {
      return {
        provider: "offline_pedagogical",
        summaryVi: "Câu của em đúng trật tự và ngữ pháp cơ bản rồi. Nếu muốn tự nhiên hơn, thử mở rộng thêm thời gian hoặc lý do."
      };
    }
    const first = evalRes.diagnostics[0]!;
    return {
      provider: "offline_pedagogical",
      summaryVi: `Gợi ý sửa: ${first.explanationVi}`,
      socraticHintVi: `Em hãy thử tự sửa lại câu "${q}" theo gợi ý vừa nêu trước khi bấm xem đáp án đầy đủ.`,
      fullRevealZh: evalRes.correctedText,
      followUpDrillVi: first.remediationDrill
    };
  }

  // Chế độ ôn lỗi cũ
  if (params.mode === "review_old_errors") {
    if (params.context.recurringErrors.length === 0) {
      return {
        provider: "offline_pedagogical",
        summaryVi: "Sổ tay lỗi sai hiện chưa có lỗi tồn. Hãy làm bài đọc, viết hoặc kiểm tra từ vựng để hệ thống ghi nhận điểm cần củng cố."
      };
    }
    const top = params.context.recurringErrors[0]!;
    return {
      provider: "offline_pedagogical",
      summaryVi: `Lỗi hay lặp gần nhất của em thuộc mục "${top.relatedKnowledgeLabel}": ${top.explanationVi}`,
      socraticHintVi: `Câu cũ em viết là "${top.originalInput}". Hãy thử viết một câu mới theo đúng quy tắc này.`,
      fullRevealZh: top.correctedAnswer
    };
  }

  // Chế độ phân tích câu đầy đủ 7 phần
  const segmenter = new ChineseSegmenter(vocabMap.keys());
  const segs = segmenter.segmentSentence(q).filter((t) => Array.from(t).some((c) => isCjk(c)));
  const breakdown = segs.map((w) => {
    const v = vocabMap.get(w);
    return {
      word: w,
      pinyin: v?.pinyinDisplay ?? "(chưa có)",
      meaningVi: v?.viMeaning ?? "từ ngoài danh mục HSK"
    };
  });

  const grammarNotes: string[] = [];
  if (q.includes("把")) grammarNotes.push("Câu dùng cấu trúc 把: nhấn mạnh tác động làm đổi trạng thái hoặc vị trí đối tượng.");
  if (q.includes("被")) grammarNotes.push("Câu bị động 被: nhấn mạnh đối tượng chịu tác động.");
  if (q.includes("比")) grammarNotes.push("Câu so sánh 比: A + 比 + B + Tính từ.");
  if (q.includes("虽然") || q.includes("但是")) grammarNotes.push("Cặp liên từ nhượng bộ 虽然...但是... (tuy... nhưng...).");
  if (q.includes("因为") || q.includes("所以")) grammarNotes.push("Cặp liên từ nguyên nhân kết quả 因为...所以....");
  if (grammarNotes.length === 0) {
    grammarNotes.push("Câu trần thuật / hỏi cơ bản theo trật tự Chủ ngữ + (Thời gian/Địa điểm) + Động từ + Tân ngữ.");
  }

  return {
    provider: "offline_pedagogical",
    summaryVi: `Đã tách câu thành ${breakdown.length} thành phần từ vựng phù hợp trình độ HSK ${params.context.currentLevel}.`,
    sentenceBreakdown: {
      segments: breakdown,
      wordOrderVi: "Tiếng Trung giữ chủ ngữ và khung thời gian/địa điểm trước động từ chính.",
      grammarNotesVi: grammarNotes,
      wholeSentenceVi: breakdown.map((b) => b.meaningVi.split(";")[0]).join(" "),
      alternativesZh: []
    }
  };
}
