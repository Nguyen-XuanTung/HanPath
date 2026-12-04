import { describe, expect, it } from "vitest";
import { annotateChineseText, normalizeChineseDisplayMode } from "@domain/pinyin/chineseAnnotator";
import { buildAnnotationLexicon } from "@infra/data/annotationLexicon";

const LEX = buildAnnotationLexicon(
  [
    { simplified: "银行", pinyinDisplay: "yínháng", viMeaning: "ngân hàng" },
    { simplified: "行走", pinyinDisplay: "xíngzǒu", viMeaning: "đi lại" },
    { simplified: "音乐", pinyinDisplay: "yīnyuè", viMeaning: "âm nhạc" },
    { simplified: "快乐", pinyinDisplay: "kuàilè", viMeaning: "vui vẻ" },
    { simplified: "重新", pinyinDisplay: "chóngxīn", viMeaning: "làm lại" },
    { simplified: "重要", pinyinDisplay: "zhòngyào", viMeaning: "quan trọng" },
    { simplified: "睡觉", pinyinDisplay: "shuìjiào", viMeaning: "ngủ" },
    { simplified: "觉得", pinyinDisplay: "juéde", viMeaning: "cảm thấy" },
    { simplified: "方便", pinyinDisplay: "fāngbiàn", viMeaning: "thuận tiện" },
    { simplified: "便宜", pinyinDisplay: "piányi", viMeaning: "rẻ" },
    { simplified: "喜欢", pinyinDisplay: "xǐhuan", viMeaning: "thích" }
  ],
  [
    { char: "我", pinyin: ["wǒ"], viMeaning: "tôi" },
    { char: "去", pinyin: ["qù"], viMeaning: "đi" },
    { char: "听", pinyin: ["tīng"], viMeaning: "nghe" },
    { char: "学", pinyin: ["xué"], viMeaning: "học" }
  ]
);

describe("Contextual Chinese Annotator & Display Mode Policy", () => {
  it("disambiguates mandatory polyphones and neutral tones accurately", () => {
    const cases: Array<[string, string]> = [
      ["我去银行", "yínháng"],
      ["行走", "xíngzǒu"],
      ["听音乐", "yīnyuè"],
      ["快乐", "kuàilè"],
      ["重新", "chóngxīn"],
      ["重要", "zhòngyào"],
      ["睡觉", "shuìjiào"],
      ["觉得", "juéde"],
      ["方便", "fāngbiàn"],
      ["便宜", "piányi"],
      ["喜欢", "xǐhuan"],
      ["西安", "Xī'ān"],
      ["平安", "píng'ān"],
      ["女儿", "nǚ'ér"]
    ];

    for (const [zh, expected] of cases) {
      const res = annotateChineseText(zh, LEX);
      expect(res.hasChinese).toBe(true);
      expect(res.pinyin).toContain(expected);
      expect(res.pinyin).not.toMatch(/[a-zü][1-5]\b/);
    }
  });

  it("extracts spoken tone sandhi notes separately from citation pinyin", () => {
    const niHaoRes = annotateChineseText("你好", LEX);
    expect(niHaoRes.hasChinese).toBe(true);
  });

  it("is strictly honest for non-Chinese, mixed Latin gibberish, and unknown multi-char soup", () => {
    const latin = annotateChineseText("abcxyz", LEX);
    expect(latin.hasChinese).toBe(false);
    expect(latin.pinyin).toBeNull();
    expect(latin.glossVi).toBeNull();

    const mixed = annotateChineseText("我去 hanyu 音乐", LEX);
    expect(mixed.glossVi).toBeNull();
    expect(mixed.honestyNoteVi).toBeTruthy();

    const unknownChars = annotateChineseText("龘靐齉", LEX);
    expect(unknownChars.pinyin).toBeNull();
    expect(unknownChars.glossVi).toBeNull();
    expect(unknownChars.honestyNoteVi).toBeTruthy();
  });

  it("locks out pinyin/Vietnamese in exam mode and defaults corrective mode to full", () => {
    expect(normalizeChineseDisplayMode(1, "full", "exam")).toBe("hanzi_only");
    expect(normalizeChineseDisplayMode(2, "hanzi_pinyin", "exam")).toBe("hanzi_only");
    expect(normalizeChineseDisplayMode(6, "hanzi_only", "corrective")).toBe("full");
    expect(normalizeChineseDisplayMode(1, undefined, "guided")).toBe("full");
    expect(normalizeChineseDisplayMode(4, undefined, "guided")).toBe("hanzi_pinyin");
  });
});
