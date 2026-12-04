import type { HskLevel, VocabEntry } from "@domain/schemas";

const levelCache = new Map<HskLevel, VocabEntry[]>();
let allCache: VocabEntry[] | null = null;

/**
 * Tải từ vựng theo từng cấp HSK thay vì ép tải tệp gộp 18 MB khi học trên mạng di động.
 */
export async function loadVocabForLevel(level: HskLevel): Promise<VocabEntry[]> {
  const hit = levelCache.get(level);
  if (hit) return hit;
  if (allCache) {
    const sliced = allCache.filter((v) => v.hskLevel === level);
    levelCache.set(level, sliced);
    return sliced;
  }
  try {
    const res = await fetch(`/data/vocab/hsk${level}.json`);
    if (!res.ok) return [];
    const data = (await res.json()) as VocabEntry[];
    if (Array.isArray(data)) {
      levelCache.set(level, data);
      return data;
    }
  } catch {
    return [];
  }
  return [];
}

export async function loadVocabForLevels(levels: HskLevel[]): Promise<VocabEntry[]> {
  const unique = Array.from(new Set(levels));
  const lists = await Promise.all(unique.map((lv) => loadVocabForLevel(lv)));
  return lists.flat();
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
