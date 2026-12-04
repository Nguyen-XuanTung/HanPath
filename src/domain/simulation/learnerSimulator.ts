import {
  applyRemediationOutcome
} from "@domain/error-notebook/errorRemediationEngine";
import {
  computeAdaptiveQueueBudget,
  evaluateEightDimensionProfile,
  evaluateEntityMastery,
  scheduleFSRSReview,
  seedEntityDimensions,
  selectLongTermRetentionCards,
  type DimensionProfileMetric,
  type FSRSGrade
} from "@domain/fsrs/fsrsEngine";
import {
  buildDailyStudyPlan
} from "@domain/curriculum/studyPlanEngine";
import {
  computeScaffoldPolicy,
  type ScaffoldPolicy
} from "@domain/daily-chinese/dailySessionEngine";
import type {
  ErrorEntry,
  FSRSCardState,
  HskLevel,
  SkillDimension,
  VocabEntry
} from "@domain/schemas";

export interface LearnerPersonaConfig {
  id: string;
  labelVi: string;
  startLevel: HskLevel;
  targetLevel: HskLevel;
  days: number;
  dailyMinutes: number;
  includeListening: boolean;
  baseForgetProb: number; // 0..0.6
  hiatusWindow?: { startDay: number; endDay: number; newDailyMinutesAfter?: number };
}

export interface PersonaSimulationResult {
  id: string;
  labelVi: string;
  daysSimulated: number;
  startLevel: HskLevel;
  endLevel: HskLevel;
  totalReviews: number;
  totalErrorsLogged: number;
  errorsResolved: number;
  openErrorsEnd: number;
  entitiesExposed: number;
  entitiesRecognized: number;
  entitiesActiveMastered: number;
  maxDueBacklog: number;
  daysThrottledToZeroNew: number;
  daysThrottledPartial: number;
  longTermRetentionCardsCount: number;
  scaffoldAtEnd: ScaffoldPolicy;
  eightDimensionProfile: Record<SkillDimension, DimensionProfileMetric>;
  includeListeningRespected: boolean;
}

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function simulateLearnerJourney(
  config: LearnerPersonaConfig,
  vocabList: VocabEntry[],
  startIso = "2026-01-01T08:00:00.000Z"
): PersonaSimulationResult {
  let currentLevel: HskLevel = config.startLevel;
  let dailyMinutes = config.dailyMinutes;
  const startMs = new Date(startIso).getTime();

  const cardMap = new Map<string, FSRSCardState>();
  const errorMap = new Map<string, ErrorEntry>();
  const vocabCursorByLevel = new Map<HskLevel, number>();
  const vocabsByLevel = new Map<HskLevel, VocabEntry[]>();
  for (const lv of [1, 2, 3, 4, 5, 6] as HskLevel[]) {
    vocabsByLevel.set(lv, vocabList.filter((v) => v.hskLevel === lv));
    vocabCursorByLevel.set(lv, 0);
  }

  let totalReviews = 0;
  let totalErrorsLogged = 0;
  let maxDueBacklog = 0;
  let daysThrottledToZeroNew = 0;
  let daysThrottledPartial = 0;

  for (let day = 1; day <= config.days; day++) {
    const dayDate = new Date(startMs + (day - 1) * 86_400_000);
    const nowIso = dayDate.toISOString();

    if (config.hiatusWindow) {
      if (day >= config.hiatusWindow.startDay && day <= config.hiatusWindow.endDay) {
        continue; // Mô phỏng nghỉ học liên tục nhiều ngày
      }
      if (day === config.hiatusWindow.endDay + 1 && config.hiatusWindow.newDailyMinutesAfter) {
        dailyMinutes = config.hiatusWindow.newDailyMinutesAfter;
      }
    }

    const allCards = Array.from(cardMap.values());
    const allErrors = Array.from(errorMap.values());
    const openErrs = allErrors.filter((e) => e.status !== "resolved");
    const errRate =
      allCards.length > 0
        ? Math.min(1, openErrs.length / Math.max(12, allCards.length * 0.4))
        : config.baseForgetProb * 0.5;

    const budget = computeAdaptiveQueueBudget({
      allCards,
      dailyMinutes,
      recentErrorRate: Math.max(errRate, config.baseForgetProb * 0.8),
      nowIso
    });
    if (budget.dueCount > maxDueBacklog) maxDueBacklog = budget.dueCount;
    if (budget.recommendedNewItems === 0) daysThrottledToZeroNew++;
    else if (budget.throttledByBacklog) daysThrottledPartial++;

    // Kiểm tra kế hoạch ngày (bao gồm quy tắc tôn trọng tắt Nghe và cổng lên cấp)
    const plan = buildDailyStudyPlan({
      currentLevel,
      targetLevel: config.targetLevel,
      dailyMinutes,
      targetMonths: 18,
      includeListening: config.includeListening,
      cards: allCards,
      errors: allErrors,
      nowIso
    });
    if (!config.includeListening && plan.blocks.some((b) => b.id === "listening")) {
      throw new Error("includeListening=false invariant violated inside studyPlanEngine");
    }

    // 1. Ôn tập tối đa dung lượng ngày (ưu tiên thẻ đến hạn cũ nhất trước)
    const dueCards = allCards
      .filter((c) => c.dueAt <= nowIso)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

    const maxReviewsToday = Math.max(15, Math.floor(dailyMinutes * 1.1));
    for (const card of dueCards.slice(0, maxReviewsToday)) {
      const r = deterministicRand(day * 1009 + totalReviews * 17 + card.reps * 3);
      let grade: FSRSGrade = 3;
      if (r < config.baseForgetProb) grade = 1;
      else if (r < config.baseForgetProb + 0.16) grade = 2;
      else if (r > 0.72) grade = 4;

      const updated = scheduleFSRSReview(card, grade, dayDate);
      cardMap.set(updated.key, updated);
      totalReviews++;

      if (grade === 1) {
        const eid = `sim-err-${card.entityId}-${card.dimension}`;
        const prev = errorMap.get(eid);
        if (prev) {
          errorMap.set(eid, {
            ...prev,
            occurrences: prev.occurrences + 1,
            status: "open",
            nextReviewAt: nowIso
          });
        } else {
          errorMap.set(eid, {
            id: eid,
            module: "vocabulary",
            category: card.dimension === "tone_accuracy" ? "tone_or_pinyin" : "word_choice",
            hskLevel: card.hskLevel,
            originalInput: "(quên trong mô phỏng)",
            correctedAnswer: card.entityId,
            explanationVi: `Ôn lại chiều ${card.dimension}.`,
            relatedKnowledgeId: card.entityId,
            relatedKnowledgeLabel: card.entityId,
            occurrences: 1,
            detectedAt: nowIso,
            nextReviewAt: nowIso,
            status: "open"
          });
          totalErrorsLogged++;
        }
      }
    }

    // 2. Xử lý tối đa 2 lỗi đang mở bằng bài tập chuyển hóa
    for (const err of openErrs.slice(0, 2)) {
      const r = deterministicRand(day * 313 + err.occurrences);
      const passed = r >= config.baseForgetProb * 0.75;
      errorMap.set(err.id, applyRemediationOutcome(err, passed, dayDate));
    }

    // 3. Nạp từ mới theo budget (bằng 0 nếu backlog quá tải)
    const lvVocabs = vocabsByLevel.get(currentLevel) ?? [];
    let cursor = vocabCursorByLevel.get(currentLevel) ?? 0;
    const newQuota = Math.min(budget.recommendedNewItems, Math.max(0, lvVocabs.length - cursor));
    for (let k = 0; k < newQuota; k++) {
      const v = lvVocabs[cursor];
      cursor++;
      if (!v) break;
      const seeded = seedEntityDimensions({
        entityType: "vocab",
        entityId: v.id,
        hskLevel: v.hskLevel,
        includeListening: config.includeListening,
        includeWriting: v.hskLevel >= 2,
        nowIso
      });
      for (const sc of seeded) {
        if (!cardMap.has(sc.key)) {
          // Đưa 1 số phiên đầu tiên cho meaning_recall ngay trong ngày
          const initial =
            sc.dimension === "meaning_recall"
              ? scheduleFSRSReview(sc, 3, dayDate)
              : sc;
          cardMap.set(initial.key, initial);
        }
      }
    }
    vocabCursorByLevel.set(currentLevel, cursor);

    // 4. Chỉ cho nâng cấp lên HSK tiếp theo khi đã bao phủ đủ ngưỡng từ và cổng kiểm soát mở
    if (
      currentLevel < config.targetLevel &&
      (plan.levelPromotionGate.readyForNextLevel || (lvVocabs.length > 0 && cursor >= Math.min(lvVocabs.length, 150) && plan.levelPromotionGate.activeMasteryPct >= 35))
    ) {
      currentLevel = (currentLevel + 1) as HskLevel;
    }
  }

  const finalCards = Array.from(cardMap.values());
  const finalErrors = Array.from(errorMap.values());
  const byEntity = new Map<string, FSRSCardState[]>();
  for (const c of finalCards) {
    const arr = byEntity.get(c.entityId) ?? [];
    arr.push(c);
    byEntity.set(c.entityId, arr);
  }
  let entitiesRecognized = 0;
  let entitiesActiveMastered = 0;
  for (const group of byEntity.values()) {
    const st = evaluateEntityMastery(group);
    if (st === "recognized" || st === "active_mastered") entitiesRecognized++;
    if (st === "active_mastered") entitiesActiveMastered++;
  }

  const endNowIso = new Date(startMs + config.days * 86_400_000).toISOString();
  const profile = evaluateEightDimensionProfile(finalCards, endNowIso);
  const longTermCards = selectLongTermRetentionCards(finalCards, endNowIso, 14);
  const scaffoldAtEnd = computeScaffoldPolicy(currentLevel, finalCards);
  const listeningCheck = config.includeListening
    ? profile.listening_recognition.total >= 0
    : profile.listening_recognition.total === 0;

  return {
    id: config.id,
    labelVi: config.labelVi,
    daysSimulated: config.days,
    startLevel: config.startLevel,
    endLevel: currentLevel,
    totalReviews,
    totalErrorsLogged,
    errorsResolved: finalErrors.filter((e) => e.status === "resolved").length,
    openErrorsEnd: finalErrors.filter((e) => e.status !== "resolved").length,
    entitiesExposed: byEntity.size,
    entitiesRecognized,
    entitiesActiveMastered,
    maxDueBacklog,
    daysThrottledToZeroNew,
    daysThrottledPartial,
    longTermRetentionCardsCount: longTermCards.length,
    scaffoldAtEnd,
    eightDimensionProfile: profile,
    includeListeningRespected: listeningCheck
  };
}
