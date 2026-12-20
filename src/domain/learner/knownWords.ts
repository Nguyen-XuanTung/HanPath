import type { HanPathDatabase, PersonalVocabRecord } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";

/** personalVocab tag for a word the learner said they already know. It never creates or changes a review card. */
export const KNOWN_TAG = "known";

export type WordState = "known" | "learning";

/** Marks or unmarks a word as already known. Other personal data on the word is kept. */
export async function setWordKnown(database: HanPathDatabase, word: { id: string; level: HskLevel }, known: boolean, now = new Date().toISOString()) {
  await setWordsKnown(database, [word], known, now);
}

/** The same for several words in one transaction (the learner confirms a whole group). */
export async function setWordsKnown(database: HanPathDatabase, words: Array<{ id: string; level: HskLevel }>, known: boolean, now = new Date().toISOString()) {
  await database.transaction("rw", database.personalVocab, async () => {
    for (const w of words) {
      const key = "vocab:" + w.id;
      const old = await database.personalVocab.get(key);
      const tags = (old?.customTags ?? []).filter((t) => t !== KNOWN_TAG);
      if (known) tags.push(KNOWN_TAG);
      if (!old && !known) continue;
      const row: PersonalVocabRecord = {
        entityKey: key, entityType: "vocab", entityId: w.id, hskLevel: old?.hskLevel ?? w.level, isHard: old?.isHard ?? false,
        priorityLearn: old?.priorityLearn ?? false, customMnemonic: old?.customMnemonic ?? "", personalNote: old?.personalNote ?? "",
        savedExampleIds: old?.savedExampleIds ?? [], ownSentences: old?.ownSentences ?? [], customTags: tags, updatedAt: now
      };
      await database.personalVocab.put(row);
    }
  });
}

/**
 * Words the learner already has: "learning" when a review card exists (whatever created it), else "known" when
 * marked known. Words with neither are absent from the map.
 */
export async function wordStates(database: HanPathDatabase, ids: string[]): Promise<Map<string, WordState>> {
  const out = new Map<string, WordState>();
  if (!ids.length) return out;
  const [marks, cards] = await Promise.all([
    database.personalVocab.where("entityKey").anyOf(ids.map((id) => "vocab:" + id)).toArray(),
    database.fsrsCards.where("entityId").anyOf(ids).toArray()
  ]);
  for (const m of marks) if (m.customTags.includes(KNOWN_TAG)) out.set(m.entityId, "known");
  for (const c of cards) if (c.entityType === "vocab") out.set(c.entityId, "learning");
  return out;
}

/** Ids among `ids` marked known (used to leave them out of new review cards). */
export async function knownIds(database: HanPathDatabase, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const marks = await database.personalVocab.where("entityKey").anyOf(ids.map((id) => "vocab:" + id)).toArray();
  return new Set(marks.filter((m) => m.customTags.includes(KNOWN_TAG)).map((m) => m.entityId));
}
