export interface LexiconLookupItem {
  simplified: string;
  id?: string;
  hskLevel?: number;
}

export class ChineseSegmenter {
  private readonly wordSet: Set<string>;
  private readonly maxWordLen: number;

  constructor(words: Iterable<string>) {
    this.wordSet = new Set<string>();
    let maxLen = 1;
    for (const w of words) {
      const trimmed = w.trim();
      if (!trimmed) continue;
      this.wordSet.add(trimmed);
      const len = Array.from(trimmed).length;
      if (len > maxLen) maxLen = len;
    }
    this.maxWordLen = Math.min(maxLen, 8);
  }

  segmentSentence(
    sentence: string,
    customOverrides?: string[]
  ): string[] {
    if (customOverrides && customOverrides.length > 0) {
      const joined = customOverrides.join("");
      if (joined === sentence) {
        return customOverrides;
      }
    }

    const chars = Array.from(sentence);
    const forward = this.forwardMaxMatch(chars);
    const backward = this.backwardMaxMatch(chars);

    // Chọn phương án ít token hơn (ưu tiên từ ghép dài có nghĩa); hòa thì chọn backward
    return forward.length < backward.length ? forward : backward;
  }

  private forwardMaxMatch(chars: string[]): string[] {
    const out: string[] = [];
    let i = 0;
    while (i < chars.length) {
      const ch = chars[i] ?? "";
      if (!isCjk(ch)) {
        out.push(ch);
        i++;
        continue;
      }
      let matched = ch;
      const limit = Math.min(this.maxWordLen, chars.length - i);
      for (let len = limit; len >= 2; len--) {
        const candidate = chars.slice(i, i + len).join("");
        if (this.wordSet.has(candidate)) {
          matched = candidate;
          break;
        }
      }
      out.push(matched);
      i += Array.from(matched).length;
    }
    return out;
  }

  private backwardMaxMatch(chars: string[]): string[] {
    const out: string[] = [];
    let i = chars.length;
    while (i > 0) {
      const ch = chars[i - 1] ?? "";
      if (!isCjk(ch)) {
        out.push(ch);
        i--;
        continue;
      }
      let matched = ch;
      const limit = Math.min(this.maxWordLen, i);
      for (let len = limit; len >= 2; len--) {
        const candidate = chars.slice(i - len, i).join("");
        if (this.wordSet.has(candidate)) {
          matched = candidate;
          break;
        }
      }
      out.push(matched);
      i -= Array.from(matched).length;
    }
    out.reverse();
    return out;
  }
}

export function isCjk(ch: string): boolean {
  if (!ch) return false;
  const cp = ch.codePointAt(0) ?? 0;
  return (
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0xf900 && cp <= 0xfaff)
  );
}
