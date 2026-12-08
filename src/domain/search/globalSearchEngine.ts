import type { HskLevel, VocabEntry } from "@domain/schemas";

export interface SearchIndexItem {
  id: string;
  kind:
    | "vocab"
    | "grammar"
    | "lesson"
    | "playbook"
    | "story_bank"
    | "chunk"
    | "story"
    | "serial"
    | "video"
    | "world"
    | "what_if"
    | "culture"
    | "idea";
  title: string;
  sub: string;
  zh: string;
  py: string;
  hsk: number;
  to: string;
  kw: string;
}

export const SEARCH_KIND_LABELS_VI: Record<SearchIndexItem["kind"], string> = {
  vocab: "Từ vựng",
  grammar: "Ngữ pháp",
  lesson: "Bài học",
  playbook: "Bộ khung",
  story_bank: "Story Bank",
  chunk: "Cụm từ",
  story: "Truyện ngắn",
  serial: "Truyện dài",
  video: "Video",
  world: "Khám phá",
  what_if: "What If?",
  culture: "Văn hóa",
  idea: "Ý tưởng"
};

const TONE_MARK_TO_PLAIN: Record<string, string> = {
  ā: "a",
  á: "a",
  ǎ: "a",
  à: "a",
  ē: "e",
  é: "e",
  ě: "e",
  è: "e",
  ī: "i",
  í: "i",
  ǐ: "i",
  ì: "i",
  ō: "o",
  ó: "o",
  ǒ: "o",
  ò: "o",
  ū: "u",
  ú: "u",
  ǔ: "u",
  ù: "u",
  ǖ: "u",
  ǘ: "u",
  ǚ: "u",
  ǜ: "u",
  ü: "u"
};

/**
 * Chuẩn hóa tiếng Việt không dấu (bao gồm đ/Đ -> d) để tìm kiếm linh hoạt trên bàn phím điện thoại.
 */
export function foldVi(input: string): string {
  return (input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

/**
 * Chuẩn hóa Pinyin (bỏ dấu thanh, số thanh 1-5, chuyển v/ü -> u, bỏ khoảng trắng/dấu nháy).
 */
export function foldPinyin(input: string): string {
  const lowered = (input || "").toLowerCase().replace(/v/g, "u").replace(/['’\s\-.,?!]+/g, "");
  let out = "";
  for (const ch of lowered) {
    if (ch >= "1" && ch <= "5") continue;
    out += TONE_MARK_TO_PLAIN[ch] ?? ch;
  }
  return out;
}

interface IntentRule {
  triggers: string[];
  boostTerms: string[];
  preferKinds?: Array<SearchIndexItem["kind"]>;
}

const INTENT_RULES: IntentRule[] = [
  {
    triggers: ["chu le", "dung le", "cach dung chu le", "trợ từ 了"],
    boostTerms: ["了"],
    preferKinds: ["grammar", "vocab", "playbook"]
  },
  {
    triggers: ["luong tu dem sach", "luong tu sach", "quyen sach"],
    boostTerms: ["本", "lượng từ"],
    preferKinds: ["vocab", "grammar", "playbook"]
  },
  {
    triggers: ["so thich", "noi ve so thich"],
    boostTerms: ["喜欢", "sở thích"],
    preferKinds: ["playbook", "idea", "vocab"]
  },
  {
    triggers: ["lap trinh", "cau chuyen lap trinh"],
    boostTerms: ["编程", "lập trình"],
    preferKinds: ["story_bank", "story", "playbook", "idea"]
  },
  {
    triggers: ["truyen de doc", "truyen ngan"],
    boostTerms: ["truyện"],
    preferKinds: ["story", "serial"]
  },
  {
    triggers: ["luon luon", "thuong xuyen", "luc nao cung"],
    boostTerms: ["总是", "一直", "经常", "常常"],
    preferKinds: ["grammar", "vocab"]
  },
  {
    triggers: ["da xong", "da roi", "chu da"],
    boostTerms: ["已经", "了"],
    preferKinds: ["grammar", "playbook"]
  },
  {
    triggers: ["phu dinh", "khong va chua", "dung lam", "khuyen ngan"],
    boostTerms: ["不", "没", "别"],
    preferKinds: ["grammar"]
  },
  {
    triggers: ["so sanh", "hon kem", "khong bang", "giong nhau"],
    boostTerms: ["比", "没有", "不如", "一样", "跟"],
    preferKinds: ["grammar", "playbook"]
  },
  {
    triggers: ["cau chu ba", "chu ba", "ba3"],
    boostTerms: ["把", "把字句"],
    preferKinds: ["grammar", "playbook"]
  },
  {
    triggers: ["bi dong", "cau chu bi", "chu bei"],
    boostTerms: ["被", "叫", "让"],
    preferKinds: ["grammar", "playbook"]
  },
  {
    triggers: ["bo ngu", "bo ngu ket qua", "bo ngu xu huong", "bo ngu kha nang", "bo ngu thoi luong"],
    boostTerms: ["补语", "结果", "趋向", "可能", "得"],
    preferKinds: ["grammar"]
  },
  {
    triggers: ["gan nhu", "xap xi", "tuong duong"],
    boostTerms: ["差不多"],
    preferKinds: ["grammar", "vocab"]
  },
  {
    triggers: ["chi can", "chi co", "dieu kien duy nhat", "cho du"],
    boostTerms: ["只要", "只有", "无论", "即使"],
    preferKinds: ["grammar", "playbook"]
  },
  {
    triggers: ["cang ngay cang", "cang ngay"],
    boostTerms: ["越来越", "越"],
    preferKinds: ["grammar", "playbook"]
  },
  {
    triggers: ["dang dien ra", "hanh dong dang"],
    boostTerms: ["正在", "着"],
    preferKinds: ["grammar"]
  },
  {
    triggers: ["vua moi", "vua nay"],
    boostTerms: ["刚", "刚才"],
    preferKinds: ["grammar", "vocab"]
  },
  {
    triggers: ["phan biet", "de nham", "khac gi"],
    boostTerms: ["Phân biệt", "phân biệt"],
    preferKinds: ["grammar"]
  },
  {
    triggers: ["video giao tiep", "video luyen nghe"],
    boostTerms: ["language_life", "video"],
    preferKinds: ["video"]
  }
];

export function vocabToSearchItem(v: VocabEntry): SearchIndexItem {
  return {
    id: v.id,
    kind: "vocab",
    title: v.simplified,
    sub: v.viMeaning,
    zh: v.simplified,
    py: `${v.pinyinDisplay} ${v.pinyinNumbered}`,
    hsk: v.hskLevel,
    to: "/vocabulary",
    kw: `${v.viMeaning} ${v.hanViet ?? ""} ${v.pinyinPlain} ${v.pinyinNumbered}`
  };
}

export function searchHanPathItems(params: {
  query: string;
  items: SearchIndexItem[];
  kindFilter?: "all" | "vocab_chunk" | "playbook_grammar" | "story" | "video" | "knowledge";
  userHskLevel?: HskLevel;
  limit?: number;
}): SearchIndexItem[] {
  const raw = params.query.trim();
  const limit = params.limit ?? 30;
  const filterItem = (it: SearchIndexItem) => {
    if (!params.kindFilter || params.kindFilter === "all") return true;
    if (params.kindFilter === "vocab_chunk") return it.kind === "vocab" || it.kind === "chunk";
    if (params.kindFilter === "playbook_grammar") {
      return it.kind === "playbook" || it.kind === "grammar" || it.kind === "story_bank" || it.kind === "lesson";
    }
    if (params.kindFilter === "story") return it.kind === "story" || it.kind === "serial";
    if (params.kindFilter === "video") return it.kind === "video";
    return it.kind === "world" || it.kind === "what_if" || it.kind === "culture" || it.kind === "idea";
  };

  const pool = params.items.filter(filterItem);
  if (!raw) return pool.slice(0, limit);

  const qLower = raw.toLowerCase();
  const qVi = foldVi(raw);
  const qPy = foldPinyin(raw);
  const qTokens = qVi.split(/\s+/).filter((t) => t.length >= 2 || /[\u4e00-\u9fff]/.test(t));

  // Extract explicit HSK level hint from query (e.g. "HSK 2")
  const hskMatch = qVi.match(/hsk\s*([1-6])/);
  const targetHsk = hskMatch ? Number(hskMatch[1]) : null;

  // Check curated natural intent expansion
  const matchedIntents = INTENT_RULES.filter((rule) =>
    rule.triggers.some((t) => qVi.includes(t))
  );

  const scored: Array<{ item: SearchIndexItem; score: number }> = [];
  for (const item of pool) {
    let score = 0;
    const itemVi = foldVi(`${item.title} ${item.sub} ${item.kw}`);
    const itemPy = foldPinyin(item.py);
    const pyRawTokens = item.py
      .toLowerCase()
      .split(/[\s,;|/]+/)
      .filter(Boolean);
    const pyFoldedTokens = pyRawTokens.map(foldPinyin).filter(Boolean);

    // Direct Hanzi exact or substring match
    if (/[\u4e00-\u9fff]/.test(raw)) {
      if (item.zh === raw || item.title === raw) score += 120;
      else if (item.zh.includes(raw) || item.title.includes(raw)) score += 75;
    }

    // Pinyin exact/numbered/plain match with syllable token priority
    if (qPy.length >= 2) {
      if (pyRawTokens.includes(qLower)) {
        score += 140;
        if (item.kind === "vocab") score += 30;
      } else if (pyFoldedTokens.includes(qPy)) {
        score += 105;
        if (item.kind === "vocab") score += 20;
      } else if (itemPy === qPy) {
        score += 100;
      } else if (itemPy.includes(qPy)) {
        score += 40;
      }
      if (!pyRawTokens.includes(qLower) && item.py.toLowerCase().includes(qLower)) {
        score += 35;
      }
    }

    // Vietnamese accented/unaccented phrase or token match
    if (qVi.length >= 2) {
      if (itemVi.includes(qVi)) score += 80;
      let tokHits = 0;
      for (const tok of qTokens) {
        if (tok === "hsk" || /^[1-6]$/.test(tok)) continue;
        if (itemVi.includes(tok) || item.zh.includes(tok)) tokHits += 1;
      }
      if (tokHits > 0) score += tokHits * 18;
    }

    // Curated intent match
    for (const intent of matchedIntents) {
      const hasTerm = intent.boostTerms.some(
        (b) => item.zh.includes(b) || item.title.includes(b) || itemVi.includes(foldVi(b))
      );
      if (hasTerm) score += 65;
      if (intent.preferKinds?.includes(item.kind)) score += 25;
    }

    if (score > 0 && targetHsk !== null) {
      if (item.hsk === targetHsk) score += 45;
      else score -= 15;
    } else if (score > 0 && params.userHskLevel) {
      if (item.hsk === params.userHskLevel) score += 20;
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.hsk - b.item.hsk);
  return scored.slice(0, limit).map((s) => s.item);
}
