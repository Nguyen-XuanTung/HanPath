import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { GrammarPoint, IllustratedHanzi, VisualGrammar } from "@domain/schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");

describe("Illustrated Hanzi & Visual Grammar (M28)", () => {
  it("provides at least 300 distinct Hanzi illustrations separating attested origin, modern structure, and mnemonic", () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "visual", "hanzi-illustrations.json"), "utf8")
    ) as IllustratedHanzi[];
    expect(items.length).toBeGreaterThanOrEqual(300);

    const uniquePaths = new Set(items.map((x) => x.assetPath));
    expect(uniquePaths.size).toBe(items.length);

    for (const item of items.slice(0, 50)) {
      expect(item.attestedOriginVi.length).toBeGreaterThan(5);
      expect(item.modernStructureVi.length).toBeGreaterThan(5);
      expect(item.mnemonicTipVi.length).toBeGreaterThan(5);
    }
  });

  it("provides at least 250 distinct Grammar diagrams linked to real HSK 1-6 grammar IDs", () => {
    const diagrams = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "visual", "grammar-diagrams.json"), "utf8")
    ) as VisualGrammar[];
    const grammarList = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, "grammar", "hsk1-6.json"), "utf8")
    ) as GrammarPoint[];
    const gIds = new Set(grammarList.map((g) => g.id));

    expect(diagrams.length).toBeGreaterThanOrEqual(250);
    const uniquePaths = new Set(diagrams.map((d) => d.assetPath));
    expect(uniquePaths.size).toBe(diagrams.length);

    for (const d of diagrams) {
      expect(gIds.has(d.grammarId)).toBe(true);
      expect(d.explanationVi.length).toBeGreaterThan(5);
    }
  });
});
