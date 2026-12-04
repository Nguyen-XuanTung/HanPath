import type { AnnotatedOption, AnnotatedSentence, ErrorCategory, ErrorEntry, HskLevel, VocabEntry } from "@domain/schemas";

export interface ErrorSummaryReport {
  total: number;
  openCount: number;
  practicingCount: number;
  resolvedCount: number;
  byCategory: Array<{ category: ErrorCategory; count: number; labelVi: string }>;
  byLevel: Array<{ level: HskLevel; count: number }>;
  topRecurring: ErrorEntry[];
}

export interface RemedialLesson {
  titleVi: string;
  rootCauseVi: string;
  structuralRuleVi: string;
  contrastiveTipVi: string;
}

export interface TransferDrill {
  id: string;
  promptVi: string;
  promptZh: string;
  promptPinyin?: string;
  promptZhVi?: string;
  options: string[];
  optionsMeta?: AnnotatedOption[];
  correctAnswer: string;
  answerPinyin?: string;
  answerVi?: string;
  fullSentenceZh?: string;
  fullSentencePinyin?: string;
  fullSentenceVi?: string;
  similarExample?: AnnotatedSentence;
  explanationVi: string;
}

export const ERROR_CATEGORY_LABELS_VI: Record<ErrorCategory, string> = {
  hanzi_mistake: "Nhầm chữ Hán hoặc viết sai",
  word_choice: "Chọn sai từ",
  measure_word: "Thiếu hoặc sai lượng từ",
  word_order: "Sai trật tự từ tiếng Trung",
  grammar_rule: "Nhầm quy tắc ngữ pháp",
  naturalness: "Chưa tự nhiên theo ngữ cảnh",
  register_mismatch: "Lệch văn phong nói và viết",
  punctuation: "Dấu câu tiếng Trung",
  tone_or_pinyin: "Thanh điệu hoặc Pinyin",
  reading_misinterpretation: "Hiểu nhầm ý bài đọc",
  vietnamese_calque: "Dịch từng từ theo thói quen tiếng Việt"
};

export function summarizeErrors(errors: ErrorEntry[]): ErrorSummaryReport {
  let openCount = 0;
  let practicingCount = 0;
  let resolvedCount = 0;
  const catMap = new Map<ErrorCategory, number>();
  const lvlMap = new Map<HskLevel, number>();

  for (const err of errors) {
    if (err.status === "open") openCount++;
    else if (err.status === "practicing") practicingCount++;
    else resolvedCount++;

    catMap.set(err.category, (catMap.get(err.category) ?? 0) + err.occurrences);
    lvlMap.set(err.hskLevel, (lvlMap.get(err.hskLevel) ?? 0) + 1);
  }

  const byCategory = [...catMap.entries()]
    .map(([category, count]) => ({
      category,
      count,
      labelVi: ERROR_CATEGORY_LABELS_VI[category]
    }))
    .sort((a, b) => b.count - a.count);

  const byLevel = ([1, 2, 3, 4, 5, 6] as HskLevel[])
    .map((level) => ({ level, count: lvlMap.get(level) ?? 0 }))
    .filter((x) => x.count > 0);

  const topRecurring = [...errors]
    .filter((e) => e.status !== "resolved")
    .sort((a, b) => b.occurrences - a.occurrences)
    .slice(0, 8);

  return {
    total: errors.length,
    openCount,
    practicingCount,
    resolvedCount,
    byCategory,
    byLevel,
    topRecurring
  };
}

export function buildRemedialLesson(error: ErrorEntry): RemedialLesson {
  const map: Record<ErrorCategory, RemedialLesson> = {
    measure_word: {
      titleVi: "Khắc phục lỗi lượng từ và số đếm tiếng Trung",
      rootCauseVi:
        "Tiếng Việt có thể bỏ qua loại từ trong vài câu ngắn hoặc dùng cùng một chữ hai, còn tiếng Trung bắt buộc có lượng từ giữa số từ/đại từ chỉ định và danh từ.",
      structuralRuleVi: "Số từ / 这 / 那 + Lượng từ (个, 本, 张, 件, 杯...) + Danh từ",
      contrastiveTipVi: "Dùng 两 trước lượng từ; chỉ dùng 二 trong số đếm, số thứ tự hoặc số hàng chục."
    },
    word_choice: {
      titleVi: "Phân biệt từ dùng đúng hoàn cảnh",
      rootCauseVi:
        "Nhiều cặp từ dịch sang tiếng Việt giống nhau (ví dụ 想/要, 认识/知道, 还是/或者) nhưng khác điều kiện ngữ pháp.",
      structuralRuleVi: "Kiểm tra từ loại đi kèm, câu khẳng định hay câu hỏi, và ngữ cảnh giao tiếp.",
      contrastiveTipVi: "Đọc lại nghĩa từng vế thay vì nhớ một từ tiếng Việt duy nhất."
    },
    word_order: {
      titleVi: "Chỉnh trật tự thời gian, địa điểm và định ngữ",
      rootCauseVi:
        "Tiếng Việt hay đặt nơi chốn, thời gian và bổ ngữ ra cuối câu; tiếng Trung đặt chúng trước động từ chính.",
      structuralRuleVi: "Chủ ngữ + Thời gian + Địa điểm + Trạng từ / Giới từ + Động từ + Tân ngữ",
      contrastiveTipVi: "Tất cả thành phần mô tả hay sở hữu phải đứng trước 的 và trước danh từ trung tâm."
    },
    grammar_rule: {
      titleVi: "Củng cố quy tắc cấu trúc câu",
      rootCauseVi:
        "Nhầm lẫn chức năng của trợ từ (的, 地, 得) hoặc thiếu thành phần kết quả trong câu chữ 把.",
      structuralRuleVi: "Động từ + 得 + Bổ ngữ trình độ; Tính từ/Phó từ + 地 + Động từ; Định ngữ + 的 + Danh từ.",
      contrastiveTipVi: "Xác định từ đứng ngay phía sau trợ từ là danh từ hay động từ/tính từ để chọn đúng chữ."
    },
    vietnamese_calque: {
      titleVi: "Thoát thói quen ghép từng chữ theo tiếng Việt",
      rootCauseVi:
        "Dịch nguyên cấu trúc như 'rất thích xem', 'đi nhà bạn chơi', 'không có vấn đề gì' dẫn đến lặp động từ hoặc sai vị trí từ phủ định.",
      structuralRuleVi: "Dùng cụm quán dụng tự nhiên tiếng Trung thay vì ghép thẳng nghĩa từng âm tiết.",
      contrastiveTipVi: "Đọc to cả cụm cố định theo collocation thay vì dịch từng tiếng."
    },
    hanzi_mistake: {
      titleVi: "Phân biệt mặt chữ gần giống nhau",
      rootCauseVi: "Nhầm các chữ có cùng bộ thủ hoặc chỉ khác một nét nhỏ.",
      structuralRuleVi: "Chiết tự bộ biểu nghĩa và thành phần biểu âm để phân tách rõ nghĩa gốc.",
      contrastiveTipVi: "Luyện viết đối chiếu cặp chữ hay nhầm trong ô chữ điền."
    },
    tone_or_pinyin: {
      titleVi: "Chỉnh thanh điệu và biến điệu",
      rootCauseVi: "Thanh 3 đọc chưa đủ trầm hoặc quên đổi dấu khi hai thanh 3, 一, 不 đi liền nhau.",
      structuralRuleVi: "Thanh 3 + Thanh 3 -> đọc thành 2 + 3; 不 trước thanh 4 đọc thành bú.",
      contrastiveTipVi: "Tập nối cặp hai âm tiết thành nhịp điệu thay vì đọc rời từng tiếng."
    },
    punctuation: {
      titleVi: "Chuẩn hóa dấu câu tiếng Trung",
      rootCauseVi: "Lẫn dấu chấm tròn '.' hoặc dấu phẩy ASCII thay cho dấu '。' và '、' liệt kê.",
      structuralRuleVi: "Dùng 。 để kết thúc câu, 、 để tách các danh từ/cụm ngang hàng.",
      contrastiveTipVi: "Bật bộ gõ tiếng Trung khi nhập bài viết để giữ đúng dấu câu toàn chiều rộng."
    },
    naturalness: {
      titleVi: "Diễn đạt tự nhiên theo cách người bản xứ dùng",
      rootCauseVi: "Câu đúng ngữ pháp nhưng dùng từ gượng hoặc thiếu tiểu từ ngữ khí.",
      structuralRuleVi: "Chọn collocation quen thuộc trong giao tiếp đời sống.",
      contrastiveTipVi: "So sánh trực tiếp câu mình viết với câu mẫu trong bài đọc."
    },
    register_mismatch: {
      titleVi: "Điều chỉnh văn phong nói và viết",
      rootCauseVi: "Đưa khẩu ngữ vào bài nghị luận hoặc dùng từ văn viết quá cứng trong hội thoại hằng ngày.",
      structuralRuleVi: "Xác định đối tượng nghe/đọc trước khi chọn từ (ví dụ 爸爸 trong khẩu ngữ, 父亲 trong văn bản).",
      contrastiveTipVi: "Kiểm tra nhãn khẩu ngữ hay văn viết ngay trong từ điển."
    },
    reading_misinterpretation: {
      titleVi: "Đọc kỹ câu bằng chứng trước khi chọn đáp án",
      rootCauseVi: "Suy diễn theo thói quen hoặc bỏ sót từ phủ định, từ chỉ mức độ trong đoạn văn.",
      structuralRuleVi: "Gạch chân đúng câu chứa từ khóa đối lập như 不过, 其实, 反而.",
      contrastiveTipVi: "Luôn kiểm tra lại ít nhất một câu trước và sau câu chứa đáp án."
    }
  };

  return map[error.category] ?? map.grammar_rule;
}

const TRANSFER_DRILL_BANK: Record<ErrorCategory, TransferDrill[]> = {
  measure_word: [
    {
      id: "td-mw-1",
      promptVi: "Chọn câu diễn đạt đúng 'ba cốc cà phê':",
      promptZh: "我要点___咖啡。",
      promptPinyin: "wǒ yào diǎn ___ kāfēi.",
      promptZhVi: "Tôi muốn gọi ___ cà phê.",
      options: ["三杯", "三个", "三本", "三条"],
      optionsMeta: [
        { text: "三杯", pinyin: "sān bēi", vi: "ba cốc / ly" },
        { text: "三个", pinyin: "sān gè", vi: "ba cái (lượng từ chung)", whyWrongVi: "Đồ uống trong cốc dùng 杯, không dùng 个." },
        { text: "三本", pinyin: "sān běn", vi: "ba quyển (sách)", whyWrongVi: "本 dùng cho sách vở, không dùng cho đồ uống." },
        { text: "三条", pinyin: "sān tiáo", vi: "ba dải / con / chiếc dài", whyWrongVi: "条 dùng cho vật thuôn dài như cá, quần, đường." }
      ],
      correctAnswer: "三杯",
      answerPinyin: "sān bēi",
      answerVi: "ba cốc",
      fullSentenceZh: "我要点三杯咖啡。",
      fullSentencePinyin: "wǒ yào diǎn sān bēi kāfēi.",
      fullSentenceVi: "Tôi muốn gọi ba cốc cà phê.",
      similarExample: { zh: "请给我两杯热茶。", pinyin: "qǐng gěi wǒ liǎng bēi rè chá.", vi: "Xin cho tôi hai cốc trà nóng." },
      explanationVi: "Đồ uống đựng trong cốc dùng lượng từ 杯 (bēi)."
    },
    {
      id: "td-mw-2",
      promptVi: "Chọn cách viết đúng 'hai cái vé tàu':",
      promptZh: "我买了___火车票。",
      promptPinyin: "wǒ mǎi le ___ huǒchēpiào.",
      promptZhVi: "Tôi đã mua ___ vé tàu hỏa.",
      options: ["两张", "二张", "两支", "两个"],
      optionsMeta: [
        { text: "两张", pinyin: "liǎng zhāng", vi: "hai tờ / tấm (vé)" },
        { text: "二张", pinyin: "èr zhāng", vi: "sai dùng 二 trước lượng từ", whyWrongVi: "Trước lượng từ phải dùng 两, không dùng 二." },
        { text: "两支", pinyin: "liǎng zhī", vi: "hai cây / chiếc (bút)", whyWrongVi: "支 dùng cho vật hình que như bút, không dùng cho vé." },
        { text: "两个", pinyin: "liǎng gè", vi: "hai cái (lượng từ chung)", whyWrongVi: "Vé phẳng dùng lượng từ chuyên dụng 张." }
      ],
      correctAnswer: "两张",
      answerPinyin: "liǎng zhāng",
      answerVi: "hai tấm / vé",
      fullSentenceZh: "我买了两张火车票。",
      fullSentencePinyin: "wǒ mǎi le liǎng zhāng huǒchēpiào.",
      fullSentenceVi: "Tôi đã mua hai vé tàu hỏa.",
      similarExample: { zh: "桌子上放着三张照片。", pinyin: "zhuōzi shàng fàng zhe sān zhāng zhàopiàn.", vi: "Trên bàn đặt ba tấm ảnh." },
      explanationVi: "Trước lượng từ 张 (tấm, vé phẳng) phải dùng 两 thay cho 二."
    },
    {
      id: "td-mw-3",
      promptVi: "Điền lượng từ phù hợp cho danh từ 衣服 (quần áo):",
      promptZh: "这___衣服很合适。",
      promptPinyin: "zhè ___ yīfu hěn héshì.",
      promptZhVi: "___ quần áo này rất vừa vặn.",
      options: ["件", "本", "条", "杯"],
      optionsMeta: [
        { text: "件", pinyin: "jiàn", vi: "chiếc, bộ (áo, việc)" },
        { text: "本", pinyin: "běn", vi: "quyển, cuốn", whyWrongVi: "本 dùng cho sách vở." },
        { text: "条", pinyin: "tiáo", vi: "chiếc (quần dài, váy)", whyWrongVi: "Cụm chung 衣服 và áo thân trên dùng 件." },
        { text: "杯", pinyin: "bēi", vi: "cốc, ly", whyWrongVi: "杯 dùng cho đồ uống." }
      ],
      correctAnswer: "件",
      answerPinyin: "jiàn",
      answerVi: "chiếc, bộ",
      fullSentenceZh: "这件衣服很合适。",
      fullSentencePinyin: "zhè jiàn yīfu hěn héshì.",
      fullSentenceVi: "Bộ quần áo này rất vừa vặn.",
      similarExample: { zh: "她买了一件新毛衣。", pinyin: "tā mǎi le yí jiàn xīn máoyī.", vi: "Cô ấy đã mua một chiếc áo len mới." },
      explanationVi: "Áo và quần áo nói chung đi với lượng từ 件 (jiàn)."
    }
  ],
  word_choice: [
    {
      id: "td-wc-1",
      promptVi: "Chọn từ đúng trong câu hỏi lựa chọn 'Em uống trà hay uống nước?':",
      promptZh: "你喝茶___喝水？",
      promptPinyin: "nǐ hē chá ___ hē shuǐ?",
      promptZhVi: "Em uống trà ___ uống nước?",
      options: ["还是", "或者", "因为", "虽然"],
      optionsMeta: [
        { text: "还是", pinyin: "háishi", vi: "hay là (dùng trong câu hỏi)" },
        { text: "或者", pinyin: "huòzhě", vi: "hoặc là (dùng trong câu trần thuật)", whyWrongVi: "或者 không dùng để hỏi lựa chọn trực tiếp." },
        { text: "因为", pinyin: "yīnwèi", vi: "bởi vì", whyWrongVi: "Biểu thị nguyên nhân, không phải lựa chọn." },
        { text: "虽然", pinyin: "suīrán", vi: "tuy rằng", whyWrongVi: "Biểu thị nhượng bộ, không hợp câu hỏi lựa chọn." }
      ],
      correctAnswer: "还是",
      answerPinyin: "háishi",
      answerVi: "hay là",
      fullSentenceZh: "你喝茶还是喝水？",
      fullSentencePinyin: "nǐ hē chá háishi hē shuǐ?",
      fullSentenceVi: "Em uống trà hay uống nước?",
      similarExample: { zh: "周末我们去爬山还是看电影？", pinyin: "zhōumò wǒmen qù páshān háishi kàn diànyǐng?", vi: "Cuối tuần chúng ta đi leo núi hay xem phim?" },
      explanationVi: "Trong câu hỏi lựa chọn trực tiếp dùng 还是; câu trần thuật dùng 或者."
    },
    {
      id: "td-wc-2",
      promptVi: "Chọn động từ phù hợp cho câu 'Tôi quen biết thầy Vương từ năm ngoái':",
      promptZh: "我去年就___王老师了。",
      promptPinyin: "wǒ qùnián jiù ___ Wáng lǎoshī le.",
      promptZhVi: "Tôi từ năm ngoái đã ___ thầy Vương rồi.",
      options: ["认识", "知道", "发明", "觉得"],
      optionsMeta: [
        { text: "认识", pinyin: "rènshi", vi: "quen biết (người)" },
        { text: "知道", pinyin: "zhīdao", vi: "biết (sự việc, thông tin)", whyWrongVi: "知道 đi với thông tin/sự việc, không dùng cho 'quen biết một người'." },
        { text: "发明", pinyin: "fāmíng", vi: "phát minh", whyWrongVi: "Sai hoàn toàn nghĩa." },
        { text: "觉得", pinyin: "juéde", vi: "cảm thấy", whyWrongVi: "Không khớp ngữ nghĩa quen biết." }
      ],
      correctAnswer: "认识",
      answerPinyin: "rènshi",
      answerVi: "quen biết",
      fullSentenceZh: "我去年就认识王老师了。",
      fullSentencePinyin: "wǒ qùnián jiù rènshi Wáng lǎoshī le.",
      fullSentenceVi: "Tôi từ năm ngoái đã quen biết thầy Vương rồi.",
      similarExample: { zh: "很高兴认识你！", pinyin: "hěn gāoxìng rènshi nǐ!", vi: "Rất vui được làm quen với bạn!" },
      explanationVi: "Quen biết một người cụ thể dùng 认识, không dùng 知道."
    },
    {
      id: "td-wc-3",
      promptVi: "Chọn từ đúng cho 'Hôm qua anh ấy lại đến muộn nữa':",
      promptZh: "昨天他___迟到了。",
      promptPinyin: "zuótiān tā ___ chídào le.",
      promptZhVi: "Hôm qua anh ấy ___ đến muộn rồi.",
      options: ["又", "再", "还", "刚"],
      optionsMeta: [
        { text: "又", pinyin: "yòu", vi: "lại (lặp lại ở quá khứ)" },
        { text: "再", pinyin: "zài", vi: "lại, nữa (chưa xảy ra)", whyWrongVi: "再 dùng cho hành động dự định lặp lại ở tương lai." },
        { text: "还", pinyin: "hái", vi: "vẫn còn", whyWrongVi: "Không biểu thị lặp lại sự việc đã xong hôm qua." },
        { text: "刚", pinyin: "gāng", vi: "vừa mới", whyWrongVi: "Không nhấn mạnh sự lặp lại." }
      ],
      correctAnswer: "又",
      answerPinyin: "yòu",
      answerVi: "lại nữa (đã xảy ra)",
      fullSentenceZh: "昨天他又迟到了。",
      fullSentencePinyin: "zuótiān tā yòu chídào le.",
      fullSentenceVi: "Hôm qua anh ấy lại đến muộn nữa.",
      similarExample: { zh: "今天早上又下雨了。", pinyin: "jīntiān zǎoshang yòu xiàyǔ le.", vi: "Sáng nay trời lại mưa nữa rồi." },
      explanationVi: "Sự việc đã lặp lại trong quá khứ dùng 又; dự định lặp lại ở tương lai dùng 再."
    }
  ],
  word_order: [
    {
      id: "td-wo-1",
      promptVi: "Sắp xếp thành câu đúng nghĩa 'Tối nay tôi ăn cơm ở nhà':",
      promptZh: "Chọn trật tự đúng:",
      options: [
        "我今天晚上在家吃饭。",
        "我吃饭在家今天晚上。",
        "今天晚上在家吃饭我。",
        "我在家吃饭今天晚上。"
      ],
      optionsMeta: [
        { text: "我今天晚上在家吃饭。", pinyin: "wǒ jīntiān wǎnshang zài jiā chīfàn.", vi: "Tối nay tôi ăn cơm ở nhà." },
        { text: "我吃饭在家今天晚上。", pinyin: "wǒ chīfàn zài jiā jīntiān wǎnshang.", vi: "Sai trật tự thời gian và địa điểm", whyWrongVi: "Đưa địa điểm và thời gian ra sau động từ là cách nói tiếng Việt, sai trật tự tiếng Trung." },
        { text: "今天晚上在家吃饭我。", pinyin: "jīntiān wǎnshang zài jiā chīfàn wǒ.", vi: "Sai vị trí chủ ngữ", whyWrongVi: "Chủ ngữ 我 phải đứng trước cụm động từ vị ngữ." },
        { text: "我在家吃饭今天晚上。", pinyin: "wǒ zài jiā chīfàn jīntiān wǎnshang.", vi: "Sai vị trí từ thời gian", whyWrongVi: "Thời gian 今天晚上 phải đặt trước động từ 吃饭." }
      ],
      correctAnswer: "我今天晚上在家吃饭。",
      answerPinyin: "wǒ jīntiān wǎnshang zài jiā chīfàn.",
      answerVi: "Tối nay tôi ăn cơm ở nhà.",
      fullSentenceZh: "我今天晚上在家吃饭。",
      fullSentencePinyin: "wǒ jīntiān wǎnshang zài jiā chīfàn.",
      fullSentenceVi: "Tối nay tôi ăn cơm ở nhà.",
      similarExample: { zh: "明天上午我在图书馆学习。", pinyin: "míngtiān shàngwǔ wǒ zài túshūguǎn xuéxí.", vi: "Sáng mai tôi học bài ở thư viện." },
      explanationVi: "Thời gian (今天晚上) và địa điểm (在家) đứng trước động từ (吃饭)."
    },
    {
      id: "td-wo-2",
      promptVi: "Sắp xếp cụm 'quyển sách tôi mới mua':",
      promptZh: "Chọn cụm từ đúng:",
      options: ["我新买的书", "书我新买的", "我买新的书", "的书我新买"],
      optionsMeta: [
        { text: "我新买的书", pinyin: "wǒ xīn mǎi de shū", vi: "quyển sách tôi mới mua" },
        { text: "书我新买的", pinyin: "shū wǒ xīn mǎi de", vi: "Ngược vị trí định ngữ", whyWrongVi: "Trong tiếng Trung định ngữ phải đứng trước danh từ trung tâm 书." },
        { text: "我买新的书", pinyin: "wǒ mǎi xīn de shū", vi: "Tôi mua sách mới (khác nghĩa)", whyWrongVi: "Ý cần diễn đạt là 'mới mua' (新买), trạng từ 新 đứng trước động từ 买." },
        { text: "的书我新买", pinyin: "de shū wǒ xīn mǎi", vi: "Sai vị trí trợ từ 的", whyWrongVi: "Trợ từ 的 đặt sau định ngữ, trước danh từ 书." }
      ],
      correctAnswer: "我新买的书",
      answerPinyin: "wǒ xīn mǎi de shū",
      answerVi: "quyển sách tôi mới mua",
      fullSentenceZh: "这是我新买的书。",
      fullSentencePinyin: "zhè shì wǒ xīn mǎi de shū.",
      fullSentenceVi: "Đây là quyển sách tôi mới mua.",
      similarExample: { zh: "她昨天买的杯子很漂亮。", pinyin: "tā zuótiān mǎi de bēizi hěn piàoliang.", vi: "Cái cốc cô ấy mua hôm qua rất đẹp." },
      explanationVi: "Cả cụm định ngữ 'tôi mới mua' đặt trước 的 và danh từ trung tâm 书."
    },
    {
      id: "td-wo-3",
      promptVi: "Chọn vị trí đúng cho 'cùng bạn đi thư viện':",
      promptZh: "Chọn câu tự nhiên nhất:",
      options: [
        "周末我和朋友去图书馆。",
        "周末我去图书馆和朋友。",
        "我和朋友图书馆去周末。",
        "去图书馆我和朋友周末。"
      ],
      optionsMeta: [
        { text: "周末我和朋友去图书馆。", pinyin: "zhōumò wǒ hé péngyou qù túshūguǎn.", vi: "Cuối tuần tôi cùng bạn đi thư viện." },
        { text: "周末我去图书馆和朋友。", pinyin: "zhōumò wǒ qù túshūguǎn hé péngyou.", vi: "Sai vị trí 和朋友", whyWrongVi: "Cụm giới từ cùng ai (和朋友) phải đặt trước động từ 去." },
        { text: "我和朋友图书馆去周末。", pinyin: "wǒ hé péngyou túshūguǎn qù zhōumò.", vi: "Sai vị trí tân ngữ và thời gian", whyWrongVi: "Động từ 去 đứng trước nơi chốn 图书馆, thời gian 周末 không đặt cuối câu." },
        { text: "去图书馆我和朋友周末。", pinyin: "qù túshūguǎn wǒ hé péngyou zhōumò.", vi: "Đảo ngược trật tự câu", whyWrongVi: "Chủ ngữ và thời gian cần đứng đầu câu trước vị ngữ." }
      ],
      correctAnswer: "周末我和朋友去图书馆。",
      answerPinyin: "zhōumò wǒ hé péngyou qù túshūguǎn.",
      answerVi: "Cuối tuần tôi cùng bạn đi thư viện.",
      fullSentenceZh: "周末我和朋友去图书馆。",
      fullSentencePinyin: "zhōumò wǒ hé péngyou qù túshūguǎn.",
      fullSentenceVi: "Cuối tuần tôi cùng bạn đi thư viện.",
      similarExample: { zh: "下班后我和同事一起去吃饭。", pinyin: "xiàbān hòu wǒ hé tóngshì yìqǐ qù chīfàn.", vi: "Tan làm tôi cùng đồng nghiệp đi ăn cơm." },
      explanationVi: "Cụm giới từ 和朋友 đứng trước động từ 去."
    }
  ],
  grammar_rule: [
    {
      id: "td-gr-1",
      promptVi: "Chọn trợ từ đúng cho bổ ngữ mức độ 'Cô ấy chạy rất nhanh':",
      promptZh: "她跑___很快。",
      promptPinyin: "tā pǎo ___ hěn kuài.",
      promptZhVi: "Cô ấy chạy ___ rất nhanh.",
      options: ["得", "的", "地", "了"],
      optionsMeta: [
        { text: "得", pinyin: "de", vi: "trợ từ nối động từ với bổ ngữ mức độ" },
        { text: "的", pinyin: "de", vi: "trợ từ định ngữ trước danh từ", whyWrongVi: "的 đứng trước danh từ, không nối động từ 跑 với 很快." },
        { text: "地", pinyin: "de", vi: "trợ từ trạng ngữ trước động từ", whyWrongVi: "地 đặt giữa tính từ và động từ theo sau, không đặt sau động từ." },
        { text: "了", pinyin: "le", vi: "trợ từ hoàn thành", whyWrongVi: "Không thay thế 得 trước bổ ngữ 很快." }
      ],
      correctAnswer: "得",
      answerPinyin: "de",
      answerVi: "đến mức (nối bổ ngữ trạng thái)",
      fullSentenceZh: "她跑得很快。",
      fullSentencePinyin: "tā pǎo de hěn kuài.",
      fullSentenceVi: "Cô ấy chạy rất nhanh.",
      similarExample: { zh: "他说汉语说得非常流利。", pinyin: "tā shuō Hànyǔ shuō de fēicháng liúlì.", vi: "Anh ấy nói tiếng Trung rất trôi chảy." },
      explanationVi: "Sau động từ 跑 cần trợ từ kết cấu 得 để nối với bổ ngữ trạng thái 很快."
    },
    {
      id: "td-gr-2",
      promptVi: "Hoàn thành câu chữ 把 đúng ngữ pháp:",
      promptZh: "请把手机___。",
      promptPinyin: "qǐng bǎ shǒujī ___.",
      promptZhVi: "Xin hãy ___ điện thoại.",
      options: ["收起来", "有", "看见", "喜欢"],
      optionsMeta: [
        { text: "收起来", pinyin: "shōu qǐlái", vi: "cất lên / thu gọn lại (có kết quả hướng)" },
        { text: "有", pinyin: "yǒu", vi: "có", whyWrongVi: "Động từ sở hữu 有 không dùng được trong câu chữ 把." },
        { text: "看见", pinyin: "kànjiàn", vi: "nhìn thấy", whyWrongVi: "Động từ tri giác không tác động làm thay đổi vật nên không dùng câu 把." },
        { text: "喜欢", pinyin: "xǐhuan", vi: "thích", whyWrongVi: "Động từ tâm lý không dùng trong câu chữ 把." }
      ],
      correctAnswer: "收起来",
      answerPinyin: "shōu qǐlái",
      answerVi: "cất lại, thu gọn lại",
      fullSentenceZh: "请把手机收起来。",
      fullSentencePinyin: "qǐng bǎ shǒujī shōu qǐlái.",
      fullSentenceVi: "Xin hãy cất điện thoại lại.",
      similarExample: { zh: "请把桌上的书拿过来。", pinyin: "qǐng bǎ zhuō shàng de shū ná guòlái.", vi: "Xin hãy lấy quyển sách trên bàn qua đây." },
      explanationVi: "Động từ trong câu chữ 把 phải mang kết quả hoặc hướng (收起来) chứ không dùng động từ trạng thái."
    },
    {
      id: "td-gr-3",
      promptVi: "Chọn vị trí đúng cho cụm trạng ngữ 'chăm chỉ chuẩn bị thi':",
      promptZh: "他认真___准备考试。",
      promptPinyin: "tā rènzhēn ___ zhǔnbèi kǎoshì.",
      promptZhVi: "Cậu ấy chăm chỉ ___ chuẩn bị kỳ thi.",
      options: ["地", "的", "得", "着"],
      optionsMeta: [
        { text: "地", pinyin: "de", vi: "trợ từ trạng ngữ trước động từ" },
        { text: "的", pinyin: "de", vi: "trợ từ định ngữ trước danh từ", whyWrongVi: "Sau 认真 là động từ 准备, không phải danh từ." },
        { text: "得", pinyin: "de", vi: "trợ từ sau động từ", whyWrongVi: "得 đặt sau động từ, không đặt trước động từ 准备." },
        { text: "着", pinyin: "zhe", vi: "trợ từ tiếp diễn", whyWrongVi: "Không nối trạng ngữ 认真 với 准备." }
      ],
      correctAnswer: "地",
      answerPinyin: "de",
      answerVi: "một cách (trạng ngữ)",
      fullSentenceZh: "他认真地准备考试。",
      fullSentencePinyin: "tā rènzhēn de zhǔnbèi kǎoshì.",
      fullSentenceVi: "Cậu ấy chăm chỉ chuẩn bị cho kỳ thi.",
      similarExample: { zh: "大家高兴地鼓起掌来。", pinyin: "dàjiā gāoxìng de gǔqǐ zhǎng lái.", vi: "Mọi người vui vẻ vỗ tay." },
      explanationVi: "Tính từ/trạng ngữ 认真 đứng trước động từ 准备 dùng 地."
    }
  ],
  vietnamese_calque: [
    {
      id: "td-vc-1",
      promptVi: "Diễn đạt 'Hôm nay hơi lạnh một chút' tự nhiên theo tiếng Trung:",
      promptZh: "今天___冷。",
      promptPinyin: "jīntiān ___ lěng.",
      promptZhVi: "Hôm nay ___ lạnh.",
      options: ["有点儿", "一点儿", "有些个", "有一点多"],
      optionsMeta: [
        { text: "有点儿", pinyin: "yǒudiǎnr", vi: "hơi (đứng trước tính từ)" },
        { text: "一点儿", pinyin: "yìdiǎnr", vi: "một chút (đặt sau tính từ / trước danh từ)", whyWrongVi: "一点儿 đứng sau tính từ (冷一点儿), không đặt trực tiếp trước 冷." },
        { text: "有些个", pinyin: "yǒuxiē gè", vi: "cách nói không chuẩn", whyWrongVi: "Không kết hợp trực tiếp trước tính từ lạnh." },
        { text: "有一点多", pinyin: "yǒu yìdiǎn duō", vi: "hơi nhiều", whyWrongVi: "Thừa chữ 多 làm sai nghĩa." }
      ],
      correctAnswer: "有点儿",
      answerPinyin: "yǒudiǎnr",
      answerVi: "hơi một chút",
      fullSentenceZh: "今天有点儿冷。",
      fullSentencePinyin: "jīntiān yǒudiǎnr lěng.",
      fullSentenceVi: "Hôm nay hơi lạnh một chút.",
      similarExample: { zh: "这件衣服有点儿贵。", pinyin: "zhè jiàn yīfu yǒudiǎnr guì.", vi: "Chiếc áo này hơi đắt một chút." },
      explanationVi: "Trước tính từ nêu cảm giác chưa như ý dùng 有点儿 + Tính từ; 一点儿 đứng sau tính từ hoặc trước danh từ."
    },
    {
      id: "td-vc-2",
      promptVi: "Diễn đạt 'Tôi rất thích nghe nhạc':",
      promptZh: "Chọn câu đúng:",
      options: [
        "我很喜欢听音乐。",
        "我很喜欢很多音乐。",
        "我喜欢非常听音乐。",
        "我是很喜欢听音乐的做。"
      ],
      optionsMeta: [
        { text: "我很喜欢听音乐。", pinyin: "wǒ hěn xǐhuan tīng yīnyuè.", vi: "Tôi rất thích nghe nhạc." },
        { text: "我很喜欢很多音乐。", pinyin: "wǒ hěn xǐhuan hěn duō yīnyuè.", vi: "Thừa chữ, gượng nghĩa", whyWrongVi: "Không dịch 'nghe nhạc' thành 'rất nhiều nhạc'." },
        { text: "我喜欢非常听音乐。", pinyin: "wǒ xǐhuan fēicháng tīng yīnyuè.", vi: "Sai vị trí phó từ 非常", whyWrongVi: "Phó từ mức độ 非常 phải đặt trước động từ 喜欢, không đặt sau." },
        { text: "我是很喜欢听音乐的做。", pinyin: "wǒ shì hěn xǐhuan tīng yīnyuè de zuò.", vi: "Dịch từng chữ thừa 是...的做", whyWrongVi: "Dịch từng chữ theo thói quen tiếng Việt làm câu sai ngữ pháp." }
      ],
      correctAnswer: "我很喜欢听音乐。",
      answerPinyin: "wǒ hěn xǐhuan tīng yīnyuè.",
      answerVi: "Tôi rất thích nghe nhạc.",
      fullSentenceZh: "我很喜欢听音乐。",
      fullSentencePinyin: "wǒ hěn xǐhuan tīng yīnyuè.",
      fullSentenceVi: "Tôi rất thích nghe nhạc.",
      similarExample: { zh: "她非常喜欢看中国电影。", pinyin: "tā fēicháng xǐhuan kàn Zhōngguó diànyǐng.", vi: "Cô ấy rất thích xem phim Trung Quốc." },
      explanationVi: "Phó từ chỉ mức độ 很 hoặc 非常 đứng trước động từ tâm lý 喜欢."
    },
    {
      id: "td-vc-3",
      promptVi: "Diễn đạt 'Tôi không có thời gian đi công viên':",
      promptZh: "Chọn câu tự nhiên:",
      options: [
        "我没时间去公园。",
        "我不有时间去公园。",
        "我没有的去公园时间。",
        "我不去公园有时间。"
      ],
      optionsMeta: [
        { text: "我没时间去公园。", pinyin: "wǒ méi shíjiān qù gōngyuán.", vi: "Tôi không có thời gian đi công viên." },
        { text: "我不有时间去公园。", pinyin: "wǒ bù yǒu shíjiān qù gōngyuán.", vi: "Sai phủ định 不有", whyWrongVi: "Động từ 有 luôn phủ định bằng 没 (没有), tuyệt đối không dùng 不有." },
        { text: "我没有的去公园时间。", pinyin: "wǒ méiyǒu de qù gōngyuán shíjiān.", vi: "Thừa 的 sau 没有", whyWrongVi: "Sau 没有 đi thẳng vào tân ngữ 时间." },
        { text: "我不去公园有时间。", pinyin: "wǒ bú qù gōngyuán yǒu shíjiān.", vi: "Sai trật tự Việt -> Trung", whyWrongVi: "Đảo lộn trật tự khiến câu vô nghĩa." }
      ],
      correctAnswer: "我没时间去公园。",
      answerPinyin: "wǒ méi shíjiān qù gōngyuán.",
      answerVi: "Tôi không có thời gian đi công viên.",
      fullSentenceZh: "我没时间去公园。",
      fullSentencePinyin: "wǒ méi shíjiān qù gōngyuán.",
      fullSentenceVi: "Tôi không có thời gian đi công viên.",
      similarExample: { zh: "今天我没有空去买东西。", pinyin: "jīntiān wǒ méiyǒu kòng qù mǎi dōngxi.", vi: "Hôm nay tôi không có thời gian rảnh đi mua đồ." },
      explanationVi: "Động từ 有 luôn phủ định bằng 没 (没有), không bao giờ dùng 不有."
    }
  ],
  hanzi_mistake: [
    {
      id: "td-hz-1",
      promptVi: "Chọn đúng chữ Hán nghĩa là 'thời gian' (khoảng giữa):",
      promptZh: "我们没有多少时___了。",
      promptPinyin: "wǒmen méiyǒu duōshao shí ___ le.",
      promptZhVi: "Chúng ta không còn bao nhiêu thời ___ nữa rồi.",
      options: ["间", "问", "门", "闻"],
      optionsMeta: [
        { text: "间", pinyin: "jiān", vi: "giữa, khoảng (时间 thời gian)" },
        { text: "问", pinyin: "wèn", vi: "hỏi (có bộ 口 bên trong)", whyWrongVi: "问 có bộ Khẩu 口 dùng cho 'hỏi', không ghép thành 时间." },
        { text: "门", pinyin: "mén", vi: "cửa", whyWrongVi: "Là phần khung ngoài, thiếu bộ 日 ở giữa." },
        { text: "闻", pinyin: "wén", vi: "ngửi, nghe tin (bộ 耳)", whyWrongVi: "闻 dùng cho ngửi hoặc tin tức (新闻)." }
      ],
      correctAnswer: "间",
      answerPinyin: "jiān",
      answerVi: "khoảng thời gian",
      fullSentenceZh: "我们没有多少时间了。",
      fullSentencePinyin: "wǒmen méiyǒu duōshao shíjiān le.",
      fullSentenceVi: "Chúng ta không còn bao nhiêu thời gian nữa rồi.",
      similarExample: { zh: "请给我十分钟时间。", pinyin: "qǐng gěi wǒ shí fēnzhōng shíjiān.", vi: "Xin cho tôi mười phút thời gian." },
      explanationVi: "Chữ 间 (giữa, khoảng thời gian) có bộ Nhật 日 bên trong; chữ 问 (hỏi) có bộ Khẩu 口."
    },
    {
      id: "td-hz-2",
      promptVi: "Chọn chữ Hán đúng cho động từ 'tìm kiếm':",
      promptZh: "我在___我的钥匙。",
      promptPinyin: "wǒ zài ___ wǒ de yàoshi.",
      promptZhVi: "Tôi đang ___ chìa khóa của tôi.",
      options: ["找", "我", "钱", "线"],
      optionsMeta: [
        { text: "找", pinyin: "zhǎo", vi: "tìm kiếm (bộ 扌)" },
        { text: "我", pinyin: "wǒ", vi: "tôi", whyWrongVi: "Dễ nhìn nhầm nét với 找 nhưng 我 nghĩa là 'tôi'." },
        { text: "钱", pinyin: "qián", vi: "tiền (bộ 钅)", whyWrongVi: "Bộ kim bên trái biểu thị tiền tệ." },
        { text: "线", pinyin: "xiàn", vi: "sợi dây, tuyến", whyWrongVi: "Bộ mịch 纟 biểu thị sợi/đường." }
      ],
      correctAnswer: "找",
      answerPinyin: "zhǎo",
      answerVi: "tìm, tìm kiếm",
      fullSentenceZh: "我在找我的钥匙。",
      fullSentencePinyin: "wǒ zài zhǎo wǒ de yàoshi.",
      fullSentenceVi: "Tôi đang tìm chìa khóa của mình.",
      similarExample: { zh: "你找到工作了吗？", pinyin: "nǐ zhǎodào gōngzuò le ma?", vi: "Bạn đã tìm được việc chưa?" },
      explanationVi: "找 (tìm) có bộ Tài gẩy 扌 biểu thị hành động tay; 我 (tôi) không có bộ này."
    },
    {
      id: "td-hz-3",
      promptVi: "Chọn chữ đúng cho 'uống trà':",
      promptZh: "爷爷喜欢___茶。",
      promptPinyin: "yéye xǐhuan ___ chá.",
      promptZhVi: "Ông nội thích ___ trà.",
      options: ["喝", "渴", "唱", "吃"],
      optionsMeta: [
        { text: "喝", pinyin: "hē", vi: "uống (bộ 口)" },
        { text: "渴", pinyin: "kě", vi: "khát (bộ 氵)", whyWrongVi: "渴 (khát) dùng bộ chấm thủy 氵, còn 喝 (uống) dùng bộ khẩu 口." },
        { text: "唱", pinyin: "chàng", vi: "hát", whyWrongVi: "Khác nghĩa." },
        { text: "吃", pinyin: "chī", vi: "ăn", whyWrongVi: "Trà là đồ uống, dùng 喝 chứ không dùng 吃." }
      ],
      correctAnswer: "喝",
      answerPinyin: "hē",
      answerVi: "uống",
      fullSentenceZh: "爷爷喜欢喝茶。",
      fullSentencePinyin: "yéye xǐhuan hē chá.",
      fullSentenceVi: "Ông nội thích uống trà.",
      similarExample: { zh: "我每天早晨喝一杯牛奶。", pinyin: "wǒ měitiān zǎochén hē yì bēi niúnǎi.", vi: "Mỗi sáng tôi uống một cốc sữa." },
      explanationVi: "喝 (uống) có bộ Khẩu 口; 渴 (khát) có bộ Chấm thủy 氵."
    }
  ],
  tone_or_pinyin: [
    {
      id: "td-tp-1",
      promptVi: "Chọn cách đọc biến điệu thực tế của 你好:",
      promptZh: "你好 đọc biến điệu thành:",
      promptPinyin: "nǐ hǎo (âm gốc) -> ?",
      promptZhVi: "Chữ 你好 (xin chào) khi nói liền nhau biến điệu ra sao?",
      options: ["ní hǎo", "nǐ hǎo", "nì hǎo", "nǐ hào"],
      optionsMeta: [
        { text: "ní hǎo", pinyin: "ní hǎo", vi: "xin chào (biến điệu thanh 2 + 3)" },
        { text: "nǐ hǎo", pinyin: "nǐ hǎo", vi: "âm ghi nguyên gốc", whyWrongVi: "Khi phát âm liền, chữ đầu phải chuyển từ thanh 3 lên thanh 2." },
        { text: "nì hǎo", pinyin: "nì hǎo", vi: "sai thanh 4", whyWrongVi: "Không chuyển thanh 3 thành thanh 4." },
        { text: "nǐ hào", pinyin: "nǐ hào", vi: "sai âm thứ hai", whyWrongVi: "Hǎo giữ nguyên thanh 3, không đổi sang thanh 4." }
      ],
      correctAnswer: "ní hǎo",
      answerPinyin: "ní hǎo",
      answerVi: "xin chào (biến điệu khi nói)",
      fullSentenceZh: "你好，很高兴见到你！",
      fullSentencePinyin: "ní hǎo, hěn gāoxìng jiàndào nǐ!",
      fullSentenceVi: "Xin chào, rất vui được gặp bạn!",
      similarExample: { zh: "我很好，谢谢！", pinyin: "wǒ hěn hǎo (nghe thành: wó hén hǎo), xièxie!", vi: "Tôi rất khỏe, cảm ơn!" },
      explanationVi: "Hai thanh 3 đi liền nhau, âm tiết đầu biến sang thanh 2 (nǐ -> ní)."
    },
    {
      id: "td-tp-2",
      promptVi: "Chọn cách đọc đúng của 不是:",
      promptZh: "不是 đọc là:",
      promptPinyin: "bú shì",
      promptZhVi: "Không phải",
      options: ["bú shì", "bù shì", "bǔ shì", "bū shì"],
      optionsMeta: [
        { text: "bú shì", pinyin: "bú shì", vi: "không phải (bù đổi thành bú trước thanh 4)" },
        { text: "bù shì", pinyin: "bù shì", vi: "âm gốc trước khi biến điệu", whyWrongVi: "Trước thanh 4 (shì), chữ 不 phải biến điệu sang thanh 2 (bú)." }
      ],
      correctAnswer: "bú shì",
      answerPinyin: "bú shì",
      answerVi: "không phải",
      fullSentenceZh: "这不是我的手机。",
      fullSentencePinyin: "zhè bú shì wǒ de shǒujī.",
      fullSentenceVi: "Đây không phải điện thoại của tôi.",
      similarExample: { zh: "不用谢。", pinyin: "bú yòng xiè.", vi: "Không cần cảm ơn." },
      explanationVi: "不 đứng trước âm tiết thanh 4 (shì) đổi sang thanh 2 (bú)."
    },
    {
      id: "td-tp-3",
      promptVi: "Chọn cách đọc đúng của 一起:",
      promptZh: "一起 đọc là:",
      promptPinyin: "yì qǐ",
      promptZhVi: "Cùng nhau",
      options: ["yì qǐ", "yī qǐ", "yí qǐ", "yǐ qǐ"],
      optionsMeta: [
        { text: "yì qǐ", pinyin: "yì qǐ", vi: "cùng nhau (一 đổi sang thanh 4 trước thanh 3)" },
        { text: "yī qǐ", pinyin: "yī qǐ", vi: "âm gốc thanh 1", whyWrongVi: "Trước thanh 1, 2, 3, chữ 一 biến sang thanh 4 (yì)." }
      ],
      correctAnswer: "yì qǐ",
      answerPinyin: "yì qǐ",
      answerVi: "cùng nhau",
      fullSentenceZh: "我们一起去吃午饭吧。",
      fullSentencePinyin: "wǒmen yìqǐ qù chī wǔfàn ba.",
      fullSentenceVi: "Chúng ta cùng nhau đi ăn trưa nhé.",
      similarExample: { zh: "一杯热茶。", pinyin: "yì bēi rè chá.", vi: "Một cốc trà nóng." },
      explanationVi: "一 trước âm tiết thanh 1, 2, 3 đọc thành thanh 4 (yì)."
    }
  ],
  punctuation: [
    {
      id: "td-pc-1",
      promptVi: "Chọn câu dùng đúng dấu liệt kê và kết câu tiếng Trung:",
      promptZh: "Chọn câu chuẩn dấu câu:",
      options: [
        "桌子上放着笔记本、词典和钢笔。",
        "桌子上放着笔记本, 词典和钢笔.",
        "桌子上放着笔记本。词典和钢笔,",
        "桌子上放着笔记本;词典和钢笔!"
      ],
      correctAnswer: "桌子上放着笔记本、词典和钢笔。",
      answerPinyin: "zhuōzi shàng fàng zhe bǐjìběn, cídiǎn hé gāngbǐ.",
      answerVi: "Trên bàn đặt sổ tay, từ điển và bút máy.",
      fullSentenceZh: "桌子上放着笔记本、词典和钢笔。",
      fullSentencePinyin: "zhuōzi shàng fàng zhe bǐjìběn, cídiǎn hé gāngbǐ.",
      fullSentenceVi: "Trên bàn đặt sổ tay, từ điển và bút máy.",
      similarExample: { zh: "她买了苹果、香蕉和西瓜。", pinyin: "tā mǎi le píngguǒ, xiāngjiāo hé xīguā.", vi: "Cô ấy đã mua táo, chuối và dưa hấu." },
      explanationVi: "Liệt kê các danh từ ngang hàng dùng dấu 顿号 (、), kết câu dùng dấu 。."
    },
    {
      id: "td-pc-2",
      promptVi: "Chọn dấu ngoặc tên sách báo trong tiếng Trung:",
      promptZh: "《HSK标准教程》",
      promptPinyin: "《HSK biāozhǔn jiàochéng》",
      promptZhVi: "Giáo trình chuẩn HSK",
      options: ["《HSK标准教程》", "\"HSK标准教程\"", "'HSK标准教程'", "(HSK标准教程)"],
      correctAnswer: "《HSK标准教程》",
      answerPinyin: "《HSK biāozhǔn jiàochéng》",
      answerVi: "Giáo trình chuẩn HSK",
      fullSentenceZh: "我正在学习《HSK标准教程》。",
      fullSentencePinyin: "wǒ zhèngzài xuéxí 《HSK biāozhǔn jiàochéng》.",
      fullSentenceVi: "Tôi đang học cuốn 《Giáo trình chuẩn HSK》.",
      similarExample: { zh: "我喜欢读《小王子》。", pinyin: "wǒ xǐhuan dú 《Xiǎo Wángzǐ》.", vi: "Tôi thích đọc cuốn Hoàng tử bé." },
      explanationVi: "Tên sách, bài báo tiếng Trung đặt trong dấu 《...》."
    },
    {
      id: "td-pc-3",
      promptVi: "Chọn câu hỏi kết thúc đúng dấu câu toàn chiều rộng:",
      promptZh: "Chọn câu chuẩn:",
      options: ["请问图书馆在哪里？", "请问图书馆在哪里?", "请问图书馆在哪里.", "请问图书馆在哪里、"],
      correctAnswer: "请问图书馆在哪里？",
      answerPinyin: "qǐngwèn túshūguǎn zài nǎlǐ?",
      answerVi: "Xin hỏi thư viện ở đâu vậy?",
      fullSentenceZh: "请问图书馆在哪里？",
      fullSentencePinyin: "qǐngwèn túshūguǎn zài nǎlǐ?",
      fullSentenceVi: "Xin hỏi thư viện ở đâu vậy?",
      similarExample: { zh: "今天晚上你有时间吗？", pinyin: "jīntiān wǎnshang nǐ yǒu shíjiān ma?", vi: "Tối nay bạn có rảnh không?" },
      explanationVi: "Dùng dấu chấm hỏi toàn chiều rộng ？ đi liền sau chữ cuối."
    }
  ],
  naturalness: [
    {
      id: "td-nt-1",
      promptVi: "Cách nhờ ai đó giúp một việc tự nhiên nhất:",
      promptZh: "Chọn câu tự nhiên:",
      options: [
        "麻烦你帮我查一下这个词。",
        "我命令你给我找一下这个词。",
        "你做帮助我查找这个词。",
        "请给我一下查这个词的做。"
      ],
      correctAnswer: "麻烦你帮我查一下这个词。",
      answerPinyin: "máfan nǐ bāng wǒ chá yíxià zhège cí.",
      answerVi: "Phiền bạn tra giúp tôi từ này một chút.",
      fullSentenceZh: "麻烦你帮我查一下这个词。",
      fullSentencePinyin: "máfan nǐ bāng wǒ chá yíxià zhège cí.",
      fullSentenceVi: "Phiền bạn tra giúp tôi từ này một chút.",
      similarExample: { zh: "请问，能帮我看看这句话对不对吗？", pinyin: "qǐngwèn, néng bāng wǒ kànkan zhè jù huà duì bú duì ma?", vi: "Xin hỏi, có thể xem giúp tôi câu này đúng chưa ạ?" },
      explanationVi: "Mở đầu bằng 麻烦你 và dùng 查一下 giúp lời nhờ nhẹ nhàng, lịch sự."
    },
    {
      id: "td-nt-2",
      promptVi: "Khi đồng ý gợi ý của bạn, câu tự nhiên là:",
      promptZh: "Chọn phản hồi tự nhiên:",
      options: ["好啊，就这么定了！", "可以是的同意。", "我答应了这个想法是。", "是好的决定做。"],
      correctAnswer: "好啊，就这么定了！",
      answerPinyin: "hǎo a, jiù zhème dìng le!",
      answerVi: "Được đấy, cứ quyết định vậy nhé!",
      fullSentenceZh: "好啊，就这么定了！",
      fullSentencePinyin: "hǎo a, jiù zhème dìng le!",
      fullSentenceVi: "Được đấy, cứ quyết định vậy nhé!",
      similarExample: { zh: "没问题，周六上午见。", pinyin: "méi wèntí, Zhōuliù shàngwǔ jiàn.", vi: "Không vấn đề gì, hẹn gặp sáng thứ Bảy." },
      explanationVi: "Cụm 就这么定了 (quyết định vậy đi) rất phổ biến trong hội thoại."
    },
    {
      id: "td-nt-3",
      promptVi: "Diễn đạt 'Dạo này công việc khá bận':",
      promptZh: "Chọn câu tự nhiên:",
      options: [
        "最近工作挺忙的。",
        "最近工作是很多忙。",
        "工作在最近有忙的。",
        "最近我工作做忙很大。"
      ],
      correctAnswer: "最近工作挺忙的。",
      answerPinyin: "zuìjìn gōngzuò tǐng máng de.",
      answerVi: "Dạo này công việc khá bận.",
      fullSentenceZh: "最近工作挺忙的。",
      fullSentencePinyin: "zuìjìn gōngzuò tǐng máng de.",
      fullSentenceVi: "Dạo này công việc khá bận.",
      similarExample: { zh: "这家饭馆的菜挺好吃的。", pinyin: "zhè jiā fànguǎn de cài tǐng hǎochī de.", vi: "Món ăn ở quán này khá ngon." },
      explanationVi: "Cụm 挺 + Tính từ + 的 diễn đạt mức độ khá tự nhiên trong khẩu ngữ."
    }
  ],
  register_mismatch: [
    {
      id: "td-rm-1",
      promptVi: "Chọn từ trang trọng phù hợp bài viết nghị luận về 'vấn đề môi trường':",
      promptZh: "___保护需要全社会的共同努力。",
      promptPinyin: "___ bǎohù xūyào quán shèhuì de gòngtóng nǔlì.",
      promptZhVi: "Bảo vệ ___ cần nỗ lực chung của toàn xã hội.",
      options: ["环境", "外面的空气", "周围地方", "好看的大地"],
      correctAnswer: "环境",
      answerPinyin: "huánjìng",
      answerVi: "môi trường",
      fullSentenceZh: "环境保护需要全社会的共同努力。",
      fullSentencePinyin: "huánjìng bǎohù xūyào quán shèhuì de gòngtóng nǔlì.",
      fullSentenceVi: "Bảo vệ môi trường cần nỗ lực chung của toàn xã hội.",
      similarExample: { zh: "我们应该注意节约资源。", pinyin: "wǒmen yīnggāi zhùyì jiéyuē zīyuán.", vi: "Chúng ta nên chú ý tiết kiệm tài nguyên." },
      explanationVi: "Văn bản nghị luận dùng thuật ngữ chính xác 环境保护."
    },
    {
      id: "td-rm-2",
      promptVi: "Chọn câu giao tiếp thân mật khi hỏi bạn cùng phòng ăn cơm chưa:",
      promptZh: "Chọn câu khẩu ngữ phù hợp:",
      options: ["你吃晚饭了吗？", "请问阁下是否已经用膳？", "关于晚餐之事如何？", "你完成进食晚饭否？"],
      correctAnswer: "你吃晚饭了吗？",
      answerPinyin: "nǐ chī wǎnfàn le ma?",
      answerVi: "Cậu ăn cơm tối chưa?",
      fullSentenceZh: "你吃晚饭了吗？",
      fullSentencePinyin: "nǐ chī wǎnfàn le ma?",
      fullSentenceVi: "Cậu ăn cơm tối chưa?",
      similarExample: { zh: "你吃过早饭了吗？", pinyin: "nǐ chī guo zǎofàn le ma?", vi: "Cậu ăn sáng chưa?" },
      explanationVi: "Hội thoại hằng ngày dùng câu ngắn tự nhiên thay vì từ ngữ cổ hoặc quá cứng."
    },
    {
      id: "td-rm-3",
      promptVi: "Trong email gửi giáo viên xin nghỉ phép, cách mở đầu đúng là:",
      promptZh: "Chọn câu mở đầu thư phù hợp:",
      options: [
        "王老师，您好！因为身体不太舒服，我想请一天假。",
        "喂，老师，今天我不去上课啊。",
        "老师好，请假一下，就这样。",
        "本人特此通知不来上课。"
      ],
      correctAnswer: "王老师，您好！因为身体不太舒服，我想请一天假。",
      answerPinyin: "Wáng lǎoshī, nínhǎo! Yīnwèi shēntǐ bú tài shūfu, wǒ xiǎng qǐng yì tiān jià.",
      answerVi: "Thưa thầy Vương, vì trong người không khỏe lắm nên em xin phép nghỉ một ngày ạ.",
      fullSentenceZh: "王老师，您好！因为身体不太舒服，我想请一天假。",
      fullSentencePinyin: "Wáng lǎoshī, nínhǎo! Yīnwèi shēntǐ bú tài shūfu, wǒ xiǎng qǐng yì tiān jià.",
      fullSentenceVi: "Thưa thầy Vương, vì trong người không khỏe lắm nên em xin phép nghỉ một ngày ạ.",
      similarExample: { zh: "李老师，我有事想请半天假，希望您能批准。", pinyin: "Lǐ lǎoshī, wǒ yǒushì xiǎng qǐng bàntiān jià, xīwàng nín néng pīzhǔn.", vi: "Thưa cô Lý, em có việc muốn xin nghỉ nửa ngày, mong cô duyệt giúp." },
      explanationVi: "Thư gửi giáo viên cần xưng hô tôn trọng và nêu rõ lý do trước khi đề nghị."
    }
  ],
  reading_misinterpretation: [
    {
      id: "td-ri-1",
      promptVi: "Đọc câu sau và chọn ý đúng:",
      promptZh: "他虽然很累，但是坚持把作业写完了。",
      promptPinyin: "tā suīrán hěn lèi, dànshì jiānchí bǎ zuòyè xiěwán le.",
      promptZhVi: "Tuy rất mệt nhưng cậu ấy vẫn kiên trì làm xong bài tập.",
      options: [
        "Dù mệt nhưng anh ấy vẫn làm xong bài tập.",
        "Vì mệt nên anh ấy đi ngủ, chưa làm bài tập.",
        "Bài tập quá dễ nên anh ấy không thấy mệt.",
        "Anh ấy nhờ bạn viết hộ bài tập."
      ],
      correctAnswer: "Dù mệt nhưng anh ấy vẫn làm xong bài tập.",
      answerVi: "Dù mệt nhưng anh ấy vẫn làm xong bài tập.",
      fullSentenceZh: "他虽然很累，但是坚持把作业写完了。",
      fullSentencePinyin: "tā suīrán hěn lèi, dànshì jiānchí bǎ zuòyè xiěwán le.",
      fullSentenceVi: "Tuy rất mệt nhưng cậu ấy vẫn kiên trì làm xong bài tập.",
      similarExample: { zh: "今天虽然下雨，但是我们还是去上课。", pinyin: "jīntiān suīrán xiàyǔ, dànshì wǒmen háishi qù shàngkè.", vi: "Hôm nay tuy trời mưa nhưng chúng tôi vẫn đi học." },
      explanationVi: "Liên từ 虽然...但是... nhấn mạnh vế sau (坚持把作业写完了)."
    },
    {
      id: "td-ri-2",
      promptVi: "Đọc câu sau và chọn giờ họp mới:",
      promptZh: "会议本来九点开始，后来改到十点半了。",
      promptPinyin: "huìyì běnlái jiǔ diǎn kāishǐ, hòulái gǎi dào shí diǎn bàn le.",
      promptZhVi: "Cuộc họp vốn dĩ bắt đầu lúc 9 giờ, sau đó đổi sang 10 giờ rưỡi rồi.",
      options: ["10 giờ 30 phút", "9 giờ đúng", "8 giờ 30 phút", "Bị hủy bỏ"],
      correctAnswer: "10 giờ 30 phút",
      answerVi: "10 giờ 30 phút",
      fullSentenceZh: "会议本来九点开始，后来改到十点半了。",
      fullSentencePinyin: "huìyì běnlái jiǔ diǎn kāishǐ, hòulái gǎi dào shí diǎn bàn le.",
      fullSentenceVi: "Cuộc họp vốn dĩ bắt đầu lúc 9 giờ, sau đó đổi sang 10 giờ rưỡi rồi.",
      similarExample: { zh: "她本来想学画画，后来决定学汉语。", pinyin: "tā běnlái xiǎng xué huàhuà, hòulái juédìng xué Hànyǔ.", vi: "Cô ấy vốn định học vẽ, sau đó quyết định học tiếng Trung." },
      explanationVi: "Cần chú ý động từ chuyển đổi 后来改到 (sau đó đổi sang) chứ không phải 本来 (vốn dĩ)."
    },
    {
      id: "td-ri-3",
      promptVi: "Đọc câu sau và xác định tình huống thực tế:",
      promptZh: "我差点儿忘了带护照。",
      promptPinyin: "wǒ chàdiǎnr wàng le dài hùzhào.",
      promptZhVi: "Tôi suýt chút nữa thì quên mang hộ chiếu.",
      options: [
        "Chưa quên, suýt nữa thì quên nhưng cuối cùng có mang theo.",
        "Đã quên ở nhà rồi và không thể lên máy bay.",
        "Không cần mang hộ chiếu khi đi máy bay.",
        "Nhờ bạn giữ hộ chiếu từ hôm qua."
      ],
      correctAnswer: "Chưa quên, suýt nữa thì quên nhưng cuối cùng có mang theo.",
      answerVi: "Chưa quên, suýt nữa thì quên nhưng cuối cùng có mang theo.",
      fullSentenceZh: "我差点儿忘了带护照。",
      fullSentencePinyin: "wǒ chàdiǎnr wàng le dài hùzhào.",
      fullSentenceVi: "Tôi suýt chút nữa thì quên mang hộ chiếu.",
      similarExample: { zh: "幸好闹钟响了，我差点儿迟到。", pinyin: "xìnghǎo nàozhōng xiǎng le, wǒ chàdiǎnr chídào.", vi: "May mà đồng hồ báo thức reo, tôi suýt nữa đến muộn." },
      explanationVi: "Với việc không mong muốn (quên hộ chiếu), 差点儿 + Động từ nghĩa là suýt bị nhưng thực tế chưa xảy ra."
    }
  ]
};

/**
 * Sinh tối thiểu 3 bài tập chuyển hóa hoàn toàn mới (không lặp lại nguyên văn câu cũ
 * để tránh việc người học nhớ vẹt đáp án).
 */
export function generateTransferDrills(error: ErrorEntry, vocabPool: VocabEntry[] = []): TransferDrill[] {
  const bank = TRANSFER_DRILL_BANK[error.category] ?? TRANSFER_DRILL_BANK.grammar_rule;
  const normalizedOrig = error.originalInput.trim();
  const normalizedCorr = error.correctedAnswer.trim();

  const filtered = bank.filter(
    (d) =>
      d.promptZh.trim() !== normalizedOrig &&
      d.correctAnswer.trim() !== normalizedOrig &&
      d.correctAnswer.trim() !== normalizedCorr
  );

  // Nếu từ vựng trong ngân hàng trùng câu gốc, bổ sung biến thể từ vocabPool
  const out = [...filtered];
  if (out.length < 3 && vocabPool.length > 0) {
    const sample = vocabPool.find(
      (v) =>
        v.hskLevel <= error.hskLevel &&
        v.simplified !== normalizedCorr &&
        Boolean(v.basicExample ?? v.senses[0]?.examples?.[0])
    );
    const ex = sample?.basicExample ?? sample?.senses[0]?.examples?.[0];
    if (sample && ex) {
      out.push({
        id: `td-dyn-${error.id}`,
        promptVi: `Chọn nghĩa phù hợp với từ "${sample.simplified}" ở trình độ HSK ${sample.hskLevel}:`,
        promptZh: ex.zh,
        promptPinyin: ex.pinyin,
        promptZhVi: ex.vi,
        options: [sample.viMeaning, "không liên quan", "câu cảm thán", "động từ bị động"],
        correctAnswer: sample.viMeaning,
        answerPinyin: sample.pinyinDisplay,
        answerVi: sample.viMeaning,
        fullSentenceZh: ex.zh,
        fullSentencePinyin: ex.pinyin,
        fullSentenceVi: ex.vi,
        similarExample: { zh: ex.zh, pinyin: ex.pinyin, vi: ex.vi },
        explanationVi: `${sample.simplified} (${sample.pinyinDisplay}): ${sample.viMeaning}. Ví dụ: ${ex.zh} (${ex.vi})`
      });
    }
  }

  return out.slice(0, 3);
}

export function applyRemediationOutcome(
  error: ErrorEntry,
  passedAllDrills: boolean,
  now: Date = new Date()
): ErrorEntry {
  if (!passedAllDrills) {
    const nextDue = new Date(now.getTime() + 12 * 3600_000).toISOString();
    return {
      ...error,
      status: "practicing",
      occurrences: error.occurrences + 1,
      nextReviewAt: nextDue
    };
  }

  if (error.status === "open") {
    // Vượt qua bài luyện lần 1 -> chuyển sang trạng thái đang củng cố, chưa đóng hoàn toàn
    return {
      ...error,
      status: "practicing",
      nextReviewAt: new Date(now.getTime() + 2 * 86_400_000).toISOString()
    };
  }

  // Vượt qua tiếp khi đang "practicing" -> đóng lỗi (resolved)
  return {
    ...error,
    status: "resolved",
    nextReviewAt: new Date(now.getTime() + 14 * 86_400_000).toISOString()
  };
}
