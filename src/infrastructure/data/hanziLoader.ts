import type { ComponentFamily, HanziEntry, WordFamily } from "@domain/schemas";

let hanziCache: HanziEntry[] | null = null;
let componentFamiliesCache: ComponentFamily[] | null = null;
let wordFamiliesCache: WordFamily[] | null = null;

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function loadHanziAll(): Promise<HanziEntry[]> {
  if (hanziCache) return hanziCache;
  const data = await fetchJsonSafe<HanziEntry[]>("/data/hanzi/hsk-all.json", []);
  if (Array.isArray(data) && data.length > 0) {
    hanziCache = data;
  }
  return data;
}

export async function loadComponentFamilies(): Promise<ComponentFamily[]> {
  if (componentFamiliesCache) return componentFamiliesCache;
  const data = await fetchJsonSafe<ComponentFamily[]>(
    "/data/hanzi/component-families.json",
    []
  );
  if (Array.isArray(data) && data.length > 0) {
    componentFamiliesCache = data;
  }
  return data;
}

export async function loadWordFamilies(): Promise<WordFamily[]> {
  if (wordFamiliesCache) return wordFamiliesCache;
  const data = await fetchJsonSafe<WordFamily[]>("/data/vocab/word-families.json", []);
  if (Array.isArray(data) && data.length > 0) {
    wordFamiliesCache = data;
  }
  return data;
}
