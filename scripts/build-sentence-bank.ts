/**
 * Builds public/data/sentences/: for every vocabulary entry, the example sentences
 * already present in the project, gathered, checked and ordered for reading aloud.
 * Output is split by lesson (sentences/lessons/<lessonId>.json, at most about 300 KB).
 * Each word lists basic sentences first and extended ones after, easiest first in each part, with glosses
 * for the words not yet taught. Difficulty is read at the lesson that teaches the word (difficultyAt):
 * the words not yet taught, weighted by level; the grammar constructions taught only later; the length
 * against what the vocabulary's own examples use at that level; the clauses; and lines that lean on the
 * line before them;
 * and the full vocabulary entries are copied per lesson too (vocab/lessons/<lessonId>.json),
 * so a lesson or word page loads one small file instead of a 2-11 MB level file.
 * curriculum/lesson-words.json maps each lesson to its word ids for both.
 * No sentence is written or translated here.
 *
 * Sources (all existing project data): the entry's own examples and sense examples,
 * Grammar Academy handbook examples, dialogues and corrected sentences, the examples and corrected
 * sentences of the grammar points (grammar/hsk1-6.json) and the near-synonym contrast pairs
 * (grammar/comparisons.json), the dialogue lines of the 295 legacy lessons, and the dialogue, reading
 * and reflex lines written for the 4.0 lesson overlays (public/data/curriculum/v4).
 * readings.json and translations.json are excluded: the survey of 2026-12-19 found templated and
 * ungrammatical sentences in both. Grammar exercises are excluded (some sentences are wrong on purpose or
 * have blanks), and so are the stories (machine pinyin, sentences that need the story around them).
 *
 * Run: node scripts/build-sentence-bank.ts
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { alignHanziPinyin, normalizeYiBu, syllableTone } from "../src/domain/pinyin/sandhi.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the data files are untyped JSON of several shapes
type Raw = Record<string, any>;
const root = new URL("../public/data/", import.meta.url);
const read = (p: string): Raw => JSON.parse(readFileSync(new URL(p, root), "utf8"));

interface Pooled { zh: string; py: string; vi: string; src: "vocab" | "grammar" | "dialogue" | "lesson"; ref: string; sp?: string; ownerIds: Set<string>; senseOf: Map<string, string>; level: number }
interface Entry { id: string; w: string; L: number; py: string; pos: string; senses: number; vi: string; raw: Raw; extra?: true }

const HAN = /\p{Script=Han}/u;
const hanCount = (s: string) => Array.from(s).filter((c) => HAN.test(c)).length;
const norm = (s: string) => Array.from(s).filter((c) => HAN.test(c) || /[A-Za-z0-9]/.test(c)).join("");
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ü/g, "v").toLowerCase().replace(/[^a-z]/g, "");
/**
 * A meaning short enough for a gloss: the first part before ";", without bracketed labels ("(tính từ)", "(máy bay)"),
 * then whole comma parts up to 36 characters. Never empty and never cut inside a word: "(máy bay) cất cánh" gives
 * "cất cánh", a first part over 40 characters ends at a space with "…".
 */
function shortVi(s: string): string {
  const head = (s.split(/[;；]/)[0] ?? s).trim();
  const core = head.replace(/\s*[(（][^)）]*([)）]|$)/g, " ").replace(/\s+/g, " ").trim() || head.replace(/[()（）]/g, "").trim();
  const parts = core.split(/\s*[,，]\s*/).filter(Boolean);
  let out = parts[0] ?? "";
  for (const p of parts.slice(1)) { if (out.length + 2 + p.length > 36) break; out += ", " + p; }
  if (out.length > 40) { const cut = out.slice(0, 40); out = cut.slice(0, Math.max(cut.lastIndexOf(" "), 1)).replace(/[\s,.;:]+$/, "") + "…"; }
  return out;
}

// ---- vocabulary
const entries: Entry[] = [];
for (let L = 1; L <= 6; L++) for (const v of read(`vocab/hsk${L}.json`) as Raw[]) {
  entries.push({ id: v.id, w: v.simplified, L, py: v.pinyinDisplay ?? "", pos: v.pos ?? "", senses: (v.senses ?? []).length, vi: v.viMeaning ?? "", raw: v });
}
// Entries HanPath wrote for words of 新HSK教程3 that the HSK lists lack (服务台, 充电宝): level 0 (no HSK level in glosses);
// they belong to the textbook track only.
const extraVocab = existsSync(new URL("vocab/extra.json", root)) ? read("vocab/extra.json") as Raw[] : [];
for (const v of extraVocab) entries.push({ id: v.id, w: v.simplified, L: 0, py: v.pinyinDisplay ?? "", pos: v.pos ?? "", senses: (v.senses ?? []).length, vi: v.viMeaning ?? "", raw: v, extra: true });
const byWord = new Map<string, Entry[]>();
for (const e of entries) byWord.set(e.w, [...(byWord.get(e.w) ?? []), e]);
const wordLevel = new Map<string, number>();
// Words the textbook added (服务台, 哈哈) segment as words; outside the HSK lists they weigh as level 7.
/** On a track that does not teach them, such words read as known once their characters are (like 尺码). */
const extraWords = new Set(entries.filter((e) => e.extra).map((e) => e.w));
for (const e of entries) wordLevel.set(e.w, Math.min(wordLevel.get(e.w) ?? 9, e.extra ? 7 : e.L));
const maxLen = Math.max(...entries.map((e) => e.w.length));
/**
 * Erhua words are often written without 儿 (面条 for 面条儿, 聊天 for 聊天儿, 小偷 for 小偷儿). Where no entry has the
 * shorter form, it is the same word, said without the final r. Not 一点, 一块, 一会: after 一 they are also a number and
 * a measure word (十一点, 一块面包).
 */
const erhuaOf = new Map<string, Entry>();
for (const e of entries) {
  const base = e.w.slice(0, -1);
  if (e.w.length < 3 || !e.w.endsWith("儿") || byWord.has(base) || base.startsWith("一")) continue;
  if (alignHanziPinyin(base, e.py.replace(/r$/, ""))) erhuaOf.set(base, e);
}
for (const [base, e] of erhuaOf) { byWord.set(base, [e]); wordLevel.set(base, e.L); }
/** The written form a token stands for: 面条 is 面条儿. */
const formOf = (w: string) => erhuaOf.get(w)?.w ?? w;

const MEASURE_BEFORE = new Set(Array.from("零一二三四五六七八九十百千万多两几这那每哪"));
const NUMERAL = new Set(Array.from("零一二三四五六七八九十百千万两几"));
const AFTER_NUMERAL_NOT = new Set(["十分", "千万", "万一"]);

// ---- segmentation rules (content/v4/segmentation.txt): boundaries the fewest-words split gets wrong, words kept
// whole only in some contexts (有才能 but 才能说好), and compounds no entry owns (尺码, 死记硬背, 上海).
interface SegRule { rx: RegExp; cuts: number[]; keeps: Array<[number, number]>; weight: number }
const segRules: SegRule[] = [];
/** Words that are no entry but stay whole, so that no character inside them is read as a word. */
const opaqueWords = new Set<string>();
for (const raw of readFileSync(new URL("../content/v4/segmentation.txt", import.meta.url), "utf8").split(/\r?\n/)) {
  for (const item of raw.replace(/#.*/, "").trim().split(/\s+/).filter(Boolean)) {
    let src = "", units = 0, open = -1, word = "";
    const cuts: number[] = [], keeps: Array<[number, number]> = [];
    for (let i = 0; i < item.length; i++) {
      const c = item[i]!;
      if (c === "|") cuts.push(units);
      else if (c === "{") { open = units; word = ""; }
      else if (c === "}") { keeps.push([open, units]); if (!wordLevel.has(word)) opaqueWords.add(word); open = -1; }
      else if (c === "[") { const j = item.indexOf("]", i); src += item.slice(i, j + 1); i = j; units++; }
      else if (c === "^" && i === 0) src += "^";
      else if (c === "$" && i === item.length - 1) src += "$";
      else { src += c.replace(/[.*+?()\\]/g, "\\$&"); units++; if (open >= 0) word += c; }
    }
    segRules.push({ rx: new RegExp(src, "gu"), cuts, keeps, weight: units + (src.startsWith("^") ? 1 : 0) + (src.endsWith("$") ? 1 : 0) });
  }
}
/**
 * Han positions where a boundary must fall, and positions inside a word kept whole. Where both meet, the rule with
 * more context wins: 有{才能} over 才|能, 预算|了 over a kept 算了.
 */
function constraints(zh: string): { cut: Set<number>; inner: Set<number> } {
  const before: number[] = [];
  let h = 0;
  for (const c of zh) { before.push(h); if (HAN.test(c)) h++; }
  before.push(h);
  const cutW = new Map<number, number>(), innerW = new Map<number, number>();
  const raise = (m: Map<number, number>, p: number, w: number) => m.set(p, Math.max(m.get(p) ?? 0, w));
  // No word runs across punctuation or a non-Han character: 李明，明天见 is not 明明, 聊聊天，真是 is not 天真.
  {
    let k = 0, prevHan = true;
    for (const c of zh) { const han = HAN.test(c); if (han) { if (!prevHan && k > 0) cutW.set(k, Infinity); k++; } prevHan = han; }
  }
  for (const r of segRules) {
    r.rx.lastIndex = 0;
    for (let m = r.rx.exec(zh); m; m = r.rx.exec(zh)) {
      const at = Array.from(zh.slice(0, m.index)).length;
      for (const c of r.cuts) raise(cutW, before[at + c]!, r.weight);
      for (const [a, b] of r.keeps) for (let p = before[at + a]! + 1; p < before[at + b]!; p++) raise(innerW, p, r.weight);
      r.rx.lastIndex = m.index + 1;
    }
  }
  const cut = new Set<number>(), inner = new Set<number>();
  for (const [p, w] of cutW) if (w >= (innerW.get(p) ?? 0)) cut.add(p);
  for (const [p, w] of innerW) if (w > (cutW.get(p) ?? 0)) inner.add(p);
  return { cut, inner };
}

/**
 * Fewest-words segmentation over the vocabulary (Han characters only; indexes count Han characters).
 * Greedy longest match misreads 这家电视台 as 这 家电 视 台; the fewest-words split gives 这 家 电视台.
 * Ties go to the split whose words have the lower HSK levels: 当作家 is 当 作家, 不符合 is 不 符合.
 * The rules above come first; a sentence they would leave unsplittable is split without them.
 */
function segment(zh: string, ruled = true): Array<{ w: string; start: number }> {
  const chars = Array.from(zh).filter((c) => HAN.test(c));
  const n = chars.length;
  const { cut, inner } = ruled ? constraints(zh) : { cut: new Set<number>(), inner: new Set<number>() };
  const best: Array<{ cost: number; lv: number; len: number }> = [{ cost: 0, lv: 0, len: 0 }];
  for (let i = 1; i <= n; i++) {
    let b = { cost: Infinity, lv: Infinity, len: 1 };
    if (inner.has(i)) { best.push(b); continue; }
    for (let len = 1; len <= Math.min(maxLen, i); len++) {
      const j = i - len;
      if (inner.has(j)) continue;
      const w = chars.slice(j, i).join("");
      if (len > 1) {
        if (!wordLevel.has(w) && !opaqueWords.has(w)) continue;
        let crosses = false;
        for (let p = j + 1; p < i && !crosses; p++) crosses = cut.has(p);
        if (crosses) continue;
        // A measure word 个 after a numeral or demonstrative never starts a word: 两个人 is 两 个 人.
        if (chars[j] === "个" && j > 0 && MEASURE_BEFORE.has(chars[j - 1]!)) continue;
        // After a numeral these are numbers, not adverbs: 八十分 is 八 十 分, not 八 十分 (but 两千克 keeps 千克).
        if (AFTER_NUMERAL_NOT.has(w) && j > 0 && NUMERAL.has(chars[j - 1]!)) continue;
      }
      const prev = best[j]!;
      const cost = prev.cost + 1, lv = prev.lv + (wordLevel.get(w) ?? 7);
      if (cost < b.cost || (cost === b.cost && lv < b.lv)) b = { cost, lv, len };
    }
    best.push(b);
  }
  if (ruled && best[n]!.cost === Infinity) return segment(zh, false);
  const out: Array<{ w: string; start: number }> = [];
  for (let i = n; i > 0; i -= best[i]!.len) out.push({ w: chars.slice(i - best[i]!.len, i).join(""), start: i - best[i]!.len });
  return out.reverse();
}

// Checking a rule: node scripts/build-sentence-bank.ts --seg 不得以任何理由 几天才能送到 prints the split and stops.
if (process.argv[2] === "--seg") {
  for (const zh of process.argv.slice(3)) console.log(segment(zh).map((t) => t.w).join(" | "));
  process.exit(0);
}

// ---- pool
const pool = new Map<string, Pooled>();
const rejected = { noPinyinOrVi: 0, placeholder: 0, length: 0 };
function add(r: Raw | undefined, src: Pooled["src"], ref: string, level: number, owner?: string, senseId?: string, sp?: string) {
  if (!r || typeof r.zh !== "string") return;
  const zh = r.zh.trim(), py = String(r.pinyin ?? "").trim(), vi = String(r.vi ?? "").trim();
  if (!py || !vi) { rejected.noPinyinOrVi++; return; }
  if (/……|\.\.\.|___|\{|\}/.test(zh)) { rejected.placeholder++; return; }
  const n = hanCount(zh);
  if (n < 3 || n > 48) { rejected.length++; return; }
  const key = norm(zh);
  let p = pool.get(key);
  if (!p) { p = { zh, py: normalizeYiBu(zh, py), vi, src, ref, sp, ownerIds: new Set(), senseOf: new Map(), level }; pool.set(key, p); }
  // The data copies a word's own examples into its first sense, and lists the sentence again under the sense it
  // shows (一部新电影 under 部 "bộ, phòng, ban" and under 部 the measure word): the last sense that lists it wins.
  if (owner) { p.ownerIds.add(owner); if (senseId) p.senseOf.set(owner, senseId); }
}
for (const e of entries) {
  const v = e.raw;
  const L = e.L || 3;
  for (const s of v.senses ?? []) for (const x of s.examples ?? []) add(x, "vocab", x.id ?? e.id, L, e.id, s.senseId);
  for (const x of v.examples ?? []) add(x, "vocab", x.id ?? e.id, L, e.id);
  add(v.basicExample, "vocab", v.basicExample?.id ?? e.id, L, e.id);
  add(v.advancedExample, "vocab", v.advancedExample?.id ?? e.id, L, e.id);
}
for (let L = 1; L <= 6; L++) {
  for (const g of read(`grammar/handbook-hsk${L}.json`) as Raw[]) {
    for (const u of g.usages ?? []) for (const x of u.examples ?? []) add(x, "grammar", g.id, L);
    for (const d of g.dialogues ?? []) for (const x of d.lines ?? []) add(x, "grammar", g.id, L, undefined, undefined, x.speaker);
    for (const c of g.commonErrors ?? []) add({ zh: c.correctZh, pinyin: c.correctPinyin, vi: c.correctVi }, "grammar", g.id, L);
  }
  for (const l of read(`lessons/hsk${L}.json`) as Raw[]) for (const d of l.dialogues ?? []) for (const x of d.lines ?? []) add(x, "dialogue", l.id, L, undefined, undefined, x.speaker);
}
// Grammar points: their easy and advanced examples and corrected sentences, and the sentence pairs that contrast near
// synonyms (grammar/comparisons.json).
for (const g of read("grammar/hsk1-6.json") as Raw[]) {
  const L = Number(g.introLevel ?? g.hskLevel ?? 1);
  for (const x of [...(g.easyExamples ?? []), ...(g.advancedExamples ?? [])]) add(x, "grammar", g.id, L);
  for (const c of g.commonErrors ?? []) add({ zh: c.correctZh, pinyin: c.correctPinyin, vi: c.correctVi }, "grammar", g.id, L);
}
for (const c of read("grammar/comparisons.json") as Raw[]) for (const p of c.contrastPairs ?? []) for (const x of p.sentences ?? []) add(x, "grammar", String(c.id ?? "comparison"), Number(c.hskLevel ?? c.level ?? 3));
// 4.0 overlays: lines written for one lesson, already in spoken-tone pinyin.
const overlayIndex = existsSync(new URL("curriculum/v4/index.json", root)) ? read("curriculum/v4/index.json") : { lessons: [] };
for (const id of overlayIndex.lessons as string[]) {
  const o = read(`curriculum/v4/lessons/${id}.json`);
  const L = Number(/^hp3-h(\d)/.exec(id)?.[1] ?? 1);
  const line = (x: Raw, sp?: string) => add({ zh: x.zh, pinyin: x.py, vi: x.vi }, "lesson", id, L, undefined, undefined, sp);
  for (const d of o.dialogues ?? []) for (const x of d.lines ?? []) line(x, x.sp);
  for (const x of o.reading?.lines ?? []) line(x);
  for (const x of o.reflexes ?? []) if (/\p{Script=Han}{3}/u.test(x.zh)) line(x);
}

// Lessons written for 新HSK教程3 (scripts/textbook2026/compile_lessons.py): texts, and the examples of each language point.
const textbook = existsSync(new URL("curriculum/textbook-2026/hsk3.json", root)) ? read("curriculum/textbook-2026/hsk3.json") : { lessons: [] };
const textbookLessons = textbook.lessons as Raw[];
const textbookOverlays = existsSync(new URL("curriculum/textbook-2026/lessons/index.json", root)) ? read("curriculum/textbook-2026/lessons/index.json").lessons as string[] : [];
for (const id of textbookOverlays) {
  const o = read(`curriculum/textbook-2026/lessons/${id}.json`);
  const line = (x: Raw, sp?: string) => add({ zh: x.zh, pinyin: x.py, vi: x.vi }, "lesson", id, 3, undefined, undefined, sp);
  for (const d of o.dialogues ?? []) for (const x of d.lines ?? []) line(x, x.sp);
  for (const x of o.reading?.lines ?? []) line(x);
  for (const x of o.reflexes ?? []) if (/\p{Script=Han}{3}/u.test(x.zh)) line(x);
  for (const pt of o.points ?? []) for (const x of [...pt.examples, ...pt.wrong, ...pt.contrast]) line(x);
  // Easy sentences written for one word of the lesson: like content/v4/sentences, owned by that word.
  for (const x of o.sentences ?? []) add({ zh: x.zh, pinyin: x.py, vi: x.vi }, "vocab", "tb:" + x.v, 3, x.v);
}

// Sentences written for words that lacked easy ones (content/v4/sentences, compiled by scripts/v4/compile_sentences.py).
const authoredUrl = new URL("../content/v4/sentences.compiled.json", import.meta.url);
const authored: Array<{ v: string; zh: string; py: string; vi: string }> = existsSync(authoredUrl) ? JSON.parse(readFileSync(authoredUrl, "utf8")).sentences : [];
for (const a of authored) {
  const e = entries.find((x) => x.id === a.v);
  if (!e) throw new Error("authored sentence for unknown word " + a.v);
  add({ zh: a.zh, pinyin: a.py, vi: a.vi }, "vocab", "v4:" + a.v, e.L, a.v);
}

// ---- match words inside sentences, checking the reading of polyphonic characters
/** Words whose meaning changes with a neutral tone: 人家 rénjia "người ta" but rénjiā "hộ gia đình", 东西 dōngxi "đồ vật"
 * but dōngxī "đông tây". The whole reading must match. */
const TONE_MATTERS = new Set(["人家", "东西", "地道", "生意", "大爷", "多少", "运气", "地下"]);
const polyphone = new Set<string>();
for (const [w, list] of byWord) if (w.length === 1 && new Set(list.map((e) => e.py)).size > 1) polyphone.add(w);
// Entries with the same form and reading (会 "biết" / 会 "cuộc họp"): content/v4/homographs.txt says how to choose.
const homographs = new Map<string, { cues: string[]; preferred: boolean }>();
/** Senses of one entry told apart for the gloss (一直 "thẳng" / "luôn"): the lines of homographs.txt with a sense id. */
const senseCues = new Map<string, Array<{ sense: string; cues: string[]; preferred: boolean }>>();
for (const line of readFileSync(new URL("../content/v4/homographs.txt", import.meta.url), "utf8").split(/\r?\n/)) {
  const m = /^(v-\d+)\s+\S+\s*(\*)?\s*\|\s*(.*)$/.exec(line.trim());
  if (m) homographs.set(m[1]!, { cues: m[3]!.split(";").map((s) => s.trim().toLowerCase()).filter(Boolean), preferred: !!m[2] });
  const s = /^((v-\d+)-s\d+)\s+\S+\s*(\*)?\s*\|\s*(.*)$/.exec(line.trim());
  if (s) senseCues.set(s[2]!, [...(senseCues.get(s[2]!) ?? []), { sense: s[1]!, cues: s[4]!.split(";").map((x) => x.trim().toLowerCase()).filter(Boolean), preferred: !!s[3] }]);
}
const entryPos = new Map(entries.map((e) => [e.id, e.pos]));
const isMeasure = (id: string) => /量/.test(entryPos.get(id) ?? "");
/** Words listed first as measure words (个, 斤, 次 量、（形）): not 笔 or 回, whose measure use is a side sense. */
const mainlyMeasure = (id: string) => /^量/.test(entryPos.get(id) ?? "");
const onlyMeasure = (id: string) => (entryPos.get(id) ?? "").replace(/[（）()]/g, "").split(/[、,，]/).every((x) => x.includes("量"));
const NUM_BEFORE = new Set(Array.from("零一二三四五六七八九十百千万两几半多"));
const DEM_BEFORE = new Set(Array.from("这那哪每某整"));
const cueRx = new Map<string, RegExp>();
/** A Vietnamese phrase matched as whole words: "an" does not match inside "bạn". */
function wholeWords(phrase: string): RegExp {
  let rx = cueRx.get(phrase);
  if (!rx) { rx = new RegExp(`(?<![\\p{L}\\p{M}])${phrase.replace(/[.*+?()[\]\\]/g, "\\$&")}(?![\\p{L}\\p{M}])`, "u"); cueRx.set(phrase, rx); }
  return rx;
}
/** Length of the longest cue of an entry found as whole words in a Vietnamese sentence, 0 if none. A cue that is also
 * the meaning of a longer word of the sentence holding the same character says nothing: "cuộc họp" translates 会议 in
 * 可能会把会议推迟, where 会 is "sẽ". */
function cueHit(id: string, vi: string, taken: string): number {
  let best = 0;
  const cues = homographs.get(id)!.cues;
  for (const not of cues.filter((x) => x.startsWith("-"))) vi = vi.split(not.slice(1).trim()).join(" ");
  for (const cue of cues.filter((x) => !x.startsWith("-"))) {
    const rx = wholeWords(cue);
    if (rx.test(vi) && !rx.test(taken)) best = Math.max(best, cue.length);
  }
  return best;
}
/** Words after which a measure word is not one: 两 in 两千 and 两个 counts, it does not weigh (十 is left out: 七点十分). */
const NUMBER_UNITS = new Set(Array.from("百千万亿"));
function chooseHomograph(ids: string[], p: Pooled, prev: string | undefined, next: string | undefined, taken: string): string[] {
  if (ids.length < 2 || !ids.every((id) => homographs.has(id))) return ids;
  const own = ids.filter((id) => p.ownerIds.has(id));
  if (own.length) return own;
  let c = ids;
  const countsNext = next !== undefined && (NUMBER_UNITS.has(next) || (byWord.get(next) ?? []).some((e) => mainlyMeasure(e.id)));
  // 一两天, 一两下: "one or two", never one liang in this vocabulary's sentences.
  const range = prev === "一" && p.zh.includes("一两");
  const measureContext = prev !== undefined && !countsNext && !range && (NUM_BEFORE.has(prev) || (DEM_BEFORE.has(prev) && !c.some((id) => /数/.test(entryPos.get(id) ?? ""))));
  if (measureContext && c.some(isMeasure)) c = c.filter(isMeasure);
  if ((countsNext || range) && c.some((id) => !onlyMeasure(id))) c = c.filter((id) => !onlyMeasure(id));
  if (c.length === 1) return c;
  const vi = p.vi.normalize("NFC").toLowerCase();
  const hits = c.map((id) => cueHit(id, vi, taken));
  const top = Math.max(...hits);
  if (top > 0 && hits.filter((h) => h === top).length === 1) return [c[hits.indexOf(top)]!];
  const preferred = c.filter((id) => homographs.get(id)!.preferred);
  if (preferred.length === 1) return preferred;
  if (!measureContext) { const rest = c.filter((id) => !onlyMeasure(id)); if (rest.length === 1) return rest; }
  return [];
}
const homographStats = { tokens: 0, undecided: 0 };

/** What a gloss says: the first meaning, unless the translation uses the words of another sense and not of the first
 * (一直 "liên tục, suốt" when the line says "suốt", not "thẳng"). Short words such as "cho" or "dễ" never count: they
 * turn up in any sentence. */
const glossStats = { otherSense: 0 };
const headOf = (m: string) => shortVi(m).split(",")[0]!.trim();
/** The longest cue of a sense line found in the Vietnamese, after its -phrases are taken out; "" if none. */
function bestCue(cues: string[], vi: string): string {
  for (const not of cues.filter((x) => x.startsWith("-"))) vi = vi.split(not.slice(1).trim()).join(" ");
  return cues.filter((c) => !c.startsWith("-") && wholeWords(c).test(vi)).reduce((a, c) => (c.length > a.length ? c : a), "");
}
function glossVi(e: Entry, vi: string, counted = false): string {
  const senses = ((e.raw.senses ?? []) as Raw[]).map((x) => String(x.viMeaning ?? "")).filter(Boolean);
  if (senses.length < 2) return shortVi(e.vi);
  const v = vi.normalize("NFC").toLowerCase();
  // Senses with cue words in homographs.txt: the longest cue found decides, else the sense marked *.
  const listed = senseCues.get(e.id);
  if (listed) {
    const found = listed.map((x) => bestCue(x.cues, v));
    const hits = found.map((c) => c.length);
    const top = Math.max(...hits);
    const i = top > 0 && hits.filter((h) => h === top).length === 1 ? hits.indexOf(top) : -1;
    const all = (e.raw.senses ?? []) as Raw[];
    /** The sense a line of homographs.txt names; v-506-s1 is the first sense also where the entry writes its ids another way (s-v506-1). */
    const senseAt = (x: { sense: string } | undefined) => {
      if (!x) return -1;
      const n = all.findIndex((s) => s.senseId === x.sense), m = Number(/-s(\d+)$/.exec(x.sense)?.[1] ?? 0) - 1;
      return n >= 0 ? n : m >= 0 && m < all.length ? m : -1;
    };
    // After a numeral or demonstrative, the measure-word sense, as rule 2 of chooseHomograph: 一把椅子 is "cái", not "đem, lấy".
    const isMeasureSense = (x: { pos?: unknown }) => String(x.pos ?? "").replace(/数量/g, "").includes("量");
    const byCue = i >= 0 ? senseAt(listed[i]) : -1;
    // Of two measure senses, the one the line names: 一只鸟 "con", not 只 "chiếc".
    const measure = !counted ? -1 : byCue >= 0 && isMeasureSense(all[byCue]!) ? byCue : all.findIndex(isMeasureSense);
    const k = measure >= 0 ? measure : byCue >= 0 ? byCue : senseAt(listed.find((x) => x.preferred));
    if (k >= 0) {
      const meaning = String(all[k]!.viMeaning), cue = byCue === k ? found[i]! : "";
      // 就 "chính là; chỉ" where the line says "chỉ": the part of the sense the cue names.
      if (cue && !wholeWords(cue).test(shortVi(meaning).toLowerCase())) {
        const later = meaning.split(/[;；]/).slice(1).find((x) => wholeWords(cue).test(x.normalize("NFC").toLowerCase()));
        if (later) return glossOf(later);
      }
      // A measure word the line names no part of (一张桌子 "một cái bàn"): all its parts, "tờ, tấm, bức, chiếc", not only "tờ".
      if (k === measure && !cue) return glossOf(meaning.replace(/[;；]/g, ","));
      // The headline is the first sense in most entries, not in all: 把 is headed "cái, chiếc", its first sense is "đem, lấy".
      // Not where the line names a part the headline lacks: 要 "cần chú ý" is "muốn, cần, gọi", not "muốn".
      if (k === 0 && headOf(e.vi) === headOf(meaning) && (!cue || wholeWords(cue).test(shortVi(e.vi).toLowerCase()))) return shortVi(e.vi);
      return glossOf(meaning);
    }
  }
  const phrases = (m: string) => m.normalize("NFC").toLowerCase().split(/[,;；，()（）/]/).map((x) => x.replace(/\p{Script=Han}+|\.+/gu, "").trim());
  // Two syllables or more first; then single words of four letters or more ("suốt", "nguội"), never "cho" or "dễ".
  for (const ok of [(x: string) => x.includes(" "), (x: string) => x.length >= 4]) {
    const hit = (m: string) => phrases(m).some((x) => ok(x) && wholeWords(x).test(v));
    if (hit(senses[0]!) || hit(e.vi.split(/[;；]/)[0]!)) return shortVi(e.vi);
    const others = senses.slice(1).filter(hit);
    if (others.length > 1) return shortVi(e.vi);
    if (others.length === 1) return glossOf(others[0]!);
  }
  return shortVi(e.vi);
}
function glossOf(sense: string): string {
  glossStats.otherSense++;
  return shortVi(sense);
}

/** counted: the word follows a numeral or demonstrative and no measure word follows it (一把椅子, 这张), as in chooseHomograph. */
const tokenInfo = new Map<string, { tokens: Array<{ w: string; ids: string[]; start: number; counted?: boolean }> }>();
/** Directional complements an object can split: 下起雨来, 拿出书来. */
const DIRECTIONAL = new Set(["起来", "下来", "上来", "过来", "回来", "进来", "出来", "下去", "上去", "过去", "回去", "进去", "出去"]);
/** Separable words written apart in a sentence (发了两天烧): token indexes of their two characters. */
const splitWords = new Map<string, Array<{ a: number; b: number; w: string }>>();
for (const [key, p] of pool) {
  const aligned = alignHanziPinyin(p.zh, p.py);
  const han = Array.from(p.zh).filter((c) => HAN.test(c));
  const tokens: Array<{ w: string; ids: string[]; start: number; counted?: boolean }> = [];
  const segs = segment(p.zh);
  /** Han characters followed directly by another, with no punctuation between: the word after counts only then. */
  const joined = new Set<number>();
  { let k = -1, prevHan = false; for (const ch of p.zh) { if (HAN.test(ch)) { if (prevHan) joined.add(k); k++; prevHan = true; } else prevHan = false; } }
  for (const [si, t] of segs.entries()) {
    const list = byWord.get(t.w);
    if (!list) { tokens.push({ w: t.w, ids: [], start: t.start }); continue; }
    let ids = list.map((e) => e.id);
    if (aligned) {
      // 儿 shares the syllable of the character before it (nàr for 那儿): each syllable once.
      const sylls = [...new Set(Array.from(t.w).map((_, k) => aligned.map[t.start + k]!))].map((i) => aligned.sylls[i]!.text);
      const said = plain(sylls.join(""));
      ids = list.filter((e) => {
        if (plain(t.w === e.w ? e.py : e.py.replace(/r$/, "")) !== said) return false;
        if (TONE_MATTERS.has(t.w)) {
          const own = alignHanziPinyin(t.w, e.py)?.sylls.map((s) => syllableTone(s.text)).join("");
          return own === sylls.map((s) => syllableTone(s)).join("");
        }
        if (t.w.length > 1 || t.w === "一" || t.w === "不") return true;
        return syllableTone(e.py) === syllableTone(sylls[0]!);
      }).map((e) => e.id);
    } else if (polyphone.has(t.w)) ids = [];
    const end = t.start + Array.from(t.w).length - 1;
    const prev = joined.has(t.start - 1) ? han[t.start - 1] : undefined, next = joined.has(end) ? segs[si + 1]?.w : undefined;
    if (ids.length > 1 && ids.every((id) => homographs.has(id))) {
      homographStats.tokens++;
      const taken = segs.filter((o) => o !== t && o.w.length > 1 && o.w.includes(t.w)).flatMap((o) => (byWord.get(o.w) ?? []).map((e) => e.vi)).join(" ; ").normalize("NFC").toLowerCase();
      ids = chooseHomograph(ids, p, prev, next, taken);
      if (!ids.length) homographStats.undecided++;
    }
    const countsNext = next !== undefined && (NUMBER_UNITS.has(next) || (byWord.get(next) ?? []).some((e) => mainlyMeasure(e.id)));
    const counted = prev !== undefined && (NUM_BEFORE.has(prev) || DEM_BEFORE.has(prev)) && !countsNext;
    tokens.push(counted ? { w: t.w, ids, start: t.start, counted } : { w: t.w, ids, start: t.start });
  }
  tokenInfo.set(key, { tokens });
  // A separable word opened up (发了两天烧, 住了一个星期的院, 见了面): its two characters are that word, not 发 "gửi"
  // and 烧 "nấu". The gap stays inside one clause, holds 了/过/a number/的, and does not repeat either character.
  const pairs: Array<{ a: number; b: number; w: string }> = [];
  for (let i = 0; i < tokens.length; i++) {
    const A = tokens[i]!;
    if (Array.from(A.w).length !== 1) continue;
    let gap = "";
    for (let j = i + 1; j < tokens.length; j++) {
      const prev = tokens[j - 1]!;
      if (!joined.has(prev.start + Array.from(prev.w).length - 1)) break;
      const B = tokens[j]!;
      const opened = /[了过一二两三四五六七八九十几个天次的]/u.test(gap) || (DIRECTIONAL.has(A.w + B.w) && Array.from(gap).length <= 3);
      if (gap && Array.from(B.w).length === 1 && byWord.has(A.w + B.w) && opened && !gap.includes(A.w) && !gap.includes(B.w)) {
        pairs.push({ a: i, b: j, w: A.w + B.w });
        break;
      }
      gap += B.w;
      if (Array.from(gap).length > 6) break;
    }
  }
  if (pairs.length) splitWords.set(key, pairs);
}

// ---- lesson positions: what a learner has met when they open a lesson
const entryById = new Map(entries.map((e) => [e.id, e]));
const lessonOf = new Map<string, string>();
const lessonOrder: string[] = [];
const lessonLevel = new Map<string, number>();
/** First lesson position whose grammarIds name each grammar point. */
const grammarPos = new Map<string, number>();
for (let L = 1; L <= 6; L++) for (const l of read(`curriculum/v3/hsk${L}.json`).lessons as Raw[]) {
  for (const g of (l.grammarIds ?? []) as string[]) if (!grammarPos.has(g)) grammarPos.set(g, lessonOrder.length);
  lessonOrder.push(l.id); lessonLevel.set(l.id, L);
  for (const v of l.newVocabIds as string[]) lessonOf.set(v, l.id);
}
const lessonPos = new Map(lessonOrder.map((id, i) => [id, i]));
const levelOfPos = lessonOrder.map((id) => lessonLevel.get(id)!);
/** Earliest lesson that teaches each written form. */
const firstPos = new Map<string, number>();
for (const e of entries) {
  if (e.extra) continue;
  const p = lessonPos.get(lessonOf.get(e.id) ?? "");
  if (p === undefined) throw new Error("word without lesson: " + e.id);
  firstPos.set(e.w, Math.min(firstPos.get(e.w) ?? 9999, p));
}
for (const [base, e] of erhuaOf) firstPos.set(base, firstPos.get(e.w)!);
/** Characters met inside words taught up to each lesson: a learner recognises 爸 in 爸妈 after 爸爸. */
const knownCharsAt: Array<Set<string>> = [];
{
  const byPos = new Map<number, string[]>();
  for (const [w, p] of firstPos) byPos.set(p, [...(byPos.get(p) ?? []), w]);
  const acc = new Set<string>();
  for (let p = 0; p < lessonOrder.length; p++) { for (const w of byPos.get(p) ?? []) for (const c of w) acc.add(c); knownCharsAt.push(new Set(acc)); }
}

/**
 * A learner's path through the lessons: what each position has taught. The HanPath 3.0 path is lessonOrder; the
 * 新HSK教程3 path is the HSK 1-2 lessons (the course builds on HSK 1-2) and then the 18 lessons of the book, so a word
 * of the book is read against the words of earlier book lessons, and an HSK 3 word the book has not taught yet is new.
 */
interface Track { name: string; order: string[]; levelOfPos: number[]; firstPos: Map<string, number>; knownCharsAt: Array<Set<string>>; idPos: (id: string) => number; grammarPos: Map<string, number> }
function knownChars(order: string[], fp: Map<string, number>) {
  const byPos = new Map<number, string[]>();
  for (const [w, p] of fp) byPos.set(p, [...(byPos.get(p) ?? []), w]);
  const acc = new Set<string>(), out: Array<Set<string>> = [];
  for (let p = 0; p < order.length; p++) { for (const w of byPos.get(p) ?? []) for (const c of w) acc.add(c); out.push(new Set(acc)); }
  return out;
}
const MAIN: Track = { name: "hp3", order: lessonOrder, levelOfPos, firstPos, knownCharsAt, idPos: (id) => lessonPos.get(lessonOf.get(id) ?? "") ?? 9999, grammarPos };
const TEXTBOOK: Track = (() => {
  const order = [...lessonOrder.filter((id) => lessonLevel.get(id)! <= 2), ...textbookLessons.map((l) => String(l.id))];
  const pos = new Map(order.map((id, i) => [id, i]));
  const ids = new Map<string, number>();
  for (const e of entries) if (!e.extra && e.L <= 2) ids.set(e.id, lessonPos.get(lessonOf.get(e.id)!)!);
  for (const l of textbookLessons) for (const id of l.newVocabIds as string[]) ids.set(id, Math.min(ids.get(id) ?? 9999, pos.get(l.id)!));
  // Every written form has a position; a word this path never teaches is at 9999, so it stays new.
  const fp = new Map<string, number>();
  for (const e of entries) fp.set(e.w, Math.min(fp.get(e.w) ?? 9999, ids.get(e.id) ?? 9999));
  for (const [base, e] of erhuaOf) fp.set(base, fp.get(e.w)!);
  const gp = new Map<string, number>();
  for (const [g, p] of grammarPos) if (p < 30) gp.set(g, p);
  for (const l of textbookLessons) for (const g of l.grammarIds as string[]) if (!gp.has(g)) gp.set(g, pos.get(l.id)!);
  return { name: "textbook2026", order, levelOfPos: order.map((id) => lessonLevel.get(id) ?? 3), firstPos: fp,
    knownCharsAt: knownChars(order, new Map([...fp].filter(([, p]) => p < 9999))), idPos: (id) => ids.get(id) ?? 9999, grammarPos: gp };
})();
if (textbookLessons.length && lessonOrder.slice(0, 30).some((id) => (lessonLevel.get(id) ?? 9) > 2)) throw new Error("the textbook track expects 30 HSK 1-2 lessons first");

// ---- proper names: Han characters read as part of a capitalised pinyin word (Wáng, Dàwèi)
// 1 = inside a sentence, 2 = at a sentence start, where a capital does not prove a name.
const nameMask = new Map<string, number[]>();
let nameTokens = 0;
const NAME_HEADS = new Set(Array.from("节路街山湖河江省市县区村镇桥门寺宫园楼店馆站院校岛"));
const SURNAMES = new Set(Array.from("张王李刘陈杨黄赵周吴马高林白金方江文关孔牛丁宋钱孙朱胡郭何罗梁谢韩唐许冯曹叶田万常石毛包安夏华"));
const TITLES = new Set(["先生", "老师", "女士", "小姐", "太太", "阿姨", "叔叔", "奶奶", "爷爷", "大爷", "经理", "师傅", "大夫", "医生", "同学", "教授", "主任", "校长", "老板", "律师", "记者", "博士", "总"]);
for (const [key, p] of pool) {
  const a = alignHanziPinyin(p.zh, p.py);
  const n = hanCount(p.zh);
  const m: number[] = new Array(n).fill(0);
  const wordAt: number[] = new Array(n).fill(-1);
  if (a) for (let k = 0; k < n; k++) {
    const syl = a.sylls[a.map[k]!];
    if (!syl) continue;
    let b = syl.start;
    while (b > 0 && /[A-Za-zÀ-ɏ\p{M}]/u.test(p.py[b - 1]!)) b--;
    if (!/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(p.py.slice(b))) continue;
    const before = p.py.slice(0, b).trim();
    m[k] = before === "" || /[.!?。！？"“”]$/.test(before) ? 2 : 1;
    wordAt[k] = b;
  }
  nameMask.set(key, m);
  // A character inside a name is not its word: 张 in Zhāng nǚshì, 小 in Xiǎo Wáng, 海 in Shànghǎi. Only inside a
  // sentence, where a capital proves a name (names at a sentence start are in content/v4/segmentation.txt). Words
  // that are names themselves (汉语 Hànyǔ, 中国 Zhōngguó) keep their sentences, and so does the common noun that ends
  // a name (节 in Jiàoshī Jié, 路 in Rénmín Lù).
  const toks = tokenInfo.get(key)!.tokens;
  for (const [ti, t] of toks.entries()) {
    // A surname at a sentence start shows by what follows: a title (张老师) or a capitalised given name (张伟).
    if (t.ids.length && m[t.start] === 2 && SURNAMES.has(t.w)) {
      const next = toks[ti + 1];
      if (next && (TITLES.has(next.w) || (m[next.start] === 1 && wordAt[next.start] !== wordAt[t.start]))) { t.ids = []; nameTokens++; continue; }
    }
    if (!t.ids.length || Array.from(t.w).length !== 1 || m[t.start] !== 1) continue;
    const same = wordAt.flatMap((b, k) => (b === wordAt[t.start] ? [k] : []));
    if (same.length > 1 && same[same.length - 1] === t.start && NAME_HEADS.has(t.w)) continue;
    t.ids = []; nameTokens++;
  }
}

// ---- senses of single-character words that are measure words too: a sentence the data lists only under the
// first sense moves to the measure sense after a numeral or demonstrative (两包饼干, 一笔钱), and from a measure sense
// to the verb sense before a complement or aspect particle (张开嘴, 刻了几个字, 把信封封好).
const VERB_AFTER = new Set(Array.from("了着过开好起住上下大完成"));
let sensesMoved = 0;
for (const [key, p] of pool) for (const [owner, senseId] of p.senseOf) {
  const e = entryById.get(owner)!;
  const senses = ((e.raw.senses ?? []) as Raw[]).map((x) => ({ id: String(x.senseId), pos: String(x.pos ?? "") }));
  const measure = senses.filter((x) => x.pos.includes("量")), verb = senses.filter((x) => x.pos.includes("动") && !x.pos.includes("量"));
  if (Array.from(e.w).length !== 1 || !measure.length || measure.length === senses.length) continue;
  const han = Array.from(p.zh).filter((c) => HAN.test(c));
  const at = tokenInfo.get(key)!.tokens.filter((t) => t.w === e.w).map((t) => t.start);
  const measureCtx = at.some((k) => k > 0 && (NUM_BEFORE.has(han[k - 1]!) || DEM_BEFORE.has(han[k - 1]!)));
  const isMeasure = measure.some((x) => x.id === senseId);
  let to: string | undefined;
  if (!isMeasure && measureCtx && measure.length === 1) to = measure[0]!.id;
  else if (isMeasure && !measureCtx && verb.length === 1 && at.some((k) => VERB_AFTER.has(han[k + 1] ?? ""))) to = verb[0]!.id;
  if (to && to !== senseId) { p.senseOf.set(owner, to); sensesMoved++; }
}

// ---- grammar constructions whose words a learner may know before the construction is taught (越……越……,
// 不是……吗？, 对……来说): read from the headwords of grammar/hsk1-6.json, placed at the first lesson that teaches them.
// Single grammar words (把, 被, 即使) are vocabulary and already count as untaught words until their lesson.
interface Construction { rx: RegExp; pos: number; label: string; at: Map<Track, number> }
const constructions: Construction[] = [];
{
  const byRx = new Map<string, Construction>();
  const ONLY_FUNCTION = /^[不没也都就还]+$/; // 不……不……, 不……也……: too common to tell the construction from chance
  // Same form as everyday sentences: 在……上/下/中 teaches the abstract use (在老师的帮助下), but 坐在沙发上 is HSK 1;
  // 不是……，还…… matches 并不是不如她，只是还没…….
  const LOOSE = new Set(["在……上/下/中", "不是……，还/还是……"]);
  for (const g of read("grammar/hsk1-6.json") as Raw[]) {
    const hw = String(g.hanziHeadword ?? "");
    if (/[A-Za-z]|词|语|句|补|宾/.test(hw)) continue; // 疑问代词+都……, X是X: written in grammar terms, not words
    const pos = grammarPos.get(g.id) ?? lessonOrder.findIndex((id) => lessonLevel.get(id) === (g.introLevel ?? g.hskLevel));
    for (const alt of hw.split(/\s+\/\s+/)) {
      const a = alt.replace(/[（(][^）)]*[）)]/g, "").replace(/[？?]/g, "").trim(); // optional parts: 除了……（以外）
      if (!/……|…|\.\.\./.test(a)) continue;
      const parts: Array<{ alts: string[]; adj: boolean }> = [];
      let ok = true;
      for (const p of a.split(/……|…|\.\.\.|[，,；]/).map((s) => s.trim()).filter(Boolean)) {
        p.split("+").forEach((sp, k) => {
          // 怎么都/也 is 怎么都 or 怎么也: a shorter alternative replaces the end of a long first one.
          const alts = sp.split("/").map((s) => s.trim()).filter(Boolean)
            .map((x, j, all) => (j > 0 && all[0]!.length >= 3 && x.length < all[0]!.length ? all[0]!.slice(0, all[0]!.length - x.length) + x : x));
          if (!alts.length || !alts.every((x) => /^\p{Script=Han}+$/u.test(x))) ok = false;
          parts.push({ alts, adj: k > 0 });
        });
      }
      if (!ok || parts.length < 2 || parts.every((p) => p.alts.every((x) => ONLY_FUNCTION.test(x)))) continue;
      // Matched on whole words: the sentence carries a | between words (see marked), so 越来越 is not 越……越.
      let rx = "";
      parts.forEach((p, i) => {
        const body = "(?:" + [...p.alts].sort((x, y) => y.length - x.length).map((x) => Array.from(x).join("\\|?")).join("|") + ")";
        const pre = i === 0 ? "(?<!\\p{Script=Han})" : p.adj ? "\\|?" : "[^。！？!?]*?\\p{Script=Han}[^。！？!?]*?(?<!\\p{Script=Han})";
        rx += pre + body + (parts[i + 1]?.adj ? "" : "(?!\\p{Script=Han})");
      });
      // A final particle closes its clause: 是……的 is 我是昨天来的, not 这是我的书.
      const last = parts[parts.length - 1]!.alts;
      if (last.every((x) => /^[的了吗呢吧]$/.test(x)) && /[的了吗呢吧]$/.test(a)) rx += "(?=[，。！？,.!?；;”\"]|$)";
      if (LOOSE.has(a.replace(/\s+/g, ""))) continue;
      // The lesson that teaches 越 or 既 as a word shows them in 越……越 and 既……又: a construction is also met from the
      // first lesson teaching one of its words of the construction's level or above (not 不是 in 不是……吗, an HSK 1 word).
      const lv = g.introLevel ?? g.hskLevel;
      const placed = new Map<Track, number>();
      for (const tr of [MAIN, TEXTBOOK]) {
        const own = tr.grammarPos.get(g.id) ?? (tr === MAIN ? pos : tr.levelOfPos.findIndex((l) => l === (g.introLevel ?? g.hskLevel)));
        const viaWord = Math.min(...parts.flatMap((q) => q.alts).filter((w) => (wordLevel.get(w) ?? 0) >= lv).map((w) => tr.firstPos.get(w) ?? 9999));
        placed.set(tr, Math.min(own < 0 ? 9999 : own, viaWord));
      }
      const at = placed.get(MAIN)!;
      const prev = byRx.get(rx);
      if (!prev) byRx.set(rx, { rx: new RegExp(rx, "u"), pos: at, label: a.replace(/\s+/g, ""), at: placed });
      else for (const [tr, p] of placed) if (p < prev.at.get(tr)!) { prev.at.set(tr, p); if (tr === MAIN) prev.pos = p; }
    }
  }
  constructions.push(...byRx.values());
}
/** The sentence with | between the words found by segment, punctuation kept. */
function marked(zh: string): string {
  const starts = new Set(segment(zh).map((t) => t.start));
  let out = "", k = 0, prevHan = false;
  for (const c of zh) {
    const han = HAN.test(c);
    if (han) { if (prevHan && starts.has(k)) out += "|"; k++; }
    out += c; prevHan = han;
  }
  return out;
}
const constructionsIn = new Map<string, Construction[]>();
for (const [key, p] of pool) {
  const m = marked(p.zh);
  const found = constructions.filter((c) => c.rx.test(m));
  if (found.length) constructionsIn.set(key, found);
}

interface Reading { cov: number; unknown: string[]; skeleton: string; weight: number; grammar: string[] }
/**
 * What a learner at lesson position `pos` meets in a sentence: the share of Han characters already known,
 * the words not yet taught (weighted by how far above the lesson's level they are), and the grammar
 * constructions taught only in a later lesson.
 */
function readAt(key: string, pos: number, tr: Track = MAIN): Reading {
  const info = tokenInfo.get(key)!;
  const mask = nameMask.get(key)!;
  const kc = tr.knownCharsAt[pos]!;
  const L = tr.levelOfPos[pos]!;
  let known = 0, total = 0, k = 0, weight = 0;
  const unknown: string[] = [];
  let skeleton = "";
  const inSplit = new Set<number>();
  for (const sp of splitWords.get(key) ?? []) {
    const fw = tr.firstPos.get(sp.w);
    if (fw !== undefined && fw <= pos) { inSplit.add(sp.a); inSplit.add(sp.b); }
  }
  for (const [ti, t] of info.tokens.entries()) {
    const len = Array.from(t.w).length;
    total += len;
    // Same form and reading, other word (content/v4/homographs.txt): 两 "lạng" is taught at hp3-h4-10, long after 两 "hai".
    const chosen = t.ids.length && t.ids.every((id) => homographs.has(id)) ? t.ids.map((id) => tr.idPos(id)) : [];
    const fp = chosen.length ? Math.min(...chosen) : tr.firstPos.get(t.w);
    const ms = mask.slice(k, k + len);
    const isName = ms.length === len && (ms.every((x) => x === 1) || (ms.every((x) => x > 0) && fp === undefined));
    // A compound no entry owns (尺码, 上海) reads as known once all its characters are.
    const seen = inSplit.has(ti) || (fp !== undefined && fp <= pos) || (fp === undefined && (len === 1 || opaqueWords.has(t.w) || extraWords.has(t.w)) && Array.from(t.w).every((c) => kc.has(c)));
    if (isName || seen) known += len;
    else if (!unknown.includes(t.w)) {
      unknown.push(t.w);
      // Later in the same level 1, the next level 1.5, two levels up or outside the HSK lists 2; half that for one
      // character already met inside taught words (成 after 完成 and 变成).
      const lv = wordLevel.get(t.w);
      weight += (lv === undefined || lv >= L + 2 ? 2 : lv === L + 1 ? 1.5 : 1) * (len === 1 && kc.has(t.w) ? 0.5 : 1);
    }
    skeleton += isName ? "N" : t.w;
    k += len;
  }
  const grammar = (constructionsIn.get(key) ?? []).filter((c) => (c.at.get(tr) ?? c.pos) > pos).map((c) => c.label);
  return { cov: total ? known / total : 1, unknown, skeleton, weight, grammar };
}

// ---- difficulty at a lesson: untaught words and constructions, length, clauses, and lines that need their context
/** Share of Han characters already met that a basic sentence needs at least. */
const BASIC = 0.9;
/**
 * Lengths in Han characters, from the vocabulary's own three examples per word (index = HSK level): COMFY is the 90th
 * percentile of the simple examples, a sentence taken in at one reading; MAX_BASIC the 90th percentile of the
 * extended ones, beyond which a sentence is extended at that level whatever its words.
 */
const COMFY = [0, 11, 12, 15, 18, 19, 20];
const MAX_BASIC = [0, 26, 31, 35, 37, 42, 46];
const clauseCount = (zh: string) => 1 + (zh.replace(/[，,；;：:]+\s*$/, "").match(/[，,；;：:]/g)?.length ?? 0);
/** Lines that lean on the line before them (所以……, 那我们走吧, 对，……) read worse alone. */
const LEANS = new Set(["那么", "所以", "但是", "可是", "不过", "而且", "然后", "因此", "于是", "另外", "还有"]);
const REPLY = /^(对|是啊|是的|好的|好吧|那)[，,！!]|^那(我|你|咱|就)/;
interface Difficulty extends Reading { n: number; clauses: number; leans: number; score: number; basic: boolean }
function difficultyAt(key: string, pos: number, tr: Track = MAIN): Difficulty {
  const r = readAt(key, pos, tr);
  const zh = pool.get(key)!.zh;
  const L = tr.levelOfPos[pos]!;
  const n = hanCount(zh), clauses = clauseCount(zh);
  const first = tokenInfo.get(key)!.tokens[0]?.w ?? "";
  // Two speakers in one line (A: …… B: ……) also read as a scene more than as one sentence.
  const leans = (LEANS.has(first) || REPLY.test(zh) ? 1 : 0) + (/[AB][:：]/.test(zh) ? 0.5 : 0);
  // One untaught word (12) outweighs any length short of a paragraph; a character beyond COMFY costs 0.5 and every
  // character 1/8, so among equally known sentences the shorter, single-clause, self-contained one comes first.
  const score = 12 * r.weight + 12 * r.grammar.length + n / 8 + Math.max(0, n - COMFY[L]!) + Math.max(0, clauses - 2) + (n < 5 ? 1 : 0) + 2 * leans;
  const basic = r.cov >= BASIC && r.grammar.length === 0 && n <= MAX_BASIC[L]!;
  return { ...r, n, clauses, leans, score, basic };
}

// ---- per-word lists: basic sentences (difficultyAt) first, then extended ones, easiest first in each
function target(e: Entry): number {
  const pos = e.pos;
  if (/助|介|连|副|代|量/.test(pos)) return e.L <= 3 ? 20 : 12;
  if (e.senses >= 2 && e.L <= 3) return 15;
  if (/动|形/.test(pos)) return e.L <= 4 ? 10 : 6;
  if (/名/.test(pos)) return e.L <= 4 ? 7 : 5;
  return 6;
}
const bigrams = (s: string) => { const c = Array.from(norm(s)); const b = new Set<string>(); for (let i = 0; i < c.length - 1; i++) b.add(c[i]! + c[i + 1]!); return b; };
const similar = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)); };
/** The words just before and after a word in a sentence (保持 | 安静): what a use of it is paired with. */
function neighboursOf(k: string, w: string): { left: string; right: string } {
  const toks = tokenInfo.get(k)!.tokens;
  const i = toks.findIndex((t) => formOf(t.w) === w);
  return { left: i > 0 ? toks[i - 1]!.w : "^", right: i >= 0 && i + 1 < toks.length ? toks[i + 1]!.w : "$" };
}
const PARTICLE_AFTER = new Set(["的", "了", "着", "过", "吗", "呢", "吧", "啊", "呀", "嘛", "$"]);
/**
 * Easiest first, but a sentence that repeats a pairing already shown waits: after 图书馆里请大家保持安静, the next is
 * 保持联系 or 保持健康 rather than another 保持安静. The same word after costs 8, the same word before 4, and a sentence
 * that mostly repeats one already shown (现在大家都离不开互联网 after 现在大家的生活都离不开互联网) 10. Only sentences
 * nearly as easy as the easiest one left may move up (EASE_MARGIN: about three characters beyond a comfortable length,
 * or one clause more): variety never puts a long or hard sentence before a short, easy one.
 */
const EASE_MARGIN = 2;
function varied<T extends { k: string; r: { score: number } }>(list: T[], w: string): T[] {
  const out: T[] = [], rest = [...list], uses = new Map(list.map((c) => [c.k, neighboursOf(c.k, w)]));
  const grams = new Map(list.map((c) => [c.k, bigrams(pool.get(c.k)!.zh)]));
  while (rest.length) {
    let bi = 0, bs = Infinity;
    const easiest = Math.min(...rest.map((c) => c.r.score));
    rest.forEach((c, i) => {
      if (c.r.score > easiest + EASE_MARGIN) return;
      const u = uses.get(c.k)!;
      let s = c.r.score;
      for (const o of out) {
        const v = uses.get(o.k)!;
        if (v.right === u.right && !PARTICLE_AFTER.has(u.right)) s += 8;
        if (v.left === u.left && u.left !== "^") s += 4;
        if (similar(grams.get(o.k)!, grams.get(c.k)!) > 0.5) s += 10;
      }
      if (s < bs) { bs = s; bi = i; }
    });
    out.push(rest.splice(bi, 1)[0]!);
  }
  return out;
}
const isQuestion = (zh: string) => /[？?]|吗|呢|什么|哪|谁|几|怎么|多少|为什么/.test(zh);
const isNeg = (zh: string) => /不|没|别/.test(zh);

const candidates = new Map<string, string[]>(); // entryId -> pool keys
for (const [key, info] of tokenInfo) {
  const p = pool.get(key)!;
  const ids = new Set<string>(p.ownerIds);
  for (const t of info.tokens) for (const id of t.ids) ids.add(id);
  for (const id of ids) candidates.set(id, [...(candidates.get(id) ?? []), key]);
}

const stats = { words: 0, sentences: 0, own: 0, added: 0, droppedNameSwaps: 0, bySource: { vocab: 0, grammar: 0, dialogue: 0, lesson: 0 } as Record<string, number>, perWord: [] as number[] };
const audit = { refs: 0, basicRefs: 0, wordsNoBasic: 0, wordsUnder3Basic: 0, words: 0 }; // HSK 3-6 words
/** The first three sentences a word page shows (basic ones first, then extended ones in list order), HSK 3-6 words. */
const firstView = { repeatedUse: 0, sentences: 0, chars: 0, untaughtWords: 0, untaughtConstruction: 0, overComfy: 0, threeClauses: 0, leans: 0, words: 0, firstUntaught: 0, firstChars: 0 };
const rank = { vocab: 0, lesson: 1, grammar: 2, dialogue: 3 } as const;

rmSync(new URL("sentences/", root), { recursive: true, force: true });
mkdirSync(new URL("sentences/lessons/", root), { recursive: true });
const shardIndex: Record<string, string[]> = {};
const shardBytes: number[] = [];
const wordsByLesson = new Map<string, Entry[]>();
/** Per lesson: the sentences its word pages show first (three per word), then all of them. */
const shownFirst = new Map<string, string[]>(), shownAll = new Map<string, string[]>();
for (const e of entries) if (!e.extra) wordsByLesson.set(lessonOf.get(e.id)!, [...(wordsByLesson.get(lessonOf.get(e.id)!) ?? []), e]);
// The 3.0 lessons, then the lessons of 新HSK教程3 read on their own track (their files sit beside the 3.0 ones).
const jobs = [
  ...lessonOrder.map((lesson) => ({ lesson, ws: wordsByLesson.get(lesson) ?? [], pos: lessonPos.get(lesson)!, L: lessonLevel.get(lesson)!, tr: MAIN })),
  ...textbookLessons.map((l) => ({ lesson: String(l.id), ws: (l.newVocabIds as string[]).map((id) => entryById.get(id)!), pos: TEXTBOOK.order.indexOf(String(l.id)), L: 3, tr: TEXTBOOK }))
];
const textbookIndex: Record<string, string[]> = {};
/** Textbook lessons: words with fewer than 3 basic sentences, and first sentences with a word not taught yet. */
const textbookAudit = { words: 0, wordsUnder3Basic: [] as string[], firstUntaught: 0, firstChars: 0 };

for (const { lesson, ws, pos, L, tr } of jobs) {
  if (!ws.length) continue;
  const main = tr === MAIN;
  const sentences: Raw[] = [];
  const index = new Map<string, number>();
  const words: Record<string, Array<number | [number, string]>> = {};
  const basicCount: Record<string, number> = {};
  const readings = new Map<string, Difficulty>();
  const reading = (k: string) => readings.get(k) ?? readings.set(k, difficultyAt(k, pos, tr)).get(k)!;
  const put = (key: string) => {
    if (index.has(key)) return index.get(key)!;
    const p = pool.get(key)!;
    const r = reading(key);
    // The gloss of the entry the sentence uses: 才 "mới" or 才 "tài năng", none when it is undecided.
    const tokens = tokenInfo.get(key)!.tokens;
    const gl = r.unknown.flatMap((w) => {
      const ids = new Set(tokens.filter((t) => t.w === w).flatMap((t) => t.ids));
      const e = (byWord.get(w) ?? []).filter((x) => ids.has(x.id)).sort((a, b) => a.L - b.L)[0];
      return e ? [[w, w === e.w ? e.py : e.py.replace(/r$/, ""), glossVi(e, p.vi, tokens.some((t) => t.w === w && t.counted)), e.L]] : [];
    }).slice(0, 5);
    const id = "s-" + createHash("sha1").update(norm(p.zh)).digest("hex").slice(0, 10);
    const row: Raw = { id, zh: p.zh, py: p.py, vi: p.vi, src: p.src, ref: p.ref };
    if (p.sp) row.sp = p.sp;
    if (r.unknown.length) row.h = r.unknown.length;
    if (!r.basic) row.x = 1;
    if (gl.length) row.gl = gl;
    sentences.push(row);
    index.set(key, sentences.length - 1);
    if (main) stats.bySource[p.src] = (stats.bySource[p.src] ?? 0) + 1;
    return sentences.length - 1;
  };
  for (const e of ws) {
    const keys = candidates.get(e.id) ?? [];
    const isOwn = (k: string) => pool.get(k)!.ownerIds.has(e.id);
    const info = (k: string) => ({ k, r: reading(k), n: reading(k).n, own: isOwn(k), src: pool.get(k)!.src });
    const all = keys.map(info);
    // A sentence that differs from another only by the names in it adds nothing: keep the first.
    const skeletons = new Set<string>();
    const chosen: ReturnType<typeof info>[] = [];
    const grams: Array<Set<string>> = [];
    const take = (c: ReturnType<typeof info>, strict: boolean) => {
      if (chosen.some((x) => x.k === c.k)) return false;
      if (skeletons.has(c.r.skeleton)) { stats.droppedNameSwaps++; return false; }
      const g = bigrams(pool.get(c.k)!.zh);
      if (strict && grams.some((x) => similar(x, g) > 0.6)) return false;
      chosen.push(c); grams.push(g); skeletons.add(c.r.skeleton);
      return true;
    };
    const isBasic = (c: ReturnType<typeof info>) => c.r.basic;
    const byEase = (a: ReturnType<typeof info>, b: ReturnType<typeof info>) =>
      a.r.score - b.r.score || rank[a.src] - rank[b.src] || a.n - b.n || (a.k < b.k ? -1 : 1);
    // The word's own examples are kept (they were written for it); other project sentences fill the basic list.
    for (const c of all.filter((x) => x.own).sort(byEase)) take(c, false);
    const want = target(e);
    const basicOwn = chosen.filter((c) => isBasic(c)).length;
    const others = all.filter((x) => !x.own && isBasic(x)).sort(byEase);
    let basic = basicOwn;
    let hasQ = chosen.some((c) => isBasic(c) && isQuestion(pool.get(c.k)!.zh));
    let hasN = chosen.some((c) => isBasic(c) && isNeg(pool.get(c.k)!.zh));
    // A question and a negative first if the word has none, then sentences pairing the word with something new.
    const pairedWith = new Set(chosen.filter((c) => isBasic(c)).map((c) => neighboursOf(c.k, e.w).right));
    for (const pass of [0, 1, 2]) for (const c of others) {
      if (basic >= want) break;
      const zh = pool.get(c.k)!.zh;
      const right = neighboursOf(c.k, e.w).right;
      if (pass === 0 && !((!hasQ && isQuestion(zh)) || (!hasN && isNeg(zh)))) continue;
      if (pass === 1 && pairedWith.has(right) && !PARTICLE_AFTER.has(right)) continue;
      if (take(c, true)) { basic++; hasQ ||= isQuestion(zh); hasN ||= isNeg(zh); pairedWith.add(right); }
    }
    // A few slightly harder project sentences for words that still have little to read.
    if (chosen.length < Math.min(want, 6)) for (const c of all.filter((x) => !x.own && x.n <= 30 && x.r.cov >= 0.75).sort(byEase)) {
      if (chosen.length >= Math.min(want, 6)) break;
      take(c, true);
    }
    const ordered = [...varied(chosen.filter((c) => isBasic(c)).sort(byEase), e.w), ...varied(chosen.filter((c) => !isBasic(c)).sort(byEase), e.w)];
    basicCount[e.id] = ordered.filter((c) => isBasic(c)).length;
    shownFirst.set(lesson, [...(shownFirst.get(lesson) ?? []), ...ordered.slice(0, 3).map((c) => c.k)]);
    shownAll.set(lesson, [...(shownAll.get(lesson) ?? []), ...ordered.map((c) => c.k)]);
    words[e.id] = ordered.map(({ k }) => {
      const i = put(k);
      const sense = pool.get(k)!.senseOf.get(e.id);
      return sense ? [i, sense] : i;
    });
    if (!main) {
      textbookAudit.words++;
      if (basicCount[e.id]! < 3) textbookAudit.wordsUnder3Basic.push(`${lesson}:${e.w}`);
      if (ordered[0]?.r.unknown.length) textbookAudit.firstUntaught++;
      textbookAudit.firstChars += ordered[0]?.n ?? 0;
      continue;
    }
    stats.words++; stats.own += ordered.filter((c) => c.own).length; stats.added += ordered.filter((c) => !c.own).length; stats.perWord.push(ordered.length);
    if (e.L >= 3) {
      audit.words++; audit.refs += ordered.length; audit.basicRefs += basicCount[e.id]!;
      if (!basicCount[e.id]) audit.wordsNoBasic++;
      if (basicCount[e.id]! < 3) audit.wordsUnder3Basic++;
      const nb = basicCount[e.id]!;
      const view = [...ordered.slice(0, Math.min(nb, 5)), ...ordered.slice(nb, nb + Math.max(0, 3 - nb))].slice(0, 3);
      firstView.words++;
      const rights = view.map((c) => neighboursOf(c.k, e.w).right).filter((w) => !PARTICLE_AFTER.has(w));
      if (new Set(rights).size < rights.length) firstView.repeatedUse++;
      view.forEach((c, k) => {
        firstView.sentences++; firstView.chars += c.n;
        if (c.r.unknown.length) firstView.untaughtWords++;
        if (c.r.grammar.length) firstView.untaughtConstruction++;
        if (c.n > COMFY[L]!) firstView.overComfy++;
        if (c.r.clauses >= 3) firstView.threeClauses++;
        if (c.r.leans) firstView.leans++;
        if (k === 0) { firstView.firstChars += c.n; if (c.r.unknown.length) firstView.firstUntaught++; }
      });
    }
  }
  const body = JSON.stringify({ version: 3, lesson, level: L, words, basic: basicCount, sentences });
  writeFileSync(new URL(`sentences/lessons/${lesson}.json`, root), body);
  if (!main) { textbookIndex[lesson] = ws.map((e) => e.id); continue; }
  stats.sentences += sentences.length;
  shardIndex[lesson] = ws.map((e) => e.id); shardBytes.push(body.length);
}
// Authored sentences must contain their word, align with their pinyin and be basic at the word's lesson.
const authoredProblems: string[] = [];
for (const a of authored) {
  const key = norm(a.zh);
  const p = pool.get(key)!;
  const pos = lessonPos.get(lessonOf.get(a.v)!)!;
  const r = difficultyAt(key, pos);
  if (!alignHanziPinyin(p.zh, p.py)) authoredProblems.push(`pinyin does not align: ${a.v} ${a.zh} | ${p.py}`);
  if (!r.basic) authoredProblems.push(`not basic (cov ${r.cov.toFixed(2)}, ${r.n} chars) ${a.v} ${entryById.get(a.v)!.w}: ${a.zh}  untaught: ${[...r.unknown, ...r.grammar].join(" ")}`);
}
for (const x of authoredProblems) console.log("AUTHORED", x);
console.log("segmentation rules", segRules.length, "opaque words", opaqueWords.size, "| same-reading tokens", homographStats.tokens, "undecided", homographStats.undecided, "| name characters", nameTokens, "| senses moved", sensesMoved, "| glosses from another sense", glossStats.otherSense);

// ---- background words for a learner who studied HSK 2.0 levels 1-2 (2010 lists) and starts at HSK 3.0 level 3:
// the HSK 3.0 level 1-2 words those lists did not have, and the HSK 3-6 lessons whose dialogues and reading use them.
// legacyHsk2Level matches complete-hsk-vocabulary (drkameleon, MIT); the old lists themselves, including the nine words
// HSK 3.0 dropped (唱歌, 火车站...), are in content/v4/hsk2-2010-levels-1-2.txt.
// tier 1: several characters, all met in the old lists (他们, 洗手间); tier 2: one character met inside an old word,
// now a word of its own (说 from 说话, 站 from 火车站); tier 3: a character the old lists never had (楼, 舒服).
const oldWords = readFileSync(new URL("../content/v4/hsk2-2010-levels-1-2.txt", import.meta.url), "utf8")
  .split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"));
// The old lists themselves decide: 哪儿/那儿/这儿 are written 哪/那/这 in the tags but were taught (哪（哪儿）in the 2012 list).
const oldList = (e: Entry) => (typeof e.raw.legacyHsk2Level === "number" && e.raw.legacyHsk2Level <= 2) || oldWords.includes(e.w);
const oldChars = new Set(oldWords.join(""));
const supplement = entries.filter((e) => !e.extra && e.L <= 2 && !oldList(e));
const tierOf = (w: string) => (!Array.from(w).every((c) => oldChars.has(c)) ? 3 : Array.from(w).length === 1 ? 2 : 1);
const supplementIds = new Set(supplement.map((e) => e.id));
const lessonLines = new Map<string, string[]>();
for (const [key, p] of pool) if (p.src === "lesson") lessonLines.set(p.ref, [...(lessonLines.get(p.ref) ?? []), key]);
const backgroundByLesson: Record<string, string[]> = {};
const upper = lessonOrder.filter((lesson) => (lessonLevel.get(lesson) ?? 0) >= 3);
for (const lesson of upper) {
  const found: string[] = [];
  for (const k of lessonLines.get(lesson) ?? []) for (const t of tokenInfo.get(k)?.tokens ?? []) for (const id of t.ids) if (supplementIds.has(id) && !found.includes(id)) found.push(id);
  if (found.length) backgroundByLesson[lesson] = found;
}
// A word no lesson text uses goes to the first lesson whose word pages show it: in their first three sentences,
// else further down (超市 in hp3-h3-02: 你刚才在超市买了什么？).
const inText = new Set(Object.values(backgroundByLesson).flat());
let fromSentences = 0;
for (const shown of [shownFirst, shownAll]) for (const e of supplement) {
  if (inText.has(e.id)) continue;
  const lesson = upper.find((l) => (shown.get(l) ?? []).some((k) => tokenInfo.get(k)!.tokens.some((t) => t.ids.includes(e.id))));
  if (!lesson) continue;
  (backgroundByLesson[lesson] ??= []).push(e.id);
  inText.add(e.id); fromSentences++;
}
const unplaced = supplement.filter((e) => !inText.has(e.id)).map((e) => e.w);
// Knowing the characters is not knowing the word: tier 1 words (个子 "vóc dáng", 经常, 他们) are shown too, each once, in
// one lesson that uses it (its dialogues and reading, or the first three sentences of its word pages), at most
// COMPOUNDS_PER_LESSON a lesson. Lessons go in order; a word with no later lesson that uses it is taken first (so a lesson
// may hold more), then the words with the fewest later chances.
const COMPOUNDS_PER_LESSON = 4;
const compoundsByLesson: Record<string, string[]> = {};
{
  const usesIn = (lesson: string, id: string) => (backgroundByLesson[lesson] ?? []).includes(id)
    || (shownFirst.get(lesson) ?? []).some((k) => tokenInfo.get(k)!.tokens.some((t) => t.ids.includes(id)));
  const tier1 = supplement.filter((e) => tierOf(e.w) === 1).map((e) => e.id);
  const chances = new Map(tier1.map((id) => [id, upper.flatMap((l, i) => (usesIn(l, id) ? [i] : []))]));
  const left = new Set(tier1);
  upper.forEach((lesson, li) => {
    const later = (id: string) => chances.get(id)!.filter((i) => i > li).length;
    const textOrder = (id: string) => { const i = (backgroundByLesson[lesson] ?? []).indexOf(id); return i < 0 ? 999 : i; };
    const here = [...left].filter((id) => chances.get(id)!.includes(li)).sort((a, b) => later(a) - later(b) || textOrder(a) - textOrder(b));
    const take = here.filter((id, i) => later(id) === 0 || i < COMPOUNDS_PER_LESSON).sort((a, b) => textOrder(a) - textOrder(b));
    if (!take.length) return;
    compoundsByLesson[lesson] = take;
    for (const id of take) left.delete(id);
  });
}
// The 新HSK教程3 path shows each word once, in the first book lesson that uses it (its texts, else the first three
// sentences of its word pages, else any of them); tier 1 words at most COMPOUNDS_PER_LESSON a lesson. The bridge page
// groups the words by the book lesson that first needs them: learn them in the order the book will use them.
const textbookFirstUse: Record<string, string> = {};
const textbookGroups: Array<{ id: string; from: number | null; to: number | null; vocabIds: string[] }> = [];
{
  const tb = textbookLessons.map((l) => String(l.id));
  const first = new Map<string, string>();
  for (const lesson of tb) for (const k of lessonLines.get(lesson) ?? []) for (const t of tokenInfo.get(k)?.tokens ?? []) for (const id of t.ids)
    if (supplementIds.has(id) && !first.has(id)) first.set(id, lesson);
  for (const shown of [shownFirst, shownAll]) for (const e of supplement) {
    if (first.has(e.id)) continue;
    const lesson = tb.find((l) => (shown.get(l) ?? []).some((k) => tokenInfo.get(k)!.tokens.some((t) => t.ids.includes(e.id))));
    if (lesson) first.set(e.id, lesson);
  }
  for (const lesson of tb) {
    const here = supplement.filter((e) => first.get(e.id) === lesson);
    const main = here.filter((e) => tierOf(e.w) >= 2).map((e) => e.id);
    const compounds = here.filter((e) => tierOf(e.w) === 1).map((e) => e.id).slice(0, COMPOUNDS_PER_LESSON);
    if (main.length) backgroundByLesson[lesson] = main;
    if (compounds.length) compoundsByLesson[lesson] = compounds;
  }
  for (const [id, lesson] of first) textbookFirstUse[id] = lesson;
  const at = (e: Entry) => { const l = first.get(e.id); return l ? tb.indexOf(l) : 99; };
  const sorted = [...supplement].sort((a, b) => at(a) - at(b) || lessonPos.get(lessonOf.get(a.id)!)! - lessonPos.get(lessonOf.get(b.id)!)!);
  // Buckets by first lesson, merged while under 8 words and split above 12.
  let cur: Entry[] = [];
  const flush = () => {
    if (!cur.length) return;
    const parts = Math.ceil(cur.length / 12), size = Math.ceil(cur.length / parts);
    for (let i = 0; i < cur.length; i += size) {
      const chunk = cur.slice(i, i + size);
      const ls = chunk.map(at).filter((n) => n < 99);
      textbookGroups.push({ id: "b" + String(textbookGroups.length + 1).padStart(2, "0"), from: ls.length ? Math.min(...ls) + 1 : null, to: ls.length ? Math.max(...ls) + 1 : null, vocabIds: chunk.map((e) => e.id) });
    }
    cur = [];
  };
  for (const e of sorted) {
    if (cur.length >= 8 && at(e) !== at(cur[cur.length - 1]!)) flush();
    if (cur.length && (at(e) === 99) !== (at(cur[cur.length - 1]!) === 99)) flush();
    cur.push(e);
  }
  flush();
}
const backgroundFile = {
  version: 1,
  builtBy: "scripts/build-sentence-bank.ts",
  source: "HSK 2.0 (2010) levels 1-2: complete-hsk-vocabulary (drkameleon, MIT), tags o1 and o2; the vocabulary field legacyHsk2Level carries the same tags.",
  oldListWords: oldWords.length,
  tiers: "1: several characters, all met in the old lists; 2: one character met inside an old word, now a word of its own; 3: has a character the old lists never had",
  words: supplement.map((e) => ({ id: e.id, w: e.w, py: e.py, vi: shortVi(e.vi), L: e.L, lesson: lessonOf.get(e.id), tier: tierOf(e.w) })),
  lessons: backgroundByLesson,
  compounds: compoundsByLesson,
  textbookFirstUse,
  textbookGroups,
  textbookAbout: "新HSK教程3: lessons and compounds of nhsk2026-h3-NN hold each word once, at its first use; groups follow that order (from/to: book lessons, null: no book lesson uses them)",
  compoundsAbout: `the one lesson that shows each tier 1 word, at most ${COMPOUNDS_PER_LESSON} a lesson unless a word has no later lesson that uses it`
};
writeFileSync(new URL("curriculum/v4/background-hsk2.json", root), JSON.stringify(backgroundFile));
{
  const tiers = [1, 2, 3].map((n) => backgroundFile.words.filter((w) => w.tier === n).length);
  const perLesson = Object.values(backgroundByLesson).map((ids) => ids.filter((id) => tierOf(entryById.get(id)!.w) >= 2).length).sort((a, b) => a - b);
  console.log("background words:", supplement.length, "tiers 1/2/3:", tiers.join("/"), "old-list words:", oldWords.length,
    "tier 2-3 words per HSK 3-6 lesson: min", perLesson[0], "median", perLesson[Math.floor(perLesson.length / 2)], "max", perLesson[perLesson.length - 1],
    "| placed by word-page sentences:", fromSentences, "| in no lesson:", unplaced.join(" ") || "none",
    "| tier 1 words shown:", Object.values(compoundsByLesson).flat().length, "max a lesson:", Math.max(...Object.values(compoundsByLesson).map((x) => x.length)));
}
console.log("textbook track:", Object.keys(textbookIndex).length, "lessons,", textbookAudit.words, "words; fewer than 3 basic sentences:", textbookAudit.wordsUnder3Basic.length,
  textbookAudit.wordsUnder3Basic.join(" "), "| first sentence with an untaught word:", textbookAudit.firstUntaught, "| bridge words placed:", Object.keys(textbookFirstUse).length, "of", supplement.length, "in", textbookGroups.length, "groups");
writeFileSync(new URL("curriculum/lesson-words.json", root), JSON.stringify({ version: 1, lessons: shardIndex, textbook2026: textbookIndex }));
// Full vocabulary entries per lesson, same content as vocab/hskN.json.
rmSync(new URL("vocab/lessons/", root), { recursive: true, force: true });
mkdirSync(new URL("vocab/lessons/", root), { recursive: true });
for (const [lesson, ids] of [...Object.entries(shardIndex), ...Object.entries(textbookIndex)]) {
  writeFileSync(new URL(`vocab/lessons/${lesson}.json`, root), JSON.stringify(ids.map((id) => entryById.get(id)!.raw)));
}
const per = stats.perWord.sort((a, b) => a - b);
const manifest = {
  version: 2,
  builtBy: "scripts/build-sentence-bank.ts",
  reviewStatus: "assembled_from_existing_data_not_native_reviewed",
  sources: ["vocab examples and sense examples", "grammar handbook examples, dialogues, corrected sentences", "grammar point examples and corrected sentences (grammar/hsk1-6.json)", "near-synonym contrast pairs (grammar/comparisons.json)", "legacy lesson dialogues", "4.0 lesson overlays (authored, not native reviewed)"],
  layout: "curriculum/lesson-words.json maps lesson -> word ids; sentences/lessons/<lessonId>.json holds that lesson's words",
  difficulty: "Read at the lesson that teaches the word. A sentence is basic (no x flag) when at least 90% of its Han characters belong to words taught up to the lesson, to proper names, or to characters already met inside taught words; it uses no grammar construction taught in a later lesson (constructions such as 越……越…… come from the headwords of grammar/hsk1-6.json, met at the first lesson that teaches them or one of their words); and it is no longer than 90% of the vocabulary's extended examples at that level. Order inside basic and extended: words not yet taught (weighted by level), later constructions, length beyond 90% of the simple examples, clauses beyond two, lines that lean on the line before. h = words not yet taught; gl = glosses for them. words[id] lists basic sentences first; basic[id] counts them.",
  shardBytes: { count: shardBytes.length, max: Math.max(...shardBytes), total: shardBytes.reduce((a, b) => a + b, 0) },
  excluded: ["readings.json (templated)", "translations.json (slot-filled, some ungrammatical)", "grammar exercises (wrong-on-purpose sentences, blanks)", "stories-v3 (machine pinyin, context-bound sentences)"],
  pinyinConvention: "tone marks; 一/不 written with spoken tone when text and pinyin align",
  words: stats.words, ownSentences: stats.own, addedSentences: stats.added, sentenceRows: stats.sentences, droppedNameSwaps: stats.droppedNameSwaps,
  perWord: { min: per[0], median: per[Math.floor(per.length / 2)], max: per[per.length - 1] },
  authoredSentences: authored.length, authoredProblems: authoredProblems.length,
  textbook2026: { lessons: Object.keys(textbookIndex).length, words: textbookAudit.words, wordsWithFewerThan3Basic: textbookAudit.wordsUnder3Basic.length,
    firstSentenceWithUntaughtWords: textbookAudit.words ? +(textbookAudit.firstUntaught / textbookAudit.words).toFixed(3) : 0,
    firstSentenceMeanChars: textbookAudit.words ? +(textbookAudit.firstChars / textbookAudit.words).toFixed(1) : 0,
    about: "新HSK教程3 lessons read on their own track: HSK 1-2 lessons, then the book's lessons in order" },
  hsk3to6: { words: audit.words, sentenceRefs: audit.refs, basicShare: +(audit.basicRefs / audit.refs).toFixed(3), wordsWithoutBasic: audit.wordsNoBasic, wordsWithFewerThan3Basic: audit.wordsUnder3Basic },
  hsk3to6FirstView: {
    about: "the first three sentences of each word page",
    meanChars: +(firstView.chars / firstView.sentences).toFixed(1),
    withUntaughtWords: +(firstView.untaughtWords / firstView.sentences).toFixed(3),
    withUntaughtConstruction: +(firstView.untaughtConstruction / firstView.sentences).toFixed(3),
    longerThanComfortable: +(firstView.overComfy / firstView.sentences).toFixed(3),
    threeOrMoreClauses: +(firstView.threeClauses / firstView.sentences).toFixed(3),
    leaningOnContext: +(firstView.leans / firstView.sentences).toFixed(3),
    wordsRepeatingTheWordAfter: +(firstView.repeatedUse / firstView.words).toFixed(3),
    firstSentence: { meanChars: +(firstView.firstChars / firstView.words).toFixed(1), withUntaughtWords: +(firstView.firstUntaught / firstView.words).toFixed(3) }
  },
  rejected
};
writeFileSync(new URL("sentences/manifest.json", root), JSON.stringify(manifest, null, 2) + "\n");
console.log(JSON.stringify(manifest, null, 1));

// ---- slim character data for the word page (the full hanzi file is 5.7 MB)
const slim: Raw[] = [];
for (const h of read("hanzi/hsk-all.json") as Raw[]) {
  const verified = h.etymologyConfidence === "verified_source";
  slim.push({
    // pinyin is a list in hsk-all.json (长 cháng, zhǎng); the word page shows one string.
    c: h.char, py: ([] as unknown[]).concat(h.pinyin ?? []).filter(Boolean).join(", "), hv: h.hanViet ?? null, vi: h.viMeaning ?? "", d: h.decomposition ?? "", st: h.structureType ?? "",
    r: h.radical ?? "", rv: h.radicalMeaningVi ?? "", n: h.strokeCount ?? null,
    // Meaning and sound components are shown only when the data marks the analysis as sourced.
    sem: verified && h.etymologyType === "pictophonetic" ? h.semanticComponent ?? null : null,
    pho: verified && h.etymologyType === "pictophonetic" ? h.phoneticComponent ?? null : null,
    ety: verified ? h.etymologyNoteVi ?? null : null,
    mn: h.pedagogicalMnemonic ?? null, ms: h.modernSenseNoteVi ?? null
  });
}
// 16 shards by code point so the word page loads one or two small files.
rmSync(new URL("hanzi/slim.json", root), { force: true });
rmSync(new URL("hanzi/slim/", root), { recursive: true, force: true });
mkdirSync(new URL("hanzi/slim/", root), { recursive: true });
for (let k = 0; k < 16; k++) {
  writeFileSync(new URL(`hanzi/slim/${k.toString(16)}.json`, root), JSON.stringify(slim.filter((h) => h.c.codePointAt(0)! % 16 === k)));
}
console.log("hanzi slim", slim.length, "in 16 shards");
