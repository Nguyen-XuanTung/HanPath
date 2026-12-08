import type {
  GrammarComparisonGroup,
  GrammarExercise,
  GrammarHandbookDetail,
  GrammarPoint,
  GrammarWordUsageEntry,
  HskLevel,
  VisualGrammar
} from "@domain/schemas";

let indexCache: GrammarPoint[] | null = null;
const handbookCache = new Map<HskLevel, GrammarHandbookDetail[]>();
const exerciseCache = new Map<HskLevel, GrammarExercise[]>();
let comparisonsCache: GrammarComparisonGroup[] | null = null;
let wordUsageCache: GrammarWordUsageEntry[] | null = null;
let diagramsCache: VisualGrammar[] | null = null;

async function fetchJsonOrEmpty<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function loadGrammarIndex(): Promise<GrammarPoint[]> {
  if (indexCache) return indexCache;
  const data = await fetchJsonOrEmpty<GrammarPoint[]>("/data/grammar/hsk1-6.json", []);
  if (Array.isArray(data) && data.length > 0) {
    indexCache = data;
  }
  return data;
}

export async function loadGrammarHandbookForLevel(
  level: HskLevel
): Promise<GrammarHandbookDetail[]> {
  const hit = handbookCache.get(level);
  if (hit) return hit;
  const data = await fetchJsonOrEmpty<GrammarHandbookDetail[]>(
    `/data/grammar/handbook-hsk${level}.json`,
    []
  );
  if (Array.isArray(data) && data.length > 0) {
    handbookCache.set(level, data);
  }
  return data;
}

export async function loadGrammarHandbookById(
  id: string,
  levelHint?: HskLevel
): Promise<GrammarHandbookDetail | null> {
  const searchOrder: HskLevel[] = levelHint
    ? [levelHint, ...([1, 2, 3, 4, 5, 6] as HskLevel[]).filter((l) => l !== levelHint)]
    : [1, 2, 3, 4, 5, 6];

  for (const lv of searchOrder) {
    const items = await loadGrammarHandbookForLevel(lv);
    const match = items.find((g) => g.id === id);
    if (match) return match;
  }
  return null;
}

export async function loadGrammarExercisesForLevel(
  level: HskLevel
): Promise<GrammarExercise[]> {
  const hit = exerciseCache.get(level);
  if (hit) return hit;
  const data = await fetchJsonOrEmpty<GrammarExercise[]>(
    `/data/grammar/exercises-hsk${level}.json`,
    []
  );
  if (Array.isArray(data) && data.length > 0) {
    exerciseCache.set(level, data);
  }
  return data;
}

export async function loadGrammarComparisons(): Promise<GrammarComparisonGroup[]> {
  if (comparisonsCache) return comparisonsCache;
  const data = await fetchJsonOrEmpty<GrammarComparisonGroup[]>(
    "/data/grammar/comparisons.json",
    []
  );
  if (Array.isArray(data) && data.length > 0) {
    comparisonsCache = data;
  }
  return data;
}

export async function loadGrammarWordUsageIndex(): Promise<GrammarWordUsageEntry[]> {
  if (wordUsageCache) return wordUsageCache;
  const data = await fetchJsonOrEmpty<GrammarWordUsageEntry[]>(
    "/data/grammar/word-usage-index.json",
    []
  );
  if (Array.isArray(data) && data.length > 0) {
    wordUsageCache = data;
  }
  return data;
}

export async function loadGrammarDiagrams(): Promise<VisualGrammar[]> {
  if (diagramsCache) return diagramsCache;
  const data = await fetchJsonOrEmpty<VisualGrammar[]>(
    "/data/visual/grammar-diagrams.json",
    []
  );
  if (Array.isArray(data) && data.length > 0) {
    diagramsCache = data;
  }
  return data;
}
