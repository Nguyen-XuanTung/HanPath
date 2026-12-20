/**
 * Builds public/data/sentences/: for every vocabulary entry, the example sentences
 * already present in the project, gathered, checked and ordered for reading aloud.
 * Output is split by lesson (sentences/lessons/<lessonId>.json, at most about 250 KB).
 * Each word lists basic sentences first (about 90% or more of the text already taught by its
 * lesson, see readAt) and extended ones after, with glosses for the words not yet taught;
 * and the full vocabulary entries are copied per lesson too (vocab/lessons/<lessonId>.json),
 * so a lesson or word page loads one small file instead of a 2–11 MB level file.
 * curriculum/lesson-words.json maps each lesson to its word ids for both.
 * No sentence is written or translated here.
 *
 * Sources (all existing project data): the entry's own examples and sense examples,
 * Grammar Academy handbook examples, dialogues and corrected sentences, and the dialogue
 * lines of the 295 legacy lessons, and the dialogue, reading and reflex lines written for
 * the 4.0 lesson overlays (public/data/curriculum/v4). readings.json and translations.json are excluded: the
 * survey of 2026-12-19 found templated and ungrammatical sentences in both.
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
interface Entry { id: string; w: string; L: number; py: string; pos: string; senses: number; vi: string; raw: Raw }

const HAN = /\p{Script=Han}/u;
const hanCount = (s: string) => Array.from(s).filter((c) => HAN.test(c)).length;
const norm = (s: string) => Array.from(s).filter((c) => HAN.test(c) || /[A-Za-z0-9]/.test(c)).join("");
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ü/g, "v").toLowerCase().replace(/[^a-z]/g, "");
const shortVi = (s: string) => (s.split(/[;；]/)[0] ?? s).split(/\s*\(/)[0]!.trim().slice(0, 40);

// ---- vocabulary
const entries: Entry[] = [];
for (let L = 1; L <= 6; L++) for (const v of read(`vocab/hsk${L}.json`) as Raw[]) {
  entries.push({ id: v.id, w: v.simplified, L, py: v.pinyinDisplay ?? "", pos: v.pos ?? "", senses: (v.senses ?? []).length, vi: v.viMeaning ?? "", raw: v });
}
const byWord = new Map<string, Entry[]>();
for (const e of entries) byWord.set(e.w, [...(byWord.get(e.w) ?? []), e]);
const wordLevel = new Map<string, number>();
for (const e of entries) wordLevel.set(e.w, Math.min(wordLevel.get(e.w) ?? 9, e.L));
const maxLen = Math.max(...entries.map((e) => e.w.length));

const MEASURE_BEFORE = new Set(Array.from("零一二三四五六七八九十百千万多两几这那每哪"));
const NUMERAL = new Set(Array.from("零一二三四五六七八九十百千万两几"));
const AFTER_NUMERAL_NOT = new Set(["十分", "千万", "万一"]);
/**
 * Fewest-words segmentation over the vocabulary (Han characters only; indexes count Han characters).
 * Greedy longest match misreads 这家电视台 as 这 家电 视 台; the fewest-words split gives 这 家 电视台.
 * Ties go to the split whose words have the lower HSK levels: 当作家 is 当 作家, 不符合 is 不 符合.
 */
function segment(zh: string): Array<{ w: string; start: number }> {
  const chars = Array.from(zh).filter((c) => HAN.test(c));
  const n = chars.length;
  const best: Array<{ cost: number; lv: number; len: number }> = [{ cost: 0, lv: 0, len: 0 }];
  for (let i = 1; i <= n; i++) {
    let b = { cost: Infinity, lv: Infinity, len: 1 };
    for (let len = 1; len <= Math.min(maxLen, i); len++) {
      const j = i - len;
      const w = chars.slice(j, i).join("");
      if (len > 1) {
        if (!wordLevel.has(w)) continue;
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
  const out: Array<{ w: string; start: number }> = [];
  for (let i = n; i > 0; i -= best[i]!.len) out.push({ w: chars.slice(i - best[i]!.len, i).join(""), start: i - best[i]!.len });
  return out.reverse();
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
  if (owner) { p.ownerIds.add(owner); if (senseId && !p.senseOf.has(owner)) p.senseOf.set(owner, senseId); }
}
for (const e of entries) {
  const v = e.raw;
  for (const s of v.senses ?? []) for (const x of s.examples ?? []) add(x, "vocab", x.id ?? e.id, e.L, e.id, s.senseId);
  for (const x of v.examples ?? []) add(x, "vocab", x.id ?? e.id, e.L, e.id);
  add(v.basicExample, "vocab", v.basicExample?.id ?? e.id, e.L, e.id);
  add(v.advancedExample, "vocab", v.advancedExample?.id ?? e.id, e.L, e.id);
}
for (let L = 1; L <= 6; L++) {
  for (const g of read(`grammar/handbook-hsk${L}.json`) as Raw[]) {
    for (const u of g.usages ?? []) for (const x of u.examples ?? []) add(x, "grammar", g.id, L);
    for (const d of g.dialogues ?? []) for (const x of d.lines ?? []) add(x, "grammar", g.id, L, undefined, undefined, x.speaker);
    for (const c of g.commonErrors ?? []) add({ zh: c.correctZh, pinyin: c.correctPinyin, vi: c.correctVi }, "grammar", g.id, L);
  }
  for (const l of read(`lessons/hsk${L}.json`) as Raw[]) for (const d of l.dialogues ?? []) for (const x of d.lines ?? []) add(x, "dialogue", l.id, L, undefined, undefined, x.speaker);
}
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

// Sentences written for words that lacked easy ones (content/v4/sentences, compiled by scripts/v4/compile_sentences.py).
const authoredUrl = new URL("../content/v4/sentences.compiled.json", import.meta.url);
const authored: Array<{ v: string; zh: string; py: string; vi: string }> = existsSync(authoredUrl) ? JSON.parse(readFileSync(authoredUrl, "utf8")).sentences : [];
for (const a of authored) {
  const e = entries.find((x) => x.id === a.v);
  if (!e) throw new Error("authored sentence for unknown word " + a.v);
  add({ zh: a.zh, pinyin: a.py, vi: a.vi }, "vocab", "v4:" + a.v, e.L, a.v);
}

// ---- match words inside sentences, checking the reading of polyphonic characters
const polyphone = new Set<string>();
for (const [w, list] of byWord) if (w.length === 1 && new Set(list.map((e) => e.py)).size > 1) polyphone.add(w);
const tokenInfo = new Map<string, { tokens: Array<{ w: string; ids: string[] }> }>();
for (const [key, p] of pool) {
  const aligned = alignHanziPinyin(p.zh, p.py);
  const tokens: Array<{ w: string; ids: string[] }> = [];
  for (const t of segment(p.zh)) {
    const list = byWord.get(t.w);
    if (!list) { tokens.push({ w: t.w, ids: [] }); continue; }
    let ids = list.map((e) => e.id);
    if (aligned) {
      const sylls = Array.from(t.w).map((_, k) => aligned.sylls[aligned.map[t.start + k]!]!.text);
      const said = plain(sylls.join(""));
      ids = list.filter((e) => {
        if (plain(e.py) !== said) return false;
        if (t.w.length > 1 || t.w === "一" || t.w === "不") return true;
        return syllableTone(e.py) === syllableTone(sylls[0]!);
      }).map((e) => e.id);
    } else if (polyphone.has(t.w)) ids = [];
    tokens.push({ w: t.w, ids });
  }
  tokenInfo.set(key, { tokens });
}

// ---- lesson positions: what a learner has met when they open a lesson
const entryById = new Map(entries.map((e) => [e.id, e]));
const lessonOf = new Map<string, string>();
const lessonOrder: string[] = [];
const lessonLevel = new Map<string, number>();
for (let L = 1; L <= 6; L++) for (const l of read(`curriculum/v3/hsk${L}.json`).lessons as Raw[]) {
  lessonOrder.push(l.id); lessonLevel.set(l.id, L);
  for (const v of l.newVocabIds as string[]) lessonOf.set(v, l.id);
}
const lessonPos = new Map(lessonOrder.map((id, i) => [id, i]));
/** Earliest lesson that teaches each written form. */
const firstPos = new Map<string, number>();
for (const e of entries) {
  const p = lessonPos.get(lessonOf.get(e.id) ?? "");
  if (p === undefined) throw new Error("word without lesson: " + e.id);
  firstPos.set(e.w, Math.min(firstPos.get(e.w) ?? 9999, p));
}
/** Characters met inside words taught up to each lesson: a learner recognises 爸 in 爸妈 after 爸爸. */
const knownCharsAt: Array<Set<string>> = [];
{
  const byPos = new Map<number, string[]>();
  for (const [w, p] of firstPos) byPos.set(p, [...(byPos.get(p) ?? []), w]);
  const acc = new Set<string>();
  for (let p = 0; p < lessonOrder.length; p++) { for (const w of byPos.get(p) ?? []) for (const c of w) acc.add(c); knownCharsAt.push(new Set(acc)); }
}

// ---- proper names: Han characters read as part of a capitalised pinyin word (Wáng, Dàwèi)
// 1 = inside a sentence, 2 = at a sentence start, where a capital does not prove a name.
const nameMask = new Map<string, number[]>();
for (const [key, p] of pool) {
  const a = alignHanziPinyin(p.zh, p.py);
  const n = hanCount(p.zh);
  const m: number[] = new Array(n).fill(0);
  if (a) for (let k = 0; k < n; k++) {
    const syl = a.sylls[a.map[k]!];
    if (!syl) continue;
    let b = syl.start;
    while (b > 0 && /[A-Za-zÀ-ɏ\u0300-\u036f]/.test(p.py[b - 1]!)) b--;
    if (!/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(p.py.slice(b))) continue;
    const before = p.py.slice(0, b).trim();
    m[k] = before === "" || /[.!?。！？"“”]$/.test(before) ? 2 : 1;
  }
  nameMask.set(key, m);
}

interface Reading { cov: number; unknown: string[]; skeleton: string }
/** Share of Han characters a learner at lesson position `pos` already knows, and the words they do not. */
function readAt(key: string, pos: number): Reading {
  const info = tokenInfo.get(key)!;
  const mask = nameMask.get(key)!;
  const kc = knownCharsAt[pos]!;
  let known = 0, total = 0, k = 0;
  const unknown: string[] = [];
  let skeleton = "";
  for (const t of info.tokens) {
    const len = Array.from(t.w).length;
    total += len;
    const fp = firstPos.get(t.w);
    const ms = mask.slice(k, k + len);
    const isName = ms.length === len && (ms.every((x) => x === 1) || (ms.every((x) => x > 0) && fp === undefined));
    const seen = (fp !== undefined && fp <= pos) || (fp === undefined && len === 1 && kc.has(t.w));
    if (isName || seen) known += len; else if (!unknown.includes(t.w)) unknown.push(t.w);
    skeleton += isName ? "N" : t.w;
    k += len;
  }
  return { cov: total ? known / total : 1, unknown, skeleton };
}

// ---- per-word lists: basic sentences (about 90% or more already met) first, then extended ones
function target(e: Entry): number {
  const pos = e.pos;
  if (/助|介|连|副|代|量/.test(pos)) return e.L <= 3 ? 20 : 12;
  if (e.senses >= 2 && e.L <= 3) return 15;
  if (/动|形/.test(pos)) return e.L <= 4 ? 10 : 6;
  if (/名/.test(pos)) return e.L <= 4 ? 7 : 5;
  return 6;
}
const BASIC = 0.9;
const bigrams = (s: string) => { const c = Array.from(norm(s)); const b = new Set<string>(); for (let i = 0; i < c.length - 1; i++) b.add(c[i]! + c[i + 1]!); return b; };
const similar = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)); };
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
const audit = { refs: 0, basicRefs: 0, wordsNoBasic: 0, wordsUnder3Basic: 0, words: 0 }; // HSK 3–6 words
const rank = { vocab: 0, lesson: 1, grammar: 2, dialogue: 3 } as const;
const bucket = (n: number) => (n <= 10 ? 0 : n <= 16 ? 1 : 2);

rmSync(new URL("sentences/", root), { recursive: true, force: true });
mkdirSync(new URL("sentences/lessons/", root), { recursive: true });
const shardIndex: Record<string, string[]> = {};
const shardBytes: number[] = [];
const wordsByLesson = new Map<string, Entry[]>();
for (const e of entries) wordsByLesson.set(lessonOf.get(e.id)!, [...(wordsByLesson.get(lessonOf.get(e.id)!) ?? []), e]);

for (const lesson of lessonOrder) {
  const ws = wordsByLesson.get(lesson);
  if (!ws?.length) continue;
  const pos = lessonPos.get(lesson)!;
  const L = lessonLevel.get(lesson)!;
  const sentences: Raw[] = [];
  const index = new Map<string, number>();
  const words: Record<string, Array<number | [number, string]>> = {};
  const basicCount: Record<string, number> = {};
  const readings = new Map<string, Reading>();
  const reading = (k: string) => readings.get(k) ?? readings.set(k, readAt(k, pos)).get(k)!;
  const put = (key: string) => {
    if (index.has(key)) return index.get(key)!;
    const p = pool.get(key)!;
    const r = reading(key);
    const gl = r.unknown.filter((w) => byWord.has(w)).slice(0, 5).map((w) => {
      const e = [...(byWord.get(w) ?? [])].sort((a, b) => a.L - b.L)[0]!;
      return [w, e.py, shortVi(e.vi), e.L];
    });
    const id = "s-" + createHash("sha1").update(norm(p.zh)).digest("hex").slice(0, 10);
    const row: Raw = { id, zh: p.zh, py: p.py, vi: p.vi, src: p.src, ref: p.ref };
    if (p.sp) row.sp = p.sp;
    if (r.unknown.length) row.h = r.unknown.length;
    if (r.cov < BASIC) row.x = 1;
    if (gl.length) row.gl = gl;
    sentences.push(row);
    index.set(key, sentences.length - 1);
    stats.bySource[p.src] = (stats.bySource[p.src] ?? 0) + 1;
    return sentences.length - 1;
  };
  for (const e of ws) {
    const keys = candidates.get(e.id) ?? [];
    const isOwn = (k: string) => pool.get(k)!.ownerIds.has(e.id);
    const info = (k: string) => ({ k, r: reading(k), n: hanCount(pool.get(k)!.zh), own: isOwn(k), src: pool.get(k)!.src });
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
    const byEase = (a: ReturnType<typeof info>, b: ReturnType<typeof info>) =>
      a.r.unknown.length - b.r.unknown.length || bucket(a.n) - bucket(b.n) || rank[a.src] - rank[b.src] || a.n - b.n;
    // The word's own examples are kept (they were written for it); other project sentences fill the basic list.
    for (const c of all.filter((x) => x.own).sort(byEase)) take(c, false);
    const want = target(e);
    const basicOwn = chosen.filter((c) => c.r.cov >= BASIC).length;
    const others = all.filter((x) => !x.own && x.n <= 36 && x.r.cov >= BASIC).sort(byEase);
    let basic = basicOwn;
    let hasQ = chosen.some((c) => c.r.cov >= BASIC && isQuestion(pool.get(c.k)!.zh));
    let hasN = chosen.some((c) => c.r.cov >= BASIC && isNeg(pool.get(c.k)!.zh));
    for (const pass of [0, 1]) for (const c of others) {
      if (basic >= want) break;
      const zh = pool.get(c.k)!.zh;
      if (pass === 0 && !((!hasQ && isQuestion(zh)) || (!hasN && isNeg(zh)))) continue;
      if (take(c, true)) { basic++; hasQ ||= isQuestion(zh); hasN ||= isNeg(zh); }
    }
    // A few slightly harder project sentences for words that still have little to read.
    if (chosen.length < Math.min(want, 6)) for (const c of all.filter((x) => !x.own && x.n <= 30 && x.r.cov >= 0.75).sort(byEase)) {
      if (chosen.length >= Math.min(want, 6)) break;
      take(c, true);
    }
    const ordered = [...chosen.filter((c) => c.r.cov >= BASIC).sort(byEase), ...chosen.filter((c) => c.r.cov < BASIC).sort((a, b) => b.r.cov - a.r.cov || a.n - b.n)];
    basicCount[e.id] = ordered.filter((c) => c.r.cov >= BASIC).length;
    words[e.id] = ordered.map(({ k }) => {
      const i = put(k);
      const sense = pool.get(k)!.senseOf.get(e.id);
      return sense ? [i, sense] : i;
    });
    stats.words++; stats.own += ordered.filter((c) => c.own).length; stats.added += ordered.filter((c) => !c.own).length; stats.perWord.push(ordered.length);
    if (e.L >= 3) {
      audit.words++; audit.refs += ordered.length; audit.basicRefs += basicCount[e.id]!;
      if (!basicCount[e.id]) audit.wordsNoBasic++;
      if (basicCount[e.id]! < 3) audit.wordsUnder3Basic++;
    }
  }
  stats.sentences += sentences.length;
  const body = JSON.stringify({ version: 3, lesson, level: L, words, basic: basicCount, sentences });
  writeFileSync(new URL(`sentences/lessons/${lesson}.json`, root), body);
  shardIndex[lesson] = ws.map((e) => e.id); shardBytes.push(body.length);
}
// Authored sentences must contain their word, align with their pinyin and be basic at the word's lesson.
const authoredProblems: string[] = [];
for (const a of authored) {
  const key = norm(a.zh);
  const p = pool.get(key)!;
  const pos = lessonPos.get(lessonOf.get(a.v)!)!;
  const r = readAt(key, pos);
  if (!alignHanziPinyin(p.zh, p.py)) authoredProblems.push(`pinyin does not align: ${a.v} ${a.zh} | ${p.py}`);
  if (r.cov < BASIC) authoredProblems.push(`not basic (${r.cov.toFixed(2)}) ${a.v} ${entryById.get(a.v)!.w}: ${a.zh}  untaught: ${r.unknown.join(" ")}`);
}
for (const x of authoredProblems) console.log("AUTHORED", x);

// ---- background words for a learner who studied HSK 2.0 levels 1-2 (2010 lists) and starts at HSK 3.0 level 3:
// the HSK 3.0 level 1-2 words those lists did not have, and the HSK 3-6 lessons whose dialogues and reading use them.
// legacyHsk2Level matches complete-hsk-vocabulary (drkameleon, MIT); the old lists themselves, including the nine words
// HSK 3.0 dropped (唱歌, 火车站...), are in content/v4/hsk2-2010-levels-1-2.txt.
// tier 1: several characters, all met in the old lists (他们, 洗手间); tier 2: one character met inside an old word,
// now a word of its own (说 from 说话, 站 from 火车站); tier 3: a character the old lists never had (楼, 舒服).
const oldList = (e: Entry) => typeof e.raw.legacyHsk2Level === "number" && e.raw.legacyHsk2Level <= 2;
const oldWords = readFileSync(new URL("../content/v4/hsk2-2010-levels-1-2.txt", import.meta.url), "utf8")
  .split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"));
const oldChars = new Set(oldWords.join(""));
const supplement = entries.filter((e) => e.L <= 2 && !oldList(e));
const tierOf = (w: string) => (!Array.from(w).every((c) => oldChars.has(c)) ? 3 : Array.from(w).length === 1 ? 2 : 1);
const supplementIds = new Set(supplement.map((e) => e.id));
const lessonLines = new Map<string, string[]>();
for (const [key, p] of pool) if (p.src === "lesson") lessonLines.set(p.ref, [...(lessonLines.get(p.ref) ?? []), key]);
const backgroundByLesson: Record<string, string[]> = {};
for (const lesson of lessonOrder) {
  if ((lessonLevel.get(lesson) ?? 0) < 3) continue;
  const found: string[] = [];
  for (const k of lessonLines.get(lesson) ?? []) for (const t of tokenInfo.get(k)?.tokens ?? []) for (const id of t.ids) if (supplementIds.has(id) && !found.includes(id)) found.push(id);
  if (found.length) backgroundByLesson[lesson] = found;
}
const backgroundFile = {
  version: 1,
  builtBy: "scripts/build-sentence-bank.ts",
  source: "HSK 2.0 (2010) levels 1-2: complete-hsk-vocabulary (drkameleon, MIT), tags o1 and o2; the vocabulary field legacyHsk2Level carries the same tags.",
  oldListWords: oldWords.length,
  tiers: "1: several characters, all met in the old lists; 2: one character met inside an old word, now a word of its own; 3: has a character the old lists never had",
  words: supplement.map((e) => ({ id: e.id, w: e.w, py: e.py, vi: shortVi(e.vi), L: e.L, lesson: lessonOf.get(e.id), tier: tierOf(e.w) })),
  lessons: backgroundByLesson
};
writeFileSync(new URL("curriculum/v4/background-hsk2.json", root), JSON.stringify(backgroundFile));
{
  const tiers = [1, 2, 3].map((n) => backgroundFile.words.filter((w) => w.tier === n).length);
  const perLesson = Object.values(backgroundByLesson).map((ids) => ids.filter((id) => tierOf(entryById.get(id)!.w) >= 2).length).sort((a, b) => a - b);
  console.log("background words:", supplement.length, "tiers 1/2/3:", tiers.join("/"), "old-list words:", oldWords.length,
    "tier 2-3 words per HSK 3-6 lesson text: min", perLesson[0], "median", perLesson[Math.floor(perLesson.length / 2)], "max", perLesson[perLesson.length - 1]);
}
writeFileSync(new URL("curriculum/lesson-words.json", root), JSON.stringify({ version: 1, lessons: shardIndex }));
// Full vocabulary entries per lesson, same content as vocab/hskN.json.
rmSync(new URL("vocab/lessons/", root), { recursive: true, force: true });
mkdirSync(new URL("vocab/lessons/", root), { recursive: true });
for (const [lesson, ids] of Object.entries(shardIndex)) {
  writeFileSync(new URL(`vocab/lessons/${lesson}.json`, root), JSON.stringify(ids.map((id) => entryById.get(id)!.raw)));
}
const per = stats.perWord.sort((a, b) => a - b);
const manifest = {
  version: 2,
  builtBy: "scripts/build-sentence-bank.ts",
  reviewStatus: "assembled_from_existing_data_not_native_reviewed",
  sources: ["vocab examples and sense examples", "grammar handbook examples, dialogues, corrected sentences", "legacy lesson dialogues", "4.0 lesson overlays (authored, not native reviewed)"],
  layout: "curriculum/lesson-words.json maps lesson -> word ids; sentences/lessons/<lessonId>.json holds that lesson's words",
  difficulty: "A sentence is basic (no x flag) when at least 90% of its Han characters belong to words taught up to the lesson, to proper names, or to characters already met inside taught words. h = words not yet taught; gl = glosses for them. words[id] lists basic sentences first; basic[id] counts them.",
  shardBytes: { count: shardBytes.length, max: Math.max(...shardBytes), total: shardBytes.reduce((a, b) => a + b, 0) },
  excluded: ["readings.json (templated)", "translations.json (slot-filled, some ungrammatical)"],
  pinyinConvention: "tone marks; 一/不 written with spoken tone when text and pinyin align",
  words: stats.words, ownSentences: stats.own, addedSentences: stats.added, sentenceRows: stats.sentences, droppedNameSwaps: stats.droppedNameSwaps,
  perWord: { min: per[0], median: per[Math.floor(per.length / 2)], max: per[per.length - 1] },
  authoredSentences: authored.length, authoredProblems: authoredProblems.length,
  hsk3to6: { words: audit.words, sentenceRefs: audit.refs, basicShare: +(audit.basicRefs / audit.refs).toFixed(3), wordsWithoutBasic: audit.wordsNoBasic, wordsWithFewerThan3Basic: audit.wordsUnder3Basic },
  rejected
};
writeFileSync(new URL("sentences/manifest.json", root), JSON.stringify(manifest, null, 2) + "\n");
console.log(JSON.stringify(manifest, null, 1));

// ---- slim character data for the word page (the full hanzi file is 5.7 MB)
const slim: Raw[] = [];
for (const h of read("hanzi/hsk-all.json") as Raw[]) {
  const verified = h.etymologyConfidence === "verified_source";
  slim.push({
    c: h.char, py: h.pinyin, hv: h.hanViet ?? null, vi: h.viMeaning ?? "", d: h.decomposition ?? "", st: h.structureType ?? "",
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
