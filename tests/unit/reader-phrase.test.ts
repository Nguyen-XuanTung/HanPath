import { describe, expect, it } from "vitest";
import { lookupReaderText, makeReaderSegmenter, selectRange } from "../../src/domain/reader/model";
const lookup = (text: string) => lookupReaderText(text,{id:"p",zh:"我对中国文化很感兴趣。"},[],new Map());
describe("Reader phrase lookup", () => {
  it.each([
    ["中国文化","văn hóa Trung Quốc"],["对中国文化很感兴趣","rất hứng thú với văn hóa Trung Quốc"],
    ["对汉语不太感兴趣。","không mấy hứng thú với tiếng Trung"],["对音乐感兴趣","hứng thú với âm nhạc"],
  ])("%s", (text,vi)=>expect(lookup(text).phrase?.vi).toBe(vi));
  it.each(["对感兴趣","对中国文化，感兴趣","我对中国文化感兴趣","对历史很不感兴趣","对陌生词感兴趣","对中国文化感兴趣吗"])("does not invent a gloss for %s", text=>expect(lookup(text).phrase).toBeUndefined());
});

describe("curated reading expressions", () => {
  it.each([
    ["星期一","thứ Hai"],["星期二","thứ Ba"],["星期三","thứ Tư"],["星期四","thứ Năm"],
    ["星期五","thứ Sáu"],["星期六","thứ Bảy"],["星期日","Chủ nhật"],["星期天","Chủ nhật"],
  ])("explains the full day %s without assigning a vocabulary ID", (zh,vi) => {
    expect(lookup(zh)).toMatchObject({phrase:{vi,label:"Ngày trong tuần"},senses:[]});
  });
  it("joins actual tapped tokens and recognizes the idiom in either direction", () => {
    const segmenter=makeReaderSegmenter(new Map(), []);
    for(const [zh,label] of [["入乡随俗","Thành ngữ"],["星期六","Ngày trong tuần"]]) {
      const tokens=segmenter.segmentSentence(zh!);
      for(const [a,b] of [[0,tokens.length-1],[tokens.length-1,0]]) {
        expect(lookup(selectRange(tokens,a!,b!)).phrase?.label).toBe(label);
      }
    }
    expect(lookup("入鄉隨俗。").phrase?.pinyin).toBe("rù xiāng suí sú");
    expect(lookup("星期八").phrase).toBeUndefined();
    expect(lookup("入乡随猫").phrase).toBeUndefined();
  });
});
