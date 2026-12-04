import type { AnnotationLexicon, LexiconEntryLite } from "@domain/pinyin/chineseAnnotator";
import type { HanziEntry, VocabEntry } from "@domain/schemas";

let cachedLexicon: AnnotationLexicon | null = null;
let inflightPromise: Promise<AnnotationLexicon> | null = null;

function cleanMeaning(raw: string): string {
  const first = raw.split(/[;；]/)[0] ?? raw;
  return first
    .replace(/\b(?:CL|LT):[^\s,;]+/gi, "")
    .replace(/\[[^\]]+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildAnnotationLexicon(
  vocabs: Array<Pick<VocabEntry, "simplified" | "pinyinDisplay" | "viMeaning">>,
  hanzis: Array<Pick<HanziEntry, "char" | "pinyin" | "viMeaning">>
): AnnotationLexicon {
  const words = new Map<string, LexiconEntryLite>();
  const chars = new Map<string, LexiconEntryLite>();
  let maxWordLen = 4;

  for (const v of vocabs) {
    if (!v.simplified) continue;
    if (v.simplified.length > maxWordLen) maxWordLen = v.simplified.length;
    if (!words.has(v.simplified)) {
      words.set(v.simplified, {
        pinyin: v.pinyinDisplay,
        vi: cleanMeaning(v.viMeaning)
      });
    }
  }

  for (const h of hanzis) {
    if (!h.char || chars.has(h.char)) continue;
    chars.set(h.char, {
      pinyin: h.pinyin[0] ?? "",
      vi: cleanMeaning(h.viMeaning)
    });
  }

  return { words, chars, maxWordLen: Math.min(8, maxWordLen) };
}

export function getCachedAnnotationLexicon(): AnnotationLexicon | null {
  return cachedLexicon;
}

export async function loadAnnotationLexicon(): Promise<AnnotationLexicon> {
  if (cachedLexicon) return cachedLexicon;
  if (inflightPromise) return inflightPromise;

  inflightPromise = Promise.all([
    fetch("/data/vocab/hsk-all.json")
      .then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : []))
      .catch(() => [] as VocabEntry[]),
    fetch("/data/hanzi/hsk-all.json")
      .then((r) => (r.ok ? (r.json() as Promise<HanziEntry[]>) : []))
      .catch(() => [] as HanziEntry[])
  ]).then(([vocabs, hanzis]) => {
    const built = buildAnnotationLexicon(vocabs, hanzis);
    cachedLexicon = built;
    return built;
  });

  return inflightPromise;
}
