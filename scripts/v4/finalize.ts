/**
 * Second pass of scripts/v4/compile_overlays.py: writes 一/不 with the spoken tone using
 * the project rule (normalizeYiBu) and fails if a line's pinyin does not align with its
 * characters one syllable per character.
 * Run: node scripts/v4/finalize.ts hp3-h1-02 [...]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { alignHanziPinyin, normalizeYiBu } from "../../src/domain/pinyin/sandhi.ts";

interface Line { zh: string; py: string }
const root = new URL("../../public/data/curriculum/v4/lessons/", import.meta.url);
let bad = 0;
for (const id of process.argv.slice(2)) {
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
  for (const f of o.frames ?? []) for (const s of f.slots) fix(s, f.frameZh.replace("___", s.zh));
  writeFileSync(url, JSON.stringify(o, null, 1) + "\n");
}
if (bad) { console.log(`${bad} line(s) do not align`); process.exit(1); }
