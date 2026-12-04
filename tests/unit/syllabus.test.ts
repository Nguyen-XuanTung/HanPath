import { describe, expect, it } from "vitest";
import { HSK_2_0_REFERENCE, HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";

describe("HSK 3.0 Official Specification (Nov 2025)", () => {
  it("matches verified cumulative vocabulary targets for HSK 1-6", () => {
    expect(HSK_3_0_SPEC.version).toBe("hsk-3.0-2025-11");
    expect(HSK_3_0_SPEC.levels[1].cumulativeVocab).toBe(300);
    expect(HSK_3_0_SPEC.levels[2].cumulativeVocab).toBe(500);
    expect(HSK_3_0_SPEC.levels[3].cumulativeVocab).toBe(1000);
    expect(HSK_3_0_SPEC.levels[4].cumulativeVocab).toBe(2000);
    expect(HSK_3_0_SPEC.levels[5].cumulativeVocab).toBe(3600);
    expect(HSK_3_0_SPEC.levels[6].cumulativeVocab).toBe(5400);
  });

  it("matches verified recognition and writing Hanzi counts", () => {
    expect(HSK_3_0_SPEC.levels[1].cumulativeRecognitionChars).toBe(246);
    expect(HSK_3_0_SPEC.levels[2].cumulativeRecognitionChars).toBe(371);
    expect(HSK_3_0_SPEC.levels[3].cumulativeRecognitionChars).toBe(655);
    expect(HSK_3_0_SPEC.levels[4].cumulativeRecognitionChars).toBe(1096);
    expect(HSK_3_0_SPEC.levels[5].cumulativeRecognitionChars).toBe(1527);
    expect(HSK_3_0_SPEC.levels[6].cumulativeRecognitionChars).toBe(1940);

    expect(HSK_3_0_SPEC.levels[1].cumulativeWritingChars).toBe(0);
    expect(HSK_3_0_SPEC.levels[2].cumulativeWritingChars).toBe(100);
    expect(HSK_3_0_SPEC.levels[3].cumulativeWritingChars).toBe(250);
    expect(HSK_3_0_SPEC.levels[4].cumulativeWritingChars).toBe(400);
    expect(HSK_3_0_SPEC.levels[5].cumulativeWritingChars).toBe(550);
    expect(HSK_3_0_SPEC.levels[6].cumulativeWritingChars).toBe(700);
  });

  it("maintains strict separation from legacy HSK 2.0", () => {
    expect(HSK_2_0_REFERENCE.version).toBe("hsk-2.0-2012");
    expect(HSK_2_0_REFERENCE.cumulativeVocab[1]).toBe(150);
    expect(HSK_3_0_SPEC.levels[1].cumulativeVocab).not.toBe(HSK_2_0_REFERENCE.cumulativeVocab[1]);
  });

  it("pairs HSK 3-6 with HSKK oral tiers and keeps section question sums consistent", () => {
    expect(HSK_3_0_SPEC.levels[1].pairedHskk).toBe("none");
    expect(HSK_3_0_SPEC.levels[2].pairedHskk).toBe("none");
    expect(HSK_3_0_SPEC.levels[3].pairedHskk).toBe("beginner");
    expect(HSK_3_0_SPEC.levels[4].pairedHskk).toBe("intermediate");
    expect(HSK_3_0_SPEC.levels[5].pairedHskk).toBe("advanced");
    expect(HSK_3_0_SPEC.levels[6].pairedHskk).toBe("advanced");

    for (const lv of [1, 2, 3, 4, 5, 6] as const) {
      const spec = HSK_3_0_SPEC.levels[lv];
      const sectionSum = spec.sections.reduce((acc, s) => acc + s.questionCount, 0);
      expect(sectionSum).toBe(spec.totalQuestions);
      for (const sec of spec.sections) {
        const partSum = sec.parts.reduce((acc, p) => acc + p.questionCount, 0);
        expect(partSum).toBe(sec.questionCount);
      }
    }
  });
});
