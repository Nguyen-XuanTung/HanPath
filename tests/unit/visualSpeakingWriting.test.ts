import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { PictureSpeaking, PictureWriting } from "@domain/schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");
const PUBLIC_DIR = path.join(process.cwd(), "public");

describe("Picture Speaking (300) & Picture Writing (200) Labs (M30)", () => {
  it("provides 300 distinct Picture Speaking items balanced across HSK 1-2, 3-4, 5-6 with valid SVG files", () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "visual", "picture-speaking.json"), "utf8")
    ) as PictureSpeaking[];

    expect(items.length).toBeGreaterThanOrEqual(300);
    expect(items.filter((x) => x.hskLevel <= 2).length).toBeGreaterThanOrEqual(100);
    expect(items.filter((x) => x.hskLevel >= 3 && x.hskLevel <= 4).length).toBeGreaterThanOrEqual(100);
    expect(items.filter((x) => x.hskLevel >= 5).length).toBeGreaterThanOrEqual(100);

    expect(new Set(items.map((x) => x.assetPath)).size).toBe(items.length);
    expect(new Set(items.map((x) => x.sampleResponseZh)).size).toBe(items.length);

    expect(items.some((x) => x.examAlignment === "practice_only")).toBe(true);
    expect(items.some((x) => x.examAlignment === "hskk_intermediate_part2")).toBe(true);
    expect(items.some((x) => x.examAlignment === "hskk_advanced_part3")).toBe(true);

    for (const item of items.slice(0, 30)) {
      const diskPath = path.join(PUBLIC_DIR, item.assetPath.replace(/^\//, ""));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.readFileSync(diskPath, "utf8").startsWith("<svg")).toBe(true);
    }
  });

  it("provides 200 distinct Picture Writing items including sequence_order strips and valid SVGs", () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "visual", "picture-writing.json"), "utf8")
    ) as PictureWriting[];

    expect(items.length).toBeGreaterThanOrEqual(200);
    expect(new Set(items.map((x) => x.assetPath)).size).toBe(items.length);
    expect(new Set(items.map((x) => x.referenceAnswerZh)).size).toBe(items.length);

    const sequences = items.filter((x) => x.writingKind === "sequence_order");
    expect(sequences.length).toBeGreaterThan(0);
    for (const sq of sequences) {
      expect(sq.sequencePanels.length).toBe(4);
      expect(sq.correctSequence.length).toBe(4);
    }

    for (const item of items.slice(0, 30)) {
      const diskPath = path.join(PUBLIC_DIR, item.assetPath.replace(/^\//, ""));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.readFileSync(diskPath, "utf8").startsWith("<svg")).toBe(true);
    }
  });
});
