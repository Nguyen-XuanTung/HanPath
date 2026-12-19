import type { HanPathDatabase } from "@db/hanpathDb";
import { buildLearningProfile, weekKeys } from "./profile";

/** One consistent, read-only snapshot. No exam history, note bodies, recordings or real names are needed. */
export async function loadLearningProfile(database: HanPathDatabase, now = new Date()) {
  const {fsrsCards,bookmarks,personalVocab,errors,lessonProgress,studyLogs} = database;
  const [first,last] = weekKeys(now);
  return database.transaction("r",[fsrsCards,bookmarks,personalVocab,errors,lessonProgress,studyLogs],async () => {
    const [cards,marks,personalKeys,mistakes,lessons,logs] = await Promise.all([
      fsrsCards.toArray(), bookmarks.where("entityType").equals("vocab").toArray(),
      personalVocab.where("entityType").equals("vocab").primaryKeys(),
      errors.where("status").anyOf("open","practicing").toArray(), lessonProgress.toArray(),
      studyLogs.where("dateKey").between(first,last,true,true).toArray()
    ]);
    return buildLearningProfile({cards,
      savedVocabIds:[...marks.map(m=>m.entityId),...personalKeys.filter(k=>k.startsWith("vocab:")).map(k=>k.slice(6))],
      errors:mistakes,lessons,logs},now);
  });
}
