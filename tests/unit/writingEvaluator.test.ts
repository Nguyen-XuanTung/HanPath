import { describe, expect, it } from "vitest";
import {
  computeWordDiffTokens,
  countHanziChars,
  evaluateChineseWriting
} from "@domain/writing-evaluator/writingEvaluator";

describe("Writing Evaluator (M11)", () => {
  it("detects measure word, Vietnamese calque, particle 的/得, and punctuation errors", () => {
    const report = evaluateChineseWriting("我吃二书在家。他说汉语说的很好.", {
      hskLevel: 2,
      targetWords: [],
      minChars: 5,
      taskType: "fix_sentence"
    });

    const cats = report.diagnostics.map((d) => d.category);
    expect(cats).toContain("word_choice"); // 二书 -> 两本书
    expect(cats).toContain("grammar_rule"); // 说的很好 -> 说得很好
    expect(cats).toContain("punctuation"); // . -> 。
    expect(report.correctedText).toContain("两本书");
    expect(report.correctedText).toContain("说得很好");
  });

  it("checks target words and minimum Hanzi length accurately", () => {
    const clean = evaluateChineseWriting("今天我把门关上了。", {
      hskLevel: 3,
      targetWords: ["把", "门"],
      minChars: 6,
      taskType: "make_sentence"
    });
    expect(clean.isCleanPass).toBe(true);
    expect(clean.charCount).toBe(8);
    expect(countHanziChars("今天，我们去！")).toBe(5);
  });

  it("computes before/after diff tokens cleanly", () => {
    const diff = computeWordDiffTokens("我买的书很好", "我写得很好");
    expect(diff.some((d) => d.kind === "removed")).toBe(true);
    expect(diff.some((d) => d.kind === "added")).toBe(true);
  });
});
