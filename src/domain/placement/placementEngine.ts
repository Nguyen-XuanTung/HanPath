import type { HskLevel } from "@domain/schemas";

export type PlacementSkillId =
  | "hanzi_recognition"
  | "meaning_recall"
  | "vi_to_hanzi"
  | "pinyin_accuracy"
  | "tone_accuracy"
  | "word_order"
  | "measure_words"
  | "basic_grammar"
  | "reading_comp"
  | "sentence_writing"
  | "sentence_translation"
  | "communication";

export const PLACEMENT_SKILL_LABELS_VI: Record<PlacementSkillId, string> = {
  hanzi_recognition: "Nhận diện chữ Hán",
  meaning_recall: "Nhớ nghĩa từ",
  vi_to_hanzi: "Nhớ chữ Hán từ nghĩa Việt",
  pinyin_accuracy: "Đọc viết Pinyin",
  tone_accuracy: "Thanh điệu",
  word_order: "Trật tự từ",
  measure_words: "Lượng từ",
  basic_grammar: "Ngữ pháp cốt lõi",
  reading_comp: "Đọc hiểu",
  sentence_writing: "Viết câu",
  sentence_translation: "Dịch câu Việt sang Trung",
  communication: "Phản xạ giao tiếp"
};

export interface PlacementQuestion {
  id: string;
  level: HskLevel;
  skill: PlacementSkillId;
  inputType: "choice" | "text";
  promptVi: string;
  promptZh?: string;
  options?: string[];
  acceptedAnswers: string[];
  explanationVi: string;
  knowledgeTag: string;
}

export const PLACEMENT_QUESTION_BANK: PlacementQuestion[] = [
  // HSK 1 nền tảng (kiểm tra lỗ hổng ngay cả khi đang học HSK 2)
  {
    id: "pl-1-hanzi",
    level: 1,
    skill: "hanzi_recognition",
    inputType: "choice",
    promptVi: "Chữ Hán nào dưới đây có nghĩa là 'mua' (mǎi)?",
    options: ["买", "卖", "读", "头"],
    acceptedAnswers: ["买"],
    explanationVi: "买 (mǎi) là mua; 卖 (mài) có thêm nét thập 十 ở trên, nghĩa là bán.",
    knowledgeTag: "Chữ dễ nhầm 买 và 卖"
  },
  {
    id: "pl-1-meaning",
    level: 1,
    skill: "meaning_recall",
    inputType: "choice",
    promptVi: "Trong ngữ cảnh '我认识他，但我不知道他的名字', từ 认识 nghĩa là gì?",
    promptZh: "我认识他，但我不知道他的名字。",
    options: ["Quen biết (từng gặp/biết mặt)", "Biết thông tin chi tiết", "Hiểu sâu sắc", "Nhớ ra"],
    acceptedAnswers: ["Quen biết (từng gặp/biết mặt)"],
    explanationVi: "认识 dùng cho việc quen biết người hoặc nhận biết mặt chữ; 知道 dùng cho biết thông tin, sự việc.",
    knowledgeTag: "Phân biệt 认识 và 知道"
  },
  {
    id: "pl-1-vihanzi",
    level: 1,
    skill: "vi_to_hanzi",
    inputType: "choice",
    promptVi: "Chọn chữ Hán đúng cho nghĩa 'ngày mai':",
    options: ["明天", "昨天", "今天", "明年"],
    acceptedAnswers: ["明天"],
    explanationVi: "明天 (míngtiān) là ngày mai; 昨天 là hôm qua; 今天 là hôm nay.",
    knowledgeTag: "Từ chỉ thời gian HSK 1"
  },
  {
    id: "pl-1-pinyin",
    level: 1,
    skill: "pinyin_accuracy",
    inputType: "choice",
    promptVi: "Cách viết Pinyin chuẩn cho chữ 女 (nữ, con gái) là gì?",
    options: ["nǚ", "nǔ", "niǔ", "nǜ"],
    acceptedAnswers: ["nǚ"],
    explanationVi: "Sau thanh mẫu n và l, nguyên âm ü giữ nguyên hai dấu chấm trên đầu (nǚ, lǜ).",
    knowledgeTag: "Quy tắc viết vần ü sau n/l"
  },
  {
    id: "pl-1-tone",
    level: 1,
    skill: "tone_accuracy",
    inputType: "choice",
    promptVi: "Khi nói '不去' (không đi), thanh điệu thực tế khi đọc lên là gì?",
    promptZh: "不去",
    options: ["bú qù (thanh 2 + thanh 4)", "bù qù (thanh 4 + thanh 4)", "bū qù (thanh 1 + thanh 4)", "bu qù (thanh nhẹ + thanh 4)"],
    acceptedAnswers: ["bú qù (thanh 2 + thanh 4)"],
    explanationVi: "Chữ 不 đứng trước âm tiết thanh 4 biến điệu thành thanh 2 (bú qù).",
    knowledgeTag: "Biến điệu của 不"
  },
  {
    id: "pl-1-mw",
    level: 1,
    skill: "measure_words",
    inputType: "choice",
    promptVi: "Chọn lượng từ đúng: 我买了一____书。",
    promptZh: "我买了一____书。",
    options: ["本", "张", "条", "件"],
    acceptedAnswers: ["本"],
    explanationVi: "Sách vở, tạp chí đóng quyển dùng lượng từ 本 (běn).",
    knowledgeTag: "Lượng từ cơ bản HSK 1"
  },
  {
    id: "pl-1-order",
    level: 1,
    skill: "word_order",
    inputType: "choice",
    promptVi: "Câu nào đúng trật tự tiếng Trung cho ý 'Tôi uống trà ở nhà'?",
    options: ["我在家喝茶。", "我喝茶在家。", "在家茶我喝。", "我茶喝在家。"],
    acceptedAnswers: ["我在家喝茶。"],
    explanationVi: "Trong tiếng Trung, địa điểm thực hiện hành động (在家) đặt trước động từ (喝茶).",
    knowledgeTag: "Trật tự trạng ngữ chỉ nơi chốn"
  },

  // HSK 2 trọng tâm
  {
    id: "pl-2-grammar",
    level: 2,
    skill: "basic_grammar",
    inputType: "choice",
    promptVi: "Chọn câu đúng để nói 'Hai quyển sách' hoặc 'Hai giờ chiều':",
    options: ["两本书 / 两点", "二本书 / 二点", "两本书 / 二点", "二本书 / 两点"],
    acceptedAnswers: ["两本书 / 两点"],
    explanationVi: "Khi đi trực tiếp trước lượng từ hoặc giờ (点) dùng 两, không dùng 二.",
    knowledgeTag: "Phân biệt 二 và 两"
  },
  {
    id: "pl-2-reading",
    level: 2,
    skill: "reading_comp",
    inputType: "choice",
    promptVi: "Đọc đoạn ngắn: '小王昨天感冒了，所以今天没来上班，去医院看病了。' Vì sao hôm nay Tiểu Vương không đi làm?",
    options: ["Vì hôm qua bị cảm nên hôm nay đi khám bệnh", "Vì hôm nay trời mưa to", "Vì anh ấy đi du lịch", "Vì công ty nghỉ lễ"],
    acceptedAnswers: ["Vì hôm qua bị cảm nên hôm nay đi khám bệnh"],
    explanationVi: "Câu nêu rõ '昨天感冒了，所以今天没来上班，去医院看病了'.",
    knowledgeTag: "Đọc hiểu nguyên nhân kết quả HSK 2"
  },
  {
    id: "pl-2-writing",
    level: 2,
    skill: "sentence_writing",
    inputType: "text",
    promptVi: "Sắp xếp thành câu hoàn chỉnh (viết chữ Hán, có thể có dấu chấm hoặc không): 坐飞机 / 明天 / 去北京 / 我",
    acceptedAnswers: ["我明天坐飞机去北京", "我明天坐飞机去北京。", "明天我坐飞机去北京", "明天我坐飞机去北京。"],
    explanationVi: "Thời gian (明天) đặt trước hoặc sau chủ ngữ (我), tiếp theo là phương tiện (坐飞机) rồi mới tới hành động đích (去北京).",
    knowledgeTag: "Câu liên động với phương tiện đi lại"
  },
  {
    id: "pl-2-translate",
    level: 2,
    skill: "sentence_translation",
    inputType: "text",
    promptVi: "Dịch sang tiếng Trung: 'Hôm nay thời tiết hơi lạnh.' (dùng 有点儿)",
    acceptedAnswers: ["今天天气有点儿冷", "今天天气有点儿冷。", "今天天气有一点儿冷", "今天天气有一点儿冷。"],
    explanationVi: "有点儿 đặt trước tính từ biểu thị mức độ nhẹ thường mang cảm giác không mong muốn.",
    knowledgeTag: "Dùng 有点儿 trước tính từ"
  },
  {
    id: "pl-2-comm",
    level: 2,
    skill: "communication",
    inputType: "choice",
    promptVi: "Khi người khác nói '谢谢你的帮助！', cách đáp tự nhiên nhất là gì?",
    options: ["不客气，应该的。", "对不起。", "没关系，你走吧。", "很好吃。"],
    acceptedAnswers: ["不客气，应该的。"],
    explanationVi: "Đáp lại lời cảm ơn dùng 不客气 hoặc 应该的 (đừng khách sáo, việc nên làm).",
    knowledgeTag: "Phản xạ đáp lời cảm ơn"
  },

  // HSK 3 (vượt cấp nếu HSK 1-2 tốt)
  {
    id: "pl-3-grammar-ba",
    level: 3,
    skill: "basic_grammar",
    inputType: "choice",
    promptVi: "Chọn câu dùng đúng chữ 把 để diễn đạt 'Tôi đã đóng cửa lại rồi':",
    options: ["我把门关上了。", "我把门关。", "我关把门上了。", "门把我关上了。"],
    acceptedAnswers: ["我把门关上了。"],
    explanationVi: "Câu chữ 把 bắt buộc có thành phần biểu thị kết quả hoặc trạng thái sau động từ (关上 + 了).",
    knowledgeTag: "Câu chữ 把 cơ bản"
  },
  {
    id: "pl-3-mw",
    level: 3,
    skill: "measure_words",
    inputType: "choice",
    promptVi: "Chọn lượng từ phù hợp: 一____裤子 (một chiếc quần)",
    options: ["条", "张", "本", "支"],
    acceptedAnswers: ["条"],
    explanationVi: "Quần, váy, con đường, con sông, con cá thường dùng lượng từ 条 (tiáo).",
    knowledgeTag: "Lượng từ mở rộng HSK 3"
  },
  {
    id: "pl-3-reading",
    level: 3,
    skill: "reading_comp",
    inputType: "choice",
    promptVi: "Đọc: '虽然这个工作有点儿累，但是能学到很多新东西，所以我打算继续干下去。' Thái độ của người nói với công việc này là gì?",
    options: ["Dù mệt nhưng học được nhiều nên vẫn muốn làm tiếp", "Rất ghét công việc và muốn nghỉ ngay", "Thấy công việc quá nhàn rỗi", "Không học được gì mới"],
    acceptedAnswers: ["Dù mệt nhưng học được nhiều nên vẫn muốn làm tiếp"],
    explanationVi: "Cặp liên từ 虽然...但是... nhấn mạnh vế sau: vẫn dự định tiếp tục làm (继续干下去).",
    knowledgeTag: "Đọc hiểu cấu trúc nhượng bộ HSK 3"
  },
  {
    id: "pl-3-translate",
    level: 3,
    skill: "sentence_translation",
    inputType: "text",
    promptVi: "Dịch sang tiếng Trung: 'Anh ấy vừa mới ra ngoài rồi.' (dùng 刚才 hoặc 刚)",
    acceptedAnswers: ["他刚出去", "他刚出去了", "他刚出去了。", "他刚才出去了", "他刚才出去了。"],
    explanationVi: "刚 là phó từ đặt trước động từ; 刚才 là danh từ chỉ thời gian có thể đứng trước hoặc sau chủ ngữ.",
    knowledgeTag: "Phân biệt 刚 và 刚才"
  },

  // HSK 4+ (kiểm tra nâng cao khi người học làm tốt HSK 3)
  {
    id: "pl-4-grammar",
    level: 4,
    skill: "word_order",
    inputType: "choice",
    promptVi: "Chọn câu sử dụng bổ ngữ khả năng chính xác cho nghĩa 'Nghe không hiểu':",
    options: ["我听不懂老师的话。", "我不听懂老师的话。", "我听懂不了老师的话。", "我听没懂老师的话。"],
    acceptedAnswers: ["我听不懂老师的话。"],
    explanationVi: "Dạng phủ định của bổ ngữ khả năng đặt 不 giữa động từ và bổ ngữ: 听 + 不 + 懂.",
    knowledgeTag: "Bổ ngữ khả năng HSK 4"
  },
  {
    id: "pl-4-meaning",
    level: 4,
    skill: "meaning_recall",
    inputType: "choice",
    promptVi: "Trong câu '这双鞋虽然好看，可是对我来说不太合适', từ 合适 thuộc từ loại và nghĩa nào?",
    options: ["Tính từ: vừa vặn, phù hợp", "Động từ: thích hợp với (cần tân ngữ phía sau)", "Phó từ: vừa đúng lúc", "Giới từ: đối với"],
    acceptedAnswers: ["Tính từ: vừa vặn, phù hợp"],
    explanationVi: "合适 là tính từ (không mang tân ngữ trực tiếp phía sau như động từ 适合).",
    knowledgeTag: "Phân biệt 合适 và 适合"
  },
  {
    id: "pl-4-comm",
    level: 4,
    skill: "communication",
    inputType: "choice",
    promptVi: "Khi phỏng vấn hoặc trao đổi công việc và muốn nói 'Theo tôi thấy' một cách lịch sự, tự nhiên:",
    options: ["在我看来，这个方案比较可行。", "我看你说的完全不对。", "你必须听我的看法。", "我不管怎么说，就这样吧。"],
    acceptedAnswers: ["在我看来，这个方案比较可行。"],
    explanationVi: "在我看来 / 我认为 là cách mở đầu nêu quan điểm lịch sự, hợp văn cảnh trang trọng vừa phải.",
    knowledgeTag: "Diễn đạt quan điểm HSK 4"
  },
  {
    id: "pl-5-reading",
    level: 5,
    skill: "reading_comp",
    inputType: "choice",
    promptVi: "Đọc: '面对困难，与其抱怨环境，不如先从自己能改变的小事做起。' Ý chính của câu là gì?",
    options: [
      "Thay vì than phiền hoàn cảnh, hãy bắt đầu từ việc nhỏ mình tự thay đổi được",
      "Hoàn cảnh quyết định tất cả nên không cần cố gắng",
      "Chỉ cần phàn nàn thì khó khăn sẽ tự hết",
      "Việc nhỏ không có giá trị gì khi gặp khó khăn"
    ],
    acceptedAnswers: ["Thay vì than phiền hoàn cảnh, hãy bắt đầu từ việc nhỏ mình tự thay đổi được"],
    explanationVi: "Cấu trúc 与其 A，不如 B nghĩa là 'thà / thay vì A, chi bằng B'.",
    knowledgeTag: "Liên từ văn viết 与其...不如..."
  }
];

export interface PlacementAnswerInput {
  questionId: string;
  userAnswer: string;
}

export interface PlacementEvaluationResult {
  estimatedLevel: HskLevel;
  skipGrantedToLevel: HskLevel;
  totalQuestions: number;
  correctCount: number;
  skillScores: Record<PlacementSkillId, number>;
  foundationalGaps: Array<{
    level: HskLevel;
    area: string;
    descriptionVi: string;
    recommendedIds: string[];
  }>;
  summaryVi: string;
  questionResults: Array<{
    question: PlacementQuestion;
    userAnswer: string;
    isCorrect: boolean;
  }>;
}

function normalizeAnswerText(val: string): string {
  return val
    .trim()
    .replace(/[。，！？、.,!?\s]+/g, "")
    .toLowerCase();
}

export function isPlacementAnswerCorrect(q: PlacementQuestion, rawAnswer: string): boolean {
  if (q.inputType === "choice") {
    return rawAnswer.trim() === q.acceptedAnswers[0];
  }
  const normUser = normalizeAnswerText(rawAnswer);
  if (!normUser) return false;
  return q.acceptedAnswers.some((acc) => normalizeAnswerText(acc) === normUser);
}

/**
 * Chọn câu hỏi tiếp theo cho bài kiểm tra thích ứng:
 * Bắt đầu ở HSK 1-2 nền tảng; nếu làm tốt cho phép vượt lên HSK 3, 4, 5
 * nhưng vẫn giữ các chốt kiểm tra nền tảng để không bỏ sót lỗ hổng HSK 1/2.
 */
export function selectNextPlacementQuestion(
  answered: PlacementAnswerInput[]
): PlacementQuestion | null {
  const answeredIds = new Set(answered.map((a) => a.questionId));
  const byId = new Map(PLACEMENT_QUESTION_BANK.map((q) => [q.id, q]));

  // Đánh giá hiệu suất các câu đã trả lời
  let l1l2Correct = 0;
  let l1l2Total = 0;
  let l3Correct = 0;
  let l3Total = 0;

  for (const a of answered) {
    const q = byId.get(a.questionId);
    if (!q) continue;
    const ok = isPlacementAnswerCorrect(q, a.userAnswer);
    if (q.level <= 2) {
      l1l2Total++;
      if (ok) l1l2Correct++;
    } else if (q.level === 3) {
      l3Total++;
      if (ok) l3Correct++;
    }
  }

  // Pha 1: Bắt buộc kiểm tra ít nhất 6 câu HSK 1 và 4 câu HSK 2 để bắt lỗi nền tảng
  const remainingL1 = PLACEMENT_QUESTION_BANK.filter((q) => q.level === 1 && !answeredIds.has(q.id));
  const remainingL2 = PLACEMENT_QUESTION_BANK.filter((q) => q.level === 2 && !answeredIds.has(q.id));
  const remainingL3 = PLACEMENT_QUESTION_BANK.filter((q) => q.level === 3 && !answeredIds.has(q.id));
  const remainingL4Plus = PLACEMENT_QUESTION_BANK.filter((q) => q.level >= 4 && !answeredIds.has(q.id));

  if (remainingL1.length > 0 && answered.length < 7) {
    return remainingL1[0] ?? null;
  }
  if (remainingL2.length > 0 && answered.length < 12) {
    return remainingL2[0] ?? null;
  }

  // Nếu tỷ lệ đúng HSK 1-2 >= 65%, mở khóa câu kiểm tra vượt cấp HSK 3
  const l12Rate = l1l2Total > 0 ? l1l2Correct / l1l2Total : 0;
  if (l12Rate >= 0.65 && remainingL3.length > 0) {
    return remainingL3[0] ?? null;
  }

  // Nếu làm tốt HSK 3 (>= 50%), mở khóa câu HSK 4-5
  const l3Rate = l3Total > 0 ? l3Correct / l3Total : 0;
  if (l12Rate >= 0.75 && l3Rate >= 0.5 && remainingL4Plus.length > 0) {
    return remainingL4Plus[0] ?? null;
  }

  return null;
}

export function evaluatePlacementSession(
  answered: PlacementAnswerInput[]
): PlacementEvaluationResult {
  const byId = new Map(PLACEMENT_QUESTION_BANK.map((q) => [q.id, q]));
  const skillBuckets: Record<PlacementSkillId, { ok: number; total: number }> = {
    hanzi_recognition: { ok: 0, total: 0 },
    meaning_recall: { ok: 0, total: 0 },
    vi_to_hanzi: { ok: 0, total: 0 },
    pinyin_accuracy: { ok: 0, total: 0 },
    tone_accuracy: { ok: 0, total: 0 },
    word_order: { ok: 0, total: 0 },
    measure_words: { ok: 0, total: 0 },
    basic_grammar: { ok: 0, total: 0 },
    reading_comp: { ok: 0, total: 0 },
    sentence_writing: { ok: 0, total: 0 },
    sentence_translation: { ok: 0, total: 0 },
    communication: { ok: 0, total: 0 }
  };

  const levelBuckets: Record<number, { ok: number; total: number }> = {
    1: { ok: 0, total: 0 },
    2: { ok: 0, total: 0 },
    3: { ok: 0, total: 0 },
    4: { ok: 0, total: 0 },
    5: { ok: 0, total: 0 }
  };

  const gaps: PlacementEvaluationResult["foundationalGaps"] = [];
  const questionResults: PlacementEvaluationResult["questionResults"] = [];
  let correctCount = 0;

  for (const a of answered) {
    const q = byId.get(a.questionId);
    if (!q) continue;
    const isCorrect = isPlacementAnswerCorrect(q, a.userAnswer);
    questionResults.push({ question: q, userAnswer: a.userAnswer, isCorrect });
    if (isCorrect) correctCount++;

    skillBuckets[q.skill].total += 1;
    if (isCorrect) skillBuckets[q.skill].ok += 1;

    const lb = levelBuckets[q.level];
    if (lb) {
      lb.total += 1;
      if (isCorrect) lb.ok += 1;
    }

    if (!isCorrect && q.level <= 2) {
      gaps.push({
        level: q.level,
        area: PLACEMENT_SKILL_LABELS_VI[q.skill],
        descriptionVi: `${q.knowledgeTag}: ${q.explanationVi}`,
        recommendedIds: [q.id]
      });
    }
  }

  const skillScores = {} as Record<PlacementSkillId, number>;
  (Object.keys(skillBuckets) as PlacementSkillId[]).forEach((sk) => {
    const b = skillBuckets[sk];
    skillScores[sk] = b.total > 0 ? Math.round((b.ok / b.total) * 100) : 0;
  });

  const rate = (lv: number): number => {
    const b = levelBuckets[lv];
    return b && b.total > 0 ? b.ok / b.total : 0;
  };

  let estimatedLevel: HskLevel = 1;
  if (rate(1) >= 0.7 && rate(2) >= 0.6) {
    estimatedLevel = 2;
  }
  if (estimatedLevel >= 2 && (levelBuckets[3]?.total ?? 0) >= 2 && rate(3) >= 0.65) {
    estimatedLevel = 3;
  }
  if (estimatedLevel >= 3 && (levelBuckets[4]?.total ?? 0) >= 2 && rate(4) >= 0.65) {
    estimatedLevel = 4;
  }

  const skipGrantedToLevel: HskLevel =
    gaps.length === 0 && estimatedLevel >= 3 ? estimatedLevel : Math.min(2, estimatedLevel) as HskLevel;

  const summaryVi =
    gaps.length > 0
      ? `Năng lực tổng thể tương đương HSK ${estimatedLevel}, tuy nhiên bài chẩn đoán phát hiện ${gaps.length} điểm nền tảng ở HSK 1 đến 2 cần vá lại trước khi tăng tốc.`
      : `Nền tảng ${estimatedLevel === 1 ? "HSK 1" : `HSK 1 đến ${estimatedLevel}`} vững vàng, bạn có thể học thẳng trọng tâm HSK ${estimatedLevel} và mở rộng cấp tiếp theo.`;

  return {
    estimatedLevel,
    skipGrantedToLevel,
    totalQuestions: answered.length,
    correctCount,
    skillScores,
    foundationalGaps: gaps,
    summaryVi,
    questionResults
  };
}
