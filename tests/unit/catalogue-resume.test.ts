import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { saveReadingEncounter, readerResumeTarget, readResume, writeResume } from "@domain/reader/save";
import { toggleKnowledgeRead } from "../../src/ui/pages/KnowledgeWorldPage";
import { parseTranscript } from "@domain/cinema/transcript";

describe("catalogue resume",()=>{
  it("keeps history and existing flags while serializing position only",async()=>{
    const database=new HanPathDatabase("synthetic-resume-"+crypto.randomUUID());
    try {
      const target=readerResumeTarget("story:synthetic:hsk1_2",2)!;
      await writeResume(target,2,database);
      await database.contentStates.update("story:synthetic",{bookmarked:true,consumptionStatus:"read"});
      await writeResume(target,3,database);
      expect(await readResume(target,database)).toBe(3);
      expect(await readResume({...target,band:"default"},database)).toBeUndefined();
      expect(await database.contentStates.get("story:synthetic")).toMatchObject({consumptionStatus:"read",bookmarked:true});
      const article={id:"synthetic-world",collection:"world" as const,hskLevel:2 as const,domainTag:"science"};
      const targetWorld=readerResumeTarget("world:synthetic-world",2)!;
      await writeResume(targetWorld,7,database);
      await database.contentStates.update("world:synthetic-world",{practiceStatus:"practiced"});
      const toggled=await toggleKnowledgeRead(article,database);
      expect(toggled).toMatchObject({lastPosition:{sentenceIndex:7},practiceStatus:"practiced",consumptionStatus:"read"});
      const encounter={sourceId:"cinema:peppa-muddy-puddles:cue-1",sourceTitle:"Synthetic dialogue",passage:{id:"cue-1",zh:"x"},text:"x",level:2 as const,includeListening:false,cinemaPosition:{episodeId:"peppa-muddy-puddles",seconds:12.5}};
      await saveReadingEncounter(encounter,database);
      expect((await database.notes.toArray())[0]?.tags).toContain("/cinema?episode=peppa-muddy-puddles&t=12.5");
      const film={kind:"video" as const,id:"synthetic-film",level:2 as const};
      await writeResume(film,42.5,database);
      await writeResume(film,-2,database);
      expect(await readResume(film,database)).toBe(42.5);
    } finally {database.close();}
  });
  it("does not catalogue private input or imported cue ids",()=>{
    expect(readerResumeTarget("local:private",2)).toBeNull();
    expect(readerResumeTarget("cinema:local:cue-1",2)).toBeNull();
    expect(readerResumeTarget("culture_discovery:synthetic",2)?.kind).toBe("culture");
  });
  it("retains only declared cue metadata and rejects objects as labels",()=>{
    const seg={zh:"x",provenance:"synthetic attribution",license:"unverified claim"};
    expect(parseTranscript(JSON.stringify([seg]),"json")[0]).toMatchObject(seg);
    expect(parseTranscript(JSON.stringify({segments:[{zh:"x"}],license:"file label"}),"json")[0]?.license).toBe("file label");
    expect(()=>parseTranscript(JSON.stringify([{...seg,license:{}}]),"json")).toThrow();
  });
});
