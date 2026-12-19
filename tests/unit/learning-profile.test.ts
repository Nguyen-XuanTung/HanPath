import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { makeLexicon } from "@domain/reader/model";
import { createInitialCard } from "@domain/fsrs/fsrsEngine";
import type { FSRSCardState } from "@domain/schemas";
import { buildLearningProfile, createCoverageAnalyzer, loadLearningProfile, type LearningEvidence } from "@domain/learningProfile";

const now = new Date("2026-01-03T12:00:00Z");
const empty = (): LearningEvidence => ({cards:[],savedVocabIds:[],errors:[],lessons:[],logs:[]});
function card(id: string, overrides: Partial<FSRSCardState> = {}): FSRSCardState {
  return {...createInitialCard({entityType:"vocab",entityId:id,dimension:"meaning_recall",hskLevel:1,nowIso:now.toISOString()}),
    state:"review",reps:2,stability:7,lastReviewAt:"2026-01-02T12:00:00Z",dueAt:"2026-01-09T12:00:00Z",...overrides};
}

describe("learned vocabulary evidence", () => {
  it("separates saved and encountered from confirmed meaning recall; a due grade needs review", () => {
    const overdue = card("v-4",{dueAt:now.toISOString()});
    const future = card("v-5",{lastReviewAt:"2026-02-01T00:00:00Z"});
    const seed = card("v-6",{state:"new",reps:0,lastReviewAt:null});
    const p = buildLearningProfile({...empty(),cards:[card("v-1"),card("v-2",{dimension:"tone_accuracy"}),overdue,future,seed],
      encounteredVocabIds:["v-3"],savedVocabIds:["v-8","grammar:3"]},now);
    expect(Object.fromEntries(p.vocabulary)).toEqual({"v-1":"known","v-2":"learning","v-3":"met","v-4":"learning","v-8":"saved"});
    expect(p.dueCardKeys).toEqual([overdue.key]);
  });

  it("counts actual occurrences while leaving ambiguous spellings and unmapped characters unconfirmed", () => {
    const lexicon=makeLexicon([["v-1","学校","學校","xuéxiào","school",1],["v-9","行","行","xíng","go",2],["v-10","行","行","háng","row",3]]);
    const p=buildLearningProfile({...empty(),cards:[card("v-1"),card("v-9"),card("v-10")]},now);
    const analyze=createCoverageAnalyzer(lexicon);
    expect(analyze(["学校，學校。行龘！12"],p)).toEqual({totalOccurrences:4,knownOccurrences:2,knownPercent:50,unfamiliarForms:["行","龘"],ambiguousOccurrences:1,unmappedOccurrences:1});
    expect(analyze(["123?!"],p).knownPercent).toBeNull();
    expect(analyze(["学校"],buildLearningProfile(empty(),now)).knownPercent).toBe(0);
  });

  it("reads only the given synthetic profile and bounds the week across year end", async () => {
    const database=new HanPathDatabase("learning-profile-test-"+crypto.randomUUID());
    try {
      await database.fsrsCards.put(card("v-1"));
      await database.bookmarks.put({id:"vocab:v-2",entityType:"vocab",entityId:"v-2",label:"saved",collection:"test",createdAt:now.toISOString()});
      await database.studyLogs.bulkAdd(["2025-12-27","2025-12-28","2026-01-03","2026-01-04"].map(dateKey=>({dateKey,module:"review",minutes:3,itemsReviewed:2,correctCount:1})));
      const p=await loadLearningProfile(database,now);
      expect([...p.vocabulary.entries()].sort()).toEqual([["v-1","known"],["v-2","saved"]]);
      expect(p.weeklyActivity).toEqual({days:2,minutes:6,itemsReviewed:4});
      expect(await database.studyLogs.count()).toBe(4);
      expect(await database.preferences.count()).toBe(0);
    } finally {await database.delete();}
  });
});
