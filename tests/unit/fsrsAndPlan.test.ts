import { describe, expect, it } from "vitest";
import {
  computeAdaptiveQueueBudget,
  createInitialCard,
  evaluateEntityMastery,
  scheduleFSRSReview
} from "@domain/fsrs/fsrsEngine";
import { buildDailyStudyPlan } from "@domain/curriculum/studyPlanEngine";
import {
  evaluatePlacementSession,
  PLACEMENT_QUESTION_BANK,
  selectNextPlacementQuestion
} from "@domain/placement/placementEngine";

describe("Smart Review Engine (FSRS v5)", () => {
  it("distinguishes exposed, recognized, and active mastery across 8 dimensions", () => {
    const cMeaning = createInitialCard({
      entityType: "vocab",
      entityId: "v-1",
      dimension: "meaning_recall",
      hskLevel: 1,
      nowIso: "2026-12-01T00:00:00Z"
    });
    expect(evaluateEntityMastery([cMeaning])).toBe("exposed");

    // 1 lần đúng không được đánh dấu đã thành thạo hay nhận diện bền vững
    const after1 = scheduleFSRSReview(cMeaning, 3, new Date("2026-12-01T00:00:00Z"));
    expect(after1.reps).toBe(1);
    expect(evaluateEntityMastery([after1])).toBe("exposed");

    // Sau nhiều lần ôn cách ngày -> Recognized (>= 7d)
    const after2 = scheduleFSRSReview(after1, 3, new Date("2026-12-04T00:00:00Z"));
    const after3 = scheduleFSRSReview(after2, 3, new Date("2026-12-12T00:00:00Z"));
    expect(after3.stability).toBeGreaterThanOrEqual(7);
    expect(evaluateEntityMastery([after3])).toBe("recognized");

    // Chủ động đặt câu qua nhiều chu kỳ -> Active Mastery (>= 21d)
    let cProd = createInitialCard({
      entityType: "vocab",
      entityId: "v-1",
      dimension: "active_production",
      hskLevel: 1,
      nowIso: "2026-12-01T00:00:00Z"
    });
    cProd = scheduleFSRSReview(cProd, 4, new Date("2026-12-01T00:00:00Z"));
    cProd = scheduleFSRSReview(cProd, 4, new Date("2026-12-10T00:00:00Z"));
    cProd = scheduleFSRSReview(cProd, 4, new Date("2026-12-28T00:00:00Z"));
    expect(cProd.stability).toBeGreaterThanOrEqual(21);
    expect(evaluateEntityMastery([after3, cProd])).toBe("active_mastered");

    // Nếu quên (grade 1) -> chuyển sang relearning và rớt stability
    const lapsed = scheduleFSRSReview(cProd, 1, new Date("2027-01-10T00:00:00Z"));
    expect(lapsed.state).toBe("relearning");
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.stability).toBeLessThan(cProd.stability);
  });

  it("throttles new vocabulary when due backlog exceeds threshold", () => {
    const dueCards = Array.from({ length: 65 }, (_, i) =>
      createInitialCard({
        entityType: "vocab",
        entityId: `v-${i + 1}`,
        dimension: "meaning_recall",
        hskLevel: 2,
        nowIso: "2026-12-01T00:00:00Z"
      })
    );
    const budget = computeAdaptiveQueueBudget({
      allCards: dueCards,
      dailyMinutes: 60,
      recentErrorRate: 0.1,
      nowIso: "2026-12-04T00:00:00Z"
    });
    expect(budget.throttledByBacklog).toBe(true);
    expect(budget.recommendedNewItems).toBeLessThan(6);
  });
});

describe("Adaptive Study Plan & Placement Engine", () => {
  it("respects includeListening toggle and clamps daily minutes 30..180", () => {
    const planNoListen = buildDailyStudyPlan({
      currentLevel: 2,
      targetLevel: 6,
      dailyMinutes: 60,
      targetMonths: 20,
      includeListening: false,
      cards: [],
      errors: []
    });
    expect(planNoListen.blocks.some((b) => b.id === "listening")).toBe(false);
    expect(planNoListen.levelPromotionGate.readyForNextLevel).toBe(false);

    const planWithListen = buildDailyStudyPlan({
      currentLevel: 2,
      targetLevel: 6,
      dailyMinutes: 250,
      targetMonths: 20,
      includeListening: true,
      cards: [],
      errors: []
    });
    expect(planWithListen.totalMinutes).toBe(180);
    expect(planWithListen.blocks.some((b) => b.id === "listening")).toBe(true);
  });

  it("detects HSK 1-2 foundational gaps even when skipping to HSK 3", () => {
    const answered = PLACEMENT_QUESTION_BANK.slice(0, 14).map((q) => ({
      questionId: q.id,
      // Trả lời sai 2 câu HSK 1 nền tảng (pl-1-tone và pl-1-mw), các câu khác trả lời đúng
      userAnswer:
        q.id === "pl-1-tone" || q.id === "pl-1-mw"
          ? "sai"
          : (q.acceptedAnswers[0] ?? "")
    }));
    const res = evaluatePlacementSession(answered);
    expect(res.foundationalGaps.length).toBe(2);
    expect(res.skillScores.tone_accuracy).toBe(0);
    expect(res.skillScores.measure_words).toBe(50);
    expect(res.skipGrantedToLevel).toBeLessThanOrEqual(2);
  });

  it("advances adaptively to HSK 3/4 when HSK 1-2 answers are strong", () => {
    const answered: Array<{ questionId: string; userAnswer: string }> = [];
    for (let step = 0; step < 18; step++) {
      const nextQ = selectNextPlacementQuestion(answered);
      if (!nextQ) break;
      answered.push({
        questionId: nextQ.id,
        userAnswer: nextQ.acceptedAnswers[0] ?? ""
      });
    }
    const maxLevelReached = Math.max(
      ...answered.map((a) => PLACEMENT_QUESTION_BANK.find((q) => q.id === a.questionId)?.level ?? 1)
    );
    expect(maxLevelReached).toBeGreaterThanOrEqual(4);
    const evalRes = evaluatePlacementSession(answered);
    expect(evalRes.estimatedLevel).toBeGreaterThanOrEqual(3);
    expect(evalRes.foundationalGaps).toHaveLength(0);
  });
});
