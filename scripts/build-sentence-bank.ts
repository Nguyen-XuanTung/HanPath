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
 * so a lesson or word page loads one small file instead of a 2–11 MB level file.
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
    while (b > 0 && /[A-Za-zÀ-ɏ\p{M}]/u.test(p.py[b - 1]!)) b--;
    if (!/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(p.py.slice(b))) continue;
    const before = p.py.slice(0, b).trim();
    m[k] = before === "" || /[.!?。！？"“”]$/.test(before) ? 2 : 1;
  }
  nameMask.set(key, m);
}

// ---- grammar constructions whose words a learner may know before the construction is taught (越……越……,
// 不是……吗？, 对……来说): read from the headwords of grammar/hsk1-6.json, placed at the first lesson that teaches them.
// Single grammar words (把, 被, 即使) are vocabulary and already count as untaught words until their lesson.
interface Construction { rx: RegExp; pos: number; label: string }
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
      const viaWord = Math.min(...parts.flatMap((q) => q.alts).filter((w) => (wordLevel.get(w) ?? 0) >= lv).map((w) => firstPos.get(w) ?? 9999));
      const at = Math.min(pos, viaWord);
      const prev = byRx.get(rx);
      if (!prev || at < prev.pos) byRx.set(rx, { rx: new RegExp(rx, "u"), pos: at, label: a.replace(/\s+/g, "") });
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
function readAt(key: string, pos: number): Reading {
  const info = tokenInfo.get(key)!;
  const mask = nameMask.get(key)!;
  const kc = knownCharsAt[pos]!;
  const L = levelOfPos[pos]!;
  let known = 0, total = 0, k = 0, weight = 0;
  const unknown: string[] = [];
  let skeleton = "";
  for (const t of info.tokens) {
    const len = Array.from(t.w).length;
    total += len;
    const fp = firstPos.get(t.w);
    const ms = mask.slice(k, k + len);
    const isName = ms.length === len && (ms.every((x) => x === 1) || (ms.every((x) => x > 0) && fp === undefined));
    const seen = (fp !== undefined && fp <= pos) || (fp === undefined && len === 1 && kc.has(t.w));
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
  const grammar = (constructionsIn.get(key) ?? []).filter((c) => c.pos > pos).map((c) => c.label);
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
function difficultyAt(key: string, pos: number): Difficulty {
  const r = readAt(key, pos);
  const zh = pool.get(key)!.zh;
  const L = levelOfPos[pos]!;
  const n = hanCount(zh), clauses = clauseCount(zh);
  const first = tokenInfo.get(key)!.tokens[0]?.w ?? "";
  // Two speakers in one line (A: …… B: ……) also read as a scene more than as one sentence.
  const leans = (LEANS.has(first) || REPLY.test(zh) ? 1 : 0) + (/[AB][:：]/.test(zh) ? 0.5 : 0);
  // One untaught word (12) outweighs any length short of a paragraph; a character beyond COMFY costs 0.5 and every
  // character 1/8, so among equally known sentences the shorter, single-clause, self-contained one comes first.
  const score = 12 * r.weight + 12 * r.grammar.length + n / 8 + Math.max(0, n - COMFY[L]!) / 2 + Math.max(0, clauses - 2) + (n < 5 ? 1 : 0) + 2 * leans;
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
/** The first three sentences a word page shows (basic ones first, then extended ones in list order), HSK 3–6 words. */
const firstView = { sentences: 0, chars: 0, untaughtWords: 0, untaughtConstruction: 0, overComfy: 0, threeClauses: 0, leans: 0, words: 0, firstUntaught: 0, firstChars: 0 };
const rank = { vocab: 0, lesson: 1, grammar: 2, dialogue: 3 } as const;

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
  const readings = new Map<string, Difficulty>();
  const reading = (k: string) => readings.get(k) ?? readings.set(k, difficultyAt(k, pos)).get(k)!;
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
    if (!r.basic) row.x = 1;
    if (gl.length) row.gl = gl;
    sentences.push(row);
    index.set(key, sentences.length - 1);
    stats.bySource[p.src] = (stats.bySource[p.src] ?? 0) + 1;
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
    const ordered = [...chosen.filter((c) => isBasic(c)).sort(byEase), ...chosen.filter((c) => !isBasic(c)).sort(byEase)];
    basicCount[e.id] = ordered.filter((c) => isBasic(c)).length;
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
      const nb = basicCount[e.id]!;
      const view = [...ordered.slice(0, Math.min(nb, 5)), ...ordered.slice(nb, nb + Math.max(0, 3 - nb))].slice(0, 3);
      firstView.words++;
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
  const r = difficultyAt(key, pos);
  if (!alignHanziPinyin(p.zh, p.py)) authoredProblems.push(`pinyin does not align: ${a.v} ${a.zh} | ${p.py}`);
  if (!r.basic) authoredProblems.push(`not basic (cov ${r.cov.toFixed(2)}, ${r.n} chars) ${a.v} ${entryById.get(a.v)!.w}: ${a.zh}  untaught: ${[...r.unknown, ...r.grammar].join(" ")}`);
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
  sources: ["vocab examples and sense examples", "grammar handbook examples, dialogues, corrected sentences", "grammar point examples and corrected sentences (grammar/hsk1-6.json)", "near-synonym contrast pairs (grammar/comparisons.json)", "legacy lesson dialogues", "4.0 lesson overlays (authored, not native reviewed)"],
  layout: "curriculum/lesson-words.json maps lesson -> word ids; sentences/lessons/<lessonId>.json holds that lesson's words",
  difficulty: "Read at the lesson that teaches the word. A sentence is basic (no x flag) when at least 90% of its Han characters belong to words taught up to the lesson, to proper names, or to characters already met inside taught words; it uses no grammar construction taught in a later lesson (constructions such as 越……越…… come from the headwords of grammar/hsk1-6.json, met at the first lesson that teaches them or one of their words); and it is no longer than 90% of the vocabulary's extended examples at that level. Order inside basic and extended: words not yet taught (weighted by level), later constructions, length beyond 90% of the simple examples, clauses beyond two, lines that lean on the line before. h = words not yet taught; gl = glosses for them. words[id] lists basic sentences first; basic[id] counts them.",
  shardBytes: { count: shardBytes.length, max: Math.max(...shardBytes), total: shardBytes.reduce((a, b) => a + b, 0) },
  excluded: ["readings.json (templated)", "translations.json (slot-filled, some ungrammatical)", "grammar exercises (wrong-on-purpose sentences, blanks)", "stories-v3 (machine pinyin, context-bound sentences)"],
  pinyinConvention: "tone marks; 一/不 written with spoken tone when text and pinyin align",
  words: stats.words, ownSentences: stats.own, addedSentences: stats.added, sentenceRows: stats.sentences, droppedNameSwaps: stats.droppedNameSwaps,
  perWord: { min: per[0], median: per[Math.floor(per.length / 2)], max: per[per.length - 1] },
  authoredSentences: authored.length, authoredProblems: authoredProblems.length,
  hsk3to6: { words: audit.words, sentenceRefs: audit.refs, basicShare: +(audit.basicRefs / audit.refs).toFixed(3), wordsWithoutBasic: audit.wordsNoBasic, wordsWithFewerThan3Basic: audit.wordsUnder3Basic },
  hsk3to6FirstView: {
    about: "the first three sentences of each word page",
    meanChars: +(firstView.chars / firstView.sentences).toFixed(1),
    withUntaughtWords: +(firstView.untaughtWords / firstView.sentences).toFixed(3),
    withUntaughtConstruction: +(firstView.untaughtConstruction / firstView.sentences).toFixed(3),
    longerThanComfortable: +(firstView.overComfy / firstView.sentences).toFixed(3),
    threeOrMoreClauses: +(firstView.threeClauses / firstView.sentences).toFixed(3),
    leaningOnContext: +(firstView.leans / firstView.sentences).toFixed(3),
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
