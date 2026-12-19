import { makeReaderSegmenter, type ReaderLexicon } from "@domain/reader/model";
import type { LearningProfile } from "./profile";

export interface VocabularyCoverage {
  totalOccurrences: number;
  knownOccurrences: number;
  knownPercent: number | null;
  unfamiliarForms: string[];
  ambiguousOccurrences: number;
  unmappedOccurrences: number;
}

/** Construct once for a loaded lexicon and reuse for chapter candidates. No corpus or model is loaded here. */
export function createCoverageAnalyzer(lexicon: ReaderLexicon) {
  const segmenter = makeReaderSegmenter(lexicon, []);
  return (texts: readonly string[], profile: Pick<LearningProfile,"vocabulary">): VocabularyCoverage => {
    let totalOccurrences=0, knownOccurrences=0, ambiguousOccurrences=0, unmappedOccurrences=0;
    const unfamiliar = new Set<string>();
    for (const text of texts) for (const token of segmenter.segmentSentence(text)) {
      if (!/\p{Script=Han}/u.test(token)) continue;
      totalOccurrences++;
      const ids = new Set((lexicon.get(token) ?? []).map(s=>s.id));
      if (ids.size === 0) unmappedOccurrences++;
      if (ids.size > 1) ambiguousOccurrences++;
      // Without sentence-level disambiguation, do not credit any ambiguous occurrence.
      if (ids.size === 1 && profile.vocabulary.get([...ids][0]!) === "known") knownOccurrences++;
      else unfamiliar.add(token);
    }
    return { totalOccurrences, knownOccurrences, knownPercent:totalOccurrences === 0 ? null : Math.round(1000*knownOccurrences/totalOccurrences)/10,
      unfamiliarForms:[...unfamiliar], ambiguousOccurrences, unmappedOccurrences };
  };
}
