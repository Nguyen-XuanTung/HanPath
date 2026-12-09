import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { saveReadingEncounter, type ReadingEncounter } from "@domain/reader/save";
import { readerCardContent } from "@domain/reader/readerReviewCard";
import { scheduleFSRSReview } from "@domain/fsrs/fsrsEngine";
import { studioChapters } from "@domain/cinema/studio";

const chapter = studioChapters[0]!;
const cue = chapter.cues[0]!;
const input: ReadingEncounter = {sourceId:"cinema:"+chapter.id+":"+cue.id,sourceTitle:chapter.titleVi,
  passage:cue,text:cue.zh,meaning:cue.vi,reviewEvidence:"passage",level:1,includeListening:false};

it("grades a genuine studio subtitle and preserves its history across duplicate saves", async () => {
  const database = new HanPathDatabase("reader-review-"+crypto.randomUUID());
  try {
    await saveReadingEncounter(input,database);
    const [card] = await database.fsrsCards.toArray();
    expect(readerCardContent(card!.entityId)).toEqual({zh:cue.zh,vi:cue.vi});
    const graded = scheduleFSRSReview(card!,3);
    await database.fsrsCards.put(graded);
    await saveReadingEncounter(input,database);
    expect(await database.fsrsCards.toArray()).toEqual([graded]);
  } finally { database.close(); }
});

it("does not turn imported subtitles, pasted excerpts or unverified answers into review cards", async () => {
  const database = new HanPathDatabase("reader-review-"+crypto.randomUUID());
  try {
    for (const delta of [{sourceId:"cinema:fox-journey-1-4:line-1"},{sourceId:"paste:abc"},
      {meaning:"not the translation"},{reviewEvidence:undefined}] as Partial<ReadingEncounter>[]) {
      await saveReadingEncounter({...input,...delta},database);
    }
    expect(await database.fsrsCards.count()).toBe(0);
    expect(await database.notes.count()).toBeGreaterThan(0);
  } finally { database.close(); }
});
