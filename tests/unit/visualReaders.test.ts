import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { ReadingPassage } from "@domain/schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");
const PUBLIC_DIR = path.join(process.cwd(), "public");

describe("Illustrated Graded Readers & 12 Continuous Series (M31)", () => {
  it("provides >= 400 illustrated readings, 12 x 10-chapter series, ascending length, and zero M21 clones", () => {
    const readings = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "readings.json"), "utf8")
    ) as ReadingPassage[];

    expect(readings.length).toBeGreaterThanOrEqual(400);

    const uniqueAssets = new Set(readings.map((r) => r.assetPath).filter(Boolean));
    expect(uniqueAssets.size).toBe(readings.length);

    const seriesMap = new Map<string, number[]>();
    for (const r of readings) {
      expect(r.assetPath?.startsWith("/assets/reading/")).toBe(true);
      expect(r.sentences[0]?.zh.startsWith("A：最近我们都在讨论“")).toBe(false);
      expect(r.sentences[0]?.zh.startsWith("各位同学请注意，本周有关")).toBe(false);
      for (const q of r.questions) {
        expect(q.evidenceSentenceIndex).toBeGreaterThanOrEqual(0);
        expect(q.evidenceSentenceIndex).toBeLessThan(r.sentences.length);
      }
      if (r.seriesId) {
        const list = seriesMap.get(r.seriesId) ?? [];
        list.push(r.chapterNumber ?? 0);
        seriesMap.set(r.seriesId, list);
      }
    }

    expect(seriesMap.size).toBe(12);
    for (const chapters of seriesMap.values()) {
      expect(chapters.slice().sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }

    const avgLen = (lv: number) => {
      const items = readings.filter((r) => r.hskLevel === lv);
      return items.reduce((s, r) => s + r.charCount, 0) / Math.max(1, items.length);
    };

    expect(avgLen(1)).toBeLessThan(avgLen(3));
    expect(avgLen(3)).toBeLessThan(avgLen(5));
    expect(avgLen(5)).toBeLessThan(avgLen(6));
    expect(avgLen(6)).toBeGreaterThanOrEqual(700);

    for (const r of readings.slice(0, 25)) {
      const diskPath = path.join(PUBLIC_DIR, r.assetPath!.replace(/^\//, ""));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.readFileSync(diskPath, "utf8").startsWith("<svg")).toBe(true);
    }
  });
});
