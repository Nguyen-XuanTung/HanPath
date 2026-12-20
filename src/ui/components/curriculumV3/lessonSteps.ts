import type { LessonProgressRecord } from "@db/hanpathDb";

/** The five parts of a 3.0 lesson, in the order of its table of contents. */
export const STEP_TITLES = ["Từ mới", "Ngữ pháp", "Hội thoại", "Bài đọc", "Tự nói"] as const;

/** Where an unfinished 3.0 lesson reopens: the part, and in the first part the word group. */
export function lessonPlace(p: Pick<LessonProgressRecord, "currentStep" | "sectionPositions">): string {
  const i = Math.min(Math.max((p.currentStep || 1) - 1, 0), STEP_TITLES.length - 1);
  const group = p.sectionPositions?.vocabSession;
  return i === 0 && typeof group === "number" ? `${STEP_TITLES[0]}, nhóm ${group + 1}` : STEP_TITLES[i]!;
}

/** How many of the five parts are done. `completedSections` also holds finished word groups, so it is not counted. */
export function partsDone(p: Pick<LessonProgressRecord, "completedSteps">): number {
  return new Set(p.completedSteps.filter((n) => n >= 1 && n <= STEP_TITLES.length)).size;
}
