import { db, type HanPathDatabase } from "@db/hanpathDb";
import { episodeById } from "@domain/cinema/catalog";
import { eligibleReaderReview } from "./readerReviewCard";
import { createInitialCard } from "@domain/fsrs/fsrsEngine";
import type { HskLevel } from "@domain/schemas";
import type { ReaderPassage, ReaderSense } from "./model";

type ResumeKind = "story" | "what_if" | "culture" | "world" | "video";
export interface ResumeTarget { kind: ResumeKind; id: string; level: HskLevel; band?: string }
export function readerResumeTarget(source: string, level: HskLevel): ResumeTarget | null {
  const match = /^(story|what_if|culture_discovery|world):([\w-]+)(?::(hsk1_2|hsk3_4|hsk5_6))?$/.exec(source);
  return match ? { kind: match[1] === "culture_discovery" ? "culture" : match[1] as ResumeKind, id: match[2]!, level, band: match[3] } : null;
}
export async function readResume(target: ResumeTarget, database = db) {
  const row = await database.contentStates.get(target.kind + ":" + target.id);
  if (!row || (target.kind === "story" && (row.lastPosition.gradedBand ?? "default") !== (target.band ?? "default"))) return undefined;
  return target.kind === "video" ? row.lastPosition.videoSeconds : row.lastPosition.sentenceIndex;
}
export async function writeResume(target: ResumeTarget, value: number, database = db) {
  if (!Number.isFinite(value) || value < 0 || (target.kind === "video" ? value > 172800 : !Number.isSafeInteger(value))) return;
  const { kind, id, level } = target;
  const key = kind + ":" + id;
  await database.transaction("rw", database.contentStates, async () => {
    const old = await database.contentStates.get(key);
    const status = kind === "video" ? "watching" : "reading";
    await database.contentStates.put({
      key, contentType: kind, contentId: id, hskLevel: level, practiceStatus: "none",
      bookmarked: false, wantRevisit: false, collection: "", ...old,
      consumptionStatus: old?.consumptionStatus === "read" || old?.consumptionStatus === "watched" ? old.consumptionStatus : status,
      lastPosition: {...old?.lastPosition, ...(kind === "video" ? {videoSeconds: value} : {sentenceIndex: value, ...(kind === "story" ? {gradedBand: target.band ?? "default"} : {})})},
      updatedAt: new Date().toISOString()
    });
  });
}
export interface ReadingEncounter {
  sourceId: string;
  sourceTitle: string;
  passage: ReaderPassage;
  text: string;
  meaning?: string;
  pinyin?: string;
  sense?: ReaderSense;
  level: HskLevel;
  reviewEvidence?: "passage" | "glossary";
  includeListening: boolean;
  cinemaPosition?: {episodeId:string;seconds:number};
}

export async function saveReadingEncounter(input: ReadingEncounter, database: HanPathDatabase = db) {
  const { sense, passage } = input;
  const now = new Date().toISOString();
  const type = sense ? "vocab" : "chunk";
  const entityId = sense?.id ?? "reader:" + JSON.stringify([input.text, input.meaning ?? ""]);
  const key = type + ":" + entityId;
  const film=input.cinemaPosition;
  const episodeTag=film && episodeById(film.episodeId) && Number.isFinite(film.seconds) && film.seconds>=0 && film.seconds<=172800
    ? "/cinema?episode="+encodeURIComponent(film.episodeId)+"&t="+String(film.seconds) : undefined;
  const source = JSON.stringify([input.sourceId, passage.id]);
  await database.transaction("rw", [database.bookmarks, database.notes, database.personalVocab, database.fsrsCards], async () => {
    if (!(await database.bookmarks.get(key))) await database.bookmarks.add({ id:key, entityType:type, entityId, label:[input.text, input.meaning].filter(Boolean).join(": "), collection:"Sổ tay đọc", createdAt:now });
    const noteId = "reader:" + JSON.stringify([key, source]);
    if (!(await database.notes.get(noteId))) await database.notes.add({ id:noteId, entityType:type, entityId, title:input.text, content:[input.sourceTitle, input.pinyin, input.meaning, passage.zh, passage.vi].filter(Boolean).join("\n"), tags:["reader",input.sourceId, passage.id,...(episodeTag ? [episodeTag] : [])], updatedAt:now });
    if (sense) {
      const old = await database.personalVocab.get(key);
      const previous = old?.ownSentences ?? [];
      if (!previous.some((row) => row.id === source)) await database.personalVocab.put({
        entityKey:key, entityType:"vocab", entityId:sense.id, hskLevel:sense.level, isHard:false, priorityLearn:false, customMnemonic:"", personalNote:"", savedExampleIds:[], customTags:[], ...old,
        ownSentences:[...previous,{id:source,zh:passage.zh,pinyin:passage.pinyin,vi:passage.vi,createdAt:now}], updatedAt:now
      });
    }
    if (eligibleReaderReview(input)) {
      const card = createInitialCard({entityType:"chunk",entityId,dimension:"hanzi_recognition",hskLevel:input.level,nowIso:now});
      if (!(await database.fsrsCards.get(card.key))) await database.fsrsCards.add(card);
    }
    // Unknown expressions still belong in the notebook but do not create unusable review cards.
    // One meaning card, as a lesson gives (src/domain/fsrs/learnedWords.ts): meeting a word in a text is no evidence
    // for its tones, listening or writing, and seven cards a word flooded the review.
    if (sense) {
      const card = createInitialCard({entityType:"vocab",entityId:sense.id,dimension:"meaning_recall",hskLevel:sense.level,nowIso:now});
      if (!(await database.fsrsCards.get(card.key))) await database.fsrsCards.add(card);
    }
  });
}
