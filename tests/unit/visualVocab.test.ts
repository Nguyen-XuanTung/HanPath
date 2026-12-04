import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  VISUAL_VOCAB_DRILL_MODES,
  buildVocabDrill,
  evaluateVocabDrillResponse
} from "@domain/vocabulary/vocabPracticeEngine";
import type { VisualAsset, VocabEntry } from "@domain/schemas";

const VOCAB_PATH = path.join(process.cwd(), "public", "data", "vocab", "hsk-all.json");
const MANIFEST_PATH = path.join(process.cwd(), "ASSET_MANIFEST.json");
const vocabAll = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8")) as VocabEntry[];
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as { assets: VisualAsset[] };

const ABSTRACT_OR_FUNCTION_WORDS = new Set([
  "是", "会", "可以", "能", "对", "去", "和", "里", "从", "帮", "班",
  "服务", "的", "了", "着", "过", "吗", "呢", "吧", "很", "太", "真"
]);

const BANNED_OPENMOJI_URLS = [
  "emoji-1F96B", // canned food previously attached to 会
  "emoji-1F5D1", // wastebasket previously attached to 可以
  "emoji-1F44A", // fist previously attached to 是
  "emoji-1F5EF", // right anger bubble previously attached to 对
  "emoji-1F500", // shuffle tracks previously attached to 洗
  "emoji-1F234", // Japanese passing button
  "emoji-1F202", // Japanese service button
  "emoji-1FAB9"  // empty nest previously attached to 家
];

describe("Visual Vocabulary Academy (M27/M38)", () => {
  it("attaches at least 1,100 verified local visual assets strictly to concrete HSK words without abstract mismatches", () => {
    const withVisual = vocabAll.filter((v) => Boolean(v.assetId && v.assetPath));
    expect(withVisual.length).toBeGreaterThanOrEqual(1100);

    const uniquePaths = new Set(withVisual.map((v) => v.assetPath));
    expect(uniquePaths.size).toBe(withVisual.length);

    const leakedAbstract = withVisual.filter((v) => ABSTRACT_OR_FUNCTION_WORDS.has(v.simplified));
    expect(leakedAbstract).toEqual([]);

    const vocabAssets = manifest.assets.filter((a) => a.category === "vocab");
    for (const badUrl of BANNED_OPENMOJI_URLS) {
      expect(vocabAssets.some((a) => a.sourceUrl.includes(badUrl))).toBe(false);
    }

    const leaksInManifest = manifest.assets.filter(
      (a) => /\[[a-z]+\d|CL:|LT:|dạng biến thể|phản động/.test(`${a.altVi} ${a.learningObjectiveVi}`)
    );
    expect(leaksInManifest).toEqual([]);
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
