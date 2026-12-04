import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  composeMockExam,
  gradeMockExam,
  listAllMockExamSets
} from "@domain/exams/examComposer";
import type { ExamPoolQuestion, HskLevel } from "@domain/schemas";
import { HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";

const POOL_PATH = path.join(process.cwd(), "public", "data", "exam-pool.json");
const pool = JSON.parse(fs.readFileSync(POOL_PATH, "utf8")) as ExamPoolQuestion[];

describe("Exam Center Composer (M19)", () => {
  it("lists all 60 mock exam sets across HSK 1 to 6 (10 sets per level)", () => {
    const sets = listAllMockExamSets();
    expect(sets.length).toBe(60);
    for (const lv of [1, 2, 3, 4, 5, 6] as HskLevel[]) {
      expect(sets.filter((s) => s.hskLevel === lv).length).toBe(10);
    }
  });

  it("composes all 60 sets matching official HSK 3.0 question counts with zero duplicate IDs", () => {
    for (const lv of [1, 2, 3, 4, 5, 6] as HskLevel[]) {
      const expectedTotal = HSK_3_0_SPEC.levels[lv].totalQuestions;
      const set1Ids = new Set<string>();

      for (let s = 1; s <= 10; s++) {
        const exam = composeMockExam(lv, s, pool);
        expect(exam.allQuestions.length).toBe(expectedTotal);

        const idSet = new Set(exam.allQuestions.map((q) => q.id));
        expect(idSet.size).toBe(expectedTotal);

        if (s === 1) {
          for (const id of idSet) set1Ids.add(id);
        } else if (s === 2) {
          const overlap = [...idSet].filter((id) => set1Ids.has(id)).length;
          expect(overlap).toBeLessThan(expectedTotal);
        }
      }
    }
  });

  it("grades mock exams accurately and generates ErrorEntry payloads for wrong answers", () => {
    const exam = composeMockExam(2, 1, pool);
    const answers: Record<string, string> = {};
    // Trả lời đúng nửa đầu, bỏ trống nửa sau
    for (let i = 0; i < exam.allQuestions.length; i++) {
      const q = exam.allQuestions[i]!;
      answers[q.id] = i % 2 === 0 ? q.correctAnswer : "SAI";
    }
    const result = gradeMockExam(exam, answers, "2026-12-04T00:00:00.000Z");
    expect(result.scores.total).toBeGreaterThan(0);
    expect(result.wrongQuestions.length).toBeGreaterThan(0);
    expect(result.errorEntries.length).toBe(result.wrongQuestions.length);
  });
});
