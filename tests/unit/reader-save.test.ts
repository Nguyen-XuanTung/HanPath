import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { saveReadingEncounter, type ReadingEncounter } from "@domain/reader/save";
import { readerStudyState } from "@domain/reader/studyState";
describe("reader notebook",()=>{
  it("keeps an existing FSRS history, deduplicates the sense and retains distinct sources",async()=>{
    const database=new HanPathDatabase("reader-test-"+crypto.randomUUID());
    const input:ReadingEncounter={sourceId:"story:test",sourceTitle:"Đọc truyện",passage:{id:"a",zh:"我去图书馆。"},text:"图书馆",meaning:"thư viện",level:2,includeListening:true,sense:{id:"v-test",zh:"图书馆",pinyin:"túshūguǎn",vi:"thư viện",level:2}};
    await saveReadingEncounter(input,database);
    const key="vocab:v-test:meaning_recall";
    await database.fsrsCards.update(key,{reps:7,state:"review",dueAt:"2099-01-01T00:00:00.000Z"});
    await database.personalVocab.update("vocab:v-test",{customMnemonic:"Mẹo riêng"});
    await saveReadingEncounter(input,database);
    await saveReadingEncounter({...input,sourceId:"film:test",sourceTitle:"Xem phim"},database);
    expect(await database.bookmarks.count()).toBe(1);
    expect(await database.notes.count()).toBe(2);
    const row=await database.personalVocab.get("vocab:v-test");
    expect(row?.ownSentences).toHaveLength(2);
    expect(row?.customMnemonic).toBe("Mẹo riêng");
    expect((await database.fsrsCards.get(key))?.reps).toBe(7);
    database.close();
  });
  it("a word saved from the reader gets one meaning card, as a lesson gives it",async()=>{
    const database=new HanPathDatabase("reader-test-"+crypto.randomUUID());
    await saveReadingEncounter({sourceId:"story:test",sourceTitle:"Đọc truyện",passage:{id:"a",zh:"我去图书馆。"},text:"图书馆",meaning:"thư viện",level:2,includeListening:true,sense:{id:"v-test",zh:"图书馆",pinyin:"túshūguǎn",vi:"thư viện",level:2}},database);
    expect((await database.fsrsCards.toArray()).filter(c=>c.entityType==="vocab").map(c=>c.key)).toEqual(["vocab:v-test:meaning_recall"]);
    database.close();
  });
  it("does not count a saved unreviewed word as mastered",()=>{
    expect(readerStudyState(true,{reps:0,state:"new",dueAt:"2000-01-01"},Date.now())).toBe("saved");
    expect(readerStudyState(false,undefined,Date.now())).toBe("unseen");
    expect(readerStudyState(true,{reps:3,state:"review",dueAt:"2000-01-01"},Date.now())).toBe("due");
  });
});
