import type { ErrorEntry, FSRSCardState } from "@domain/schemas";
import type { LessonProgressRecord, StudySessionLog } from "@db/hanpathDb";

export type VocabularyEvidence = "met" | "saved" | "learning" | "known";
export interface LearningEvidence {
  cards: readonly FSRSCardState[];
  savedVocabIds: Iterable<string>;
  encounteredVocabIds?: Iterable<string>;
  errors: readonly ErrorEntry[];
  lessons: readonly LessonProgressRecord[];
  logs: readonly StudySessionLog[];
}
export interface LearningProfile {
  asOf: string;
  vocabulary: ReadonlyMap<string, VocabularyEvidence>;
  dueCardKeys: readonly string[];
  openErrors: readonly ErrorEntry[];
  recentLessons: readonly LessonProgressRecord[];
  weeklyActivity: { minutes: number; itemsReviewed: number; days: number };
}

const canonicalVocab = (id: string) => /^v-[1-9]\d*$/.test(id);

export function weekKeys(now: Date): [string, string] {
  const end = now.toISOString().slice(0, 10);
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 6);
  return [start.toISOString().slice(0, 10), end];
}

/** "Known" here estimates reading coverage, not speaking ability or certification. */
export function buildLearningProfile(input: LearningEvidence, now: Date): LearningProfile {
  const instant = now.getTime();
  const [first, last] = weekKeys(now);
  const vocabulary = new Map<string, VocabularyEvidence>();
  for (const id of input.encounteredVocabIds ?? []) if (canonicalVocab(id)) vocabulary.set(id, "met");
  for (const id of input.savedVocabIds) if (canonicalVocab(id)) vocabulary.set(id, "saved");
  const due: { key: string; at: number }[] = [];
  for (const c of input.cards) {
    const reviewed = c.lastReviewAt === null ? NaN : Date.parse(c.lastReviewAt);
    if (!Number.isFinite(reviewed) || reviewed > instant || c.reps <= 0 || c.state === "new") continue;
    const at = Date.parse(c.dueAt);
    if (at <= instant) due.push({key: c.key, at});
    if (c.entityType !== "vocab" || !canonicalVocab(c.entityId)) continue;
    // Conservative subset of v3 recognition criteria: recalling tones alone does not show the learner knows a meaning.
    const known = c.dimension === "meaning_recall" && c.reps >= 2 && c.stability >= 7 && c.state === "review" && at > instant;
    if (known || vocabulary.get(c.entityId) !== "known") vocabulary.set(c.entityId, known ? "known" : "learning");
  }
  const openErrors = input.errors.filter(e => e.status !== "resolved" && Date.parse(e.detectedAt) <= instant)
    .sort((a,b) => b.occurrences - a.occurrences || Date.parse(b.detectedAt) - Date.parse(a.detectedAt) || a.id.localeCompare(b.id));
  for (const e of openErrors) if (canonicalVocab(e.relatedKnowledgeId) && !vocabulary.has(e.relatedKnowledgeId)) vocabulary.set(e.relatedKnowledgeId, "met");
  const recentLessons = input.lessons.filter(l => Date.parse(l.lastStudiedAt) <= instant)
    .sort((a,b) => Date.parse(b.lastStudiedAt) - Date.parse(a.lastStudiedAt) || a.lessonId.localeCompare(b.lessonId));
  const days = new Set<string>();
  let minutes = 0, itemsReviewed = 0;
  for (const l of input.logs) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.dateKey) || l.dateKey < first || l.dateKey > last) continue;
    const mins = Number.isFinite(l.minutes) ? Math.max(0,l.minutes) : 0;
    const items = Number.isFinite(l.itemsReviewed) ? Math.max(0,l.itemsReviewed) : 0;
    if (mins > 0 || items > 0) days.add(l.dateKey);
    minutes += mins; itemsReviewed += items;
  }
  return {asOf: now.toISOString(), vocabulary, dueCardKeys: due.sort((a,b) => a.at-b.at || a.key.localeCompare(b.key)).map(d=>d.key),
    openErrors, recentLessons, weeklyActivity:{days:days.size,minutes,itemsReviewed}};
}
