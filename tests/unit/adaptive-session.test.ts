import { describe, expect, it } from "vitest";
import { buildLearningProfile } from "@domain/learningProfile";
import { adjustMinutes, makePlan } from "@domain/adaptiveLearning/plan";
import type { ErrorEntry } from "@domain/schemas";
const when=new Date("2026-12-01T00:00:00Z");
const issue:ErrorEntry={id:"err/1",category:"measure_word",module:"writing",hskLevel:2,originalInput:"一个书",correctedAnswer:"一本书",explanationVi:"Dùng 本 với sách.",relatedKnowledgeId:"v-77",relatedKnowledgeLabel:"本",occurrences:3,detectedAt:when.toISOString(),nextReviewAt:when.toISOString(),status:"open"};
const fresh=buildLearningProfile({cards:[],savedVocabIds:[],errors:[],lessons:[],logs:[]},when);
describe("editable offline session",()=>{
  it("does not invent overdue reviews or errors for a new learner",()=>{
    const rows=makePlan(fresh,15,"read",2);
    expect(rows.map(x=>x.kind)).toEqual(["lesson","explore"]);
    expect(rows.map(x=>x.to)).toEqual(["/hsk/2","/stories"]);
    expect(rows.reduce((sum,x)=>sum+x.minutes,0)).toBe(15);
  });
  it("prioritizes an observed recurrent mistake and preserves the selected practice in short sessions",()=>{
    const p=buildLearningProfile({cards:[],savedVocabIds:[],errors:[issue],lessons:[],logs:[]},when);
    const result=makePlan({...p,dueCardKeys:["v-1"]},5,"talk",2);
    expect(result.map(x=>x.to)).toEqual(["/errors?entry=err%2F1","/immersion"]);
    expect(result[0]?.reason).toContain("3 lần");
    const long=makePlan({...p,dueCardKeys:["v-1"]},30,"read",2,"/stories/ser-07-ch1");
    expect(long.map(x=>x.kind)).toEqual(["repair","review","lesson","explore"]);
    expect(long.at(-1)?.to).toBe("/stories/ser-07-ch1");
  });
  it("respects time edits while retaining a minute for each activity",()=>{
    const initial=[8,7,5,10];
    let next=initial;
    for(let n=0;n<40;n++) next=adjustMinutes(next,0,1);
    expect(next).toEqual([27,1,1,1]);
    expect(adjustMinutes(next,1,-1)).toEqual(next);
    expect(initial).toEqual([8,7,5,10]);
    expect(adjustMinutes(next,0,-1)).toEqual([26,2,1,1]);
  });
});