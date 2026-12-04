import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { HanziEntry, StrokeCharData, VocabEntry } from "@domain/schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");

describe("HSK 3.0 Official Dataset Coverage (M03)", () => {
  it("contains exact 5,400 HSK 1-6 vocabulary entries matching official cumulative milestones", () => {
    const vocab = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "vocab", "hsk-all.json"), "utf8")
    ) as VocabEntry[];

    expect(vocab).toHaveLength(5400);

    const byLv: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const v of vocab) {
      byLv[v.hskLevel] = (byLv[v.hskLevel] ?? 0) + 1;
      expect(v.simplified.length).toBeGreaterThan(0);
      expect(v.pinyinDisplay.length).toBeGreaterThan(0);
      expect(v.viMeaning.length).toBeGreaterThan(0);
    }
    expect(byLv[1]).toBe(300);
    expect(byLv[2]).toBe(200);
    expect(byLv[3]).toBe(500);
    expect(byLv[4]).toBe(1000);
    expect(byLv[5]).toBe(1600);
    expect(byLv[6]).toBe(1800);
  });

  it("contains exact 1,940 recognition and 700 writing Hanzi with 100% offline stroke data", () => {
    const hanzi = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "hanzi", "hsk-all.json"), "utf8")
    ) as HanziEntry[];

    expect(hanzi).toHaveLength(1940);

    const recCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const writeCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const h of hanzi) {
      recCounts[h.recognitionLevel] = (recCounts[h.recognitionLevel] ?? 0) + 1;
      if (h.writingLevel) {
        writeCounts[h.writingLevel] = (writeCounts[h.writingLevel] ?? 0) + 1;
      }
    }

    expect(recCounts).toEqual({ 1: 246, 2: 125, 3: 284, 4: 441, 5: 431, 6: 413 });
    expect(writeCounts).toEqual({ 1: 0, 2: 100, 3: 150, 4: 150, 5: 150, 6: 150 });

    let totalStrokeEntries = 0;
    for (const lv of [1, 2, 3, 4, 5, 6]) {
      const shard = JSON.parse(
        fs.readFileSync(path.join(DATA_DIR, "strokes", `hsk${lv}.json`), "utf8")
      ) as Record<string, StrokeCharData>;
      for (const [ch, data] of Object.entries(shard)) {
        expect(ch.length).toBe(1);
        expect(data.strokes.length).toBeGreaterThan(0);
        expect(data.medians.length).toBe(data.strokes.length);
        totalStrokeEntries++;
      }
    }
    expect(totalStrokeEntries).toBe(1940);
  });
});
