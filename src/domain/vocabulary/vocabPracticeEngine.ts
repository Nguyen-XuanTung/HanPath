import type { SkillDimension, VocabEntry } from "@domain/schemas";
import { extractToneFromSyllable, stripToneMarks } from "@domain/pinyin/pinyinEngine";

export type VocabDrillMode =
  | "hanzi_to_vi"
  | "vi_to_hanzi"
  | "hanzi_to_pinyin"
  | "pinyin_to_hanzi"
  | "tone_id"
  | "listen_id"
  | "fill_blank"
  | "context_choice"
  | "error_fix"
  | "phrase_match"
  | "make_sentence"
  | "translate_sentence"
  | "write_hanzi"
  | "dialogue_use"
  | "image_to_word"
  | "word_to_image"
  | "image_to_hanzi_write"
  | "image_to_pinyin"
  | "audio_to_image"
  | "image_make_sentence"
  | "image_describe_action"
  | "distinguish_two_images"
  | "match_image_word";

export const VOCAB_DRILL_MODES: Array<{
  mode: VocabDrillMode;
  labelVi: string;
  dimension: SkillDimension;
  category: "receptive" | "productive";
}> = [
  { mode: "hanzi_to_vi", labelVi: "Chữ Hán sang nghĩa", dimension: "meaning_recall", category: "receptive" },
  { mode: "vi_to_hanzi", labelVi: "Nghĩa sang chữ Hán", dimension: "hanzi_recognition", category: "productive" },
  { mode: "hanzi_to_pinyin", labelVi: "Chữ Hán sang Pinyin", dimension: "pinyin_recall", category: "receptive" },
  { mode: "pinyin_to_hanzi", labelVi: "Pinyin sang chữ Hán", dimension: "hanzi_recognition", category: "productive" },
  { mode: "tone_id", labelVi: "Nhận diện thanh điệu", dimension: "tone_accuracy", category: "receptive" },
  { mode: "listen_id", labelVi: "Nghe và nhận diện từ", dimension: "listening_recognition", category: "receptive" },
  { mode: "fill_blank", labelVi: "Điền từ vào câu", dimension: "contextual_usage", category: "productive" },
  { mode: "context_choice", labelVi: "Chọn từ đúng ngữ cảnh", dimension: "contextual_usage", category: "receptive" },
  { mode: "error_fix", labelVi: "Sửa lỗi dùng từ", dimension: "contextual_usage", category: "productive" },
  { mode: "phrase_match", labelVi: "Ghép cụm từ tự nhiên", dimension: "contextual_usage", category: "receptive" },
  { mode: "make_sentence", labelVi: "Tự đặt câu", dimension: "active_production", category: "productive" },
  { mode: "translate_sentence", labelVi: "Dịch câu", dimension: "active_production", category: "productive" },
  { mode: "write_hanzi", labelVi: "Viết chữ Hán", dimension: "hanzi_writing", category: "productive" },
  { mode: "dialogue_use", labelVi: "Dùng từ trong hội thoại", dimension: "active_production", category: "productive" }
];

export const VISUAL_VOCAB_DRILL_MODES: Array<{
  mode: VocabDrillMode;
  labelVi: string;
  dimension: SkillDimension;
  category: "receptive" | "productive";
}> = [
  { mode: "image_to_word", labelVi: "1. Nhìn hình chọn từ", dimension: "hanzi_recognition", category: "receptive" },
  { mode: "word_to_image", labelVi: "2. Nhìn từ chọn hình", dimension: "meaning_recall", category: "receptive" },
  { mode: "image_to_hanzi_write", labelVi: "3. Nhìn hình tự viết chữ Hán", dimension: "hanzi_writing", category: "productive" },
  { mode: "image_to_pinyin", labelVi: "4. Nhìn hình nhớ Pinyin", dimension: "pinyin_recall", category: "productive" },
  { mode: "audio_to_image", labelVi: "5. Nghe từ chọn hình", dimension: "listening_recognition", category: "receptive" },
  { mode: "image_make_sentence", labelVi: "6. Nhìn hình đặt câu", dimension: "active_production", category: "productive" },
  { mode: "image_describe_action", labelVi: "7. Nhìn hình mô tả hành động", dimension: "contextual_usage", category: "productive" },
  { mode: "distinguish_two_images", labelVi: "8. Phân biệt hai hình gần nghĩa", dimension: "contextual_usage", category: "receptive" },
  { mode: "match_image_word", labelVi: "9. Ghép hình và từ", dimension: "meaning_recall", category: "receptive" }
];

export interface VisualOptionAsset {
  value: string;
  labelVi: string;
  assetId: string;
  assetPath: string;
}

export interface GeneratedVocabDrill {
  mode: VocabDrillMode;
  dimension: SkillDimension;
  target: VocabEntry;
  promptVi: string;
  promptZh?: string;
  audioZh?: string;
  promptAssetId?: string;
  promptAssetPath?: string;
  contrastAsset?: VisualOptionAsset;
  inputType: "choice" | "text" | "hanzi_link" | "image_choice";
  options?: string[];
  imageOptions?: VisualOptionAsset[];
  acceptedAnswers: string[];
  explanationVi: string;
}

function pickDistractors(
  target: VocabEntry,
  pool: VocabEntry[],
  count: number,
  selector: (v: VocabEntry) => string
): string[] {
  const sameLevel = pool.filter((v) => v.id !== target.id && v.hskLevel === target.hskLevel);
  const candidates = sameLevel.length >= count ? sameLevel : pool.filter((v) => v.id !== target.id);
  const seen = new Set<string>([selector(target)]);
  const out: string[] = [];
  // Chọn có quy luật xác định dựa trên syllabusNumber để ổn định
  const step = Math.max(1, Math.floor(candidates.length / (count + 3)));
  let idx = (target.syllabusNumber ?? 1) % Math.max(1, candidates.length);
  for (let tries = 0; tries < candidates.length && out.length < count; tries++) {
    const item = candidates[idx % candidates.length];
    if (item) {
      const val = selector(item);
      if (val && !seen.has(val)) {
        seen.add(val);
        out.push(val);
      }
    }
    idx += step + 1;
  }
  return out;
}

function stableShuffle(items: string[], seed: number): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed + i * 7) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j] ?? "";
    arr[j] = tmp ?? "";
  }
  return arr;
}

export function buildVocabDrill(
  target: VocabEntry,
  mode: VocabDrillMode,
  pool: VocabEntry[]
): GeneratedVocabDrill {
  const seed = target.syllabusNumber ?? target.simplified.codePointAt(0) ?? 1;
  const allModes = [...VOCAB_DRILL_MODES, ...VISUAL_VOCAB_DRILL_MODES];
  const modeMeta = allModes.find((m) => m.mode === mode) ?? VOCAB_DRILL_MODES[0]!;
  const ex = target.basicExample ?? target.senses[0]?.examples[0];
  const visualPool = pool.filter((v) => Boolean(v.assetPath && v.assetId));

  const pickVisualDistractors = (count: number): VocabEntry[] => {
    const sameCat = visualPool.filter(
      (v) => v.id !== target.id && v.visualCategory && v.visualCategory === target.visualCategory
    );
    const base = sameCat.length >= count ? sameCat : visualPool.filter((v) => v.id !== target.id);
    const out: VocabEntry[] = [];
    const seen = new Set<string>([target.simplified]);
    for (let i = 0; i < base.length && out.length < count; i++) {
      const cand = base[(seed + i * 7) % base.length];
      if (cand && !seen.has(cand.simplified)) {
        seen.add(cand.simplified);
        out.push(cand);
      }
    }
    return out;
  };

  switch (mode) {
    case "hanzi_to_vi": {
      const opts = stableShuffle(
        [target.viMeaning, ...pickDistractors(target, pool, 3, (v) => v.viMeaning)],
        seed
      );
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: "Chọn nghĩa tiếng Việt phù hợp với từ sau:",
        promptZh: target.simplified,
        audioZh: target.simplified,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [target.viMeaning],
        explanationVi: `${target.simplified} (${target.pinyinDisplay}) nghĩa là: ${target.viMeaning}.`
      };
    }

    case "vi_to_hanzi":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Gõ chữ Hán tương ứng với nghĩa: "${target.viMeaning}" (${target.posVi})`,
        inputType: "text",
        acceptedAnswers: [target.simplified, target.traditional],
        explanationVi: `Từ cần viết là ${target.simplified} (${target.pinyinDisplay}).`
      };

    case "hanzi_to_pinyin": {
      const opts = stableShuffle(
        [target.pinyinDisplay, ...pickDistractors(target, pool, 3, (v) => v.pinyinDisplay)],
        seed + 3
      );
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: "Chọn Pinyin đúng cho từ sau:",
        promptZh: target.simplified,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [target.pinyinDisplay],
        explanationVi: `${target.simplified} đọc là ${target.pinyinDisplay} (${target.viMeaning}).`
      };
    }

    case "pinyin_to_hanzi": {
      const opts = stableShuffle(
        [target.simplified, ...pickDistractors(target, pool, 3, (v) => v.simplified)],
        seed + 5
      );
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Chọn chữ Hán đọc là "${target.pinyinDisplay}" (${target.viMeaning}):`,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [target.simplified],
        explanationVi: `${target.pinyinDisplay} viết là ${target.simplified}.`
      };
    }

    case "tone_id": {
      const syllables = target.pinyinDisplay.split(/\s+/).filter(Boolean);
      const toneStr = syllables.map((s) => `thanh ${extractToneFromSyllable(s)}`).join(" + ");
      const baseSyl = stripToneMarks(target.pinyinDisplay);
      const opts = stableShuffle(
        [
          toneStr,
          "thanh 1" + (syllables.length > 1 ? " + thanh 4" : ""),
          "thanh 2" + (syllables.length > 1 ? " + thanh 3" : ""),
          "thanh 4" + (syllables.length > 1 ? " + thanh 1" : "")
        ].filter((v, i, a) => a.indexOf(v) === i),
        seed + 7
      );
      if (opts.length < 2) opts.push("thanh 3");
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Từ ${target.simplified} (${baseSyl}) mang tổ hợp thanh điệu nào?`,
        promptZh: target.simplified,
        audioZh: target.simplified,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [toneStr],
        explanationVi: `${target.simplified} đọc là ${target.pinyinDisplay}, tức ${toneStr}.`
      };
    }

    case "listen_id": {
      const opts = stableShuffle(
        [target.simplified, ...pickDistractors(target, pool, 3, (v) => v.simplified)],
        seed + 9
      );
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: "Nghe phát âm và chọn đúng chữ Hán vừa nghe:",
        audioZh: target.simplified,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [target.simplified],
        explanationVi: `Âm vừa phát là ${target.simplified} (${target.pinyinDisplay}): ${target.viMeaning}.`
      };
    }

    case "fill_blank": {
      const sentence = ex?.zh ?? `我今天学习“${target.simplified}”这个词。`;
      const masked = sentence.includes(target.simplified)
        ? sentence.replace(target.simplified, "____")
        : `请用____造一个句子。`;
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Điền từ thích hợp vào chỗ trống (${ex ? ex.vi : target.viMeaning}):`,
        promptZh: masked,
        inputType: "text",
        acceptedAnswers: [target.simplified],
        explanationVi: `Câu hoàn chỉnh: ${sentence} (${ex?.pinyin ?? target.pinyinDisplay}).`
      };
    }

    case "context_choice": {
      const sentence = ex?.zh ?? `这个句子要用到${target.simplified}。`;
      const masked = sentence.includes(target.simplified)
        ? sentence.replace(target.simplified, "（  ）")
        : `在日常对话中，我们常说（  ）。`;
      const opts = stableShuffle(
        [target.simplified, ...pickDistractors(target, pool, 3, (v) => v.simplified)],
        seed + 11
      );
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Chọn từ phù hợp nhất với ngữ cảnh (${ex ? ex.vi : target.viMeaning}):`,
        promptZh: masked,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [target.simplified],
        explanationVi: `Trong ngữ cảnh này dùng ${target.simplified} (${target.viMeaning}).`
      };
    }

    case "error_fix": {
      const wrong = pickDistractors(target, pool, 1, (v) => v.simplified)[0] ?? "什么";
      const base = ex?.zh ?? `我很喜欢${target.simplified}。`;
      const broken = base.includes(target.simplified) ? base.replace(target.simplified, wrong) : `我昨天${wrong}了。`;
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Câu sau dùng sai một từ. Hãy viết lại câu đúng với nghĩa "${ex?.vi ?? target.viMeaning}":`,
        promptZh: broken,
        inputType: "text",
        acceptedAnswers: [base, target.simplified],
        explanationVi: `Thay "${wrong}" bằng "${target.simplified}". Câu đúng: ${base}`
      };
    }

    case "phrase_match": {
      const phrase =
        target.collocations[0] ??
        target.commonPhrases[0] ??
        `${target.simplified}`;
      const opts = stableShuffle(
        [phrase, ...pickDistractors(target, pool, 3, (v) => v.collocations[0] ?? v.simplified)],
        seed + 13
      );
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Chọn cụm từ tự nhiên có chứa "${target.simplified}" (${target.viMeaning}):`,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [phrase],
        explanationVi: `Cụm kết hợp tự nhiên hay dùng: ${phrase}.`
      };
    }

    case "make_sentence":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Hãy tự đặt một câu tiếng Trung hoàn chỉnh có chứa từ "${target.simplified}" (${target.pinyinDisplay}: ${target.viMeaning}).`,
        inputType: "text",
        acceptedAnswers: [target.simplified],
        explanationVi: ex
          ? `Ví dụ tham khảo: ${ex.zh} (${ex.vi})`
          : `Đảm bảo câu của em có từ ${target.simplified} và kết thúc bằng dấu câu phù hợp.`
      };

    case "translate_sentence":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: ex
          ? `Dịch sang tiếng Trung (gợi ý dùng "${target.simplified}"): "${ex.vi}"`
          : `Viết một câu ngắn diễn đạt ý "${target.viMeaning}" bằng từ "${target.simplified}".`,
        inputType: "text",
        acceptedAnswers: ex ? [ex.zh] : [target.simplified],
        explanationVi: ex ? `Câu mẫu: ${ex.zh} (${ex.pinyin})` : `Sử dụng từ ${target.simplified}.`
      };

    case "write_hanzi":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Chuyển sang Phòng luyện chữ Hán để tập viết đúng thứ tự nét cho từng chữ trong "${target.simplified}".`,
        promptZh: target.simplified,
        inputType: "hanzi_link",
        acceptedAnswers: [target.simplified],
        explanationVi: `Các chữ cấu thành: ${target.componentChars.join(", ")}.`
      };

    case "dialogue_use":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Tình huống hội thoại: Nếu bạn cùng lớp hỏi em về "${target.viMeaning}", hãy viết một câu trả lời tự nhiên có dùng từ "${target.simplified}".`,
        inputType: "text",
        acceptedAnswers: [target.simplified],
        explanationVi: ex
          ? `Câu gợi ý trong hội thoại: ${ex.zh} (${ex.vi})`
          : `Câu trả lời hợp lệ cần chứa từ ${target.simplified} đúng vai trò ngữ pháp (${target.posVi}).`
      };

    case "image_to_word": {
      const opts = stableShuffle(
        [target.simplified, ...pickDistractors(target, pool, 3, (v) => v.simplified)],
        seed + 17
      );
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: "Quan sát hình minh họa và chọn đúng từ tiếng Trung tương ứng:",
        promptAssetId: target.assetId,
        promptAssetPath: target.assetPath,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [target.simplified],
        explanationVi: `Hình minh họa từ ${target.simplified} (${target.pinyinDisplay}): ${target.viMeaning}.`
      };
    }

    case "word_to_image": {
      const others = pickVisualDistractors(3);
      const cards: VisualOptionAsset[] = [target, ...others]
        .filter((x) => Boolean(x.assetPath && x.assetId))
        .map((x) => ({
          value: x.simplified,
          labelVi: x.viMeaning.split(";")[0] ?? x.simplified,
          assetId: x.assetId ?? "",
          assetPath: x.assetPath ?? ""
        }));
      const order = stableShuffle(cards.map((c) => c.value), seed + 19);
      const sortedCards = order
        .map((val) => cards.find((c) => c.value === val))
        .filter((x): x is VisualOptionAsset => Boolean(x));
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: "Đọc từ vựng và chọn hình minh họa khớp nghĩa nhất:",
        promptZh: `${target.simplified} (${target.pinyinDisplay})`,
        inputType: "image_choice",
        imageOptions: sortedCards,
        acceptedAnswers: [target.simplified],
        explanationVi: `${target.simplified} có nghĩa là: ${target.viMeaning}.`
      };
    }

    case "image_to_hanzi_write":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Quan sát hình (${target.viMeaning}) và tự gõ lại chữ Hán tương ứng:`,
        promptAssetId: target.assetId,
        promptAssetPath: target.assetPath,
        inputType: "text",
        acceptedAnswers: [target.simplified, target.traditional],
        explanationVi: `Chữ Hán chuẩn: ${target.simplified} (${target.pinyinDisplay}).`
      };

    case "image_to_pinyin":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Quan sát hình và gõ Pinyin của từ "${target.simplified}" (có dấu hoặc không dấu đều kiểm tra):`,
        promptAssetId: target.assetId,
        promptAssetPath: target.assetPath,
        inputType: "text",
        acceptedAnswers: [target.pinyinDisplay, target.pinyinNumbered, target.pinyinPlain],
        explanationVi: `${target.simplified} đọc là ${target.pinyinDisplay} (${target.viMeaning}).`
      };

    case "audio_to_image": {
      const others = pickVisualDistractors(3);
      const cards: VisualOptionAsset[] = [target, ...others]
        .filter((x) => Boolean(x.assetPath && x.assetId))
        .map((x) => ({
          value: x.simplified,
          labelVi: x.viMeaning.split(";")[0] ?? x.simplified,
          assetId: x.assetId ?? "",
          assetPath: x.assetPath ?? ""
        }));
      const order = stableShuffle(cards.map((c) => c.value), seed + 23);
      const sortedCards = order
        .map((val) => cards.find((c) => c.value === val))
        .filter((x): x is VisualOptionAsset => Boolean(x));
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: "Nghe phát âm và chọn hình minh họa tương ứng với từ vừa nghe:",
        audioZh: target.simplified,
        inputType: "image_choice",
        imageOptions: sortedCards,
        acceptedAnswers: [target.simplified],
        explanationVi: `Âm vừa phát là ${target.simplified} (${target.pinyinDisplay}): ${target.viMeaning}.`
      };
    }

    case "image_make_sentence":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Quan sát hình và tự đặt một câu tiếng Trung hoàn chỉnh có dùng "${target.simplified}" (${target.pinyinDisplay}):`,
        promptAssetId: target.assetId,
        promptAssetPath: target.assetPath,
        inputType: "text",
        acceptedAnswers: [target.simplified],
        explanationVi: ex
          ? `Câu gợi ý: ${ex.zh} (${ex.vi})`
          : `Đảm bảo câu có chứa ${target.simplified} và đủ chủ ngữ, vị ngữ.`
      };

    case "image_describe_action":
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Mô tả hành động hoặc sự vật trong hình bằng một câu tiếng Trung (gợi ý dùng "${target.simplified}"):`,
        promptAssetId: target.assetId,
        promptAssetPath: target.assetPath,
        inputType: "text",
        acceptedAnswers: [target.simplified],
        explanationVi: ex
          ? `Mẫu tham khảo: ${ex.zh} (${ex.vi})`
          : `Nêu rõ ai đang làm gì hoặc sự vật có đặc điểm gì với ${target.simplified}.`
      };

    case "distinguish_two_images": {
      const other = pickVisualDistractors(1)[0];
      const opts = other
        ? stableShuffle([target.simplified, other.simplified], seed + 29)
        : [target.simplified];
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: other
          ? `So sánh Hình A (${target.viMeaning.split(";")[0]}) và Hình B (${other.viMeaning.split(";")[0]}). Chọn từ khớp với Hình A:`
          : `Chọn từ khớp với hình bên dưới:`,
        promptAssetId: target.assetId,
        promptAssetPath: target.assetPath,
        contrastAsset: other
          ? {
              value: other.simplified,
              labelVi: other.viMeaning.split(";")[0] ?? other.simplified,
              assetId: other.assetId ?? "",
              assetPath: other.assetPath ?? ""
            }
          : undefined,
        inputType: "choice",
        options: opts,
        acceptedAnswers: [target.simplified],
        explanationVi: other
          ? `Hình A là ${target.simplified} (${target.pinyinDisplay}); Hình B là ${other.simplified} (${other.pinyinDisplay}).`
          : `${target.simplified} (${target.pinyinDisplay}).`
      };
    }

    case "match_image_word": {
      const others = pickVisualDistractors(2);
      const cards: VisualOptionAsset[] = [target, ...others]
        .filter((x) => Boolean(x.assetPath && x.assetId))
        .map((x) => ({
          value: x.simplified,
          labelVi: x.viMeaning.split(";")[0] ?? x.simplified,
          assetId: x.assetId ?? "",
          assetPath: x.assetPath ?? ""
        }));
      return {
        mode,
        dimension: modeMeta.dimension,
        target,
        promptVi: `Ghép đúng hình minh họa khớp với nghĩa "${target.viMeaning.split(";")[0]}" (${target.simplified}):`,
        inputType: "image_choice",
        imageOptions: cards,
        acceptedAnswers: [target.simplified],
        explanationVi: `Hình khớp đúng với ${target.simplified} (${target.pinyinDisplay}): ${target.viMeaning}.`
      };
    }
  }
}

export function evaluateVocabDrillResponse(
  drill: GeneratedVocabDrill,
  userResponse: string
): boolean {
  const clean = userResponse.trim().replace(/[。，！？、.,!?\s]+/g, "");
  if (!clean) return false;
  if (
    drill.mode === "make_sentence" ||
    drill.mode === "dialogue_use" ||
    drill.mode === "image_make_sentence" ||
    drill.mode === "image_describe_action"
  ) {
    // Yêu cầu câu phải chứa từ mục tiêu và có độ dài tối thiểu lớn hơn chính từ mục tiêu
    return clean.includes(drill.target.simplified) && Array.from(clean).length >= Array.from(drill.target.simplified).length + 2;
  }
  return drill.acceptedAnswers.some(
    (ans) => ans.trim().replace(/[。，！？、.,!?\s]+/g, "").toLowerCase() === clean.toLowerCase()
  );
}
