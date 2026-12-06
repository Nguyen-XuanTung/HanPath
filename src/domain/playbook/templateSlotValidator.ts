import type { HskLevel } from "@domain/schemas";

export interface SlotValidationResult {
  ok: boolean;
  issuesVi: string[];
  suggestedFixZh?: string;
  suggestedFixVi?: string;
  uncertaintyNoteVi: string;
}

const BOOK_LIKE_OBJECTS = new Set([
  "书",
  "汉语书",
  "词典",
  "杂志",
  "小说",
  "笔记本",
  "故事书"
]);

const DRINK_LIKE_OBJECTS = new Set([
  "水",
  "茶",
  "咖啡",
  "牛奶",
  "果汁",
  "可乐",
  "啤酒"
]);

const CLOTHING_OR_MATTER_OBJECTS = new Set([
  "衣服",
  "衬衫",
  "毛衣",
  "大衣",
  "外套",
  "事",
  "事情",
  "礼物"
]);

const INTRANSITIVE_VO_TRAPS: Array<{
  pattern: RegExp;
  fixZh: string;
  explanationVi: string;
}> = [
  {
    pattern: /见面(朋友|同学|老师|他|她|你|我)/,
    fixZh: "跟朋友见面",
    explanationVi:
      "Động từ ly hợp 见面 (gặp mặt) không mang tân ngữ trực tiếp phía sau; dùng 跟 / 和 + [người] + 见面."
  },
  {
    pattern: /结婚(她|他|你|我|小王|小李)/,
    fixZh: "跟她结婚",
    explanationVi:
      "结婚 (kết hôn) là động từ ly hợp không mang tân ngữ người phía sau; phải dùng 跟 / 和 + [người] + 结婚."
  },
  {
    pattern: /说话(汉语|中文|英语)/,
    fixZh: "说汉语",
    explanationVi:
      "说话 (nói chuyện) đã mang tân ngữ 话; khi nói ngôn ngữ cụ thể chỉ dùng 说汉语 / 讲汉语."
  },
  {
    pattern: /游泳了?半个小时/,
    fixZh: "游了半个小时泳",
    explanationVi:
      "Động từ ly hợp 游泳 khi thêm thời lượng nên tách ra thành 游了 + [thời lượng] + 泳."
  }
];

const PLACE_ORDER_TRAP = /^(我|你|他|她|我们|大家)([\u4e00-\u9fff]{1,4})(在[\u4e00-\u9fff]{1,6})$/;

/**
 * Kiểm tra sự tương thích ngữ pháp giữa các slot trong Template Builder:
 * lượng từ, số từ 二/两, trật tự địa điểm trước động từ, động từ ly hợp và cảnh báo trung thực.
 */
export function validateTemplateComposition(params: {
  sentenceZh: string;
  slots?: Record<string, string>;
  hskLevel?: HskLevel;
}): SlotValidationResult {
  const s = params.sentenceZh.trim();
  const issues: string[] = [];
  let suggestedFixZh: string | undefined;

  if (!s || !/[\u4e00-\u9fff]/.test(s)) {
    return {
      ok: false,
      issuesVi: ["Câu chưa có chữ Hán. Hãy chọn ít nhất một cụm từ hoặc tự gõ bằng bộ gõ Pinyin."],
      uncertaintyNoteVi: "Bộ kiểm tra quy tắc chỉ đánh giá được câu có chữ Hán rõ ràng."
    };
  }

  // 1. Lượng từ tương thích với danh từ (một số trường hợp điển hình)
  const mwMatch = s.match(/(一|两|三|四|五|这|那|几)?(个|本|杯|件)([\u4e00-\u9fff]{1,4})/);
  if (mwMatch) {
    const [, num, mw, obj] = mwMatch;
    if (obj && mw === "本" && !BOOK_LIKE_OBJECTS.has(obj) && DRINK_LIKE_OBJECTS.has(obj)) {
      issues.push(
        `Lượng từ 本 dùng cho sách/vở; với "${obj}" (đồ uống) cần dùng lượng từ 杯 (cốc/tách).`
      );
      suggestedFixZh = s.replace(`本${obj}`, `杯${obj}`);
    } else if (obj && mw === "杯" && BOOK_LIKE_OBJECTS.has(obj)) {
      issues.push(`Với "${obj}" (sách vở), dùng lượng từ 本 thay vì 杯.`);
      suggestedFixZh = s.replace(`杯${obj}`, `本${obj}`);
    } else if (obj && mw === "本" && CLOTHING_OR_MATTER_OBJECTS.has(obj)) {
      issues.push(`Với "${obj}" (quần áo hoặc sự việc), dùng lượng từ 件 thay vì 本.`);
      suggestedFixZh = s.replace(`本${obj}`, `件${obj}`);
    } else if (num === "二" && mw && /^(个|本|杯|件|天|年|次)$/.test(mw)) {
      issues.push(`Trước lượng từ "${mw}" cần dùng 两 (liǎng) chứ không dùng 二 (èr).`);
      suggestedFixZh = s.replace(`二${mw}`, `两${mw}`);
    }
  }

  // 2. 二 + lượng từ phổ biến (bắt cả các lượng từ khác như 张, 辆, 条, 只)
  if (/二(个|本|杯|件|张|辆|条|只|次|年)/.test(s) && !suggestedFixZh) {
    issues.push("Khi đếm số lượng là 2 trước lượng từ, dùng 两 (liǎng) thay cho 二.");
    suggestedFixZh = s.replace(/二(个|本|杯|件|张|辆|条|只|次|年)/g, "两$1");
  }

  // 3. Trật tự nơi chốn trước động từ
  const placeMatch = s.match(PLACE_ORDER_TRAP);
  if (placeMatch) {
    const [, subj, vp, place] = placeMatch;
    if (subj && vp && place && !/^(住|坐|站|放|写)$/.test(vp)) {
      issues.push(
        `Trạng ngữ chỉ nơi chốn "${place}" trong tiếng Trung thường đặt trước động từ "${vp}" (khác tiếng Việt).`
      );
      suggestedFixZh = `${subj}${place}${vp}`;
    }
  }

  // 4. Động từ ly hợp mang tân ngữ sai
  for (const trap of INTRANSITIVE_VO_TRAPS) {
    if (trap.pattern.test(s)) {
      issues.push(trap.explanationVi);
      if (!suggestedFixZh) suggestedFixZh = trap.fixZh;
    }
  }

  // 5. Không để slot trống còn dấu ngoặc [...] chưa điền
  if (/\[[^\]]+\]/.test(s)) {
    issues.push("Vẫn còn phần gợi ý [...] chưa điền nội dung cụ thể.");
  }

  return {
    ok: issues.length === 0,
    issuesVi: issues,
    suggestedFixZh,
    suggestedFixVi: suggestedFixZh
      ? "Gợi ý sửa trật tự hoặc lượng từ theo quy tắc ngữ pháp tiếng Trung."
      : undefined,
    uncertaintyNoteVi:
      "Lưu ý trung thực: Bộ kiểm tra theo quy tắc bắt được các lỗi lượng từ, 二/两, trật tự nơi chốn và động từ ly hợp phổ biến, nhưng không thay thế hoàn toàn giáo viên chấm sắc thái tự nhiên cho mọi câu tự do."
  };
}
