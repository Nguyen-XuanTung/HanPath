const TONE_MARKS: Record<string, [string, string, string, string]> = {
  a: ["ā", "á", "ǎ", "à"],
  e: ["ē", "é", "ě", "è"],
  i: ["ī", "í", "ǐ", "ì"],
  o: ["ō", "ó", "ǒ", "ò"],
  u: ["ū", "ú", "ǔ", "ù"],
  ü: ["ǖ", "ǘ", "ǚ", "ǜ"]
};

const DIACRITIC_TO_BASE: Record<string, { base: string; tone: number }> = {
  ā: { base: "a", tone: 1 },
  á: { base: "a", tone: 2 },
  ǎ: { base: "a", tone: 3 },
  à: { base: "a", tone: 4 },
  ē: { base: "e", tone: 1 },
  é: { base: "e", tone: 2 },
  ě: { base: "e", tone: 3 },
  è: { base: "e", tone: 4 },
  ī: { base: "i", tone: 1 },
  í: { base: "i", tone: 2 },
  ǐ: { base: "i", tone: 3 },
  ì: { base: "i", tone: 4 },
  ō: { base: "o", tone: 1 },
  ó: { base: "o", tone: 2 },
  ǒ: { base: "o", tone: 3 },
  ò: { base: "o", tone: 4 },
  ū: { base: "u", tone: 1 },
  ú: { base: "u", tone: 2 },
  ǔ: { base: "u", tone: 3 },
  ù: { base: "u", tone: 4 },
  ǖ: { base: "ü", tone: 1 },
  ǘ: { base: "ü", tone: 2 },
  ǚ: { base: "ü", tone: 3 },
  ǜ: { base: "ü", tone: 4 }
};

export function stripToneMarks(pinyin: string): string {
  let out = "";
  for (const ch of pinyin) {
    const info = DIACRITIC_TO_BASE[ch.toLowerCase()];
    if (info) {
      out += info.base;
    } else {
      out += ch;
    }
  }
  return out;
}

export function extractToneFromSyllable(syllable: string): number {
  const clean = syllable.trim().toLowerCase();
  const numMatch = clean.match(/([1-5])$/);
  if (numMatch?.[1]) {
    return Number(numMatch[1]);
  }
  for (const ch of clean) {
    const info = DIACRITIC_TO_BASE[ch];
    if (info) return info.tone;
  }
  return 5;
}

export function markedSyllableToNumbered(syllable: string): string {
  const tone = extractToneFromSyllable(syllable);
  const plain = stripToneMarks(syllable.trim()).replace(/[1-5]$/, "");
  return `${plain}${tone === 5 ? "5" : String(tone)}`;
}

export function numberedSyllableToMarked(input: string): string {
  const raw = input.trim().toLowerCase().replace(/v/g, "ü").replace(/u:/g, "ü");
  const match = raw.match(/^([a-zü]+)([1-5])?$/);
  if (!match) return input;
  const base = match[1] ?? "";
  const tone = match[2] ? Number(match[2]) : 5;
  if (tone < 1 || tone > 4) return base;

  // Quy tắc đặt dấu thanh Pinyin chuẩn: a/e -> ou (lấy o) -> nguyên âm cuối cùng
  let targetIdx = -1;
  if (base.includes("a")) targetIdx = base.indexOf("a");
  else if (base.includes("e")) targetIdx = base.indexOf("e");
  else if (base.includes("ou")) targetIdx = base.indexOf("o");
  else {
    for (let i = base.length - 1; i >= 0; i--) {
      const ch = base[i];
      if (ch && ch in TONE_MARKS) {
        targetIdx = i;
        break;
      }
    }
  }
  if (targetIdx === -1) return base;
  const vowel = base[targetIdx];
  if (!vowel || !(vowel in TONE_MARKS)) return base;
  const mark = TONE_MARKS[vowel]?.[tone - 1];
  if (!mark) return base;
  return base.slice(0, targetIdx) + mark + base.slice(targetIdx + 1);
}

export function normalizePinyinQuery(raw: string): string {
  return stripToneMarks(raw.toLowerCase())
    .replace(/v/g, "ü")
    .replace(/u:/g, "ü")
    .replace(/[1-5]/g, "")
    .replace(/[\s'’]+/g, "");
}

export interface SandhiResult {
  surfacePinyin: string;
  appliedRulesVi: string[];
}

export function computeMandarinToneSandhi(
  chars: string,
  baseNumberedSyllables: string[]
): SandhiResult {
  const charsArr = Array.from(chars);
  const tones = baseNumberedSyllables.map((s) => extractToneFromSyllable(s));
  const plains = baseNumberedSyllables.map((s) => stripToneMarks(s).replace(/[1-5]$/, ""));
  const notes: string[] = [];

  // 1. Quy tắc biến điệu 一 (yī)
  for (let i = 0; i < charsArr.length; i++) {
    if (charsArr[i] === "一" && i + 1 < tones.length) {
      const nextTone = tones[i + 1];
      if (nextTone === 4) {
        tones[i] = 2;
        notes.push("Chữ 一 đứng trước thanh 4 đọc thành thanh 2 (yí).");
      } else if (nextTone === 1 || nextTone === 2 || nextTone === 3) {
        tones[i] = 4;
        notes.push("Chữ 一 đứng trước thanh 1, 2 hoặc 3 đọc thành thanh 4 (yì).");
      }
    }
  }

  // 2. Quy tắc biến điệu 不 (bù)
  for (let i = 0; i < charsArr.length; i++) {
    if (charsArr[i] === "不" && i + 1 < tones.length && tones[i + 1] === 4) {
      tones[i] = 2;
      notes.push("Chữ 不 đứng trước thanh 4 đọc thành thanh 2 (bú).");
    }
  }

  // 3. Quy tắc biến điệu thanh 3 liền nhau (3+3 -> 2+3)
  for (let i = 0; i < tones.length - 1; i++) {
    if (tones[i] === 3 && tones[i + 1] === 3) {
      tones[i] = 2;
      notes.push("Hai thanh 3 đi liền nhau, âm tiết trước đọc như thanh 2.");
    }
  }

  const surface = plains
    .map((p, idx) => numberedSyllableToMarked(`${p}${tones[idx] ?? 5}`))
    .join(" ");

  return {
    surfacePinyin: surface,
    appliedRulesVi: Array.from(new Set(notes))
  };
}

export interface VietnamesePronunciationTip {
  id: string;
  pairLabel: string;
  explanationVi: string;
  examples: Array<{ zh: string; pinyin: string; vi: string }>;
}

export const VIETNAMESE_INTERFERENCE_PAIRS: VietnamesePronunciationTip[] = [
  {
    id: "retroflex-vs-alveolar",
    pairLabel: "z, c, s và zh, ch, sh",
    explanationVi:
      "Nhóm z, c, s đầu lưỡi thẳng đặt sau răng cửa trên; nhóm zh, ch, sh uốn cong đầu lưỡi chạm nhẹ phần vòm cứng phía sau lợi. Âm c và ch bật hơi mạnh, không giống chữ ch/tr trong tiếng Việt miền Bắc.",
    examples: [
      { zh: "早 (zǎo) / 找 (zhǎo)", pinyin: "zǎo / zhǎo", vi: "sớm / tìm" },
      { zh: "四 (sì) / 十 (shí)", pinyin: "sì / shí", vi: "bốn / mười" },
      { zh: "词 (cí) / 吃 (chī)", pinyin: "cí / chī", vi: "từ ngữ / ăn" }
    ]
  },
  {
    id: "palatals-jqx",
    pairLabel: "j, q, x",
    explanationVi:
      "Mặt lưỡi nâng sát vòm cứng, môi kéo dẹt tự nhiên như khi cười nhẹ. Âm q bật hơi rõ (khác hẳn j), còn x xì hơi mảnh qua khe mặt lưỡi (không tròn môi như sh).",
    examples: [
      { zh: "家 (jiā) / 七 (qī) / 西 (xī)", pinyin: "jiā / qī / xī", vi: "nhà / bảy / tây" }
    ]
  },
  {
    id: "n-vs-l",
    pairLabel: "n và l",
    explanationVi:
      "Nhiều vùng tại Việt Nam hay lẫn n và l, trong tiếng Trung hai âm này phân biệt nghĩa hoàn toàn (nán là khó, lán là xanh lam; nǐ là bạn, lǐ là bên trong).",
    examples: [
      { zh: "南 (nán) / 蓝 (lán)", pinyin: "nán / lán", vi: "phía nam / màu xanh lam" },
      { zh: "你 (nǐ) / 里 (lǐ)", pinyin: "nǐ / lǐ", vi: "bạn / bên trong" }
    ]
  },
  {
    id: "nasal-an-ang",
    pairLabel: "an và ang",
    explanationVi:
      "Vần an kết thúc bằng đầu lưỡi chạm lợi trên (-n, âm gọn); vần ang gốc lưỡi nâng về ngạc mềm (-ng, âm vang mở rộng miệng hơn).",
    examples: [
      { zh: "饭 (fàn) / 放 (fàng)", pinyin: "fàn / fàng", vi: "cơm / đặt, thả" },
      { zh: "山 (shān) / 上 (shàng)", pinyin: "shān / shàng", vi: "núi / trên" }
    ]
  },
  {
    id: "nasal-en-eng-in-ing",
    pairLabel: "en/eng và in/ing",
    explanationVi:
      "Người Việt dễ đọc en thành ên hoặc eng giống nhau. Khi đọc en/in cần khép đầu lưỡi ở răng trên; khi đọc eng/ing mở nhẹ cuống họng và giữ âm mũi sau.",
    examples: [
      { zh: "真 (zhēn) / 蒸 (zhēng)", pinyin: "zhēn / zhēng", vi: "thật / hấp" },
      { zh: "今 (jīn) / 京 (jīng)", pinyin: "jīn / jīng", vi: "nay / kinh đô" }
    ]
  },
  {
    id: "u-vs-umlaut",
    pairLabel: "u và ü",
    explanationVi:
      "Âm u phát giống u tiếng Việt (môi chu tròn sâu). Âm ü giữ khẩu hình tròn môi của u nhưng lưỡi đặt ở vị trí đọc chữ i.",
    examples: [
      { zh: "路 (lù) / 绿 (lǜ)", pinyin: "lù / lǜ", vi: "con đường / màu xanh lá" },
      { zh: "女 (nǚ) / 努 (nǔ)", pinyin: "nǚ / nǔ", vi: "nữ / cố gắng" }
    ]
  }
];
