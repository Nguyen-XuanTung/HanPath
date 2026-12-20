import { useEffect, useState } from "react";
import type { HanPathDatabase } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import { loadCurriculumV3Index, loadCurriculumV3Lesson, type CurriculumV3Lesson } from "@infra/data/curriculumV3";
import { loadLessonOverlay, type LessonOverlay } from "@infra/data/learnData";
import { wordStates } from "@domain/learner/knownWords";
import { lessonGroups } from "./practiceSets";

export interface FocusLesson {
  lesson: CurriculumV3Lesson;
  overlay: LessonOverlay | null;
  groups: ReturnType<typeof lessonGroups>;
  /** The first group that still has a word without a review card or a "known" mark. */
  groupIndex: number;
  /** Words of that group with neither a review card nor a "known" mark, in lesson order. */
  newIds: string[];
}

/**
 * The lesson the learner is on: the unfinished 3.0 lesson studied most recently, otherwise
 * the first unfinished lesson of the current level. Words count as learned once any review
 * card exists for them, whatever created it.
 */
export async function findFocusLesson(database: HanPathDatabase, level: HskLevel): Promise<FocusLesson | null> {
  const progress = await database.lessonProgress.toArray();
  const open = progress.filter((p) => p.completedAt === null && p.lessonId.startsWith("hp3-"))
    .sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt))[0];
  let id = open?.lessonId;
  if (!id) {
    const done = new Set(progress.filter((p) => p.completedAt !== null).map((p) => p.lessonId));
    const ofLevel = (await loadCurriculumV3Index()).lessons.filter((l) => l.level === level);
    id = (ofLevel.find((l) => !done.has(l.id)) ?? ofLevel[0])?.id;
  }
  if (!id) return null;
  const lesson = await loadCurriculumV3Lesson(id);
  if (!lesson) return null;
  const overlay = await loadLessonOverlay(id).catch(() => null);
  const groups = lessonGroups(lesson, overlay);
  // A word is done once it has a review card or the learner marked it as already known.
  const known = new Set((await wordStates(database, lesson.newVocabIds)).keys());
  let groupIndex = groups.findIndex((g) => g.vocabIds.some((v) => !known.has(v)));
  if (groupIndex < 0) groupIndex = groups.length - 1;
  const newIds = (groups[groupIndex]?.vocabIds ?? []).filter((v) => !known.has(v));
  return { lesson, overlay, groups, groupIndex, newIds };
}

export function useFocusLesson(database: HanPathDatabase, level: HskLevel) {
  const [focus, setFocus] = useState<FocusLesson | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    void findFocusLesson(database, level).then((f) => { if (on) setFocus(f); }).catch(() => { if (on) setFocus(null); });
    return () => { on = false; };
  }, [database, level]);
  return focus;
}
