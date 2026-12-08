import type { ErrorCategory, WritingTask } from "@domain/schemas";

export interface WritingDiagnosticItem {
  category: ErrorCategory | "missing_content" | "cohesion";
  categoryLabelVi: string;
  original: string;
  minimalFix: string;
  minimalFixPinyin?: string;
  explanationVi: string;
  naturalAlternative: string;
  similarExample: string;
  similarExamplePinyin?: string;
  similarExampleVi?: string;
  remediationDrill: string;
}

export interface WritingEvaluationReport {
  charCount: number;
  correctedText: string;
  diagnostics: WritingDiagnosticItem[];
  summaryVi: string;
  isCleanPass: boolean;
}

export function countHanziChars(text: string): number {
  return Array.from(text).filter((ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    return cp >= 0x4e00 && cp <= 0x9fff;
  }).length;
}

export function evaluateChineseWriting(
  text: string,
  task: Pick<WritingTask, "hskLevel" | "targetWords" | "minChars" | "taskType">
): WritingEvaluationReport {
  const trimmed = text.trim();
  const diagnostics: WritingDiagnosticItem[] = [];
  let corrected = trimmed;

  // 1. Lỗi chữ Hán / ký tự Latin lẫn trong câu tiếng Trung
  if (/[a-zA-Z]{2,}/.test(trimmed)) {
    diagnostics.push({
      category: "hanzi_mistake",
      categoryLabelVi: "Lỗi chữ Hán",
      original: trimmed,
      minimalFix: trimmed.replace(/[a-zA-Z]+/g, "").trim() || trimmed,
      explanationVi: "Bài viết tiếng Trung cần dùng chữ Hán, không để lẫn chữ Latin hoặc Pinyin chưa chuyển đổi.",
      naturalAlternative: "Chuyển toàn bộ từ Pinyin sang chữ Hán chuẩn trước khi nộp bài.",
      similarExample: "我喜欢学习汉语。",
      similarExamplePinyin: "wǒ xǐhuan xuéxí Hànyǔ.",
      similarExampleVi: "Tôi thích học tiếng Trung (không để lẫn chữ Latin như hanyu).",
      remediationDrill: "Mở Phòng luyện chữ Hán để ôn lại các chữ còn quên mặt chữ."
    });
  }

  // 2. Lỗi dùng từ phổ biến của người Việt
  if (/帮忙我/.test(corrected)) {
    const fixed = corrected.replace(/帮忙我/g, "帮助我");
    diagnostics.push({
      category: "word_choice",
      categoryLabelVi: "Lỗi dùng từ",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "帮忙 là động từ ly hợp, không đặt tân ngữ 我 trực tiếp phía sau. Khi có tân ngữ chỉ người cần dùng 帮助.",
      naturalAlternative: fixed.replace(/帮助我/g, "帮我一个忙"),
      similarExample: "谢谢你帮助我。",
      similarExamplePinyin: "xièxie nǐ bāngzhù wǒ.",
      similarExampleVi: "Cảm ơn bạn đã giúp đỡ tôi.",
      remediationDrill: "Đặt 2 câu phân biệt 帮忙 và 帮助."
    });
    corrected = fixed;
  }

  if (/合适(你|我|他|她|大家)/.test(corrected)) {
    const fixed = corrected.replace(/合适(你|我|他|她|大家)/g, "适合$1");
    diagnostics.push({
      category: "word_choice",
      categoryLabelVi: "Lỗi dùng từ",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "合适 là tính từ, không mang tân ngữ người đứng ngay sau. Có tân ngữ đi kèm hãy dùng động từ 适合.",
      naturalAlternative: fixed,
      similarExample: "这双鞋很适合我。",
      similarExamplePinyin: "zhè shuāng xié hěn shìhé wǒ.",
      similarExampleVi: "Đôi giày này rất hợp với tôi.",
      remediationDrill: "Viết lại: 'Bộ quần áo này rất hợp với bạn' dùng 适合."
    });
    corrected = fixed;
  }

  if (/二(个|本|张|件|杯|点|书|人|茶|水|衣服|朋友|手机)/.test(corrected)) {
    const fixed = corrected.replace(/二(个|本|张|件|杯|点|书|人|茶|水|衣服|朋友|手机)/g, "两$1");
    diagnostics.push({
      category: "word_choice",
      categoryLabelVi: "Lỗi dùng từ số đếm",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Trước lượng từ (个, 本, 杯...) và giờ giấc (点) dùng 两 thay vì 二.",
      naturalAlternative: fixed,
      similarExample: "两点钟、两本书、两个人。",
      similarExamplePinyin: "liǎng diǎnzhōng, liǎng běn shū, liǎng gè rén.",
      similarExampleVi: "Hai giờ, hai quyển sách, hai người.",
      remediationDrill: "Chuyển các cụm sau sang tiếng Trung: 2 ly trà, 2 giờ."
    });
    corrected = fixed;
  }

  // 3. Lỗi lượng từ (số từ 1..9 đi thẳng vào danh từ thiếu lượng từ)
  if (/[一二两三四五六七八九十](书|人|茶|水|衣服|朋友|手机)/.test(corrected)) {
    const fixed = corrected
      .replace(/([一二两三四五六七八九十])书/g, "$1本书")
      .replace(/([一二两三四五六七八九十])人/g, "$1个人")
      .replace(/([一二两三四五六七八九十])茶/g, "$1杯茶")
      .replace(/([一二两三四五六七八九十])水/g, "$1杯水")
      .replace(/([一二两三四五六七八九十])衣服/g, "$1件衣服")
      .replace(/([一二两三四五六七八九十])朋友/g, "$1个朋友")
      .replace(/([一二两三四五六七八九十])手机/g, "$1部手机");
    diagnostics.push({
      category: "measure_word",
      categoryLabelVi: "Lỗi thiếu lượng từ",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Giữa số đếm và danh từ trong tiếng Trung bắt buộc có lượng từ phù hợp (本 cho sách, 杯 cho đồ uống, 件 cho áo, 个 cho người).",
      naturalAlternative: fixed,
      similarExample: "两本书、三杯水、一件衣服。",
      similarExamplePinyin: "liǎng běn shū, sān bēi shuǐ, yí jiàn yīfu.",
      similarExampleVi: "Hai quyển sách, ba cốc nước, một chiếc áo.",
      remediationDrill: "Điền lượng từ đúng cho: 一____书, 一____茶, 一____衣服."
    });
    corrected = fixed;
  }

  // 4. Lỗi trật tự từ / dịch xuôi Việt -> Trung
  if (/比.+很[冷热高快慢大小贵便宜好]/.test(corrected)) {
    const fixed = corrected.replace(/(比[^。，！？]+)很([冷热高快慢大小贵便宜好])/g, "$1$2得多");
    diagnostics.push({
      category: "word_order",
      categoryLabelVi: "Lỗi trật tự và cấu trúc so sánh",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Trong câu so sánh 比 không đặt 很 ngay trước tính từ. Muốn nhấn mạnh hơn nhiều dùng 得多 ở sau tính từ.",
      naturalAlternative: fixed,
      similarExample: "今天比昨天冷得多。",
      similarExamplePinyin: "jīntiān bǐ zuótiān lěng de duō.",
      similarExampleVi: "Hôm nay lạnh hơn hôm qua nhiều.",
      remediationDrill: "Sửa câu: 坐高铁比坐公共汽车很快。"
    });
    corrected = fixed;
  }

  if (/((?:吃饭|看书|学习|工作)|(?:吃|看|买|喝)[^。，！？]{0,8}?)(在家|在学校|在公司|在书店|在咖啡馆)/.test(corrected)) {
    const fixed = corrected.replace(
      /((?:吃饭|看书|学习|工作)|(?:吃|看|买|喝)[^。，！？]{0,8}?)(在家|在学校|在公司|在书店|在咖啡馆)/g,
      "$2$1"
    );
    diagnostics.push({
      category: "vietnamese_calque",
      categoryLabelVi: "Lỗi trật tự từ (ảnh hưởng tiếng Việt)",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Tiếng Việt đặt địa điểm sau động từ ('ăn cơm ở nhà'), còn tiếng Trung đặt cụm 在 + Địa điểm lên trước động từ.",
      naturalAlternative: fixed,
      similarExample: "我在家看书。",
      similarExamplePinyin: "wǒ zài jiā kànshū.",
      similarExampleVi: "Tôi đọc sách ở nhà.",
      remediationDrill: "Đặt câu đúng trật tự với 'uống trà ở quán cà phê'."
    });
    corrected = fixed;
  }

  // 5. Lỗi ngữ pháp: 的 thay vì 得 sau động từ, hoặc phủ định quá khứ với 不...了
  if (/(说|写|做|跑|唱|读)的(很好|很快|不错|很棒)/.test(corrected)) {
    const fixed = corrected.replace(/(说|写|做|跑|唱|读)的(很好|很快|不错|很棒)/g, "$1得$2");
    diagnostics.push({
      category: "grammar_rule",
      categoryLabelVi: "Lỗi trợ từ 的 và 得",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Nhận xét mức độ hoặc kết quả ngay sau động từ phải dùng trợ từ 得 (đắc), không dùng 的.",
      naturalAlternative: fixed,
      similarExample: "他说汉语说得很快。",
      similarExamplePinyin: "tā shuō Hànyǔ shuō de hěn kuài.",
      similarExampleVi: "Anh ấy nói tiếng Trung rất nhanh.",
      remediationDrill: "Phân biệt: 我的书 và 写得很好."
    });
    corrected = fixed;
  }

  if (/把[^。，！？]{1,12}(看|喝|吃|关|放)$/.test(corrected.replace(/[。！？]$/, ""))) {
    const bare = corrected.replace(/[。！？]$/, "");
    const fixed = `${bare}了。`;
    diagnostics.push({
      category: "grammar_rule",
      categoryLabelVi: "Lỗi thiếu thành phần kết quả trong câu chữ 把",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Câu chữ 把 không kết thúc bằng động từ đơn lẻ; sau động từ cần có 了 hoặc bổ ngữ kết quả (完, 上, 好...).",
      naturalAlternative: fixed,
      similarExample: "我把门关上了。",
      similarExamplePinyin: "wǒ bǎ mén guānshàng le.",
      similarExampleVi: "Tôi đã đóng cửa lại rồi.",
      remediationDrill: "Thêm bổ ngữ kết quả thích hợp vào sau động từ trong câu 把."
    });
    corrected = fixed;
  }

  // 5b. Lỗi ngữ pháp nâng cao thường gặp ở người Việt (không phủ định tuyệt đối ngoại lệ)
  if (/(昨天|刚才|去年|上个月)[^。，！？]{0,6}我不(去|来|买|吃|喝|看|做|学)/.test(corrected)) {
    const fixed = corrected.replace(
      /(昨天|刚才|去年|上个月)([^。，！？]{0,6})我不(去|来|买|吃|喝|看|做|学)/g,
      "$1$2我没$3"
    );
    diagnostics.push({
      category: "grammar_rule",
      categoryLabelVi: "Lỗi chọn 不 và 没 trong ngữ cảnh quá khứ",
      original: corrected,
      minimalFix: fixed,
      explanationVi:
        "Khi muốn kể sự việc trong quá khứ thực tế đã không xảy ra, tiếng Trung dùng 没(有) thay cho 不. Lưu ý ngữ pháp: 不 vẫn có thể xuất hiện ở quá khứ khi diễn đạt ý từ chối chủ quan hoặc thói quen cũ (như 'lúc đó tôi nhất định không chịu đi').",
      naturalAlternative: fixed,
      similarExample: "昨天我没去学校。",
      similarExamplePinyin: "Zuótiān wǒ méi qù xuéxiào.",
      similarExampleVi: "Hôm qua tôi không đến trường.",
      remediationDrill: "Phân biệt '昨天我没去学校' (thực tế hôm qua không đi) và '我平时不去那家店' (thói quen không đi)."
    });
    corrected = fixed;
  }

  if (/只有[^。！？]{1,18}就/.test(corrected)) {
    const fixed = corrected.replace(/(只有[^。！？]{1,18})就/g, "$1才");
    diagnostics.push({
      category: "grammar_rule",
      categoryLabelVi: "Lỗi ghép cặp 只有……才……",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Cấu trúc điều kiện duy nhất 只有…… phải đi với phó từ 才 ở vế sau, không ghép với 就.",
      naturalAlternative: fixed,
      similarExample: "只有多练习，才能说得流利。",
      similarExamplePinyin: "Zhǐyǒu duō liànxí, cái néng shuō de liúlì.",
      similarExampleVi: "Chỉ có luyện tập nhiều mới có thể nói trôi chảy.",
      remediationDrill: "Phân biệt 只要……就…… (chỉ cần) và 只有……才…… (chỉ có)."
    });
    corrected = fixed;
  }

  if (/只要[^。！？]{1,18}才/.test(corrected)) {
    const fixed = corrected.replace(/(只要[^。！？]{1,18})才/g, "$1就");
    diagnostics.push({
      category: "grammar_rule",
      categoryLabelVi: "Lỗi ghép cặp 只要……就……",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Cấu trúc điều kiện đủ 只要…… đi cặp với 就 ở vế kết quả, không dùng 才.",
      naturalAlternative: fixed,
      similarExample: "只要坚持复习，成绩就会提高。",
      similarExamplePinyin: "Zhǐyào jiānchí fùxí, chéngjì jiù huì tígāo.",
      similarExampleVi: "Chỉ cần kiên trì ôn tập thì thành tích sẽ tiến bộ.",
      remediationDrill: "Đặt một câu với 只要……就…… về thói quen học tiếng Trung."
    });
    corrected = fixed;
  }

  if (/把[^。，！？]{0,12}(喜欢|知道|看见|听见|有|是)/.test(corrected)) {
    diagnostics.push({
      category: "grammar_rule",
      categoryLabelVi: "Lỗi dùng 把 với động từ không tạo tác động",
      original: corrected,
      minimalFix: corrected,
      explanationVi: "Câu chữ 把 yêu cầu động từ mang tính tác động làm đổi trạng thái hoặc vị trí đối tượng; không dùng với động từ tâm lý, cảm giác hay sở hữu thuần túy như 喜欢, 知道, 看见, 有, 是.",
      naturalAlternative: "Bỏ 把 và đặt câu theo trật tự Chủ ngữ + Động từ + Tân ngữ.",
      similarExample: "我很喜欢这本词典。",
      similarExamplePinyin: "Wǒ hěn xǐhuan zhè běn cídiǎn.",
      similarExampleVi: "Tôi rất thích quyển từ điển này.",
      remediationDrill: "Viết lại câu không dùng 把 khi động từ là 喜欢 hoặc 知道."
    });
  }

  if (/(很|非常|太)[\u4e00-\u9fff]{1,3}(极了|死了)/.test(corrected) || /越来越很/.test(corrected)) {
    const fixed = corrected.replace(/越来越很/g, "越来越").replace(/(很|非常|太)([\u4e00-\u9fff]{1,3})(极了|死了)/g, "$2$3");
    diagnostics.push({
      category: "grammar_rule",
      categoryLabelVi: "Lỗi chồng chéo phó từ mức độ",
      original: corrected,
      minimalFix: fixed,
      explanationVi: "Khi đã dùng 越来越 hoặc bổ ngữ mức độ 极了/死了, không ghép thêm 很, 非常, 太 ngay trước tính từ để tránh dư thừa mức độ.",
      naturalAlternative: fixed,
      similarExample: "今天天气冷极了。",
      similarExamplePinyin: "Jīntiān tiānqì lěng jíle.",
      similarExampleVi: "Hôm nay thời tiết lạnh cực kỳ.",
      remediationDrill: "Chọn một cách biểu đạt mức độ duy nhất: 很冷 hoặc 冷极了."
    });
    corrected = fixed;
  }

  // 6. Lỗi dấu câu trong văn bản tiếng Trung
  if (trimmed.length >= 6 && (/[,.!?]$/.test(trimmed) || !/[。！？]/.test(trimmed))) {
    const fixed = corrected.replace(/\.$/, "。").replace(/\?$/, "？").replace(/!$/, "！");
    const finalPunct = /[。！？]$/.test(fixed) ? fixed : `${fixed}。`;
    diagnostics.push({
      category: "punctuation",
      categoryLabelVi: "Lỗi dấu câu tiếng Trung",
      original: trimmed,
      minimalFix: finalPunct,
      explanationVi: "Câu tiếng Trung dùng dấu chấm tròn (。), dấu phẩy toàn giác (，) và dấu hỏi/chấm than toàn giác (？/！).",
      naturalAlternative: finalPunct,
      similarExample: "今天天气很好，我去公园散步。",
      similarExamplePinyin: "jīntiān tiānqì hěn hǎo, wǒ qù gōngyuán sànbù.",
      similarExampleVi: "Hôm nay thời tiết rất đẹp, tôi đi dạo ở công viên.",
      remediationDrill: "Kiểm tra dấu ngắt câu toàn giác trước khi hoàn thành bài viết."
    });
    corrected = finalPunct;
  }

  // 7. Kiểm tra văn nói / văn viết ở HSK 5-6
  if (
    task.hskLevel >= 5 &&
    (task.taskType === "opinion_essay" || task.taskType === "summary" || task.taskType === "long_essay") &&
    /(我觉得|超级|贼)/.test(corrected)
  ) {
    diagnostics.push({
      category: "register_mismatch",
      categoryLabelVi: "Văn phong chưa hợp bài viết HSK 5 đến 6",
      original: corrected,
      minimalFix: corrected.replace(/我觉得/g, "我认为").replace(/超级/g, "极为"),
      explanationVi: "Trong bài luận hoặc tóm tắt HSK 5 đến 6, nên thay các từ khẩu ngữ như 我觉得 bằng 我认为 hoặc 在我看来 để tự nhiên và trang trọng hơn.",
      naturalAlternative: corrected.replace(/我觉得/g, "在我看来"),
      similarExample: "在我看来，阅读习惯对思维能力至关重要。",
      similarExamplePinyin: "zài wǒ kànlái, yuèdú xíguàn duì sīwéi nénglì zhìguān zhòngyào.",
      similarExampleVi: "Theo quan điểm của tôi, thói quen đọc sách vô cùng quan trọng đối với năng lực tư duy.",
      remediationDrill: "Đổi 2 cụm khẩu ngữ trong đoạn văn sang cách diễn đạt văn viết."
    });
  }

  // 8. Kiểm tra từ vựng mục tiêu và độ dài tối thiểu (lỗi thiếu ý)
  const missingTargets = task.targetWords.filter((w) => w && !corrected.includes(w));
  if (missingTargets.length > 0) {
    diagnostics.push({
      category: "missing_content",
      categoryLabelVi: "Thiếu từ hoặc ý yêu cầu",
      original: trimmed,
      minimalFix: trimmed,
      naturalAlternative: "Bổ sung câu chứa từ mục tiêu được yêu cầu.",
      similarExample: missingTargets[0] ?? "",
      explanationVi: `Đề bài yêu cầu sử dụng các từ sau nhưng bài viết chưa có: ${missingTargets.join(", ")}.`,
      remediationDrill: `Đặt một câu hoàn chỉnh với từ "${missingTargets[0]}".`
    });
  }

  const hanziCount = countHanziChars(trimmed);
  if (task.minChars > 0 && hanziCount < task.minChars) {
    diagnostics.push({
      category: "missing_content",
      categoryLabelVi: "Bài viết còn ngắn so với yêu cầu",
      original: trimmed,
      minimalFix: trimmed,
      explanationVi: `Bài viết hiện có ${hanziCount} chữ Hán, cần triển khai thêm ý để đạt tối thiểu ${task.minChars} chữ.`,
      naturalAlternative: "Thêm 1 đến 2 câu nêu lý do, ví dụ cụ thể hoặc kết luận ngắn.",
      similarExample: "因为我喜欢汉语，所以我每天学习。",
      similarExamplePinyin: "yīnwèi wǒ xǐhuan Hànyǔ, suǒyǐ wǒ měitiān xuéxí.",
      similarExampleVi: "Vì tôi thích tiếng Trung nên mỗi ngày tôi đều học.",
      remediationDrill: "Mở rộng đoạn văn bằng cách trả lời thêm câu hỏi 'Tại sao?' hoặc 'Kết quả ra sao?'."
    });
  }

  // 9. Kiểm tra liên kết đoạn cho bài viết dài >= 35 chữ ở HSK 4+
  if (
    task.hskLevel >= 4 &&
    hanziCount >= 35 &&
    !/(因为|所以|虽然|但是|不过|然而|首先|其次|此外|因此|总之|而且)/.test(corrected)
  ) {
    diagnostics.push({
      category: "cohesion",
      categoryLabelVi: "Thiếu từ nối liên kết ý",
      original: corrected,
      minimalFix: corrected,
      explanationVi: "Đoạn văn dài nên có ít nhất một từ nối logic (như 因为...所以..., 虽然...但是..., 首先...其次..., 因此) để câu văn gắn kết tự nhiên.",
      naturalAlternative: "Chèn từ nối phù hợp giữa câu nêu nguyên nhân và câu kết quả.",
      similarExample: "首先整理要点，其次补充例子，因此段落很清楚。",
      similarExamplePinyin: "shǒuxiān zhěnglǐ yàodiǎn, qícì bǔchōng lìzi, yīncǐ duànluò hěn qīngchu.",
      similarExampleVi: "Trước tiên sắp xếp ý chính, tiếp theo bổ sung ví dụ, vì vậy đoạn văn rất rõ ràng.",
      remediationDrill: "Nối hai câu rời rạc trong bài bằng một cặp liên từ HSK 4."
    });
  }

  const isCleanPass = diagnostics.length === 0 && hanziCount > 0;
  const summaryVi = isCleanPass
    ? "Không phát hiện lỗi hình thức hay ngữ pháp cơ bản. Lưu ý: đánh giá tự động cục bộ kiểm tra các mẫu lỗi phổ biến; đối với bài đoạn văn dài, em có thể gửi qua Cầu nối Gemini Ultra hoặc API (nếu bật) để nhận xét sâu hơn về ngữ nghĩa."
    : `Phát hiện ${diagnostics.length} điểm cần chỉnh sửa để câu văn chính xác và tự nhiên hơn.`;

  return {
    charCount: hanziCount,
    correctedText: corrected,
    diagnostics,
    summaryVi,
    isCleanPass
  };
}

export function computeWordDiffTokens(
  original: string,
  corrected: string
): Array<{ text: string; kind: "same" | "removed" | "added" }> {
  if (original === corrected) return [{ text: original, kind: "same" }];
  const a = Array.from(original);
  const b = Array.from(corrected);
  const out: Array<{ text: string; kind: "same" | "removed" | "added" }> = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ text: a[i]!, kind: "same" });
      i++;
      j++;
    } else {
      out.push({ text: a[i]!, kind: "removed" });
      out.push({ text: b[j]!, kind: "added" });
      i++;
      j++;
    }
  }
  while (i < a.length) {
    out.push({ text: a[i]!, kind: "removed" });
    i++;
  }
  while (j < b.length) {
    out.push({ text: b[j]!, kind: "added" });
    j++;
  }
  return out;
}
