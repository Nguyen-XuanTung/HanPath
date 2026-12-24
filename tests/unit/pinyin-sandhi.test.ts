import { describe, expect, it } from "vitest";
import { alignHanziPinyin, normalizeYiBu, splitPinyin } from "@domain/pinyin/sandhi";

describe("pinyin syllable split", () => {
  it("splits common words and keeps erhua with its syllable", () => {
    expect(splitPinyin("Zhōngguórén")?.map((s) => s.text)).toEqual(["Zhōng", "guó", "rén"]);
    expect(splitPinyin("yìdiǎnr")?.map((s) => s.text)).toEqual(["yì", "diǎnr"]);
    expect(splitPinyin("Xīngqīyī")?.length).toBe(3);
    expect(alignHanziPinyin("一点儿", "yìdiǎnr")).not.toBeNull();
    expect(alignHanziPinyin("你好吗", "nǐ hǎo")).toBeNull();
  });
});

describe("一 and 不 tone change", () => {
  const cases: Array<[string, string, string]> = [
    ["喝了一杯热牛奶。", "hēle yī bēi rè niúnǎi.", "hēle yì bēi rè niúnǎi."],
    ["我想吃一个包子。", "Wǒ xiǎng chī yī gè bāozi.", "Wǒ xiǎng chī yí gè bāozi."],
    ["买一个", "mǎi yī ge", "mǎi yí ge"],
    ["一直很好", "yīzhí hěn hǎo", "yìzhí hěn hǎo"],
    ["这不是我的。", "Zhè bù shì wǒ de.", "Zhè bú shì wǒ de."],
    ["不好", "bú hǎo", "bù hǎo"],
    ["不会冷", "bù huì lěng", "bú huì lěng"],
    ["一样大", "yīyàng dà", "yíyàng dà"],
    ["我买两个，一个给妈妈。", "Wǒ mǎi liǎng ge, yī ge gěi māma.", "Wǒ mǎi liǎng ge, yí ge gěi māma."],
  ];
  it.each(cases)("%s", (zh, before, after) => expect(normalizeYiBu(zh, before)).toBe(after));

  it("does not change a tone across punctuation", () => {
    expect(normalizeYiBu("不，谢谢。", "Bù, xièxie.")).toBe("Bù, xièxie.");
    expect(normalizeYiBu("第一，去银行。", "Dì yī, qù yínháng.")).toBe("Dì yī, qù yínháng.");
  });

  it("keeps ordinals, dates, numbers and neutral readings", () => {
    expect(normalizeYiBu("第一天", "dì-yī tiān")).toBe("dì-yī tiān");
    expect(normalizeYiBu("今天是星期一。", "Jīntiān shì Xīngqīyī.")).toBe("Jīntiān shì Xīngqīyī.");
    expect(normalizeYiBu("十一个人", "shíyī gè rén")).toBe("shíyī gè rén");
    expect(normalizeYiBu("一月很冷", "yī yuè hěn lěng")).toBe("yī yuè hěn lěng");
    expect(normalizeYiBu("统一", "tǒngyī")).toBe("tǒngyī");
    expect(normalizeYiBu("对不起", "duìbuqǐ")).toBe("duìbuqǐ");
    expect(normalizeYiBu("看一看", "kàn yi kàn")).toBe("kàn yi kàn");
    expect(normalizeYiBu("看一看", "kàn yī kàn")).toBe("kàn yī kàn");
    expect(normalizeYiBu("一点儿", "yìdiǎnr")).toBe("yìdiǎnr");
    expect(normalizeYiBu("一点钟", "yī diǎn zhōng")).toBe("yī diǎn zhōng");
  });

  it("changes both 一 of a repeated numeral phrase", () => {
    expect(normalizeYiBu("一段一段地读", "yī duàn yī duàn de dú")).toBe("yí duàn yí duàn de dú");
    expect(normalizeYiBu("一个一个地进来", "yī ge yī ge de jìnlai")).toBe("yí ge yí ge de jìnlai");
    expect(normalizeYiBu("一口一口地吃", "yī kǒu yī kǒu de chī")).toBe("yì kǒu yì kǒu de chī");
  });

  it("returns the original text when it cannot align", () => {
    expect(normalizeYiBu("我8点不去", "Wǒ bā diǎn bù qù")).toBe("Wǒ bā diǎn bù qù");
    expect(normalizeYiBu("一不", "")).toBe("");
  });
});
