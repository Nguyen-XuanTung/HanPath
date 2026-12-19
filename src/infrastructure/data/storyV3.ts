import { addOriginalSeries, bowlChapters } from "./storyFlagships";
import type { SerialStoryBible, StoryItem } from "@domain/schemas";

export type StorySummary = Pick<StoryItem, "id" | "titleZh" | "titleVi" | "hskLevel" | "genre" | "seriesId" | "chapterNumber"> & { graded: boolean; pack: number };
export type StorySeriesSummary = Pick<SerialStoryBible, "seriesId" | "titleZh" | "titlePinyin" | "titleVi" | "primaryHskLevel" | "totalChapters" | "premiseVi" | "chapterIds">;
export interface StoryCatalogue { version: 1; entries: StorySummary[]; seriesBibles: StorySeriesSummary[]; packs: string[] }

const base = "/data/stories-v3/";
let catalogue: Promise<StoryCatalogue> | undefined;
const cache = new Map<string, Promise<StoryItem[]>>();

async function json<T>(name: string): Promise<T> {
  const response = await fetch(base + name);
  if (!response.ok) throw new Error("Không thể tải dữ liệu truyện.");
  return response.json() as Promise<T>;
}
export function loadStoryCatalogue(): Promise<StoryCatalogue> {
  return catalogue ??= json<StoryCatalogue>("catalogue-v1.json").then(m => {
    if (m.version !== 1 || !Array.isArray(m.entries) || !Array.isArray(m.seriesBibles) || !Array.isArray(m.packs)) throw new Error("Danh mục truyện không hợp lệ.");
    return addOriginalSeries(m);
  }).catch((error: unknown) => { catalogue = undefined; throw error; });
}
export async function loadStoryById(id: string, manifest: StoryCatalogue): Promise<StoryItem | null> {
  const original = bowlChapters.find(c => c.id === id);
  if (original) return original;
  const meta = manifest.entries.find(s => s.id === id);
  if (!meta) return null;
  const name = manifest.packs[meta.pack];
  if (!name || !/^pack-[a-f0-9]{16}\.json$/.test(name)) throw new Error("Gói truyện không hợp lệ.");
  let pending = cache.get(name);
  if (!pending) {
    pending = json<StoryItem[]>(name).then(rows => {
      if (!Array.isArray(rows)) throw new Error("Gói truyện không hợp lệ.");
      return rows;
    });
    cache.set(name, pending);
    const current = pending;
    void current.catch(() => { if (cache.get(name) === current) cache.delete(name); });
    if (cache.size > 3) cache.delete(cache.keys().next().value as string);
  }
  const story = (await pending).find(row => row.id === id);
  if (!story || !Array.isArray(story.sentences)) throw new Error("Không thấy nội dung trong gói truyện.");
  return story;
}
