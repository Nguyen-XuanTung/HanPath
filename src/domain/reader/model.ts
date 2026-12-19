import { readerPhrase } from "./phrases";
import { ChineseSegmenter } from "@domain/segmentation/segmenter";
import type { HskLevel } from "@domain/schemas";

export type ReaderPassage = { id: string; zh: string; pinyin?: string; vi?: string; speaker?: string; scene?: { title: string; context?: string } };
export type ReaderGloss = { zh: string; vi: string; pinyin?: string };
export type ReaderSense = ReaderGloss & { id: string; level: HskLevel };
export type ReaderLexicon = ReadonlyMap<string, readonly ReaderSense[]>;

export function makeLexicon(rows: readonly (readonly unknown[])[]): ReaderLexicon {
  const byWord = new Map<string, ReaderSense[]>();
  for (const [id, zh, traditional, pinyin, vi, level] of rows) {
    if (typeof id !== "string" || typeof zh !== "string" || typeof vi !== "string" || typeof pinyin !== "string" || typeof level !== "number" || level < 1 || level > 6) continue;
    const entry = { id, zh, pinyin, vi, level: level as HskLevel };
    for (const key of new Set([zh, traditional])) {
      if (typeof key !== "string" || !key) continue;
      const senses = byWord.get(key) ?? [];
      senses.push(entry);
      byWord.set(key, senses);
    }
  }
  return byWord;
}

let lexiconPromise: Promise<ReaderLexicon> | undefined;
export function loadReaderLexicon(): Promise<ReaderLexicon> {
  return lexiconPromise ??= import("./lexicon.json").then((module) => makeLexicon(module.default)).catch((error: unknown) => {
    lexiconPromise = undefined;
    throw error;
  });
}

export function makeReaderSegmenter(lexicon: ReaderLexicon, glossary: readonly ReaderGloss[]) {
  return new ChineseSegmenter([...lexicon.keys(), ...glossary.map((item) => item.zh)]);
}

export function selectRange(tokens: readonly string[], from: number, to: number): string {
  if (![from, to].every((n) => Number.isInteger(n) && n >= 0 && n < tokens.length)) return "";
  return tokens.slice(Math.min(from, to), Math.max(from, to) + 1).join("");
}

export function lookupReaderText(text: string, sentence: ReaderPassage, glossary: readonly ReaderGloss[], lexicon: ReaderLexicon) {
  const context = sentence.zh === text && sentence.vi ? { zh: text, vi: sentence.vi, pinyin: sentence.pinyin } : glossary.find((entry) => entry.zh === text);
  return { context, phrase: readerPhrase(text), senses: lexicon.get(text) ?? [] };
}
