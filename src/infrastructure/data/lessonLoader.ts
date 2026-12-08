import type { HskLevel, Lesson, LessonRich } from "@domain/schemas";

export interface LessonIdMappingEntry {
  legacyTitleVi: string;
  legacyHskLevel: HskLevel;
  legacyVocabIds: string[];
  primaryTargetLessonId: string;
  targetLessonIds: string[];
}

let indexCache: Lesson[] | null = null;
const richLevelCache = new Map<HskLevel, LessonRich[]>();
let mappingCache: Record<string, LessonIdMappingEntry> | null = null;

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function loadLessonIndex(): Promise<Lesson[]> {
  if (indexCache) return indexCache;
  const data = await fetchJsonSafe<Lesson[]>("/data/lessons.json", []);
  if (Array.isArray(data) && data.length > 0) {
    indexCache = data;
  }
  return data;
}

export async function loadLessonIdMapping(): Promise<Record<string, LessonIdMappingEntry>> {
  if (mappingCache) return mappingCache;
  const data = await fetchJsonSafe<Record<string, LessonIdMappingEntry>>(
    "/data/lessons/id-mapping.json",
    {}
  );
  if (data && typeof data === "object" && Object.keys(data).length > 0) {
    mappingCache = data;
  }
  return data;
}

export async function loadRichLessonsForLevel(level: HskLevel): Promise<LessonRich[]> {
  const hit = richLevelCache.get(level);
  if (hit) return hit;
  const data = await fetchJsonSafe<LessonRich[]>(`/data/lessons/hsk${level}.json`, []);
  if (Array.isArray(data) && data.length > 0) {
    richLevelCache.set(level, data);
    return data;
  }
  const index = await loadLessonIndex();
  const fallback = index.filter((l) => l.hskLevel === level) as LessonRich[];
  return fallback;
}

function inferLevelFromLessonId(id: string): HskLevel | null {
  const m = /^[cl]-([1-6])-/.exec(id);
  if (!m) return null;
  const num = Number(m[1]);
  return num >= 1 && num <= 6 ? (num as HskLevel) : null;
}

export async function loadRichLessonById(lessonId: string): Promise<{
  lesson: LessonRich | null;
  resolvedId: string;
  redirectedFromLegacyId: string | null;
}> {
  let targetId = lessonId;
  let legacyOrigin: string | null = null;

  if (lessonId.startsWith("l-")) {
    const mapping = await loadLessonIdMapping();
    const hit = mapping[lessonId];
    if (hit?.primaryTargetLessonId) {
      targetId = hit.primaryTargetLessonId;
      legacyOrigin = lessonId;
    }
  }

  const levelHint = inferLevelFromLessonId(targetId);
  const searchOrder: HskLevel[] = levelHint
    ? [levelHint, ...([1, 2, 3, 4, 5, 6] as HskLevel[]).filter((l) => l !== levelHint)]
    : [1, 2, 3, 4, 5, 6];

  for (const lv of searchOrder) {
    const list = await loadRichLessonsForLevel(lv);
    const match = list.find((l) => l.id === targetId);
    if (match) {
      return { lesson: match, resolvedId: targetId, redirectedFromLegacyId: legacyOrigin };
    }
  }

  const fallbackIndex = await loadLessonIndex();
  const rawMatch = fallbackIndex.find((l) => l.id === lessonId || l.id === targetId) ?? null;
  return {
    lesson: rawMatch as LessonRich | null,
    resolvedId: rawMatch?.id ?? targetId,
    redirectedFromLegacyId: legacyOrigin
  };
}
