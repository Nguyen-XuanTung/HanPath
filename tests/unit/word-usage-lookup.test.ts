import { describe, expect, it } from "vitest";
import type { GrammarWordUsageEntry } from "@domain/schemas";
import { lookupWordGrammarUsages } from "@domain/grammar/grammarContextDetector";

// The dictionary shows "Cách dùng và ngữ pháp" for the selected word with this lookup. 个子 "vóc người" showed the
// notes of the measure word 个, 地方 those of the particle 地, 了解 those of 了: a one-character function word
// inside a compound is a different word.
const entry = (word: string, pinyin: string, summary: string): GrammarWordUsageEntry => ({
  word, pinyin, hskLevel: 1, primaryGrammarId: "g-" + word, relatedGrammarIds: [], comparisonIds: [], quickSummaryVi: summary,
  usages: [{ usageTitleVi: summary, hskLevel: 1, formulaText: word, exampleZh: word + "。", examplePinyin: pinyin, exampleVi: summary }]
});
const index = [
  entry("个", "gè", "lượng từ chung"),
  entry("地", "de", "trợ từ kết cấu trước động từ"),
  entry("了", "le", "trợ từ động thái"),
  entry("虽然", "suīrán", "tuy... nhưng"),
  entry("总是", "zǒngshì", "luôn luôn")
];
const words = (q: string) => lookupWordGrammarUsages(q, index).map((e) => e.word);

describe("lookupWordGrammarUsages", () => {
  it("does not give a compound the notes of a one-character function word inside it", () => {
    expect(words("个子")).toEqual([]);
    expect(words("地方")).toEqual([]);
    expect(words("了解")).toEqual([]);
  });

  it("still finds the word itself, its pinyin, and longer function words inside a phrase", () => {
    expect(words("个")).toEqual(["个"]);
    expect(words("zongshi")).toEqual(["总是"]);
    expect(words("总是")).toEqual(["总是"]);
    expect(words("虽然下雨")).toEqual(["虽然"]);
    expect(words("虽")).toEqual(["虽然"]);
  });
});
