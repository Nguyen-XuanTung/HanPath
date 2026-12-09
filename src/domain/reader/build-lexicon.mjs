// Run from the repository root after updating the canonical vocabulary shards.
import { readFileSync, writeFileSync } from "node:fs";
const rows = [];
const seen = new Set();
for (let level = 1; level <= 6; level++) {
  const vocab = JSON.parse(readFileSync(new URL(`../../../public/data/vocab/hsk${level}.json`, import.meta.url), "utf8"));
  for (const entry of vocab) {
    if (seen.has(entry.id)) throw new Error("Duplicate vocabulary ID: " + entry.id);
    seen.add(entry.id);
    rows.push([entry.id, entry.simplified, entry.traditional === entry.simplified ? null : entry.traditional, entry.pinyinDisplay, entry.viMeaning, entry.hskLevel]);
  }
}
writeFileSync(new URL("./lexicon.json", import.meta.url), JSON.stringify(rows) + "\n");
console.log(rows.length + " vocabulary entries");
