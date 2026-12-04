import { describe, expect, it } from "vitest";
import {
  evaluateSentenceBuilderOrder,
  SENTENCE_BUILDER_EXERCISES
} from "@domain/sentence-builder/sentenceBuilderEngine";

describe("Sentence Builder Engine (M08)", () => {
  it("accepts multiple valid Chinese word orders and explains pragmatic focus", () => {
    const ex = SENTENCE_BUILDER_EXERCISES[0]!; // 我明天在学校吃饭 / 明天我在学校吃饭
    const tokMap = new Map(ex.tokens.map((t) => [t.zh, t]));

    const order1 = ["我", "明天", "在学校", "吃饭"].map((w) => tokMap.get(w)!);
    const res1 = evaluateSentenceBuilderOrder(ex, order1);
    expect(res1.isValid).toBe(true);
    expect(res1.explanationVi).toContain("Chủ ngữ");

    const order2 = ["明天", "我", "在学校", "吃饭"].map((w) => tokMap.get(w)!);
    const res2 = evaluateSentenceBuilderOrder(ex, order2);
    expect(res2.isValid).toBe(true);
    expect(res2.explanationVi).toContain("明天");

    const badOrder = ["我", "吃饭", "在学校", "明天"].map((w) => tokMap.get(w)!);
    const resBad = evaluateSentenceBuilderOrder(ex, badOrder);
    expect(resBad.isValid).toBe(false);
  });
});
