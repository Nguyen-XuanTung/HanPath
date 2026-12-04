import type { ChineseDisplayMode, HskLevel } from "@domain/schemas";
import { computeMandarinToneSandhi, markedSyllableToNumbered } from "@domain/pinyin/pinyinEngine";

export interface LexiconEntryLite {
  pinyin: string;
  vi: string;
}

export interface AnnotationLexicon {
  words: Map<string, LexiconEntryLite>;
  chars: Map<string, LexiconEntryLite>;
  maxWordLen: number;
}

export interface ChineseAnnotationResult {
  hasChinese: boolean;
  isLikelyValidChinese: boolean;
  pinyin: string | null;
  glossVi: string | null;
  sandhiNotesVi: string[];
  honestyNoteVi?: string;
}

/**
 * Curated contextual polyphone & grammar-particle map (Hanyu Pinyin with tone marks).
 * Longest-match segmentation applies these BEFORE single-character fallback so phrases
 * like 银行 (yínháng), 行走 (xíngzǒu), 音乐 (yīnyuè), 快乐 (kuàilè), 觉得 (juéde), etc.
 * always get the right reading.
 */
const CONTEXTUAL_PHRASES: Record<string, { pinyin: string; vi: string }> = {
  "银行": { pinyin: "yínháng", vi: "ngân hàng" },
  "行走": { pinyin: "xíngzǒu", vi: "đi lại" },
  "步行": { pinyin: "bùxíng", vi: "đi bộ" },
  "旅行": { pinyin: "lǚxíng", vi: "du lịch" },
  "音乐": { pinyin: "yīnyuè", vi: "âm nhạc" },
  "乐器": { pinyin: "yuèqì", vi: "nhạc cụ" },
  "快乐": { pinyin: "kuàilè", vi: "vui vẻ" },
  "重新": { pinyin: "chóngxīn", vi: "làm lại, lại từ đầu" },
  "重复": { pinyin: "chóngfù", vi: "lặp lại" },
  "重要": { pinyin: "zhòngyào", vi: "quan trọng" },
  "重点": { pinyin: "zhòngdiǎn", vi: "trọng điểm" },
  "睡觉": { pinyin: "shuìjiào", vi: "ngủ" },
  "觉得": { pinyin: "juéde", vi: "cảm thấy" },
  "感觉": { pinyin: "gǎnjué", vi: "cảm giác" },
  "发觉": { pinyin: "fājué", vi: "phát giác" },
  "记得": { pinyin: "jìde", vi: "nhớ" },
  "便宜": { pinyin: "piányi", vi: "rẻ" },
  "方便": { pinyin: "fāngbiàn", vi: "thuận tiện" },
  "什么": { pinyin: "shénme", vi: "cái gì" },
  "喜欢": { pinyin: "xǐhuan", vi: "thích" },
  "朋友": { pinyin: "péngyou", vi: "bạn bè" },
  "先生": { pinyin: "xiānsheng", vi: "ông, anh, ngài" },
  "东西": { pinyin: "dōngxi", vi: "đồ đạc" },
  "时候": { pinyin: "shíhou", vi: "lúc, khi" },
  "地方": { pinyin: "dìfang", vi: "nơi, địa phương" },
  "知道": { pinyin: "zhīdao", vi: "biết" },
  "明白": { pinyin: "míngbai", vi: "hiểu rõ" },
  "意思": { pinyin: "yìsi", vi: "ý nghĩa" },
  "休息": { pinyin: "xiūxi", vi: "nghỉ ngơi" },
  "衣服": { pinyin: "yīfu", vi: "quần áo" },
  "妈妈": { pinyin: "māma", vi: "mẹ" },
  "爸爸": { pinyin: "bàba", vi: "bố" },
  "谢谢": { pinyin: "xièxie", vi: "cảm ơn" },
  "我们": { pinyin: "wǒmen", vi: "chúng tôi" },
  "你们": { pinyin: "nǐmen", vi: "các bạn" },
  "他们": { pinyin: "tāmen", vi: "họ" },
  "她们": { pinyin: "tāmen", vi: "họ (nữ)" },
  "学生": { pinyin: "xuésheng", vi: "học sinh" },
  "医院": { pinyin: "yīyuàn", vi: "bệnh viện" },
  "火车": { pinyin: "huǒchē", vi: "tàu hỏa" },
  "图书馆": { pinyin: "túshūguǎn", vi: "thư viện" },
  "咖啡": { pinyin: "kāfēi", vi: "cà phê" },
  "首都": { pinyin: "shǒudū", vi: "thủ đô" },
  "都会": { pinyin: "dōu huì", vi: "đều sẽ" },
  "都是": { pinyin: "dōu shì", vi: "đều là" },
  "都有": { pinyin: "dōu yǒu", vi: "đều có" },
  "都很": { pinyin: "dōu hěn", vi: "đều rất" },
  "都要": { pinyin: "dōu yào", vi: "đều muốn / đều phải" },
  "都能": { pinyin: "dōu néng", vi: "đều có thể" },
  "也都": { pinyin: "yě dōu", vi: "cũng đều" },
  "大家": { pinyin: "dàjiā", vi: "mọi người" },
  "归还": { pinyin: "guīhuán", vi: "trả lại" },
  "还书": { pinyin: "huánshū", vi: "trả sách" },
  "还有": { pinyin: "háiyǒu", vi: "còn có" },
  "还是": { pinyin: "háishi", vi: "hay là" },
  "长大": { pinyin: "zhǎngdà", vi: "lớn lên" },
  "成长": { pinyin: "chéngzhǎng", vi: "trưởng thành" },
  "长城": { pinyin: "Chángchéng", vi: "Vạn Lý Trường Thành" },
  "长短": { pinyin: "chángduǎn", vi: "dài ngắn" },
  "会计": { pinyin: "kuàijì", vi: "kế toán" },
  "开会": { pinyin: "kāihuì", vi: "họp" },
  "一直": { pinyin: "yìzhí", vi: "luôn luôn, đi thẳng" },
  "一起": { pinyin: "yìqǐ", vi: "cùng nhau" },
  "一点儿": { pinyin: "yìdiǎnr", vi: "một chút" },
  "有点儿": { pinyin: "yǒudiǎnr", vi: "hơi một chút" },
  "不是": { pinyin: "bú shì", vi: "không phải" },
  "不错": { pinyin: "bú cuò", vi: "khá tốt, không tệ" },
  "帮忙": { pinyin: "bāngmáng", vi: "giúp đỡ" },
  "帮助": { pinyin: "bāngzhù", vi: "giúp đỡ" },
  "合适": { pinyin: "héshì", vi: "phù hợp" },
  "适合": { pinyin: "shìhé", vi: "hợp với" },
  "认真地": { pinyin: "rènzhēn de", vi: "một cách chăm chỉ" },
  "慢慢地": { pinyin: "mànmàn de", vi: "chầm chậm" },
  "仔细地": { pinyin: "zǐxì de", vi: "tỉ mỉ" },
  "高兴地": { pinyin: "gāoxìng de", vi: "vui vẻ" },
  "安静地": { pinyin: "ānjìng de", vi: "yên tĩnh" },
  "说得": { pinyin: "shuō de", vi: "nói (mức độ)" },
  "写得": { pinyin: "xiě de", vi: "viết (mức độ)" },
  "跑得": { pinyin: "pǎo de", vi: "chạy (mức độ)" },
  "做得": { pinyin: "zuò de", vi: "làm (mức độ)" },
  "拿着": { pinyin: "názhe", vi: "đang cầm" },
  "带着": { pinyin: "dàizhe", vi: "đang mang theo" },
  "看着": { pinyin: "kànzhe", vi: "đang nhìn" },
  "听着": { pinyin: "tīngzhe", vi: "đang nghe" },
  "放着": { pinyin: "fàngzhe", vi: "đang đặt" },
  "坐着": { pinyin: "zuòzhe", vi: "đang ngồi" },
  "站着": { pinyin: "zhànzhe", vi: "đang đứng" },
  "穿着": { pinyin: "chuānzhe", vi: "đang mặc" },
  "呼吸着": { pinyin: "hūxīzhe", vi: "đang hít thở" },
  "西安": { pinyin: "Xī'ān", vi: "Tây An" },
  "平安": { pinyin: "píng'ān", vi: "bình an" },
  "女儿": { pinyin: "nǚ'ér", vi: "con gái" },
  "天安门": { pinyin: "Tiān'ānmén", vi: "Thiên An Môn" }
};

const CORE_SINGLE_CHARS: Record<string, LexiconEntryLite> = {
  "的": { pinyin: "de", vi: "của / định ngữ" },
  "地": { pinyin: "de", vi: "một cách (trạng ngữ)" },
  "得": { pinyin: "de", vi: "đến mức (bổ ngữ)" },
  "了": { pinyin: "le", vi: "rồi (trợ từ)" },
  "着": { pinyin: "zhe", vi: "đang (tiếp diễn)" },
  "过": { pinyin: "guo", vi: "đã từng" },
  "吗": { pinyin: "ma", vi: "không? (nghi vấn)" },
  "呢": { pinyin: "ne", vi: "thế / nhé" },
  "吧": { pinyin: "ba", vi: "nhé / đi" },
  "我": { pinyin: "wǒ", vi: "tôi" },
  "你": { pinyin: "nǐ", vi: "bạn" },
  "他": { pinyin: "tā", vi: "anh ấy" },
  "她": { pinyin: "tā", vi: "cô ấy" },
  "是": { pinyin: "shì", vi: "là" },
  "有": { pinyin: "yǒu", vi: "có" },
  "没": { pinyin: "méi", vi: "không có / chưa" },
  "不": { pinyin: "bù", vi: "không" },
  "一": { pinyin: "yī", vi: "một" },
  "二": { pinyin: "èr", vi: "hai (số đếm)" },
  "两": { pinyin: "liǎng", vi: "hai (trước lượng từ)" },
  "三": { pinyin: "sān", vi: "ba" },
  "在": { pinyin: "zài", vi: "ở, đang" },
  "和": { pinyin: "hé", vi: "và" },
  "把": { pinyin: "bǎ", vi: "đem, lấy (câu chữ bǎ)" },
  "被": { pinyin: "bèi", vi: "bị, được (bị động)" },
  "比": { pinyin: "bǐ", vi: "so với" },
  "很": { pinyin: "hěn", vi: "rất" },
  "也": { pinyin: "yě", vi: "cũng" },
  "都": { pinyin: "dōu", vi: "đều" },
  "个": { pinyin: "gè", vi: "cái, chiếc" },
  "本": { pinyin: "běn", vi: "quyển, cuốn" },
  "张": { pinyin: "zhāng", vi: "tấm, tờ" },
  "件": { pinyin: "jiàn", vi: "chiếc (áo), việc" },
  "杯": { pinyin: "bēi", vi: "cốc, ly" },
  "爱": { pinyin: "ài", vi: "yêu" },
  "茶": { pinyin: "chá", vi: "trà" },
  "水": { pinyin: "shuǐ", vi: "nước" },
  "书": { pinyin: "shū", vi: "sách" },
  "人": { pinyin: "rén", vi: "người" },
  "好": { pinyin: "hǎo", vi: "tốt, khỏe" },
  "吃": { pinyin: "chī", vi: "ăn" },
  "喝": { pinyin: "hē", vi: "uống" },
  "去": { pinyin: "qù", vi: "đi" },
  "来": { pinyin: "lái", vi: "đến" },
  "买": { pinyin: "mǎi", vi: "mua" },
  "卖": { pinyin: "mài", vi: "bán" },
  "看": { pinyin: "kàn", vi: "nhìn, xem, đọc" },
  "听": { pinyin: "tīng", vi: "nghe" },
  "说": { pinyin: "shuō", vi: "nói" },
  "写": { pinyin: "xiě", vi: "viết" },
  "读": { pinyin: "dú", vi: "đọc" },
  "学": { pinyin: "xué", vi: "học" },
  "大": { pinyin: "dà", vi: "to, lớn" },
  "小": { pinyin: "xiǎo", vi: "nhỏ, bé" },
  "多": { pinyin: "duō", vi: "nhiều" },
  "少": { pinyin: "shǎo", vi: "ít" },
  "间": { pinyin: "jiān", vi: "giữa, khoảng" },
  "找": { pinyin: "zhǎo", vi: "tìm" },
  "又": { pinyin: "yòu", vi: "lại (đã xảy ra)" },
  "再": { pinyin: "zài", vi: "lại, nữa (chưa xảy ra)" },
  "请": { pinyin: "qǐng", vi: "mời, xin" },
  "家": { pinyin: "jiā", vi: "nhà, gia đình" }
};

export function containsCjk(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

const PUNCT_MAP: Record<string, string> = {
  "，": ", ",
  "。": ".",
  "？": "?",
  "！": "!",
  "：": ": ",
  "、": ", ",
  "；": "; "
};

function shortViGloss(raw: string): string {
  const first = raw.split(/[;；]/)[0] ?? raw;
  return first.replace(/\s*\([^)]{0,40}\)\s*/g, " ").replace(/\s+/g, " ").trim();
}

function addSyllableApostrophes(syllables: string[]): string {
  if (syllables.length === 0) return "";
  let out = syllables[0]!;
  for (let i = 1; i < syllables.length; i++) {
    const s = syllables[i]!;
    if (/^[aāáǎàeēéěèoōóǒò]/i.test(s)) {
      out += `'${s}`;
    } else {
      out += s;
    }
  }
  return out;
}

function formatPhrasePinyin(rawPinyin: string, tokenLen: number): string {
  const cleaned = rawPinyin.trim().replace(/\s+/g, " ");
  if (cleaned.includes(" ") || tokenLen <= 1) return cleaned;
  return cleaned;
}

export function normalizeChineseDisplayMode(
  level: HskLevel,
  preferredMode: ChineseDisplayMode | undefined,
  context: "guided" | "practice" | "exam" | "corrective"
): ChineseDisplayMode {
  if (context === "exam") return "hanzi_only";
  if (context === "corrective") return "full";
  if (preferredMode) return preferredMode;
  if (level <= 2) return "full";
  if (level <= 4) return "hanzi_pinyin";
  return "hanzi_only";
}

/**
 * Annotates arbitrary Chinese input with contextual Hanyu Pinyin, glosses (only when
 * vocabulary coverage is credible), and spoken tone sandhi notes without fabricating meaning.
 */
export function annotateChineseText(
  text: string,
  lexicon: AnnotationLexicon | null
): ChineseAnnotationResult {
  const trimmed = text.trim();
  if (!trimmed || !containsCjk(trimmed)) {
    return {
      hasChinese: false,
      isLikelyValidChinese: false,
      pinyin: null,
      glossVi: null,
      sandhiNotesVi: [],
      honestyNoteVi: trimmed ? "Nội dung không phải tiếng Trung nên chưa thể tạo phiên âm Pinyin." : undefined
    };
  }

  const maxLen = Math.max(4, lexicon?.maxWordLen ?? 4);
  const pinyinParts: string[] = [];
  const glossParts: string[] = [];
  let cjkCount = 0;
  let matchedWordCjk = 0;
  let knownCharCjk = 0;

  let i = 0;
  while (i < trimmed.length) {
    const ch = trimmed[i]!;
    if (/[\u4e00-\u9fff]/.test(ch)) {
      let matchedToken = "";
      let matchedEntry: LexiconEntryLite | undefined;

      for (let len = Math.min(maxLen, trimmed.length - i); len >= 2; len--) {
        const sub = trimmed.slice(i, i + len);
        const cur = CONTEXTUAL_PHRASES[sub];
        if (cur) {
          matchedToken = sub;
          matchedEntry = cur;
          break;
        }
        const lexWord = lexicon?.words.get(sub);
        if (lexWord) {
          matchedToken = sub;
          matchedEntry = lexWord;
          break;
        }
      }

      if (matchedToken && matchedEntry) {
        cjkCount += matchedToken.length;
        matchedWordCjk += matchedToken.length;
        knownCharCjk += matchedToken.length;
        pinyinParts.push(formatPhrasePinyin(matchedEntry.pinyin, matchedToken.length));
        glossParts.push(shortViGloss(matchedEntry.vi));
        i += matchedToken.length;
        continue;
      }

      cjkCount += 1;
      const singleLex = lexicon?.chars.get(ch) ?? lexicon?.words.get(ch) ?? CORE_SINGLE_CHARS[ch];
      if (singleLex) {
        knownCharCjk += 1;
        pinyinParts.push(singleLex.pinyin);
        glossParts.push(shortViGloss(singleLex.vi));
      } else {
        pinyinParts.push("?");
      }
      i += 1;
    } else if (ch in PUNCT_MAP) {
      pinyinParts.push(PUNCT_MAP[ch]!);
      i += 1;
    } else if (/\s/.test(ch)) {
      i += 1;
    } else {
      pinyinParts.push(ch);
      i += 1;
    }
  }

  // Build readable pinyin string preserving punctuation attachments
  let pyOut = "";
  for (const part of pinyinParts) {
    if (/^[.,?!:;]/.test(part)) {
      pyOut = pyOut.trimEnd() + part;
    } else {
      pyOut += (pyOut && !pyOut.endsWith(" ") ? " " : "") + part;
    }
  }
  const hasUnknownSyllable = pyOut.includes("?");
  const finalPinyin = hasUnknownSyllable ? null : pyOut.trim();

  // Sandhi notes computed on pure CJK sequences when all syllables are known
  const sandhiNotesVi: string[] = [];
  if (finalPinyin) {
    const pureChars = Array.from(trimmed).filter((c) => /[\u4e00-\u9fff]/.test(c));
    const sylTokens = finalPinyin
      .replace(/[.,?!:;]/g, " ")
      .split(/\s+/)
      .flatMap((tok) => tok.split("'"))
      .filter((tok) => /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+$/i.test(tok));
    if (pureChars.length > 1 && pureChars.length === sylTokens.length) {
      const sandhi = computeMandarinToneSandhi(
        pureChars.join(""),
        sylTokens.map((s) => markedSyllableToNumbered(s))
      );
      sandhiNotesVi.push(...sandhi.appliedRulesVi);
    }
  }

  // Strict honesty for glossing: only emit lexical gloss if every character is covered
  // AND for sentences >= 4 chars we don't invent a fluent sentence translation from random char soup.
  const allCharsKnown = knownCharCjk === cjkCount && cjkCount > 0;
  const wordCoverage = cjkCount > 0 ? matchedWordCjk / cjkCount : 0;
  const isSingleLexeme =
    Boolean(CONTEXTUAL_PHRASES[trimmed] || lexicon?.words.get(trimmed) || (trimmed.length === 1 && allCharsKnown));

  if (isSingleLexeme) {
    const exact = CONTEXTUAL_PHRASES[trimmed] ?? lexicon?.words.get(trimmed) ?? CORE_SINGLE_CHARS[trimmed];
    return {
      hasChinese: true,
      isLikelyValidChinese: true,
      pinyin: exact ? formatPhrasePinyin(exact.pinyin, trimmed.length) : finalPinyin,
      glossVi: exact ? shortViGloss(exact.vi) : null,
      sandhiNotesVi
    };
  }

  // Reject mixed Latin noise or unsegmented multi-char gibberish
  const hasLatinNoise = /[a-zA-Z]{2,}/.test(trimmed);
  if (hasLatinNoise || !allCharsKnown || (cjkCount >= 4 && wordCoverage < 0.5)) {
    return {
      hasChinese: true,
      isLikelyValidChinese: !hasLatinNoise && allCharsKnown,
      pinyin: finalPinyin,
      glossVi: null,
      sandhiNotesVi,
      honestyNoteVi: hasLatinNoise
        ? "Câu có lẫn chữ Latin nên hệ thống không gán nghĩa tự động."
        : "Chưa đủ dữ liệu tách từ tin cậy để dịch tự động trọn câu này."
    };
  }

  const dedupedGloss = glossParts.filter(Boolean).join(" / ");
  return {
    hasChinese: true,
    isLikelyValidChinese: true,
    pinyin: finalPinyin,
    glossVi: dedupedGloss ? `Nghĩa từng cụm: ${dedupedGloss}` : null,
    sandhiNotesVi
  };
}

export { addSyllableApostrophes };
