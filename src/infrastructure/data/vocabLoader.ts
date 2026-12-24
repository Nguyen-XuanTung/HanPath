import type { HskLevel, VocabEntry } from "@domain/schemas";

const levelCache = new Map<HskLevel, VocabEntry[]>();
let allCache: VocabEntry[] | null = null;

/**
 * Tải từ vựng chi tiết theo từng cấp HSK thay vì ép tải tệp gộp lớn khi học trên mạng di động.
 */
export async function loadVocabForLevel(level: HskLevel): Promise<VocabEntry[]> {
  const hit = levelCache.get(level);
  if (hit) return hit;
  try {
    const res = await fetch(`/data/vocab/hsk${level}.json`);
    if (res.ok) {
      const data = (await res.json()) as VocabEntry[];
      if (Array.isArray(data)) {
        levelCache.set(level, data);
        return data;
      }
    }
  } catch {
    // fallback below
  }
  if (allCache) {
    const sliced = allCache.filter((v) => v.hskLevel === level);
    levelCache.set(level, sliced);
    return sliced;
  }
  return [];
}

export async function loadVocabForLevels(levels: HskLevel[]): Promise<VocabEntry[]> {
  const unique = Array.from(new Set(levels));
  const lists = await Promise.all(unique.map((lv) => loadVocabForLevel(lv)));
  return lists.flat();
}

// Per-lesson copies of the entries (vocab/lessons/<lessonId>.json, built with the sentence bank),
// so a lesson or word page loads about 100 to 700 KB instead of a whole level file.
let lessonOfWord: Promise<Map<string, string>> | null = null;
const lessonFiles = new Map<string, Promise<VocabEntry[]>>();
function wordLessons(): Promise<Map<string, string>> {
  lessonOfWord ??= fetch("/data/curriculum/lesson-words.json")
    .then((r) => (r.ok ? (r.json() as Promise<{ lessons: Record<string, string[]> }>) : Promise.reject(new Error(String(r.status)))))
    .then((idx) => new Map(Object.entries(idx.lessons).flatMap(([lesson, ids]) => ids.map((id) => [id, lesson] as const))))
    .catch((e: unknown) => { lessonOfWord = null; throw e; });
  return lessonOfWord;
}
function lessonFile(lesson: string): Promise<VocabEntry[]> {
  let p = lessonFiles.get(lesson);
  if (!p) {
    p = fetch(`/data/vocab/lessons/${lesson}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : Promise.reject(new Error(String(r.status)))))
      .catch((e: unknown) => { lessonFiles.delete(lesson); throw e; });
    lessonFiles.set(lesson, p);
  }
  return p;
}

/** Entries for the given ids, in the same order; loads only the lesson files that hold them. */
export async function loadVocabForIds(ids: string[], levelHint?: HskLevel): Promise<VocabEntry[]> {
  const found = new Map<string, VocabEntry>();
  try {
    const lessons = await wordLessons();
    const need = [...new Set(ids.map((id) => lessons.get(id)).filter((l): l is string => Boolean(l)))];
    for (const list of await Promise.all(need.map(lessonFile))) for (const v of list) found.set(v.id, v);
  } catch {
    // fall back to level files below
  }
  for (const id of ids) if (!found.has(id)) { const v = await loadVocabById(id, levelHint, false); if (v) found.set(id, v); }
  return ids.map((id) => found.get(id)).filter((v): v is VocabEntry => Boolean(v));
}

/** Entries of one lesson of 新HSK教程3 (its own file, which also holds the entries HanPath added for the course). */
export async function loadVocabForLesson(lessonId: string, ids: string[], levelHint?: HskLevel): Promise<VocabEntry[]> {
  if (!lessonId.startsWith("nhsk2026-")) return loadVocabForIds(ids, levelHint);
  const found = new Map<string, VocabEntry>();
  try { for (const v of await lessonFile(lessonId)) found.set(v.id, v); } catch { /* fall back below */ }
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length) for (const v of await loadVocabForIds(missing, levelHint)) found.set(v.id, v);
  return ids.map((id) => found.get(id)).filter((v): v is VocabEntry => Boolean(v));
}

let extraCache: Promise<VocabEntry[]> | null = null;
/** Entries HanPath wrote for words of 新HSK教程3 that the HSK lists lack (服务台, 充电宝...): vocab/extra.json. */
export function loadExtraVocab(): Promise<VocabEntry[]> {
  extraCache ??= fetch("/data/vocab/extra.json")
    .then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : Promise.reject(new Error(String(r.status)))))
    .catch((e: unknown) => { extraCache = null; throw e; });
  return extraCache;
}

export async function loadVocabById(
  vocabId: string,
  levelHint?: HskLevel,
  byLesson = true
): Promise<VocabEntry | null> {
  for (const list of levelCache.values()) { const hit = list.find((v) => v.id === vocabId); if (hit) return hit; }
  if (Number(vocabId.slice(2)) > 11000) return (await loadExtraVocab().catch(() => [])).find((v) => v.id === vocabId) ?? null;
  if (byLesson) {
    try {
      const lesson = (await wordLessons()).get(vocabId);
      const hit = lesson ? (await lessonFile(lesson)).find((v) => v.id === vocabId) : undefined;
      if (hit) return hit;
    } catch {
      // fall back to level files below
    }
  }
  const order: HskLevel[] = levelHint
    ? [levelHint, ...([1, 2, 3, 4, 5, 6] as HskLevel[]).filter((l) => l !== levelHint)]
    : [1, 2, 3, 4, 5, 6];
  for (const lv of order) {
    const list = await loadVocabForLevel(lv);
    const match = list.find((v) => v.id === vocabId);
    if (match) return match;
  }
  return (await loadExtraVocab().catch(() => [])).find((v) => v.id === vocabId) ?? null;
}

export async function loadAllVocabCached(): Promise<VocabEntry[]> {
  if (allCache) return allCache;
  try {
    const res = await fetch("/data/vocab/hsk-all.json");
    if (!res.ok) return [];
    const data = (await res.json()) as VocabEntry[];
    if (Array.isArray(data)) {
      allCache = data;
      return data;
    }
  } catch {
    return [];
  }
  return [];
}
