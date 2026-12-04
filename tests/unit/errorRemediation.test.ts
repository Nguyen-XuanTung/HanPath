import { describe, expect, it } from "vitest";
import {
  applyRemediationOutcome,
  buildRemedialLesson,
  generateTransferDrills,
  summarizeErrors
} from "@domain/error-notebook/errorRemediationEngine";
import type { ErrorEntry } from "@domain/schemas";

const SAMPLE_ERRORS: ErrorEntry[] = [
  {
    id: "err-1",
    module: "writing",
    category: "measure_word",
    hskLevel: 2,
    originalInput: "我买二书。",
    correctedAnswer: "我买两本书。",
    explanationVi: "Trước lượng từ dùng 两 và giữa số từ với 书 cần lượng từ 本.",
    relatedKnowledgeId: "gr-2-mw",
    relatedKnowledgeLabel: "Lượng từ cơ bản",
    occurrences: 3,
    detectedAt: "2026-12-01T10:00:00.000Z",
    nextReviewAt: "2026-12-02T10:00:00.000Z",
    status: "open"
  },
  {
    id: "err-2",
    module: "grammar",
    category: "word_order",
    hskLevel: 2,
    originalInput: "我吃饭在学校。",
    correctedAnswer: "我在学校吃饭。",
    explanationVi: "Địa điểm đứng trước động từ chính.",
    relatedKnowledgeId: "gr-2-zai",
    relatedKnowledgeLabel: "Trạng ngữ địa điểm 在",
    occurrences: 1,
    detectedAt: "2026-12-01T11:00:00.000Z",
    nextReviewAt: "2026-12-02T11:00:00.000Z",
    status: "resolved"
  }
];

describe("Error Notebook & Transfer Remediation (M18)", () => {
  it("summarizes open, practicing, and resolved errors accurately", () => {
    const summary = summarizeErrors(SAMPLE_ERRORS);
    expect(summary.total).toBe(2);
    expect(summary.openCount).toBe(1);
    expect(summary.resolvedCount).toBe(1);
    expect(summary.topRecurring[0]?.id).toBe("err-1");
  });

  it("generates fresh isomorphic transfer drills without repeating verbatim failed input", () => {
    const target = SAMPLE_ERRORS[0]!;
    const lesson = buildRemedialLesson(target);
    expect(lesson.structuralRuleVi).toContain("Lượng từ");

    const drills = generateTransferDrills(target);
    expect(drills.length).toBe(3);
    for (const d of drills) {
      expect(d.promptZh).not.toBe(target.originalInput);
      expect(d.correctAnswer).not.toBe(target.correctedAnswer);
    }
  });

  it("enforces practicing step before marking an open error as resolved", () => {
    const openErr = SAMPLE_ERRORS[0]!;
    const afterFirstPass = applyRemediationOutcome(openErr, true, new Date("2026-12-04T00:00:00Z"));
    expect(afterFirstPass.status).toBe("practicing");

    const afterSecondPass = applyRemediationOutcome(
      afterFirstPass,
      true,
      new Date("2026-12-06T00:00:00Z")
    );
    expect(afterSecondPass.status).toBe("resolved");

    const failedRetry = applyRemediationOutcome(
      afterFirstPass,
      false,
      new Date("2026-12-05T00:00:00Z")
    );
    expect(failedRetry.status).toBe("practicing");
    expect(failedRetry.occurrences).toBe(openErr.occurrences + 1);
  });
});
