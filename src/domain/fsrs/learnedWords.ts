import type { HanPathDatabase, PersonalVocabRecord } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import { createInitialCard } from "./fsrsEngine";

/**
 * When the learner confirms a word group, each word gets one "meaning recall" card. One
 * dimension only: viewing a word is not evidence for writing, tones or listening. Existing
 * cards are never replaced, so review history and schedules stay untouched.
 */
export async function scheduleLearnedWords(database: HanPathDatabase, words: Array<{ id: string; level: HskLevel }>, now = new Date().toISOString()) {
  let added = 0;
  await database.transaction("rw", database.fsrsCards, async () => {
    for (const w of words) {
      const card = createInitialCard({ entityType: "vocab", entityId: w.id, dimension: "meaning_recall", hskLevel: w.level, nowIso: now });
      if (await database.fsrsCards.get(card.key)) continue;
      await database.fsrsCards.add(card);
      added++;
    }
  });
  return added;
}

/** Marks or unmarks a word as hard. Marking also makes sure it has a review card. */
export async function setWordHard(database: HanPathDatabase, word: { id: string; level: HskLevel }, hard: boolean, now = new Date().toISOString()) {
  const key = "vocab:" + word.id;
  await database.transaction("rw", [database.personalVocab, database.fsrsCards], async () => {
    const old = await database.personalVocab.get(key);
    const row: PersonalVocabRecord = {
      entityKey: key, entityType: "vocab", entityId: word.id, hskLevel: word.level, isHard: hard, priorityLearn: old?.priorityLearn ?? false,
      customMnemonic: old?.customMnemonic ?? "", personalNote: old?.personalNote ?? "", savedExampleIds: old?.savedExampleIds ?? [],
      ownSentences: old?.ownSentences ?? [], customTags: old?.customTags ?? [], updatedAt: now
    };
    await database.personalVocab.put(row);
    if (hard) {
      const card = createInitialCard({ entityType: "vocab", entityId: word.id, dimension: "meaning_recall", hskLevel: word.level, nowIso: now });
      if (!(await database.fsrsCards.get(card.key))) await database.fsrsCards.add(card);
    }
  });
}
