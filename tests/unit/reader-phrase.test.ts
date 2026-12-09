import { describe, expect, it } from "vitest";
import { lookupReaderText } from "../../src/domain/reader/model";
const lookup = (text: string) => lookupReaderText(text,{id:"p",zh:"我对中国文化很感兴趣。"},[],new Map());
describe("Reader phrase lookup", () => {
  it.each([
    ["中国文化","văn hóa Trung Quốc"],["对中国文化很感兴趣","rất hứng thú với văn hóa Trung Quốc"],
    ["对汉语不太感兴趣。","không mấy hứng thú với tiếng Trung"],["对音乐感兴趣","hứng thú với âm nhạc"],
  ])("%s", (text,vi)=>expect(lookup(text).phrase?.vi).toBe(vi));
  it.each(["对感兴趣","对中国文化，感兴趣","我对中国文化感兴趣","对历史很不感兴趣","对陌生词感兴趣","对中国文化感兴趣吗"])("does not invent a gloss for %s", text=>expect(lookup(text).phrase).toBeUndefined());
});
