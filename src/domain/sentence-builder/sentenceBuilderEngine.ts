import type { HskLevel } from "@domain/schemas";

export type ConstituentRole =
  | "subject"
  | "time"
  | "place"
  | "adverb"
  | "verb"
  | "object"
  | "complement"
  | "particle"
  | "conjunction";

export const ROLE_STYLE_MAP: Record<
  ConstituentRole,
  { labelVi: string; badgeClass: string }
> = {
  subject: {
    labelVi: "Chủ ngữ",
    badgeClass: "border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
  },
  time: {
    labelVi: "Thời gian",
    badgeClass: "border-sky-600/40 bg-sky-50 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200"
  },
  place: {
    labelVi: "Địa điểm",
    badgeClass: "border-amber-600/40 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
  },
  adverb: {
    labelVi: "Trạng ngữ / Phó từ",
    badgeClass: "border-orange-600/40 bg-orange-50 text-orange-900 dark:bg-orange-950/50 dark:text-orange-200"
  },
  verb: {
    labelVi: "Động từ / Vị ngữ",
    badgeClass: "border-teal-700/40 bg-teal-50 text-teal-900 dark:bg-teal-950/50 dark:text-teal-200"
  },
  object: {
    labelVi: "Tân ngữ",
    badgeClass: "border-stone-500/40 bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-100"
  },
  complement: {
    labelVi: "Bổ ngữ",
    badgeClass: "border-rose-600/40 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
  },
  particle: {
    labelVi: "Trợ từ",
    badgeClass: "border-zinc-400/50 bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
  },
  conjunction: {
    labelVi: "Liên từ",
    badgeClass: "border-lime-700/40 bg-lime-50 text-lime-900 dark:bg-lime-950/50 dark:text-lime-200"
  }
};

export interface SentenceToken {
  id: string;
  zh: string;
  pinyin: string;
  role: ConstituentRole;
}

export interface SentenceBuilderExercise {
  id: string;
  hskLevel: HskLevel;
  mode:
    | "word_order"
    | "add_adverbial"
    | "add_complement"
    | "to_negative"
    | "to_complex"
    | "rewrite";
  titleVi: string;
  instructionVi: string;
  baseSentenceVi: string;
  tokens: SentenceToken[];
  acceptedOrders: Array<{
    sentenceZh: string;
    focusExplanationVi: string;
  }>;
  commonMistakeZh?: string;
  commonMistakeReasonVi?: string;
}

export const SENTENCE_BUILDER_EXERCISES: SentenceBuilderExercise[] = [
  {
    id: "sb-1-time-place",
    hskLevel: 1,
    mode: "word_order",
    titleVi: "Vị trí thời gian và địa điểm trong câu",
    instructionVi: "Ghép các thành phần sau để nói: 'Ngày mai tôi ăn cơm ở trường.'",
    baseSentenceVi: "Ngày mai tôi ăn cơm ở trường.",
    tokens: [
      { id: "t1", zh: "我", pinyin: "wǒ", role: "subject" },
      { id: "t2", zh: "明天", pinyin: "míngtiān", role: "time" },
      { id: "t3", zh: "在学校", pinyin: "zài xuéxiào", role: "place" },
      { id: "t4", zh: "吃饭", pinyin: "chīfàn", role: "verb" }
    ],
    acceptedOrders: [
      {
        sentenceZh: "我明天在学校吃饭",
        focusExplanationVi: "Trật tự trung tính phổ biến nhất: Chủ ngữ (我) đứng đầu, thời gian trước địa điểm rồi tới động từ."
      },
      {
        sentenceZh: "明天我在学校吃饭",
        focusExplanationVi: "Đặt 明天 ra đầu câu để nhấn mạnh bối cảnh thời gian ('Riêng ngày mai thì tôi ăn ở trường')."
      }
    ],
    commonMistakeZh: "我吃饭在学校明天",
    commonMistakeReasonVi: "Không dịch xuôi theo trật tự tiếng Việt 'ăn cơm ở trường ngày mai'. Thời gian và địa điểm phải đặt trước động từ 吃饭."
  },
  {
    id: "sb-2-adverb-transport",
    hskLevel: 2,
    mode: "add_adverbial",
    titleVi: "Thêm trạng ngữ chỉ phương tiện",
    instructionVi: "Đặt câu hoàn chỉnh với ý: 'Cuối tuần chúng tôi đi tàu điện ngầm tới công viên.'",
    baseSentenceVi: "Cuối tuần chúng tôi đi tàu điện ngầm tới công viên.",
    tokens: [
      { id: "t1", zh: "我们", pinyin: "wǒmen", role: "subject" },
      { id: "t2", zh: "周末", pinyin: "zhōumò", role: "time" },
      { id: "t3", zh: "坐地铁", pinyin: "zuò dìtiě", role: "adverb" },
      { id: "t4", zh: "去", pinyin: "qù", role: "verb" },
      { id: "t5", zh: "公园", pinyin: "gōngyuán", role: "object" }
    ],
    acceptedOrders: [
      {
        sentenceZh: "我们周末坐地铁去公园",
        focusExplanationVi: "Trật tự tự nhiên: Chủ ngữ + Thời gian + Phương tiện (坐地铁) + Động từ đích (去公园)."
      },
      {
        sentenceZh: "周末我们坐地铁去公园",
        focusExplanationVi: "Đưa 周末 lên đầu làm khung thời gian cho cả câu."
      }
    ],
    commonMistakeZh: "我们周末去公园坐地铁",
    commonMistakeReasonVi: "Phương tiện di chuyển là cách thức thực hiện việc đi, nên trong tiếng Trung đặt trước 去公园."
  },
  {
    id: "sb-2-negative",
    hskLevel: 2,
    mode: "to_negative",
    titleVi: "Biến câu khẳng định quá khứ thành phủ định",
    instructionVi: "Từ ý khẳng định 'Hôm qua tôi đã mua quyển sách này', hãy ghép thành câu phủ định 'Hôm qua tôi chưa mua quyển sách này'.",
    baseSentenceVi: "Hôm qua tôi chưa mua quyển sách này.",
    tokens: [
      { id: "t1", zh: "昨天", pinyin: "zuótiān", role: "time" },
      { id: "t2", zh: "我", pinyin: "wǒ", role: "subject" },
      { id: "t3", zh: "没有", pinyin: "méiyǒu", role: "adverb" },
      { id: "t4", zh: "买", pinyin: "mǎi", role: "verb" },
      { id: "t5", zh: "这本书", pinyin: "zhè běn shū", role: "object" }
    ],
    acceptedOrders: [
      {
        sentenceZh: "昨天我没有买这本书",
        focusExplanationVi: "Đưa 昨天 lên đầu nhấn mạnh thời điểm hôm qua."
      },
      {
        sentenceZh: "我昨天没有买这本书",
        focusExplanationVi: "Trật tự chủ ngữ đầu câu: 我 + 昨天 + 没有 + động từ (lưu ý bỏ 了 khi phủ định với 没有)."
      }
    ],
    commonMistakeZh: "我昨天不买这本书了",
    commonMistakeReasonVi: "Phủ định hành động đã xảy ra hay chưa trong quá khứ dùng 没 / 没有 và không giữ lại 了 biểu thị hoàn thành."
  },
  {
    id: "sb-3-complement-result",
    hskLevel: 3,
    mode: "add_complement",
    titleVi: "Thêm bổ ngữ kết quả và chữ 把",
    instructionVi: "Ghép câu diễn tả: 'Tôi đã làm xong bài tập rồi.' (chấp nhận cả câu thường và câu chữ 把).",
    baseSentenceVi: "Tôi đã làm xong bài tập rồi.",
    tokens: [
      { id: "t1", zh: "我", pinyin: "wǒ", role: "subject" },
      { id: "t2", zh: "把", pinyin: "bǎ", role: "particle" },
      { id: "t3", zh: "作业", pinyin: "zuòyè", role: "object" },
      { id: "t4", zh: "做", pinyin: "zuò", role: "verb" },
      { id: "t5", zh: "完", pinyin: "wán", role: "complement" },
      { id: "t6", zh: "了", pinyin: "le", role: "particle" }
    ],
    acceptedOrders: [
      {
        sentenceZh: "我把作业做完了",
        focusExplanationVi: "Câu chữ 把 nhấn mạnh vào tân ngữ xác định (作业) đã được xử lý xong xuôi."
      },
      {
        sentenceZh: "把作业我做完了",
        focusExplanationVi: "Có thể gặp ít hơn trong khẩu ngữ nhấn mạnh, nhưng dạng chuẩn nhất là 我把作业做完了."
      }
    ],
    commonMistakeZh: "我把作业做",
    commonMistakeReasonVi: "Câu chữ 把 bắt buộc có bổ ngữ kết quả (完) hoặc trợ từ cho thấy kết quả lên tân ngữ."
  },
  {
    id: "sb-3-complex-because",
    hskLevel: 3,
    mode: "to_complex",
    titleVi: "Biến câu đơn thành câu phức nguyên nhân kết quả",
    instructionVi: "Ghép hai vế thành câu phức: 'Vì trời mưa to nên trận đấu bị hoãn lại.'",
    baseSentenceVi: "Vì trời mưa to nên trận đấu phải dời sang ngày khác.",
    tokens: [
      { id: "t1", zh: "因为", pinyin: "yīnwèi", role: "conjunction" },
      { id: "t2", zh: "下大雨", pinyin: "xià dàyǔ", role: "verb" },
      { id: "t3", zh: "所以", pinyin: "suǒyǐ", role: "conjunction" },
      { id: "t4", zh: "比赛", pinyin: "bǐsài", role: "subject" },
      { id: "t5", zh: "改期", pinyin: "gǎiqī", role: "verb" },
      { id: "t6", zh: "了", pinyin: "le", role: "particle" }
    ],
    acceptedOrders: [
      {
        sentenceZh: "因为下大雨所以比赛改期了",
        focusExplanationVi: "Cấu trúc chuẩn 因为 [Nguyên nhân]，所以 [Kết quả]."
      }
    ]
  },
  {
    id: "sb-4-rewrite-bei",
    hskLevel: 4,
    mode: "rewrite",
    titleVi: "Viết lại câu theo góc nhìn bị động (被)",
    instructionVi: "Chuyển trọng tâm sang đối tượng chịu tác động: 'Chiếc cốc bị em trai làm vỡ mất rồi.'",
    baseSentenceVi: "Chiếc cốc bị em trai làm vỡ mất rồi.",
    tokens: [
      { id: "t1", zh: "杯子", pinyin: "bēizi", role: "subject" },
      { id: "t2", zh: "被", pinyin: "bèi", role: "particle" },
      { id: "t3", zh: "弟弟", pinyin: "dìdi", role: "object" },
      { id: "t4", zh: "打", pinyin: "dǎ", role: "verb" },
      { id: "t5", zh: "破", pinyin: "pò", role: "complement" },
      { id: "t6", zh: "了", pinyin: "le", role: "particle" }
    ],
    acceptedOrders: [
      {
        sentenceZh: "杯子被弟弟打破了",
        focusExplanationVi: "Câu chữ 被 đưa vật chịu tác động (杯子) lên làm chủ ngữ, nhấn mạnh kết quả bất lợi hoặc ngoài ý muốn."
      }
    ],
    commonMistakeZh: "弟弟被杯子打破了",
    commonMistakeReasonVi: "Đối tượng đứng trước 被 phải là vật chịu tác động (杯子), người gây ra hành động (弟弟) đứng ngay sau 被."
  }
];

export function evaluateSentenceBuilderOrder(
  exercise: SentenceBuilderExercise,
  orderedTokens: SentenceToken[]
): {
  isValid: boolean;
  builtSentence: string;
  explanationVi: string;
} {
  const built = orderedTokens.map((t) => t.zh).join("");
  const match = exercise.acceptedOrders.find((o) => o.sentenceZh === built);
  if (match) {
    return {
      isValid: true,
      builtSentence: built,
      explanationVi: match.focusExplanationVi
    };
  }
  return {
    isValid: false,
    builtSentence: built,
    explanationVi:
      exercise.commonMistakeReasonVi ??
      `Thử kiểm tra lại vị trí thời gian, địa điểm, trạng ngữ và bổ ngữ. Mẫu chuẩn: ${exercise.acceptedOrders[0]?.sentenceZh ?? ""}`
  };
}
