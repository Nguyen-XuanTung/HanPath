import type { HskLevel } from "@domain/schemas";

/** One readable sentence from public/data/sentences (built by scripts/build-sentence-bank.ts). */
export interface BankSentence {
  id: string;
  zh: string;
  py: string;
  vi: string;
  src: "vocab" | "grammar" | "dialogue" | "lesson";
  ref?: string;
  /** Speaker name for dialogue lines. */
  sp?: string;
  /** Number of words not yet taught at the word's lesson. */
  h?: number;
  /** Extended sentence: under 90% of its characters are taught by the word's lesson. Absent: basic. */
  x?: 1;
  /** Short glosses for the words not yet taught: [word, pinyin, meaning, level]. */
  gl?: Array<[string, string, string, number]>;
  /** Sense id when the data ties the sentence to one meaning of the word. */
  sense?: string;
  note?: string;
}

interface SentenceLessonFile {
  version: 3;
  lesson: string;
  level: number;
  /** Sentence refs per word: basic sentences first, then extended ones. */
  words: Record<string, Array<number | [number, string]>>;
  /** How many of words[id] are basic. */
  basic: Record<string, number>;
  sentences: Omit<BankSentence, "sense">[];
}

export interface SlimHanzi {
  c: string; py: string; hv: string | null; vi: string; d: string; st: string; r: string; rv: string; n: number | null;
  sem: string | null; pho: string | null; ety: string | null; mn: string | null; ms: string | null;
}

export interface WordNote {
  /** A Hán Việt reading that misleads Vietnamese learners, explained. */
  hanVietTrap?: string;
  /** Short honest explanation shown under the meaning. */
  usageVi?: string;
  /** Contrast group with minimal pairs. */
  contrast?: { titleVi: string; rows: Array<{ word: string; vi: string; zh: string; py: string; sentVi: string }>; noteVi?: string };
  /** Readings of a character that changes meaning with its pronunciation. */
  readings?: Array<{ py: string; vi: string; zh: string; sentPy: string; sentVi: string }>;
  /** The picture in the asset set does not show this meaning well. */
  hideVisual?: boolean;
  /** Extra sentences written for HanPath (not native reviewed). */
  sentences?: Array<Pick<BankSentence, "zh" | "py" | "vi" | "note">>;
}

export interface LessonOverlayLine { sp?: string; zh: string; py: string; vi: string; gl?: Array<[string, string, string, number]> }
export interface LessonOverlay {
  id: string;
  sessions?: Array<{ id: string; titleVi: string; vocabIds: string[] }>;
  focusGrammarId?: string;
  grammarNoteVi?: string;
  dialogues?: Array<{ titleVi: string; contextVi?: string; lines: LessonOverlayLine[] }>;
  reading?: { titleVi: string; lines: LessonOverlayLine[] };
  reflexes?: Array<{ promptVi: string; zh: string; py: string; vi?: string; noteVi?: string }>;
  frames?: Array<{ frameZh: string; frameVi: string; slots: Array<{ zh: string; py: string; vi: string }>; before?: string; after?: string }>;
  /** Lessons of 新HSK教程3: a note and examples for each language point of the book, by its number in the book. */
  points?: LessonPointNote[];
  exercises?: LessonOverlayExercise[];
  /** Questions on the dialogues and the reading, with an answer. */
  questions?: Array<LessonOverlayLine & { qZh: string; qPy: string; qGl?: LessonOverlayLine["gl"] }>;
  reviewStatus: string;
}
export interface LessonPointNote {
  n: number;
  noteVi: string;
  examples: LessonOverlayLine[];
  /** A sentence Vietnamese learners say, its correction and why. */
  wrong: Array<LessonOverlayLine & { bad: string; whyVi: string }>;
  /** A sentence that looks alike but works differently. */
  contrast: Array<LessonOverlayLine & { noteVi: string }>;
}
export type LessonOverlayExercise = LessonOverlayLine & (
  | { kind: "order"; pieces: string[] }
  | { kind: "choose"; gapZh: string; options: string[]; correct: number; whyVi: string }
  | { kind: "translate"; promptVi: string; whyVi?: string });

export interface WordSet { id: string; titleVi: string; introVi: string; groups: Array<{ titleVi: string; noteVi?: string; vocabIds: string[] }> }

function cached<T>(load: () => Promise<T>) {
  let p: Promise<T> | undefined;
  return () => (p ??= load().catch((e: unknown) => { p = undefined; throw e; }));
}
async function json<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Không tải được " + url + " (" + r.status + ")");
  return (await r.json()) as T;
}

/** lesson id -> word ids (about 60 KB); tells which lesson file holds a word's sentences and entry. */
export const loadLessonWords = cached(async () => {
  const idx = await json<{ lessons: Record<string, string[]>; textbook2026?: Record<string, string[]> }>("/data/curriculum/lesson-words.json");
  const lessonOf = new Map<string, string>();
  for (const [lesson, ids] of Object.entries(idx.lessons)) for (const id of ids) lessonOf.set(id, lesson);
  /** Lessons of 新HSK教程3 and their words (words HanPath added for the course are only there). */
  const textbook = idx.textbook2026 ?? {};
  const textbookOf = new Map<string, string>();
  for (const [lesson, ids] of Object.entries(textbook)) for (const id of ids) if (!textbookOf.has(id)) textbookOf.set(id, lesson);
  return { lessons: idx.lessons, lessonOf, textbook, textbookOf };
});
const lessonFiles = new Map<string, () => Promise<SentenceLessonFile>>();
function sentenceFile(lesson: string) {
  let get = lessonFiles.get(lesson);
  if (!get) { get = cached(() => json<SentenceLessonFile>(`/data/sentences/lessons/${lesson}.json`)); lessonFiles.set(lesson, get); }
  return get();
}

export const loadWordNotes = cached(() => json<Record<string, WordNote>>("/data/curriculum/v4/word-notes.json"));

/** One HSK 3.0 level 1-2 word missing from the HSK 2.0 level 1-2 lists. */
export interface BackgroundWord {
  id: string; w: string; py: string; vi: string; L: 1 | 2; lesson: string;
  /** 1: several characters, all met in the old lists; 2: one old character, now a word of its own; 3: a new character. */
  tier: 1 | 2 | 3;
}
/**
 * Background words for learners who studied HSK 2.0 levels 1-2: the HSK 3-6 lessons whose texts use them, and for
 * tier 1 words the one lesson that shows each (compounds).
 */
/** Bridge words grouped by the 新HSK教程3 lesson that first uses them (from/to: lesson numbers; null: no lesson uses them). */
export interface BridgeGroup { id: string; from: number | null; to: number | null; vocabIds: string[] }
export const loadBackgroundWords = cached(async () => {
  const f = await json<{ words: BackgroundWord[]; lessons: Record<string, string[]>; compounds?: Record<string, string[]>; textbookFirstUse?: Record<string, string>; textbookGroups?: BridgeGroup[] }>("/data/curriculum/v4/background-hsk2.json");
  return { words: f.words, byId: new Map(f.words.map((w) => [w.id, w])), lessons: f.lessons, compounds: f.compounds ?? {},
    firstUse: f.textbookFirstUse ?? {}, groups: f.textbookGroups ?? [] };
});
export const loadWordSets = cached(() => json<WordSet[]>("/data/curriculum/v4/word-sets.json"));

/** [id, word, pinyin, short meaning, HSK level] */
export type FamilyMember = [string, string, string, string, number];
/** Words that use one character with one reading and meaning (scripts/v4/build_families.py). */
export interface FamilyGroup { py: string; m: string; suffix?: 1; w: FamilyMember[] }
const familyShards = new Map<string, () => Promise<Record<string, FamilyGroup[]>>>();
/** Families of the given characters only (16 shards by code point, about 40 KB each). */
export async function loadFamilies(chars: string[]): Promise<Map<string, FamilyGroup[]>> {
  const keys = [...new Set(chars.map((c) => (c.codePointAt(0)! % 16).toString(16)))];
  const lists = await Promise.all(keys.map((k) => {
    let get = familyShards.get(k);
    if (!get) { get = cached(() => json<Record<string, FamilyGroup[]>>(`/data/vocab/families/${k}.json`)); familyShards.set(k, get); }
    return get();
  }));
  const out = new Map<string, FamilyGroup[]>();
  for (const shard of lists) for (const c of chars) if (shard[c]) out.set(c, shard[c]);
  return out;
}
const loadOverlayIndex = cached(() => json<{ lessons: string[] }>("/data/curriculum/v4/index.json"));
const hanziShards = new Map<string, () => Promise<SlimHanzi[]>>();
/** Character cards for the given characters only (16 shards by code point, about 70 KB each). */
export async function loadHanziSlim(chars: string[]): Promise<Map<string, SlimHanzi>> {
  const keys = [...new Set(chars.map((c) => (c.codePointAt(0)! % 16).toString(16)))];
  const lists = await Promise.all(keys.map((k) => {
    let get = hanziShards.get(k);
    if (!get) { get = cached(() => json<SlimHanzi[]>(`/data/hanzi/slim/${k}.json`)); hanziShards.set(k, get); }
    return get();
  }));
  return new Map(lists.flat().filter((h) => chars.includes(h.c)).map((h) => [h.c, h]));
}

/**
 * Sentences for one word: basic ones (read with words already taught) first, then extended ones (x: 1).
 * Notes written for HanPath come after the data sentences.
 */
export async function loadWordSentences(vocabId: string, _level?: HskLevel, lessonId?: string): Promise<BankSentence[]> {
  const notesP = loadWordNotes().catch(() => ({} as Record<string, WordNote>));
  const words = await loadLessonWords();
  // In a lesson of 新HSK教程3 the sentences are ranked against what that course has taught by then.
  const lesson = lessonId && words.textbook[lessonId]?.includes(vocabId) ? lessonId : words.lessonOf.get(vocabId) ?? words.textbookOf.get(vocabId);
  if (!lesson) throw new Error("Chưa có câu cho từ " + vocabId);
  const [file, notes] = await Promise.all([sentenceFile(lesson), notesP]);
  const rows = (file.words[vocabId] ?? []).map((ref) => {
    const [i, sense] = Array.isArray(ref) ? ref : [ref, undefined];
    const s = file.sentences[i];
    return s ? { ...s, ...(sense ? { sense } : {}) } as BankSentence : null;
  }).filter((s): s is BankSentence => s !== null);
  const seen = new Set(rows.map((r) => r.zh));
  const extra = (notes[vocabId]?.sentences ?? []).filter((s) => !seen.has(s.zh))
    .map((s, n) => ({ id: `n-${vocabId}-${n + 1}`, src: "lesson" as const, ...s }));
  return [...rows, ...extra];
}

const loadTextbookOverlayIndex = cached(() => json<{ lessons: string[] }>("/data/curriculum/textbook-2026/lessons/index.json"));
/** "Thực hành giao tiếp" of a lesson (scripts/textbook2026/compile_practice.py): dialogues for two people and exercise guides. */
export type PracticeFn = "open" | "ask" | "answer" | "close";
/** tk: the line's words. dk: index of a word -> its key in dict where that is not the word itself, for a word with another
 * reading or meaning here than in its first line (接#2 "nghe máy"), or one part of a separable word (睡 -> 睡觉). */
export interface PracticeLine extends LessonOverlayLine { sp?: "A" | "B"; fn?: PracticeFn; tk: string[]; dk?: Record<string, string>; alt?: PracticeLine[] }
export interface PracticeScene { titleVi: string; contextVi: string; roles: { A: string; B: string }; lines: PracticeLine[]; unfamiliar: number }
export type PracticeGuideType = "pair" | "picture" | "qa" | "complete" | "fill" | "order" | "read" | "retell" | "grammar";
export interface PracticeGuide {
  type: PracticeGuideType; titleVi: string; taskVi: string; use?: string[]; steps: string[]; scene?: number;
  model?: PracticeLine[]; whyVi: string; also?: Array<PracticeLine & { noteVi: string }>; mistakes?: Array<PracticeLine & { bad: string; whyVi: string }>;
}
export interface LessonPractice {
  id: string; marks: { words: string[]; grammar: string[] };
  /** key -> [pinyin, meaning in the line, HSK level, vocab id?] for every dictionary word of the lines (see PracticeLine.dk) */
  dict: Record<string, [string, string, number, string?]>;
  scenes: PracticeScene[]; guides: PracticeGuide[];
}
/** Practice of the book lessons (nhsk2026-*) and of the HSK 3.0 lessons (hp3-*), each folder with its own index. */
const practiceDir = (lessonId: string) => lessonId.startsWith("nhsk2026-") ? "/data/curriculum/textbook-2026/practice" : "/data/curriculum/v4/practice";
const practiceIndex = { book: cached(() => json<{ lessons: string[] }>("/data/curriculum/textbook-2026/practice/index.json")),
  v4: cached(() => json<{ lessons: string[] }>("/data/curriculum/v4/practice/index.json")) };
/** null: the lesson has no practice. Throws when the files cannot be loaded, so the page can offer to try again. */
export async function loadLessonPractice(lessonId: string): Promise<LessonPractice | null> {
  const index = await (lessonId.startsWith("nhsk2026-") ? practiceIndex.book : practiceIndex.v4)();
  return index.lessons.includes(lessonId) ? json<LessonPractice>(`${practiceDir(lessonId)}/${lessonId}.json`) : null;
}

/** null: the lesson has no overlay. Throws when the index or the file cannot be loaded: a lesson opened without its
 * overlay would show other word groups (and save progress under their ids), so the page should offer to try again. */
export async function loadLessonOverlay(lessonId: string): Promise<LessonOverlay | null> {
  if (lessonId.startsWith("nhsk2026-")) {
    const index = await loadTextbookOverlayIndex();
    return index.lessons.includes(lessonId) ? json<LessonOverlay>(`/data/curriculum/textbook-2026/lessons/${lessonId}.json`) : null;
  }
  const index = await loadOverlayIndex();
  if (!index.lessons.includes(lessonId)) return null;
  return json<LessonOverlay>(`/data/curriculum/v4/lessons/${lessonId}.json`);
}
