import { describe, expect, it } from "vitest";
import {
  computeMandarinToneSandhi,
  markedSyllableToNumbered,
  normalizePinyinQuery,
  numberedSyllableToMarked,
  stripToneMarks
} from "@domain/pinyin/pinyinEngine";
import { ChineseSegmenter } from "@domain/segmentation/segmenter";

describe("Pinyin engine and tone sandhi", () => {
  it("converts between numbered and tone-marked pinyin accurately including ü", () => {
    expect(numberedSyllableToMarked("ni3")).toBe("nǐ");
    expect(numberedSyllableToMarked("hao3")).toBe("hǎo");
    expect(numberedSyllableToMarked("lv4")).toBe("lǜ");
    expect(numberedSyllableToMarked("guo2")).toBe("guó");
    expect(markedSyllableToNumbered("nǐ")).toBe("ni3");
    expect(markedSyllableToNumbered("lǜ")).toBe("lü4");
    expect(stripToneMarks("nǐ hǎo")).toBe("ni hao");
    expect(normalizePinyinQuery("Nǐ Hǎo")).toBe("nihao");
  });

  it("applies tone sandhi rules for 一, 不 and 3+3", () => {
    const s1 = computeMandarinToneSandhi("你好", ["ni3", "hao3"]);
    expect(s1.surfacePinyin).toBe("ní hǎo");
    expect(s1.appliedRulesVi.length).toBeGreaterThan(0);

    const s2 = computeMandarinToneSandhi("不去", ["bu4", "qu4"]);
    expect(s2.surfacePinyin).toBe("bú qù");

    const s3 = computeMandarinToneSandhi("一个", ["yi1", "ge4"]);
    expect(s3.surfacePinyin).toBe("yí gè");

    const s4 = computeMandarinToneSandhi("一天", ["yi1", "tian1"]);
    expect(s4.surfacePinyin).toBe("yì tiān");
  });
});

describe("Chinese word segmenter", () => {
  it("groups multi-character words instead of splitting char by char", () => {
    const seg = new ChineseSegmenter(["我", "喜欢", "学习", "汉语", "北京", "大学", "图书馆"]);
    expect(seg.segmentSentence("我喜欢学习汉语。")).toEqual([
      "我",
      "喜欢",
      "学习",
      "汉语",
      "。"
    ]);
    expect(seg.segmentSentence("北京大学图书馆")).toEqual(["北京", "大学", "图书馆"]);
  });

  it("honors learner custom segmentation overrides when matching original text", () => {
    const seg = new ChineseSegmenter(["马上", "上车"]);
    expect(seg.segmentSentence("马上上车", ["马", "上", "上车"])).toEqual(["马", "上", "上车"]);
  });
});
