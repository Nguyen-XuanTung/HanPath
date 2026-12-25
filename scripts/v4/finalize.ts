/**
 * Second pass of scripts/v4/compile_overlays.py: writes 一/不 with the spoken tone using
 * the project rule (normalizeYiBu) and fails if a line's pinyin does not align with its
 * characters one syllable per character.
 * Run: node scripts/v4/finalize.ts hp3-h1-02 [...]
 * Lessons of 新HSK教程3 (scripts/textbook2026/compile_lessons.py): node scripts/v4/finalize.ts --dir=textbook-2026/lessons nhsk2026-h3-01
 * Their practice files (compile_practice.py): --dir=textbook-2026/practice --compact (written without indentation).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { alignHanziPinyin, normalizeYiBu } from "../../src/domain/pinyin/sandhi.ts";

interface Line { zh: string; py: string }
const args = process.argv.slice(2);
const dir = args.find((a) => a.startsWith("--dir="))?.slice(6) ?? "v4/lessons";
const compact = args.includes("--compact");
const root = new URL(`../../public/data/curriculum/${dir}/`, import.meta.url);
let bad = 0;
for (const id of args.filter((a) => !a.startsWith("--"))) {
  const url = new URL(id + ".json", root);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- overlay JSON written by the compiler
  const o: any = JSON.parse(readFileSync(url, "utf8"));
  const fix = (l: Line, zh = l.zh) => {
    if (!alignHanziPinyin(zh, l.py)) { bad++; console.log(`  ALIGN ${id}: ${zh} => ${l.py}`); return; }
    l.py = normalizeYiBu(zh, l.py);
  };
  for (const d of o.dialogues ?? []) for (const l of d.lines) fix(l);
  for (const l of o.reading?.lines ?? []) fix(l);
  for (const l of o.reflexes ?? []) fix(l);
  for (const l of o.sentences ?? []) fix(l);
  for (const f of o.frames ?? []) for (const s of f.slots) fix(s, f.frameZh.replace("___", s.zh));
  for (const p of o.points ?? []) for (const l of [...p.examples, ...p.wrong, ...p.contrast]) fix(l);
  for (const l of o.exercises ?? []) fix(l);
  for (const q of o.questions ?? []) { fix(q); const l = { zh: q.qZh, py: q.qPy }; fix(l); q.qPy = l.py; }
  for (const sc of o.scenes ?? []) for (const l of sc.lines) { fix(l); for (const a of l.alt ?? []) fix(a); }
  for (const g of o.guides ?? []) for (const l of [...(g.model ?? []), ...(g.also ?? []), ...(g.mistakes ?? [])]) fix(l);
  writeFileSync(url, (compact ? JSON.stringify(o) : JSON.stringify(o, null, 1)) + "\n");
}
if (bad) { console.log(`${bad} line(s) do not align`); process.exit(1); }
