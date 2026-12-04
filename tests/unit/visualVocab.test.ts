import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  VISUAL_VOCAB_DRILL_MODES,
  buildVocabDrill,
  evaluateVocabDrillResponse
} from "@domain/vocabulary/vocabPracticeEngine";
import type { VocabEntry } from "@domain/schemas";

const VOCAB_PATH = path.join(process.cwd(), "public", "data", "vocab", "hsk-all.json");
const vocabAll = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8")) as VocabEntry[];

describe("Visual Vocabulary Academy (M27)", () => {
  it("attaches at least 1,500 distinct local visual assets to concrete HSK words", () => {
    const withVisual = vocabAll.filter((v) => Boolean(v.assetId && v.assetPath));
    expect(withVisual.length).toBeGreaterThanOrEqual(1500);

    const uniquePaths = new Set(withVisual.map((v) => v.assetPath));
    expect(uniquePaths.size).toBe(withVisual.length);
  });

  it("supports all 9 visual drill modes including active sentence and writing modes", () => {
    expect(VISUAL_VOCAB_DRILL_MODES).toHaveLength(9);
    const pool = vocabAll.filter((v) => Boolean(v.assetPath && v.assetId)).slice(0, 30);
    const target = pool[0]!;

    for (const meta of VISUAL_VOCAB_DRILL_MODES) {
      const drill = buildVocabDrill(target, meta.mode, pool);
      expect(drill.mode).toBe(meta.mode);
      if (meta.mode === "image_make_sentence" || meta.mode === "image_describe_action") {
        expect(evaluateVocabDrillResponse(drill, `我今天看到${target.simplified}了。`)).toBe(true);
        expect(evaluateVocabDrillResponse(drill, target.simplified)).toBe(false);
      } else if (drill.inputType === "image_choice") {
        expect(drill.imageOptions?.length).toBeGreaterThanOrEqual(2);
        expect(evaluateVocabDrillResponse(drill, target.simplified)).toBe(true);
      } else {
        expect(evaluateVocabDrillResponse(drill, drill.acceptedAnswers[0] ?? "")).toBe(true);
      }
    }
  });
});
