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

export async function loadVocabById(
  vocabId: string,
  levelHint?: HskLevel
): Promise<VocabEntry | null> {
  const order: HskLevel[] = levelHint
    ? [levelHint, ...([1, 2, 3, 4, 5, 6] as HskLevel[]).filter((l) => l !== levelHint)]
    : [1, 2, 3, 4, 5, 6];
  for (const lv of order) {
    const list = await loadVocabForLevel(lv);
    const match = list.find((v) => v.id === vocabId);
    if (match) return match;
  }
  return null;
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
