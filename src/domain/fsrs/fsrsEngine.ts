import type { FSRSCardState, HskLevel, SkillDimension } from "@domain/schemas";

export type FSRSGrade = 1 | 2 | 3 | 4; // 1: Quên, 2: Khó, 3: Nhớ, 4: Rất dễ

export const ALL_SKILL_DIMENSIONS: SkillDimension[] = [
  "meaning_recall",
  "hanzi_recognition",
  "hanzi_writing",
  "pinyin_recall",
  "tone_accuracy",
  "listening_recognition",
  "contextual_usage",
  "active_production"
];

export const SKILL_DIMENSION_LABELS_VI: Record<SkillDimension, string> = {
  meaning_recall: "Nhớ nghĩa",
  hanzi_recognition: "Nhận diện mặt chữ",
  hanzi_writing: "Nhớ cách viết",
  pinyin_recall: "Nhớ Pinyin",
  tone_accuracy: "Nhớ thanh điệu",
  listening_recognition: "Nhận diện khi nghe",
  contextual_usage: "Dùng đúng ngữ cảnh",
  active_production: "Chủ động đặt câu"
};

// Trọng số FSRS v5 chuẩn hóa (17 tham số mặc định)
const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898
] as const;

const DECAY = -0.5;
const FACTOR = 19 / 81;

export function createInitialCard(params: {
  entityType: FSRSCardState["entityType"];
  entityId: string;
  dimension: SkillDimension;
  hskLevel: HskLevel;
  nowIso?: string;
}): FSRSCardState {
  const now = params.nowIso ?? new Date().toISOString();
  return {
    key: `${params.entityType}:${params.entityId}:${params.dimension}`,
    entityType: params.entityType,
    entityId: params.entityId,
    dimension: params.dimension,
    hskLevel: params.hskLevel,
    stability: 0,
    difficulty: 5.0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    state: "new",
    dueAt: now,
    lastReviewAt: null
  };
}

export function computeRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  return Math.pow(1 + FACTOR * (elapsedDays / stability), DECAY);
}

function clampDifficulty(d: number): number {
  return Math.min(10, Math.max(1, Number(d.toFixed(4))));
}

function initStability(grade: FSRSGrade): number {
  return Math.max(0.1, W[grade - 1] ?? 0.4);
}

function initDifficulty(grade: FSRSGrade): number {
  return clampDifficulty(W[4] - Math.exp(W[5] * (grade - 1)) + 1);
}

function nextInterval(stability: number, targetRetention = 0.9): number {
  const raw = (stability / FACTOR) * (Math.pow(targetRetention, 1 / DECAY) - 1);
  return Math.max(1, Math.round(raw));
}

export function scheduleFSRSReview(
  card: FSRSCardState,
  grade: FSRSGrade,
  nowDate: Date = new Date()
): FSRSCardState {
  const nowIso = nowDate.toISOString();
  const lastMs = card.lastReviewAt ? new Date(card.lastReviewAt).getTime() : nowDate.getTime();
  const elapsedDays = Math.max(0, (nowDate.getTime() - lastMs) / 86_400_000);

  let nextStability = card.stability;
  let nextDifficulty = card.difficulty;
  let nextState = card.state;
  let nextLapses = card.lapses;
  const nextReps = card.reps + 1;

  if (card.state === "new" || card.reps === 0) {
    nextStability = initStability(grade);
    nextDifficulty = initDifficulty(grade);
    nextState = grade === 1 ? "learning" : "review";
    if (grade === 1) nextLapses += 1;
  } else {
    const r = computeRetrievability(elapsedDays, card.stability);
    const dDelta = -W[6] * (grade - 3);
    const meanRevD = W[7] * (initDifficulty(4) - card.difficulty) + (1 - W[7]) * (card.difficulty + dDelta);
    nextDifficulty = clampDifficulty(meanRevD);

    if (grade === 1) {
      nextLapses += 1;
      nextState = "relearning";
      nextStability = Math.max(
        0.2,
        W[11] *
          Math.pow(nextDifficulty, -W[12]) *
          (Math.pow(card.stability + 1, W[13]) - 1) *
          Math.exp((1 - r) * W[14])
      );
    } else {
      nextState = "review";
      const hardPenalty = grade === 2 ? W[15] : 1;
      const easyBonus = grade === 4 ? W[16] : 1;
      const growth =
        1 +
        Math.exp(W[8]) *
          (11 - nextDifficulty) *
          Math.pow(Math.max(0.1, card.stability), -W[9]) *
          (Math.exp((1 - r) * W[10]) - 1) *
          hardPenalty *
          easyBonus;
      nextStability = Number((card.stability * growth).toFixed(4));
    }
  }

  const scheduledDays = grade === 1 ? 0 : nextInterval(nextStability);
  const dueMs =
    grade === 1
      ? nowDate.getTime() + 10 * 60 * 1000 // ôn lại sau 10 phút nếu quên
      : nowDate.getTime() + scheduledDays * 86_400_000;

  return {
    ...card,
    stability: Number(nextStability.toFixed(4)),
    difficulty: nextDifficulty,
    elapsedDays: Number(elapsedDays.toFixed(2)),
    scheduledDays,
    reps: nextReps,
    lapses: nextLapses,
    state: nextState,
    dueAt: new Date(dueMs).toISOString(),
    lastReviewAt: nowIso
  };
}

export type MasteryStage = "unseen" | "exposed" | "recognized" | "active_mastered";

/**
 * Một lần trả lời đúng không đủ để đánh giá thành thạo.
 * Chỉ đánh dấu "Chủ động sử dụng" khi người học đạt ổn định >= 21 ngày ở các chiều sản sinh.
 */
export function evaluateEntityMastery(cardsForEntity: FSRSCardState[]): MasteryStage {
  if (cardsForEntity.length === 0) return "unseen";

  const productiveMastered = cardsForEntity.some(
    (c) =>
      (c.dimension === "active_production" || c.dimension === "contextual_usage") &&
      c.reps >= 3 &&
      c.lapses === 0 &&
      c.stability >= 21
  );
  if (productiveMastered) return "active_mastered";

  const receptiveMastered = cardsForEntity.some(
    (c) =>
      (c.dimension === "meaning_recall" || c.dimension === "hanzi_recognition") &&
      c.reps >= 2 &&
      c.stability >= 7
  );
  if (receptiveMastered) return "recognized";

  return "exposed";
}

export interface DailyQueueBudget {
  dueCount: number;
  recommendedNewItems: number;
  throttledByBacklog: boolean;
  reasonVi: string;
}

export function computeAdaptiveQueueBudget(params: {
  allCards: FSRSCardState[];
  dailyMinutes: number;
  recentErrorRate: number; // 0..1
  nowIso?: string;
}): DailyQueueBudget {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const dueCount = params.allCards.filter((c) => c.dueAt <= nowIso).length;
  const baseNew = Math.max(4, Math.min(25, Math.round(params.dailyMinutes / 4)));

  if (dueCount >= 60 || params.recentErrorRate > 0.35) {
    return {
      dueCount,
      recommendedNewItems: Math.max(0, Math.floor(baseNew * 0.25)),
      throttledByBacklog: true,
      reasonVi:
        dueCount >= 60
          ? `Có ${dueCount} mục đến hạn ôn, hệ thống tạm giảm lượng kiến thức mới để em củng cố trí nhớ trước.`
          : "Tỷ lệ sai gần đây hơi cao, hệ thống ưu tiên ôn tập lỗi cũ và giảm từ mới hôm nay."
    };
  }

  if (dueCount >= 30 || params.recentErrorRate > 0.22) {
    return {
      dueCount,
      recommendedNewItems: Math.max(2, Math.floor(baseNew * 0.6)),
      throttledByBacklog: true,
      reasonVi: `Có ${dueCount} mục đến hạn, hệ thống điều tiết nhẹ lượng từ mới để giữ chất lượng nhớ sâu.`
    };
  }

  return {
    dueCount,
    recommendedNewItems: baseNew,
    throttledByBacklog: false,
    reasonVi: "Nhịp ôn tập ổn định, em có thể học đủ lượng từ mới theo kế hoạch ngày."
  };
}
