import type { GrammarPoint, GrammarWordUsageEntry, HskLevel } from "@domain/schemas";

export interface DetectedGrammarMatch {
  grammarId: string;
  title: string;
  pattern: string;
  hskLevel: HskLevel;
  matchedText: string;
  simpleMeaningVi: string;
  structureFormula: string;
  priority: number;
}

interface GrammarDetectionRule {
  grammarId: string;
  label: string;
  test: (textZh: string) => string | null;
  priority: number;
}

const REGEX_DETECTION_RULES: GrammarDetectionRule[] = [
  {
    grammarId: "gh-3-yi-jiu",
    label: "刚……就…… / 一……就……",
    priority: 100,
    test: (s) => {
      const m = s.match(/(?:刚|一)[^。！？]{1,14}就/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-suiran-danshi",
    label: "虽然……但是……",
    priority: 98,
    test: (s) => {
      const m = s.match(/(?:虽然|尽管)[^。！？]{1,24}(?:但是|可是|却)/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-yinwei-suoyi",
    label: "因为……所以……",
    priority: 97,
    test: (s) => {
      const m = s.match(/(?:因为|由于)[^。！？]{1,24}所以/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-zhiyou-cai",
    label: "只有……才……",
    priority: 96,
    test: (s) => {
      const m = s.match(/只有[^。！？]{1,24}才/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-zhiyao-jiu",
    label: "只要……就……",
    priority: 96,
    test: (s) => {
      const m = s.match(/只要[^。！？]{1,24}就/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-ruguo-jiu",
    label: "如果……就……",
    priority: 95,
    test: (s) => {
      const m = s.match(/(?:如果|要是)[^。！？]{1,24}就/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-budan-erqie",
    label: "不但……而且……",
    priority: 95,
    test: (s) => {
      const m = s.match(/(?:不但|不仅|不光)[^。！？]{1,24}(?:而且|还|并且)/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-4-jishi-ye",
    label: "即使……也……",
    priority: 94,
    test: (s) => {
      const m = s.match(/(?:即使|就算|哪怕)[^。！？]{1,24}也/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-4-wulun-buguan-dou",
    label: "无论 / 不管……都……",
    priority: 94,
    test: (s) => {
      const m = s.match(/(?:无论|不管)[^。！？]{1,24}(?:都|也)/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-yibian-yibian",
    label: "一边……一边……",
    priority: 93,
    test: (s) => {
      const m = s.match(/一边[^。！？]{1,14}一边/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-chule-yiwai",
    label: "除了……以外",
    priority: 93,
    test: (s) => {
      const m = s.match(/除了[^。！？]{1,18}(?:以外|之外)/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-5-zhisuoyi-shiyinwei",
    label: "之所以……是因为……",
    priority: 96,
    test: (s) => {
      const m = s.match(/之所以[^。！？]{1,24}是因为/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-5-yuqi-buru",
    label: "与其……不如……",
    priority: 95,
    test: (s) => {
      const m = s.match(/与其[^。！？]{1,24}不如/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-5-ningke-yebu",
    label: "宁可……也不……",
    priority: 95,
    test: (s) => {
      const m = s.match(/宁可[^。！？]{1,24}也不/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-yue-yue",
    label: "越……越……",
    priority: 92,
    test: (s) => {
      const m = s.match(/越[^，。！？\s]{1,8}越/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-shi-de",
    label: "是……的",
    priority: 88,
    test: (s) => {
      const m = s.match(/是[^，。！？]{2,14}的[。！？]?$/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-compare-yiyang",
    label: "跟……一样",
    priority: 88,
    test: (s) => {
      const m = s.match(/(?:跟|和)[^，。！？]{1,10}(?:不)?一样/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-yuelaiyue",
    label: "越来越",
    priority: 87,
    test: (s) => (s.includes("越来越") ? "越来越" : null)
  },
  {
    grammarId: "gh-3-ba-sentence",
    label: "把字句",
    priority: 86,
    test: (s) => {
      const m = s.match(/把[\u4e00-\u9fff]{1,10}/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-3-bei-sentence",
    label: "被字句",
    priority: 86,
    test: (s) => {
      const m = s.match(/被[\u4e00-\u9fff]{1,10}/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-yijing",
    label: "已经",
    priority: 82,
    test: (s) => (s.includes("已经") ? "已经" : null)
  },
  {
    grammarId: "gh-1-zhengzai-zheng-zai",
    label: "正在",
    priority: 82,
    test: (s) => (s.includes("正在") ? "正在" : null)
  },
  {
    grammarId: "gh-3-yizhi",
    label: "一直",
    priority: 81,
    test: (s) => (s.includes("一直") ? "一直" : null)
  },
  {
    grammarId: "gh-3-zongshi",
    label: "总是",
    priority: 81,
    test: (s) => (s.includes("总是") ? "总是" : null)
  },
  {
    grammarId: "gh-3-chabuduo",
    label: "差不多",
    priority: 81,
    test: (s) => (s.includes("差不多") ? "差不多" : null)
  },
  {
    grammarId: "gh-3-gangcai",
    label: "刚才",
    priority: 80,
    test: (s) => (s.includes("刚才") ? "刚才" : null)
  },
  {
    grammarId: "gh-3-gang",
    label: "刚",
    priority: 75,
    test: (s) => (/刚[\u4e00-\u9fff]/.test(s) && !s.includes("刚才") ? "刚" : null)
  },
  {
    grammarId: "gh-2-haimei",
    label: "还没",
    priority: 80,
    test: (s) => (s.includes("还没") ? "还没" : null)
  },
  {
    grammarId: "gh-4-budebu",
    label: "不得不",
    priority: 80,
    test: (s) => (s.includes("不得不") ? "不得不" : null)
  },
  {
    grammarId: "gh-4-buyiding-budebu",
    label: "不一定 / 不得不",
    priority: 80,
    test: (s) => (s.includes("不一定") ? "不一定" : s.includes("不得不") ? "不得不" : null)
  },
  {
    grammarId: "gh-1-youdianr",
    label: "有点儿",
    priority: 79,
    test: (s) => (s.includes("有点儿") || s.includes("有点") ? "有点儿" : null)
  },
  {
    grammarId: "gh-2-yidianr",
    label: "一点儿",
    priority: 78,
    test: (s) => (s.includes("一点儿") ? "一点儿" : null)
  },
  {
    grammarId: "gh-3-comp-potential",
    label: "可能补语",
    priority: 83,
    test: (s) => {
      const m = s.match(/(?:看|听|买|找|记|做|吃|拿|想|说)[得不](?:懂|到|完|见|好|起|了|住)/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-comp-resultative",
    label: "结果补语",
    priority: 77,
    test: (s) => {
      const m = s.match(/(?:看|听|找|做|写|记|吃|买|学)[完懂到好错住会]/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-comp-directional",
    label: "趋向补语",
    priority: 77,
    test: (s) => {
      const m = s.match(/(?:走|跑|拿|带|回|出|进|上|下|过)[来去]/);
      return m ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-compare-bi-meiyou",
    label: "比字句",
    priority: 76,
    test: (s) => {
      const m = s.match(/[\u4e00-\u9fff]{1,6}比[\u4e00-\u9fff]{1,8}/);
      return m && !s.includes("比较") ? m[0] : null;
    }
  },
  {
    grammarId: "gh-2-jingchang",
    label: "经常",
    priority: 74,
    test: (s) => (s.includes("经常") ? "经常" : null)
  },
  {
    grammarId: "gh-2-youshihou",
    label: "有时候",
    priority: 74,
    test: (s) => (s.includes("有时候") ? "有时候" : s.includes("有时") ? "有时" : null)
  },
  {
    grammarId: "gh-3-mashang",
    label: "马上",
    priority: 74,
    test: (s) => (s.includes("马上") ? "马上" : null)
  },
  {
    grammarId: "gh-3-jile",
    label: "极了",
    priority: 74,
    test: (s) => (s.includes("极了") ? "极了" : null)
  },
  {
    grammarId: "gh-4-sile",
    label: "死了",
    priority: 74,
    test: (s) => (s.includes("死了") ? "死了" : null)
  },
  {
    grammarId: "gh-2-jiu",
    label: "就",
    priority: 65,
    test: (s) => (s.includes("就") ? "就" : null)
  },
  {
    grammarId: "gh-3-cai",
    label: "才",
    priority: 65,
    test: (s) => (s.includes("才") ? "才" : null)
  },
  {
    grammarId: "gh-1-du",
    label: "都",
    priority: 64,
    test: (s) => (s.includes("都") ? "都" : null)
  },
  {
    grammarId: "gh-1-hai",
    label: "还",
    priority: 63,
    test: (s) => (s.includes("还") && !s.includes("还是") && !s.includes("还没") ? "还" : null)
  },
  {
    grammarId: "gh-2-particle-guo",
    label: "过",
    priority: 62,
    test: (s) => (/[\u4e00-\u9fff]过(?:了|吗|吗？|\b|[^\u4e00-\u9fff])/.test(s) ? "过" : null)
  },
  {
    grammarId: "gh-2-particle-zhe",
    label: "着",
    priority: 62,
    test: (s) => (/[\u4e00-\u9fff]着/.test(s) ? "着" : null)
  },
  {
    grammarId: "gh-1-particle-le",
    label: "了",
    priority: 55,
    test: (s) => (s.includes("了") ? "了" : null)
  }
];

/**
 * Nhận diện các điểm ngữ pháp xuất hiện tự nhiên trong một câu hoặc đoạn văn tiếng Trung.
 * Chỉ giữ kết quả có dẫn chứng trực tiếp trong văn bản nguồn.
 */
export function detectGrammarInText(
  textZh: string,
  grammarIndex: GrammarPoint[],
  maxLevel?: HskLevel,
  limit = 6
): DetectedGrammarMatch[] {
  const clean = (textZh || "").trim();
  if (!clean || grammarIndex.length === 0) return [];

  const byId = new Map(grammarIndex.map((g) => [g.id, g]));
  const matches: DetectedGrammarMatch[] = [];
  const seenIds = new Set<string>();

  for (const rule of REGEX_DETECTION_RULES) {
    const hit = rule.test(clean);
    if (!hit) continue;
    const g =
      byId.get(rule.grammarId) ??
      grammarIndex.find(
        (x) =>
          x.hanziHeadword === rule.label ||
          x.pattern === rule.label ||
          x.title.includes(rule.label)
      );
    if (!g || seenIds.has(g.id)) continue;
    if (maxLevel && g.hskLevel > maxLevel + 1) continue;
    seenIds.add(g.id);
    matches.push({
      grammarId: g.id,
      title: g.title,
      pattern: g.pattern,
      hskLevel: g.hskLevel,
      matchedText: hit,
      simpleMeaningVi: g.simpleMeaningVi,
      structureFormula: g.structureFormula,
      priority: rule.priority
    });
  }

  matches.sort((a, b) => b.priority - a.priority || a.hskLevel - b.hskLevel);
  return matches.slice(0, limit);
}

function foldPlainPinyin(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ü/g, "u")
    .replace(/[^a-z]/g, "");
}

/**
 * Tra cứu phần "Cách dùng và ngữ pháp" cho một từ trong Dictionary Drawer / Dictionary Page.
 */
export function lookupWordGrammarUsages(
  query: string,
  wordIndex: GrammarWordUsageEntry[]
): GrammarWordUsageEntry[] {
  const q = query.trim().toLowerCase();
  if (!q || wordIndex.length === 0) return [];
  const exact = wordIndex.filter((w) => w.word === q || w.pinyin.toLowerCase() === q);
  if (exact.length > 0) return exact.slice(0, 4);
  const qPy = foldPlainPinyin(q);
  // An entry inside the query counts only when it has two characters or more (虽然 in 虽然下雨): a one-character
  // function word inside a compound is another word (个 in 个子, 地 in 地方, 了 in 了解).
  return wordIndex
    .filter(
      (w) =>
        (q.length >= 1 && /[\u4e00-\u9fff]/.test(q) && (w.word.includes(q) || (Array.from(w.word).length >= 2 && q.includes(w.word)))) ||
        (qPy.length >= 2 && foldPlainPinyin(w.pinyin) === qPy)
    )
    .slice(0, 3);
}
