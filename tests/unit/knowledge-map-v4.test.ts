import {describe,it,expect} from "vitest";
import {readNeighborhood,edgesFor,drills,uniqueSenses} from "@domain/knowledgeMap/model";
import {loadReaderLexicon} from "@domain/reader/model";
describe("sourced neighborhoods",()=>{
it("does not call every word containing 学 a verified shared-morpheme-family record",async()=>{const words=uniqueSenses(await loadReaderLexicon()); const e=edgesFor("c:学","学",await readNeighborhood("c:学"),words);
for(const s of ["学习","学生","学校","大学","文学","科学"])expect(e.some(x=>x[0]==="contains"&&x[1]===s)).toBe(true);
expect(e.some(x=>x[0]==="family"&&x[1]==="科学"&&x[3]==="wf-morph-5b66")).toBe(true);
expect(e.some(x=>x[0]==="family"&&x[1]==="学生")).toBe(false);});
it("separates phonetic families from visual/semantic evidence",async()=>{const q=await readNeighborhood("c:青");for(const c of ["清","晴","情","请","睛"]){expect(q.e.some(e=>e[0]==="soundFamily"&&e[1]===c&&e[3]==="cf-phon-9752")).toBe(true);const x=await readNeighborhood("c:"+c);expect(x.e.some(e=>e[0]==="sound"&&e[1]==="青")).toBe(true);}expect((await readNeighborhood("c:清")).e.some(e=>e[0]==="sound"&&e[1]==="氵")).toBe(false);});
it("has stable word ids and does not fabricate missing evidence",async()=>{expect((await readNeighborhood("w:v-249")).e.some(e=>e[0]==="letters"&&e[4]==="c:学")).toBe(true);expect((await readNeighborhood("c:龘龘")).e).toEqual([]);for(const d of drills)expect(d.choices[d.answer]).toBeTruthy();});
});