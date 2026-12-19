/**
 * Builds public/data/sentences/: for every vocabulary entry, the example sentences
 * already present in the project, gathered, checked and ordered for reading aloud.
 * Output is split by lesson (sentences/lessons/<lessonId>.json, at most about 250 KB),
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

function segment(zh: string): Array<{ w: string; start: number }> {
  const chars = Array.from(zh).filter((c) => HAN.test(c));
  const out: Array<{ w: string; start: number }> = [];
  // Segment runs of Han characters only (character index counts Han characters).
  const s = chars.join("");
  let i = 0;
  while (i < chars.length) {
    let len = Math.min(maxLen, chars.length - i);
    for (; len > 1; len--) if (wordLevel.has(chars.slice(i, i + len).join(""))) break;
    out.push({ w: chars.slice(i, i + len).join(""), start: i });
    i += len;
  }
  void s;
  return out;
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

// ---- per-word candidate lists
const entryById = new Map(entries.map((e) => [e.id, e]));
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

function hardness(key: string, L: number) {
  const info = tokenInfo.get(key)!;
  const above = new Map<string, number>();
  for (const t of info.tokens) {
    const lv = wordLevel.get(t.w);
    if (lv && lv > L) above.set(t.w, lv);
  }
  return above;
}

const stats = { words: 0, sentences: 0, own: 0, added: 0, bySource: { vocab: 0, grammar: 0, dialogue: 0, lesson: 0 } as Record<string, number>, perWord: [] as number[] };
// Output by lesson. Old per-level files are removed so nothing stale is served.
const lessonOf = new Map<string, string>();
const lessonOrder: string[] = [];
for (let L = 1; L <= 6; L++) for (const l of read(`curriculum/v3/hsk${L}.json`).lessons as Raw[]) {
  lessonOrder.push(l.id);
  for (const v of l.newVocabIds as string[]) lessonOf.set(v, l.id);
}
rmSync(new URL("sentences/", root), { recursive: true, force: true });
mkdirSync(new URL("sentences/lessons/", root), { recursive: true });
const shardIndex: Record<string, string[]> = {};
const shardBytes: number[] = [];
for (let L = 1; L <= 6; L++) {
  const sentences: Raw[] = [];
  const index = new Map<string, number>();
  const words: Record<string, Array<number | [number, string]>> = {};
  const put = (key: string) => {
    if (index.has(key)) return index.get(key)!;
    const p = pool.get(key)!;
    const above = hardness(key, L);
    const gl = [...above.entries()].slice(0, 4).map(([w, lv]) => {
      const e = (byWord.get(w) ?? []).sort((a, b) => a.L - b.L)[0]!;
      return [w, e.py, shortVi(e.vi), lv];
    });
    const id = "s-" + createHash("sha1").update(norm(p.zh)).digest("hex").slice(0, 10);
    const row: Raw = { id, zh: p.zh, py: p.py, vi: p.vi, src: p.src, ref: p.ref };
    if (p.sp) row.sp = p.sp;
    if (above.size) row.h = above.size;
    if (gl.length) row.gl = gl;
    sentences.push(row);
    index.set(key, sentences.length - 1);
    stats.bySource[p.src] = (stats.bySource[p.src] ?? 0) + 1;
    return sentences.length - 1;
  };
  for (const e of entries.filter((x) => x.L === L)) {
    const keys = candidates.get(e.id) ?? [];
    const own = keys.filter((k) => pool.get(k)!.ownerIds.has(e.id));
    const others = keys.filter((k) => !pool.get(k)!.ownerIds.has(e.id))
      .map((k) => ({ k, h: hardness(k, L).size, n: hanCount(pool.get(k)!.zh) }))
      .filter((x) => x.h <= 2 && x.n <= 36)
      .sort((a, b) => a.h - b.h || Math.abs(a.n - 11) - Math.abs(b.n - 11));
    const chosen = [...own];
    const grams = chosen.map((k) => bigrams(pool.get(k)!.zh));
    const want = target(e);
    let hasQ = chosen.some((k) => isQuestion(pool.get(k)!.zh)), hasN = chosen.some((k) => isNeg(pool.get(k)!.zh));
    // Two passes: first reward a question and a negative sentence, then fill by ease.
    for (const pass of [0, 1]) for (const c of others) {
      if (chosen.length >= Math.max(want, own.length)) break;
      if (chosen.includes(c.k)) continue;
      const zh = pool.get(c.k)!.zh;
      if (pass === 0 && !((!hasQ && isQuestion(zh)) || (!hasN && isNeg(zh)))) continue;
      const g = bigrams(zh);
      if (grams.some((x) => similar(x, g) > 0.6)) continue;
      chosen.push(c.k); grams.push(g);
      hasQ ||= isQuestion(zh); hasN ||= isNeg(zh);
    }
    const rank = { vocab: 0, lesson: 1, grammar: 2, dialogue: 3 } as const;
    const bucket = (n: number) => (n <= 10 ? 0 : n <= 16 ? 1 : 2);
    const ordered = chosen
      .map((k) => ({ k, h: hardness(k, L).size, n: hanCount(pool.get(k)!.zh), r: rank[pool.get(k)!.src] }))
      .sort((a, b) => a.h - b.h || bucket(a.n) - bucket(b.n) || a.r - b.r || a.n - b.n);
    words[e.id] = ordered.map(({ k }) => {
      const i = put(k);
      const sense = pool.get(k)!.senseOf.get(e.id);
      return sense ? [i, sense] : i;
    });
    stats.words++; stats.own += own.length; stats.added += chosen.length - own.length; stats.perWord.push(chosen.length);
  }
  stats.sentences += sentences.length;
  const byLesson = new Map<string, string[]>();
  for (const id of Object.keys(words)) {
    const lesson = lessonOf.get(id);
    if (!lesson) throw new Error("word without lesson: " + id);
    byLesson.set(lesson, [...(byLesson.get(lesson) ?? []), id]);
  }
  for (const [lesson, ids] of byLesson) {
    const local: Raw[] = [], remap = new Map<number, number>();
    const w: Record<string, Array<number | [number, string]>> = {};
    for (const id of ids) w[id] = words[id]!.map((ref) => {
      const [i, sense] = Array.isArray(ref) ? ref : [ref, undefined];
      if (!remap.has(i)) { remap.set(i, local.length); local.push(sentences[i]!); }
      return sense ? [remap.get(i)!, sense] : remap.get(i)!;
    });
    const body = JSON.stringify({ version: 2, lesson, level: L, words: w, sentences: local });
    writeFileSync(new URL(`sentences/lessons/${lesson}.json`, root), body);
    shardIndex[lesson] = ids; shardBytes.push(body.length);
  }
}
const orderedIndex: Record<string, string[]> = Object.fromEntries(lessonOrder.filter((l) => shardIndex[l]).map((l) => [l, shardIndex[l]!]));
writeFileSync(new URL("curriculum/lesson-words.json", root), JSON.stringify({ version: 1, lessons: orderedIndex }));
// Full vocabulary entries per lesson, same content as vocab/hskN.json.
rmSync(new URL("vocab/lessons/", root), { recursive: true, force: true });
mkdirSync(new URL("vocab/lessons/", root), { recursive: true });
for (const [lesson, ids] of Object.entries(orderedIndex)) {
  writeFileSync(new URL(`vocab/lessons/${lesson}.json`, root), JSON.stringify(ids.map((id) => entryById.get(id)!.raw)));
}
const per = stats.perWord.sort((a, b) => a - b);
const manifest = {
  version: 1,
  builtBy: "scripts/build-sentence-bank.ts",
  reviewStatus: "assembled_from_existing_data_not_native_reviewed",
  sources: ["vocab examples and sense examples", "grammar handbook examples, dialogues, corrected sentences", "legacy lesson dialogues", "4.0 lesson overlays (authored, not native reviewed)"],
  layout: "curriculum/lesson-words.json maps lesson -> word ids; sentences/lessons/<lessonId>.json holds that lesson's words",
  shardBytes: { count: shardBytes.length, max: Math.max(...shardBytes), total: shardBytes.reduce((a, b) => a + b, 0) },
  excluded: ["readings.json (templated)", "translations.json (slot-filled, some ungrammatical)"],
  pinyinConvention: "tone marks; 一/不 written with spoken tone when text and pinyin align",
  words: stats.words, ownSentences: stats.own, addedSentences: stats.added, sentenceRowsPerLevel: stats.sentences,
  perWord: { min: per[0], median: per[Math.floor(per.length / 2)], max: per[per.length - 1] },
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
