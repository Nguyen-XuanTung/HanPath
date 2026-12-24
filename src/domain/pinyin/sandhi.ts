/**
 * HanPath pinyin convention for display: tone marks, neutral tone unmarked, and the
 * tone change of 一 and 不 written as spoken (一个 yí gè, 一杯 yì bēi, 不是 bú shì),
 * the convention used by most Chinese textbooks for learners.
 *
 * The source data mixes both conventions. This module only rewrites a syllable when the
 * Chinese text and the pinyin can be aligned one character to one syllable; otherwise the
 * original pinyin is returned unchanged. Ordinals, dates and numbers keep yī.
 *
 * Self-contained on purpose (no imports) so build scripts can run it with plain Node.
 */

const INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s", "y", "w"];
const FINALS = new Set([
  "a", "o", "e", "ai", "ei", "ao", "ou", "an", "en", "ang", "eng", "ong", "er", "i", "ia", "ie", "iao", "iu", "ian", "in", "iang", "ing", "iong",
  "u", "ua", "uo", "uai", "ui", "uan", "un", "uang", "ueng", "v", "ve", "van", "vn", "ue", "uen", "iou", "uei", "io"
]);
const MARKS: Record<string, [string, number]> = {
  "ā": ["a", 1], "á": ["a", 2], "ǎ": ["a", 3], "à": ["a", 4],
  "ē": ["e", 1], "é": ["e", 2], "ě": ["e", 3], "è": ["e", 4],
  "ī": ["i", 1], "í": ["i", 2], "ǐ": ["i", 3], "ì": ["i", 4],
  "ō": ["o", 1], "ó": ["o", 2], "ǒ": ["o", 3], "ò": ["o", 4],
  "ū": ["u", 1], "ú": ["u", 2], "ǔ": ["u", 3], "ù": ["u", 4],
  "ǖ": ["v", 1], "ǘ": ["v", 2], "ǚ": ["v", 3], "ǜ": ["v", 4], "ü": ["v", 0]
};

function plain(s: string): string {
  let out = "";
  for (const ch of s.toLowerCase()) out += MARKS[ch]?.[0] ?? ch;
  return out;
}

export function syllableTone(s: string): number {
  for (const ch of s.toLowerCase()) { const m = MARKS[ch]; if (m && m[1]) return m[1]; }
  return 0;
}

function validSyllable(p: string): boolean {
  if (FINALS.has(p) && !p.startsWith("i") && !p.startsWith("u") && !p.startsWith("v")) return true;
  for (const ini of INITIALS) {
    if (p.startsWith(ini)) {
      const fin = p.slice(ini.length);
      if (!fin) return false;
      if (ini === "y" || ini === "w") return FINALS.has(fin) || FINALS.has("i" + fin) || FINALS.has("u" + fin);
      return FINALS.has(fin);
    }
  }
  return false;
}

export interface PinyinSyllable { text: string; start: number; end: number; erhua: boolean }

/** Splits one pinyin run of letters (no spaces) into syllables, or null if impossible. */
function splitRun(run: string, offset: number): PinyinSyllable[] | null {
  const p = plain(run);
  const memo = new Map<number, PinyinSyllable[] | null>();
  const go = (i: number): PinyinSyllable[] | null => {
    if (i === p.length) return [];
    if (memo.has(i)) return memo.get(i)!;
    let result: PinyinSyllable[] | null = null;
    // Erhua: a final r (nǎr, yìdiǎnr, yíhuìr) belongs to the syllable before it.
    const tail = p.slice(i);
    if (tail.length > 1 && tail.length <= 7 && tail.endsWith("r") && tail !== "er" && validSyllable(tail.slice(0, -1))) {
      result = [{ text: run.slice(i), start: offset + i, end: offset + p.length, erhua: true }];
    }
    // Longest valid syllable first, backtracking when the rest cannot be split.
    for (let len = Math.min(6, p.length - i); len >= 1 && !result; len--) {
      const piece = p.slice(i, i + len);
      if (!validSyllable(piece)) continue;
      const rest = go(i + len);
      if (rest) result = [{ text: run.slice(i, i + len), start: offset + i, end: offset + i + len, erhua: false }, ...rest];
    }
    memo.set(i, result);
    return result;
  };
  return go(0);
}

export function splitPinyin(pinyin: string): PinyinSyllable[] | null {
  const out: PinyinSyllable[] = [];
  const re = /[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pinyin))) {
    const parts = splitRun(m[0], m.index);
    if (!parts) return null;
    out.push(...parts);
  }
  return out;
}

const HAN = /\p{Script=Han}/u;

/** Pairs each Han character with its syllable index, or null when they do not line up. */
export function alignHanziPinyin(zh: string, pinyin: string): { chars: string[]; sylls: PinyinSyllable[]; map: number[] } | null {
  if (/[0-9０-９]/.test(zh)) return null;
  const chars = Array.from(zh).filter((c) => HAN.test(c));
  const sylls = splitPinyin(pinyin);
  if (!sylls) return null;
  const map: number[] = [];
  let s = 0;
  for (let c = 0; c < chars.length; c++) {
    const syl = sylls[s];
    if (!syl) return null;
    map.push(s);
    if (syl.erhua && chars[c + 1] === "儿") { map.push(s); c++; }
    s++;
  }
  return s === sylls.length ? { chars, sylls, map } : null;
}

const NUMERAL = new Set(Array.from("零〇一二三四五六七八九十"));
const YI_KEEP_BEFORE = new Set(Array.from("第统唯初期周之万百千"));
const YI_KEEP_NEXT = new Set(Array.from("月号日楼层等"));

function withTone(syl: string, base: "yi" | "bu", tone: number): string {
  const vowel = base === "yi" ? ["ī", "í", "ǐ", "ì"] : ["ū", "ú", "ǔ", "ù"];
  const upper = syl[0] === syl[0]?.toUpperCase();
  const word = (base === "yi" ? "y" : "b") + vowel[tone - 1];
  return upper ? word[0]!.toUpperCase() + word.slice(1) : word;
}

/** Rewrites 一 and 不 syllables to the spoken tone when the context is unambiguous. */
export function normalizeYiBu(zh: string, pinyin: string): string {
  if (!pinyin || !(zh.includes("一") || zh.includes("不"))) return pinyin;
  const aligned = alignHanziPinyin(zh, pinyin);
  if (!aligned) return pinyin;
  const { chars, sylls, map } = aligned;
  // Position of each Han character in zh: neighbours across punctuation do not affect each other.
  const at: number[] = [];
  Array.from(zh).forEach((c, i) => { if (HAN.test(c)) at.push(i); });
  const edits: Array<[number, number, string]> = [];
  for (let c = 0; c < chars.length; c++) {
    const ch = chars[c];
    if (ch !== "一" && ch !== "不") continue;
    const syl = sylls[map[c]!]!;
    const base = plain(syl.text);
    if ((ch === "一" && base !== "yi") || (ch === "不" && base !== "bu")) continue;
    const tone = syllableTone(syl.text);
    if (tone === 0) continue; // neutral 不 in 对不起, 一 in 看一看: leave as written
    const nextIdx = map[c + 1];
    // The next character must belong to the next syllable (not the same erhua syllable).
    if (nextIdx === undefined || nextIdx === map[c]) continue;
    if (at[c + 1] !== at[c]! + 1) continue;
    const nextChar = chars[c + 1]!;
    const prevChar = c > 0 && at[c - 1] === at[c]! - 1 ? chars[c - 1]! : "";
    const nextTone = syllableTone(sylls[nextIdx]!.text);
    let target = tone;
    if (ch === "不") {
      target = nextTone === 4 ? 2 : nextTone === 0 ? tone : 4;
    } else {
      // 看一看 keeps its neutral or written 一; 一个一个, 一段一段 repeat a numeral phrase, so the second 一 changes too.
      const repeatedMeasure = prevChar === nextChar && c >= 2 && chars[c - 2] === "一" && at[c - 2] === at[c]! - 2;
      if (YI_KEEP_BEFORE.has(prevChar) || NUMERAL.has(prevChar) || NUMERAL.has(nextChar) || (prevChar === nextChar && !repeatedMeasure)) continue;
      if (YI_KEEP_NEXT.has(nextChar)) continue;
      if (nextChar === "点" && chars[c + 2] !== "儿") continue;
      if (nextChar === "年" && chars[c + 2] === "级") continue;
      if (nextTone === 4 || (nextTone === 0 && nextChar === "个")) target = 2;
      else if (nextTone >= 1 && nextTone <= 3) target = 4;
      else continue;
    }
    if (target !== tone) edits.push([syl.start, syl.end, withTone(syl.text, ch === "一" ? "yi" : "bu", target)]);
  }
  let out = pinyin;
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + text + out.slice(end);
  return out;
}
