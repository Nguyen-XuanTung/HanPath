import { afterEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadStoryById, type StoryCatalogue } from "../../src/infrastructure/data/storyV3";
import type { StoryItem, SerialStoryBible } from "../../src/domain/schemas";

const base = join(process.cwd(),"public","data");
const read = <T,>(name: string): T => JSON.parse(readFileSync(join(base,name),"utf8")) as T;
const index = read<StoryCatalogue>("stories-v3/catalogue-v1.json");
afterEach(() => vi.unstubAllGlobals());

test("keeps every original story, chapter sequence and complete payload exactly", () => {
  const shorts = read<StoryItem[]>("discovery/stories-short.json");
  const {chapters, seriesBibles} = read<{chapters:StoryItem[];seriesBibles:SerialStoryBible[]}>("discovery/stories-serial.json");
  const originals = new Map([...shorts,...chapters].map(s=>[s.id,s]));
  expect([shorts.length,seriesBibles.length,chapters.length]).toEqual([600,30,300]);
  expect(new Set(index.entries.map(s=>s.id))).toEqual(new Set(originals.keys()));
  const seen = new Set<string>();
  for (const [packIndex,file] of index.packs.entries()) {
    const rows = read<StoryItem[]>("stories-v3/"+file);
    expect(rows.length).toBeLessThanOrEqual(10);
    for (const row of rows) {
      expect(seen.has(row.id)).toBe(false);
      seen.add(row.id);
      expect(row).toEqual(originals.get(row.id));
      expect(index.entries.find(s=>s.id===row.id)?.pack).toBe(packIndex);
    }
  }
  expect(seen.size).toBe(900);
  for (const series of seriesBibles) expect(index.seriesBibles.find(s=>s.seriesId===series.seriesId)?.chapterIds).toEqual(series.chapterIds);
});

test("keeps the uncompressed catalogue below 250 kB and contains no full story sentences", () => {
  expect(Buffer.byteLength(JSON.stringify(index))).toBeLessThan(250_000);
  for(const entry of index.entries) expect(entry).not.toHaveProperty("sentences");
});

test("unknown links make no document request; neighbouring chapters reuse their own pack", async () => {
  const fetcher=vi.fn(async(url:string)=>({ok:true,json:async()=>read<StoryItem[]>(url.replace("/data/",""))}));
  vi.stubGlobal("fetch",fetcher);
  expect(await loadStoryById("not-a-story",index)).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
  const series=index.seriesBibles[0]!;
  for(const id of series.chapterIds.slice(0,2)) expect((await loadStoryById(id,index))?.id).toBe(id);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(String(fetcher.mock.calls[0]?.[0])).toMatch(/^\/data\/stories-v3\/pack-[a-f0-9]{16}\.json$/);
});
