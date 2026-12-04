import type { ErrorEntry, FSRSCardState, HskLevel } from "@domain/schemas";
import { HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { computeAdaptiveQueueBudget, evaluateEntityMastery } from "@domain/fsrs/fsrsEngine";

export interface DailyPlanAllocation {
  totalMinutes: number;
  blocks: Array<{
    id: string;
    titleVi: string;
    minutes: number;
    route: string;
    priority: "high" | "normal";
    detailVi: string;
  }>;
  newVocabQuota: number;
  throttled: boolean;
  throttleReasonVi: string;
  levelPromotionGate: {
    currentLevel: HskLevel;
    readyForNextLevel: boolean;
    coveragePct: number;
    activeMasteryPct: number;
    openErrorsAtLevel: number;
    gateMessageVi: string;
  };
  projectedMonthsToHsk6: number;
}

export function buildDailyStudyPlan(params: {
  currentLevel: HskLevel;
  targetLevel: HskLevel;
  dailyMinutes: number;
  targetMonths: number;
  includeListening: boolean;
  cards: FSRSCardState[];
  errors: ErrorEntry[];
  nowIso?: string;
}): DailyPlanAllocation {
  const clampedMins = Math.min(180, Math.max(30, params.dailyMinutes));
  const nowIso = params.nowIso ?? new Date().toISOString();

  const openErrors = params.errors.filter((e) => e.status !== "resolved");
  const recentErrorRate =
    params.cards.length > 0
      ? Math.min(1, openErrors.length / Math.max(12, params.cards.length * 0.4))
      : 0;

  const budget = computeAdaptiveQueueBudget({
    allCards: params.cards,
    dailyMinutes: clampedMins,
    recentErrorRate,
    nowIso
  });

  // Phân bổ thời lượng các khối học theo tỷ lệ chuẩn ưu tiên Đọc, Viết, Nói (+ Nghe nếu bật)
  const reviewShare = budget.throttledByBacklog ? 0.35 : 0.25;
  const reviewMins = Math.max(8, Math.round(clampedMins * reviewShare));
  const errorMins = openErrors.length > 0 ? Math.max(5, Math.round(clampedMins * 0.12)) : 0;
  const listeningMins = params.includeListening ? Math.max(6, Math.round(clampedMins * 0.14)) : 0;
  const remaining = Math.max(10, clampedMins - reviewMins - errorMins - listeningMins);

  const coreLessonMins = Math.round(remaining * 0.42);
  const readingWritingMins = Math.round(remaining * 0.35);
  const speakingMins = Math.max(5, remaining - coreLessonMins - readingWritingMins);

  const blocks: DailyPlanAllocation["blocks"] = [
    {
      id: "fsrs-review",
      titleVi: "Ôn tập thông minh FSRS (8 chiều)",
      minutes: reviewMins,
      route: "/review",
      priority: budget.dueCount > 0 ? "high" : "normal",
      detailVi: `${budget.dueCount} mục đến hạn ôn tập hôm nay.`
    },
    {
      id: "core-lesson",
      titleVi: `Bài học trọng tâm HSK ${params.currentLevel}`,
      minutes: coreLessonMins,
      route: `/hsk/${params.currentLevel}`,
      priority: "normal",
      detailVi: `Học tối đa ${budget.recommendedNewItems} mục từ mới kèm chữ Hán và ngữ pháp.`
    },
    {
      id: "reading-writing",
      titleVi: "Đọc hiểu và Luyện viết câu",
      minutes: readingWritingMins,
      route: "/reading",
      priority: "normal",
      detailVi: "Đọc văn bản phân cấp, tách từ ngữ cảnh và đặt câu theo điểm ngữ pháp mới."
    },
    {
      id: "speaking",
      titleVi: "Phát âm và Giao tiếp",
      minutes: speakingMins,
      route: "/speaking",
      priority: "normal",
      detailVi: "Luyện cặp âm dễ nhầm và phản xạ hội thoại theo chủ đề."
    }
  ];

  if (errorMins > 0) {
    blocks.splice(1, 0, {
      id: "error-remediation",
      titleVi: "Khắc phục lỗi sai lặp lại",
      minutes: errorMins,
      route: "/errors",
      priority: "high",
      detailVi: `Có ${openErrors.length} lỗi cần làm bài tập chuyển hóa mới.`
    });
  }

  if (params.includeListening && listeningMins > 0) {
    blocks.push({
      id: "listening",
      titleVi: "Luyện nghe chuẩn HSK",
      minutes: listeningMins,
      route: "/listening",
      priority: "normal",
      detailVi: "Nghe câu, hội thoại và chép chính tả (có thể tắt trong Cài đặt nếu tự luyện ngoài)."
    });
  }

  // Kiểm tra cổng năng lực lên cấp (không ép chuyển cấp nếu chưa vững)
  const spec = HSK_3_0_SPEC.levels[params.currentLevel];
  const levelCards = params.cards.filter((c) => c.hskLevel <= params.currentLevel);
  const byEntity = new Map<string, FSRSCardState[]>();
  for (const c of levelCards) {
    const k = `${c.entityType}:${c.entityId}`;
    const arr = byEntity.get(k) ?? [];
    arr.push(c);
    byEntity.set(k, arr);
  }
  let recognizedOrMore = 0;
  let activeMastered = 0;
  for (const list of byEntity.values()) {
    const st = evaluateEntityMastery(list);
    if (st === "recognized" || st === "active_mastered") recognizedOrMore++;
    if (st === "active_mastered") activeMastered++;
  }
  const coveragePct = Math.min(
    100,
    Math.round((recognizedOrMore / Math.max(1, spec.cumulativeVocab)) * 100)
  );
  const activeMasteryPct = Math.min(
    100,
    Math.round((activeMastered / Math.max(1, spec.cumulativeVocab)) * 100)
  );
  const openErrorsAtLevel = openErrors.filter((e) => e.hskLevel <= params.currentLevel).length;
  const readyForNextLevel =
    coveragePct >= 75 && activeMasteryPct >= 45 && openErrorsAtLevel <= 15;

  const gateMessageVi = readyForNextLevel
    ? `Năng lực nền HSK ${params.currentLevel} đạt chuẩn ổn định. Em có thể mở khóa cấp độ tiếp theo.`
    : `Cần đạt tối thiểu 75% từ vựng nhận diện (hiện ${coveragePct}%), 45% chủ động dùng câu (hiện ${activeMasteryPct}%) và dưới 15 lỗi tồn (hiện ${openErrorsAtLevel}) trước khi chuyển cấp.`;

  // Ước lượng số tháng thực tế tới HSK 6 dựa trên tốc độ thực tế (không đảm bảo đỗ)
  const targetSpec = HSK_3_0_SPEC.levels[params.targetLevel];
  const remainingWords = Math.max(0, targetSpec.cumulativeVocab - recognizedOrMore);
  const effectiveDailyWords = Math.max(3, budget.recommendedNewItems * 0.7);
  const estimatedDays = remainingWords / effectiveDailyWords;
  const projectedMonthsToHsk6 = Math.min(
    36,
    Math.max(12, Math.round(estimatedDays / 30))
  );

  return {
    totalMinutes: clampedMins,
    blocks,
    newVocabQuota: budget.recommendedNewItems,
    throttled: budget.throttledByBacklog,
    throttleReasonVi: budget.reasonVi,
    levelPromotionGate: {
      currentLevel: params.currentLevel,
      readyForNextLevel,
      coveragePct,
      activeMasteryPct,
      openErrorsAtLevel,
      gateMessageVi
    },
    projectedMonthsToHsk6
  };
}
