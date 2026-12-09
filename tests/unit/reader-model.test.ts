import { describe, expect, it } from "vitest";
import { lookupReaderText, makeLexicon, makeReaderSegmenter, selectRange } from "@domain/reader/model";

const lexicon = makeLexicon([
  ["v-1","我",null,"wǒ","tôi",1],["v-2","今天",null,"jīntiān","hôm nay",1],
  ["v-3","想",null,"xiǎng","muốn",1],["v-4","去",null,"qù","đi",1],
  ["v-5","图书馆","圖書館","túshūguǎn","thư viện",2],["v-6","看书",null,"kànshū","đọc sách",1],
  ["v-7","行",null,"xíng","được",2],["v-8","行",null,"háng","hàng",4]
]);
const sentence = {id:"s1",zh:"我今天想去图书馆看书。",vi:"Hôm nay tôi muốn tới thư viện đọc sách."};
describe("interactive reading",()=>{
  it("preserves text and dictionary boundaries for simplified and traditional forms",()=>{
    const seg=makeReaderSegmenter(lexicon,[]);
    const tokens=seg.segmentSentence(sentence.zh);
    expect(tokens).toEqual(["我","今天","想","去","图书馆","看书","。"]);
    expect(tokens.join("")).toBe(sentence.zh);
    expect(seg.segmentSentence("去圖書館")).toEqual(["去","圖書館"]);
    expect(lexicon.get("圖書館")?.[0]?.id).toBe("v-5");
  });
  it("allows selecting a phrase from either direction without invented meanings",()=>{
    const tokens=["去","图书馆","看书"];
    expect(selectRange(tokens,2,1)).toBe("图书馆看书");
    expect(selectRange(tokens,-1,1)).toBe("");
    expect(lookupReaderText("图书馆看书",sentence,[],lexicon)).toEqual({context:undefined,senses:[]});
  });
  it("preserves multiple readings and distinguishes authored gloss from dictionary",()=>{
    expect(lookupReaderText("行",sentence,[],lexicon).senses.map(v=>v.pinyin)).toEqual(["xíng","háng"]);
    expect(lookupReaderText(sentence.zh,sentence,[],lexicon).context?.vi).toBe(sentence.vi);
    const glossary=[{zh:"对……感兴趣",vi:"quan tâm đến điều gì"}];
    expect(lookupReaderText("对……感兴趣",sentence,glossary,lexicon).context?.vi).toBe(glossary[0]?.vi);
  });
});
