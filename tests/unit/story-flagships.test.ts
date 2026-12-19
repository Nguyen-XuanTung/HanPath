import { describe,expect,it } from "vitest";
import { StoryItemSchema } from "@domain/schemas";
import { addOriginalSeries, bowlBible, bowlChapters, estimatedStoryMinutes, flagshipIds, marketPaths } from "@infra/data/storyFlagships";
import type { StoryCatalogue } from "@infra/data/storyV3";
import { readFileSync } from "node:fs";
const legacy:StoryCatalogue=JSON.parse(readFileSync("public/data/stories-v3/catalogue-v1.json","utf8"));
describe("adaptive story bookshelf",()=>{
  it("extends rather than rewrites existing books, IDs and chapter positions",()=>{
    const all=addOriginalSeries(legacy);
    expect(legacy.entries).toHaveLength(900);
    expect(all.entries.slice(0,900)).toEqual(legacy.entries);
    expect(addOriginalSeries(all)).toBe(all);
    expect(new Set(all.entries.map(s=>s.id)).size).toBe(910);
    expect(flagshipIds.map(id=>all.seriesBibles.find(b=>b.seriesId===id)?.primaryHskLevel)).toEqual([1,2,3,4,5,6]);
    expect(bowlBible.chapterIds).toEqual(bowlChapters.map(c=>c.id));
  });
  it("has complete annotated original and assisted editions with authored clue phrases",()=>{
    const seen=new Set<string>();
    for(const c of bowlChapters){
      expect(StoryItemSchema.parse(c).hskLevel).toBe(1);
      expect(c.sentences).toHaveLength(5);
      expect(c.gradedEditions?.[0]?.sentences).toHaveLength(2);
      for(const s of c.sentences){expect(seen.has(s.zh)).toBe(false);seen.add(s.zh);}
      expect(c.keyChunks).toHaveLength(2);
      expect(c.sentences.some(s=>c.keyChunks.some(k=>s.zh.includes(k.zh)))).toBe(true);
    }
    expect(marketPaths[0]?.passages[0]?.zh).not.toEqual(marketPaths[1]?.passages[0]?.zh);
    expect(estimatedStoryMinutes(["你".repeat(61)])).toBe(2);
  });
});
