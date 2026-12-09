import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { HanPathDatabase, type LessonProgressRecord } from "@db/hanpathDb";
import { exportBackup, importBackup } from "@db/backup";
import type { FSRSCardState } from "@domain/schemas";
import type { CurriculumV3LegacyMap } from "@infra/data/curriculumV3";
import { getCurriculumV3Targets, getCurriculumV3ItemEvidence, projectCurriculumV3History } from "@domain/sync/curriculumV3Migration";

const target = (lessonId: string) => ({ lessonId, vocabIds: ["v-1","v-2"], hanziIds: ["人"], grammarIds: ["g-1"] });
const mapping: CurriculumV3LegacyMap = {
  version: 3,
  entries: {
    "l-1-01": { level: 1, targets: [target("hp3-h1-01"), target("hp3-h1-02")] },
    "c-1-rev-01": { level: 1, targets: [target("hp3-h1-02")] }
  }
};
const when = "2026-01-02T03:04:05Z";
const row = (lessonId: string): LessonProgressRecord => ({
  lessonId, hskLevel: 1, currentStep: 8, completedSteps: [1,2], completedAt: when,
  lastStudiedAt: when, score: 100
});
const items = { newVocabIds: ["v-1","v-2"], hanziIds: ["人","马"], grammarIds: ["g-1"] };
const card = (id:string,reps:number): FSRSCardState => ({
  key: "vocab:"+id+":meaning_recall", entityType:"vocab", entityId:id, dimension:"meaning_recall",
  hskLevel:1, stability:6,difficulty:3,elapsedDays:3,scheduledDays:5,reps,lapses:0,
  state:"review",dueAt:when,lastReviewAt:when
});
let serial = 0;
const fixture = () => new HanPathDatabase("hanpath-test-v3-"+Date.now()+"-"+(++serial));

describe("curriculum v3 read-only migration", () => {
  it("keeps all split targets for old links, including review links, without fetching for new or unknown namespaces",async()=>{
    const load=vi.fn(async()=>mapping);
    expect(await getCurriculumV3Targets("hp3-h1-01",load)).toEqual([]);
    expect(await getCurriculumV3Targets("other",load)).toEqual([]);
    expect(load).not.toHaveBeenCalled();
    expect(await getCurriculumV3Targets("l-1-01",load)).toEqual(["hp3-h1-01","hp3-h1-02"]);
    expect(await getCurriculumV3Targets("c-1-rev-01",load)).toEqual(["hp3-h1-02"]);
    expect(await getCurriculumV3Targets("c-1-99",load)).toEqual([]);
  });
  it("can retry an unavailable crosswalk without writing a success marker",async()=>{
    const load=vi.fn<()=>Promise<CurriculumV3LegacyMap>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(mapping);
    await expect(getCurriculumV3Targets("l-1-01",load)).rejects.toThrow("offline");
    expect(await getCurriculumV3Targets("l-1-01",load)).toHaveLength(2);
  });
  it("restores a version-one backup and repeatedly projects stable history without changing any backed-up records",async()=>{
    const db=fixture(), restored=fixture();
    try {
      await db.lessonProgress.bulkPut([row("l-1-01"),row("c-1-rev-01"),{...row("hp3-h1-02"),completedAt:null,currentStep:2,completedSteps:[],sectionPositions:{vocabWord:3},completedSections:["real-session-id"]}]);
      await db.fsrsCards.bulkPut([card("v-1",2),card("v-2",0)]);
      await db.studyLogs.add({dateKey:"2026-01-02",minutes:15,module:"review",itemsReviewed:2,correctCount:1});
      await db.notes.add({id:"note-1",entityType:"general",entityId:"note",title:"My note",content:"My mnemonic",tags:[],updatedAt:when});
      await db.hanziPractice.bulkAdd([
        {char:"人",mode:"trace",mistakes:0,strokeCount:2,completed:true,practicedAt:when},
        {char:"马",mode:"animation",mistakes:0,strokeCount:3,completed:true,practicedAt:when}
      ]);
      await db.grammarProgress.put({grammarId:"g-1",hskLevel:1,status:"practiced",saved:true,competencies:{recognized:true,understoodMeaning:true,choseUsageCorrectly:false,builtOwnSentence:false,distinguishedSimilar:false,usedInDialogue:false},practiceAttempts:2,practiceCorrect:1,lastVisitedAt:when,updatedAt:when});
      const before=await exportBackup(db);
      expect(before.schemaVersion).toBe(1);
      await importBackup(before,restored);
      const expectedHistory={version:3,sources:[{sourceLessonId:"c-1-rev-01",targetLessonIds:["hp3-h1-02"]},{sourceLessonId:"l-1-01",targetLessonIds:["hp3-h1-01","hp3-h1-02"]}]};
      for(const d of [db,restored,restored]){
        expect(projectCurriculumV3History(await d.lessonProgress.toArray(),mapping)).toEqual(expectedHistory);
        expect(await getCurriculumV3ItemEvidence(d,items)).toEqual({reviewedVocabIds:["v-1"],practicedHanziIds:["人"],practicedGrammarIds:["g-1"]});
        expect(await d.lessonProgress.get("hp3-h1-01")).toBeUndefined();
        expect((await d.lessonProgress.get("hp3-h1-02"))?.sectionPositions).toEqual({vocabWord:3});
        expect((await exportBackup(d)).data).toEqual(before.data);
      }
    } finally {db.close();restored.close();}
  });
  it("never treats a completed historical lesson as evidence for all its vocabulary, Hanzi, grammar or sections",async()=>{
    const db=fixture();
    try{
      await db.lessonProgress.add(row("l-1-01"));
      expect(await getCurriculumV3ItemEvidence(db,items)).toEqual({reviewedVocabIds:[],practicedHanziIds:[],practicedGrammarIds:[]});
      expect(await db.lessonProgress.count()).toBe(1);
    }finally{db.close();}
  });
});
