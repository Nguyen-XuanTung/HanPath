import type { LessonProgressRecord } from "@db/hanpathDb";

/** The five parts of a 3.0 lesson, in the order of its table of contents. */
export const STEP_TITLES = ["Từ mới", "Ngữ pháp", "Hội thoại", "Bài đọc", "Tự nói"] as const;
/** Lessons with practice end with "Thực hành giao tiếp": scenes for two people and exercise guides, then the exercises.
 * That is every lesson but the earlier HSK 3 path (hp3-h3-*), which HSK 3 now studies in the book's lessons. */
export const TEXTBOOK_STEP_TITLES = ["Từ mới", "Ngữ pháp", "Hội thoại", "Bài đọc", "Thực hành giao tiếp"] as const;
export const stepTitles = (lessonId?: string): readonly string[] => (lessonId && !lessonId.startsWith("hp3-h3-") ? TEXTBOOK_STEP_TITLES : STEP_TITLES);

/** Where an unfinished 3.0 lesson reopens: the part, and in the first part the word group. */
export function lessonPlace(p: Pick<LessonProgressRecord, "currentStep" | "sectionPositions"> & { lessonId?: string }): string {
  const titles = stepTitles(p.lessonId);
  const i = Math.min(Math.max((p.currentStep || 1) - 1, 0), titles.length - 1);
  const group = p.sectionPositions?.vocabSession;
  return i === 0 && typeof group === "number" ? `${titles[0]}, nhóm ${group + 1}` : titles[i]!;
}

/** How many of the five parts are done. `completedSections` also holds finished word groups, so it is not counted. */
export function partsDone(p: Pick<LessonProgressRecord, "completedSteps">): number {
  return new Set(p.completedSteps.filter((n) => n >= 1 && n <= STEP_TITLES.length)).size;
}
