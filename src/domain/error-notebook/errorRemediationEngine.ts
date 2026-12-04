import type { ErrorCategory, ErrorEntry, HskLevel, VocabEntry } from "@domain/schemas";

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
  options: string[];
  correctAnswer: string;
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
      options: ["三杯", "三个", "三本", "三条"],
      correctAnswer: "三杯",
      explanationVi: "Đồ uống đựng trong cốc dùng lượng từ 杯 (bēi)."
    },
    {
      id: "td-mw-2",
      promptVi: "Chọn cách viết đúng 'hai cái vé tàu':",
      promptZh: "我买了___火车票。",
      options: ["两张", "二张", "两支", "两个"],
      correctAnswer: "两张",
      explanationVi: "Trước lượng từ 张 (tấm, vé phẳng) phải dùng 两 thay cho 二."
    },
    {
      id: "td-mw-3",
      promptVi: "Điền lượng từ phù hợp cho danh từ 衣服 (quần áo):",
      promptZh: "这___衣服很合适。",
      options: ["件", "本", "条", "杯"],
      correctAnswer: "件",
      explanationVi: "Áo và phần thân trên thường đi với lượng từ 件 (jiàn)."
    }
  ],
  word_choice: [
    {
      id: "td-wc-1",
      promptVi: "Chọn từ đúng trong câu hỏi lựa chọn 'Em uống trà hay uống nước?':",
      promptZh: "你喝茶___喝水？",
      options: ["还是", "或者", "因为", "虽然"],
      correctAnswer: "还是",
      explanationVi: "Trong câu hỏi lựa chọn trực tiếp dùng 还是; câu trần thuật dùng 或者."
    },
    {
      id: "td-wc-2",
      promptVi: "Chọn động từ phù hợp cho câu 'Tôi quen biết thầy Vương từ năm ngoái':",
      promptZh: "我去年就___王老师了。",
      options: ["认识", "知道", "发明", "觉得"],
      correctAnswer: "认识",
      explanationVi: "Quen biết một người cụ thể dùng 认识, không dùng 知道."
    },
    {
      id: "td-wc-3",
      promptVi: "Chọn từ đúng cho 'Hôm qua anh ấy lại đến muộn nữa':",
      promptZh: "昨天他___迟到了。",
      options: ["又", "再", "还", "刚"],
      correctAnswer: "又",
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
      correctAnswer: "我今天晚上在家吃饭。",
      explanationVi: "Thời gian (今天晚上) và địa điểm (在家) đứng trước động từ (吃饭)."
    },
    {
      id: "td-wo-2",
      promptVi: "Sắp xếp cụm 'quyển sách tôi mới mua':",
      promptZh: "Chọn cụm từ đúng:",
      options: [
        "我新买的书",
        "书我新买的",
        "我买新的书",
        "的书我新买"
      ],
      correctAnswer: "我新买的书",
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
      correctAnswer: "周末我和朋友去图书馆。",
      explanationVi: "Cụm giới từ 和朋友 đứng trước động từ 去."
    }
  ],
  grammar_rule: [
    {
      id: "td-gr-1",
      promptVi: "Chọn trợ từ đúng cho bổ ngữ mức độ 'Cô ấy chạy rất nhanh':",
      promptZh: "她跑___很快。",
      options: ["得", "的", "地", "了"],
      correctAnswer: "得",
      explanationVi: "Sau động từ 跑 cần trợ từ kết cấu 得 để nối với bổ ngữ trạng thái 很快."
    },
    {
      id: "td-gr-2",
      promptVi: "Hoàn thành câu chữ 把 đúng ngữ pháp:",
      promptZh: "请把手机___。",
      options: ["收起来", "有", "看见", "喜欢"],
      correctAnswer: "收起来",
      explanationVi: "Động từ trong câu chữ 把 phải mang kết quả hoặc hướng (收起来) chứ không dùng động từ trạng thái."
    },
    {
      id: "td-gr-3",
      promptVi: "Chọn vị trí đúng cho cụm trạng ngữ 'chăm chỉ học tập':",
      promptZh: "他认真___准备考试。",
      options: ["地", "的", "得", "着"],
      correctAnswer: "地",
      explanationVi: "Tính từ/trạng ngữ 认真 đứng trước động từ 准备 dùng 地."
    }
  ],
  vietnamese_calque: [
    {
      id: "td-vc-1",
      promptVi: "Diễn đạt 'Hôm nay hơi lạnh một chút' tự nhiên theo tiếng Trung:",
      promptZh: "今天___冷。",
      options: ["有点儿", "一点儿", "有些个", "有一点多"],
      correctAnswer: "有点儿",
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
      correctAnswer: "我很喜欢听音乐。",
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
      correctAnswer: "我没时间去公园。",
      explanationVi: "Động từ 有 luôn phủ định bằng 没 (没有), không bao giờ dùng 不有."
    }
  ],
  hanzi_mistake: [
    {
      id: "td-hz-1",
      promptVi: "Chọn đúng chữ Hán nghĩa là 'thời gian' (nhật ký / khoảng giữa):",
      promptZh: "我们没有多少时___了。",
      options: ["间", "问", "门", "闻"],
      correctAnswer: "间",
      explanationVi: "Chữ 间 (giữa, khoảng thời gian) có bộ Nhật 日 bên trong; chữ 问 (hỏi) có bộ Khẩu 口."
    },
    {
      id: "td-hz-2",
      promptVi: "Chọn chữ Hán đúng cho động từ 'tìm kiếm':",
      promptZh: "我在___我的钥匙。",
      options: ["找", "我", "钱", "线"],
      correctAnswer: "找",
      explanationVi: "找 (tìm) có bộ Tài gẩy 扌 biểu thị hành động tay; 我 (tôi) không có bộ này."
    },
    {
      id: "td-hz-3",
      promptVi: "Chọn chữ đúng cho 'uống trà':",
      promptZh: "爷爷喜欢___茶。",
      options: ["喝", "渴", "唱", "吃"],
      correctAnswer: "喝",
      explanationVi: "喝 (uống) có bộ Khẩu 口; 渴 (khát) có bộ Chấm thủy 氵."
    }
  ],
  tone_or_pinyin: [
    {
      id: "td-tp-1",
      promptVi: "Chọn cách đọc biến điệu thực tế của 你好:",
      promptZh: "你好 đọc biến điệu thành:",
      options: ["ní hǎo", "nǐ hǎo", "nì hǎo", "nǐ hào"],
      correctAnswer: "ní hǎo",
      explanationVi: "Hai thanh 3 đi liền nhau, âm tiết đầu biến sang thanh 2 (nǐ -> ní)."
    },
    {
      id: "td-tp-2",
      promptVi: "Chọn cách đọc đúng của 不是:",
      promptZh: "不是 đọc là:",
      options: ["bú shì", "bù shì", "bǔ shì", "bū shì"],
      correctAnswer: "bú shì",
      explanationVi: "不 đứng trước âm tiết thanh 4 (shì) đổi sang thanh 2 (bú)."
    },
    {
      id: "td-tp-3",
      promptVi: "Chọn cách đọc đúng của 一起:",
      promptZh: "一起 đọc là:",
      options: ["yì qǐ", "yī qǐ", "yí qǐ", "yǐ qǐ"],
      correctAnswer: "yì qǐ",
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
      explanationVi: "Liệt kê các danh từ ngang hàng dùng dấu 顿号 (、), kết câu dùng dấu 。."
    },
    {
      id: "td-pc-2",
      promptVi: "Chọn dấu ngoặc tên sách báo trong tiếng Trung:",
      promptZh: "Tôi đang đọc cuốn HSK 3:",
      options: ["《HSK标准教程》", "\"HSK标准教程\"", "'HSK标准教程'", "(HSK标准教程)"],
      correctAnswer: "《HSK标准教程》",
      explanationVi: "Tên sách, bài báo tiếng Trung đặt trong dấu 《...》."
    },
    {
      id: "td-pc-3",
      promptVi: "Chọn câu hỏi kết thúc đúng dấu câu toàn chiều rộng:",
      promptZh: "Chọn câu chuẩn:",
      options: ["请问图书馆在哪里？", "请问图书馆在哪里?", "请问图书馆在哪里.", "请问图书馆在哪里、"],
      correctAnswer: "请问图书馆在哪里？",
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
      explanationVi: "Mở đầu bằng 麻烦你 và dùng 查一下 giúp lời nhờ nhẹ nhàng, lịch sự."
    },
    {
      id: "td-nt-2",
      promptVi: "Khi đồng ý gợi ý của bạn, câu tự nhiên là:",
      promptZh: "Chọn phản hồi tự nhiên:",
      options: ["好啊，就这么定了！", "可以是的同意。", "我答应了这个想法是。", "是好的决定做。"],
      correctAnswer: "好啊，就这么定了！",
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
      explanationVi: "Cụm 挺 + Tính từ + 的 diễn đạt mức độ khá tự nhiên trong khẩu ngữ."
    }
  ],
  register_mismatch: [
    {
      id: "td-rm-1",
      promptVi: "Chọn từ trang trọng phù hợp bài viết nghị luận về 'vấn đề môi trường':",
      promptZh: "___保护需要全社会的共同努力。",
      options: ["环境", "外面的空气", "周围地方", "好看的大地"],
      correctAnswer: "环境",
      explanationVi: "Văn bản nghị luận dùng thuật ngữ chính xác 环境保护."
    },
    {
      id: "td-rm-2",
      promptVi: "Chọn câu giao tiếp thân mật khi hỏi bạn cùng phòng ăn cơm chưa:",
      promptZh: "Chọn câu khẩu ngữ phù hợp:",
      options: ["你吃晚饭了吗？", "请问阁下是否已经用膳？", "关于晚餐之事如何？", "你完成进食晚饭否？"],
      correctAnswer: "你吃晚饭了吗？",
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
      explanationVi: "Thư gửi giáo viên cần xưng hô tôn trọng và nêu rõ lý do trước khi đề nghị."
    }
  ],
  reading_misinterpretation: [
    {
      id: "td-ri-1",
      promptVi: "Đọc câu '他虽然很累，但是坚持把作业写完了。' và chọn ý đúng:",
      promptZh: "Anh ấy đã làm gì?",
      options: [
        "Dù mệt nhưng anh ấy vẫn làm xong bài tập.",
        "Vì mệt nên anh ấy đi ngủ, chưa làm bài tập.",
        "Bài tập quá dễ nên anh ấy không thấy mệt.",
        "Anh ấy nhờ bạn viết hộ bài tập."
      ],
      correctAnswer: "Dù mệt nhưng anh ấy vẫn làm xong bài tập.",
      explanationVi: "Liên từ 虽然...但是... nhấn mạnh vế sau (坚持把作业写完了)."
    },
    {
      id: "td-ri-2",
      promptVi: "Đọc câu '会议本来九点开始，后来改到十点半了。' và chọn giờ họp mới:",
      promptZh: "Cuộc họp diễn ra lúc mấy giờ?",
      options: ["10 giờ 30 phút", "9 giờ đúng", "8 giờ 30 phút", "Bị hủy bỏ"],
      correctAnswer: "10 giờ 30 phút",
      explanationVi: "Cần chú ý động từ chuyển đổi 后来改到 (sau đó đổi sang) chứ không phải 本来 (vốn dĩ)."
    },
    {
      id: "td-ri-3",
      promptVi: "Đọc câu '我差点儿忘了带护照。' và xác định tình huống thực tế:",
      promptZh: "Người nói đã quên hộ chiếu chưa?",
      options: [
        "Chưa quên, suýt nữa thì quên nhưng cuối cùng có mang theo.",
        "Đã quên ở nhà rồi và không thể lên máy bay.",
        "Không cần mang hộ chiếu khi đi máy bay.",
        "Nhờ bạn giữ hộ chiếu từ hôm qua."
      ],
      correctAnswer: "Chưa quên, suýt nữa thì quên nhưng cuối cùng có mang theo.",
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
        options: [sample.viMeaning, "không liên quan", "câu cảm thán", "động từ bị động"],
        correctAnswer: sample.viMeaning,
        explanationVi: ex.vi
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
