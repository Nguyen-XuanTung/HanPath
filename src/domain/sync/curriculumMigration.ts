import type { HanPathDatabase, LessonProgressRecord } from "@db/hanpathDb";
import type { FSRSCardState, HskLevel, Lesson } from "@domain/schemas";
import type { LessonIdMappingEntry } from "@infra/data/lessonLoader";

export interface MigrationResult {
  migratedTargetIds: string[];
  preservedLegacyCount: number;
}

/**
 * Chuyển tiếp an toàn tiến độ từ bài học cũ (l-1-01..l-6-50) sang cấu trúc bài học mới (c-*).
 * Quy tắc bảo toàn bắt buộc:
 * 1. Không xóa hoặc reset bản ghi cũ, FSRS, ghi chú, bookmark hay mẹo nhớ cá nhân.
 * 2. Không tự đánh dấu bài mới là hoàn thành (completedAt luôn là null khi chuyển tiếp),
 *    vì bài mới có nội dung, hội thoại, Speaking, Reading và Writing mới.
 */
export async function migrateLegacyLessonProgress(
  database: HanPathDatabase,
  idMapping: Record<string, LessonIdMappingEntry>,
  newLessons: Lesson[]
): Promise<MigrationResult> {
  // One transaction: a lesson saved in another tab between the read and the write is not overwritten.
  return database.transaction("rw", database.lessonProgress, () => migrateInTransaction(database, idMapping, newLessons));
}

async function migrateInTransaction(
  database: HanPathDatabase,
  idMapping: Record<string, LessonIdMappingEntry>,
  newLessons: Lesson[]
): Promise<MigrationResult> {
  const existingRows = await database.lessonProgress.toArray();
  const byId = new Map(existingRows.map((r) => [r.lessonId, r]));
  const newLessonById = new Map(newLessons.map((l) => [l.id, l]));

  const legacyRows = existingRows.filter((r) => r.lessonId.startsWith("l-"));
  if (legacyRows.length === 0) {
    return { migratedTargetIds: [], preservedLegacyCount: 0 };
  }

  const targetSources = new Map<string, Set<string>>();
  for (const leg of legacyRows) {
    const mapEntry = idMapping[leg.lessonId];
    if (!mapEntry) continue;
    for (const targetId of mapEntry.targetLessonIds) {
      if (!newLessonById.has(targetId)) continue;
      const set = targetSources.get(targetId) ?? new Set<string>();
      set.add(leg.lessonId);
      targetSources.set(targetId, set);
    }
  }

  const migratedTargetIds: string[] = [];
  const toUpsert: LessonProgressRecord[] = [];
  const nowIso = new Date().toISOString();

  for (const [targetId, sourceIds] of targetSources.entries()) {
    const targetLesson = newLessonById.get(targetId);
    if (!targetLesson) continue;
    const prev = byId.get(targetId);
    const mergedSources = Array.from(
      new Set([...(prev?.migratedFromLegacyIds ?? []), ...sourceIds])
    ).sort();

    if (!prev) {
      toUpsert.push({
        lessonId: targetId,
        hskLevel: targetLesson.hskLevel,
        currentStep: 1,
        completedSteps: [],
        completedAt: null,
        lastStudiedAt: nowIso,
        score: 0,
        completedSections: [],
        migratedFromLegacyIds: mergedSources,
        partiallyMigrated: true
      });
      migratedTargetIds.push(targetId);
    } else if (mergedSources.length > (prev.migratedFromLegacyIds?.length ?? 0)) {
      toUpsert.push({
        ...prev,
        migratedFromLegacyIds: mergedSources,
        partiallyMigrated: prev.completedAt === null
      });
      migratedTargetIds.push(targetId);
    }
  }

  if (toUpsert.length > 0) {
    await database.lessonProgress.bulkPut(toUpsert);
  }

  return {
    migratedTargetIds,
    preservedLegacyCount: legacyRows.length
  };
}

export interface LessonKnowledgeBreakdown {
  totalNewWords: number;
  masteredViaFsrsCount: number;
  seenViaLegacyCount: number;
  genuinelyNewCount: number;
}

/**
 * Tách bạch rõ từ đã vững qua FSRS, từ từng tiếp xúc ở lộ trình cũ và từ mới bổ sung.
 */
export function summarizeLessonKnowledge(
  lesson: Pick<Lesson, "newVocabIds" | "hskLevel">,
  fsrsCards: FSRSCardState[],
  legacySeenVocabIds: Set<string>
): LessonKnowledgeBreakdown {
  const masteredVocabIds = new Set<string>();
  const exposedVocabIds = new Set<string>();
  for (const c of fsrsCards) {
    if (c.entityType !== "vocab") continue;
    if (c.reps >= 1) exposedVocabIds.add(c.entityId);
    if (c.reps >= 2 && c.stability >= 7) masteredVocabIds.add(c.entityId);
  }

  let masteredViaFsrsCount = 0;
  let seenViaLegacyCount = 0;
  let genuinelyNewCount = 0;

  for (const vid of lesson.newVocabIds) {
    if (masteredVocabIds.has(vid)) {
      masteredViaFsrsCount++;
    } else if (exposedVocabIds.has(vid) || legacySeenVocabIds.has(vid)) {
      seenViaLegacyCount++;
    } else {
      genuinelyNewCount++;
    }
  }

  return {
    totalNewWords: lesson.newVocabIds.length,
    masteredViaFsrsCount,
    seenViaLegacyCount,
    genuinelyNewCount
  };
}

export function collectLegacySeenVocabIds(
  lessonProgress: LessonProgressRecord[],
  idMapping: Record<string, LessonIdMappingEntry>
): Set<string> {
  const seen = new Set<string>();
  for (const row of lessonProgress) {
    if (!row.lessonId.startsWith("l-")) continue;
    const m = idMapping[row.lessonId];
    if (m) {
      for (const vid of m.legacyVocabIds) {
        seen.add(vid);
      }
    }
  }
  return seen;
}

export function getEffectiveLevelProgress(
  level: HskLevel,
  lessons: Lesson[],
  progress: LessonProgressRecord[]
): { completedCore: number; totalCore: number; inProgressCore: number } {
  const coreLessons = lessons.filter(
    (l) => l.hskLevel === level && (l.unitKind ?? "core") === "core"
  );
  const byId = new Map(progress.map((p) => [p.lessonId, p]));
  let completedCore = 0;
  let inProgressCore = 0;
  for (const l of coreLessons) {
    const p = byId.get(l.id);
    if (!p) continue;
    if (p.completedAt) completedCore++;
    else if (
      p.currentStep > 1 ||
      (p.completedSections?.length ?? 0) > 0 ||
      p.partiallyMigrated
    ) {
      inProgressCore++;
    }
  }
  return { completedCore, totalCore: coreLessons.length, inProgressCore };
}
