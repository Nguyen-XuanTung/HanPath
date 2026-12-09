import type { ReadingEncounter } from "./save";
import { studioChapters } from "@domain/cinema/studio";

export function readerCardContent(entityId: string): {zh: string; vi: string} | undefined {
  if (!entityId.startsWith("reader:")) return;
  try {
    const pair: unknown = JSON.parse(entityId.slice(7));
    if (Array.isArray(pair) && pair.length === 2 && pair.every(v => typeof v === "string" && v.trim())) {
      return { zh: pair[0], vi: pair[1] };
    }
  } catch { /* Not a Reader card. */ }
}

export function eligibleReaderReview(input: ReadingEncounter): boolean {
  if (input.sense || !input.reviewEvidence || !input.meaning?.trim() || !input.text.trim() ||
      !input.passage.zh.includes(input.text)) return false;
  if (input.reviewEvidence === "passage" &&
      (input.text !== input.passage.zh || input.meaning !== input.passage.vi)) return false;
  if (input.sourceId.startsWith("cinema:")) {
    return studioChapters.some(chapter => chapter.cues.some(cue =>
      input.sourceId === "cinema:" + chapter.id + ":" + cue.id &&
      input.passage.id === cue.id && input.passage.zh === cue.zh &&
      (input.reviewEvidence !== "passage" || cue.vi === input.meaning)));
  }
  return /^(story|what_if|culture_discovery|world):[\w-]+(?::hsk[135]_[246])?$/.test(input.sourceId) ||
    /^hp3-h[1-6]-\d{2}-(speaking|readingListening)$/.test(input.sourceId);
}
