import type { HanPathDatabase, LessonProgressRecord } from "@db/hanpathDb";
import {
  loadCurriculumV3LegacyMap,
  type CurriculumV3LegacyMap,
  type CurriculumV3Lesson
} from "@infra/data/curriculumV3";

const sourceIdPattern = /^(?:l-[1-6]-\d+|c-[1-6]-(?:\d+|rev-\d+|bridge|capstone))$/;
type LessonItems = Pick<CurriculumV3Lesson, "newVocabIds" | "hanziIds" | "grammarIds">;

/** Mapping is a navigation aid. A source-target intersection is not learning evidence. */
export async function getCurriculumV3Targets(
  sourceId: string,
  load: () => Promise<CurriculumV3LegacyMap> = loadCurriculumV3LegacyMap
): Promise<string[]> {
  if (!sourceIdPattern.test(sourceId)) return [];
  const { entries } = await load();
  return [...new Set(entries[sourceId]?.targets.map(target => target.lessonId) ?? [])];
}

/** Derive the versioned transition from existing records; never create progress, timestamps or durable markers. */
export function projectCurriculumV3History(
  history: ReadonlyArray<Pick<LessonProgressRecord, "lessonId">>,
  map: CurriculumV3LegacyMap
): { version: 3; sources: { sourceLessonId: string; targetLessonIds: string[] }[] } {
  const sourceIds = [...new Set(history.map(row => row.lessonId))].filter(id => sourceIdPattern.test(id)).sort();
  return {
    version: 3,
    sources: sourceIds.flatMap(sourceLessonId => {
      const targetLessonIds = [...new Set(map.entries[sourceLessonId]?.targets.map(target => target.lessonId) ?? [])];
      return targetLessonIds.length ? [{ sourceLessonId, targetLessonIds }] : [];
    })
  };
}

/** Count only actual reviews or practice records. Saved words, visits and lesson completion never grant mastery. */
export async function getCurriculumV3ItemEvidence(database: HanPathDatabase, lesson: LessonItems) {
  const vocab = [...new Set(lesson.newVocabIds)];
  const hanzi = [...new Set(lesson.hanziIds)];
  const grammar = [...new Set(lesson.grammarIds)];
  return database.transaction("r", [database.fsrsCards, database.hanziPractice, database.grammarProgress], async () => {
    const [cards, strokes, grammarRows] = await Promise.all([
      database.fsrsCards.where("entityId").anyOf([...vocab, ...hanzi, ...grammar]).toArray(),
      database.hanziPractice.where("char").anyOf(hanzi).toArray(),
      database.grammarProgress.bulkGet(grammar)
    ]);
    const reviewed = new Set(cards.filter(card => card.reps > 0).map(card => card.entityType + ":" + card.entityId));
    const written = new Set(strokes.filter(row => row.mode !== "animation" && (row.completed || row.mistakes > 0)).map(row => row.char));
    const practiced = new Set(grammarRows.filter(row => row && row.practiceAttempts > 0).map(row => row!.grammarId));
    return {
      reviewedVocabIds: vocab.filter(id => reviewed.has("vocab:" + id)),
      practicedHanziIds: hanzi.filter(id => reviewed.has("hanzi:" + id) || written.has(id)),
      practicedGrammarIds: grammar.filter(id => reviewed.has("grammar:" + id) || practiced.has(id))
    };
  });
}
