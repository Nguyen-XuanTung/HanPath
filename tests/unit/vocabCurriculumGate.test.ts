import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeTextCoverage } from "@domain/curriculum/vocabCoverageEngine";
import type { VocabEntry } from "@domain/schemas";

const ROOT = process.cwd();
const GATE_SCRIPT = path.join(ROOT, "scripts", "validate_vocab_curriculum.py");
const FIXTURE_ROOT = path.join(ROOT, "tests", "fixtures", "vc_quality_gate_bad");

function runGateOnFixture(subdir: string) {
  const res = spawnSync("python", [GATE_SCRIPT, "--fixture-dir", path.join(FIXTURE_ROOT, subdir)], {
    encoding: "utf8"
  });
  return { code: res.status ?? 1, output: `${res.stdout}\n${res.stderr}` };
}

describe("VC04 Content Quality Gate & Coverage Engine", () => {
  it("rejects vocab with missing target word, subject-swap clone, and fake human_reviewed status", () => {
    const r = runGateOnFixture("bad_vocab");
    expect(r.code).not.toBe(0);
    expect(r.output).toContain("VOCAB_MISSING_TARGET");
    expect(r.output).toContain("VOCAB_SUBJECT_SWAP_CLONE");
    expect(r.output).toContain("FAKE_HUMAN_REVIEW");
  });

  it("rejects hanzi with empty radicalMeaningVi, empty components, template mnemonic slop, and fake human_reviewed", () => {
    const r = runGateOnFixture("bad_hanzi");
    expect(r.code).not.toBe(0);
    expect(r.output).toContain("HANZI_RADICAL");
    expect(r.output).toContain("HANZI_COMPS");
    expect(r.output).toContain("HANZI_MNEMONIC_SLOP");
    expect(r.output).toContain("FAKE_HUMAN_REVIEW");
  });

  it("rejects lessons out of vocab bounds, missing speaking/listening/writing, and reading copied from dialogue", () => {
    const r = runGateOnFixture("bad_lesson");
    expect(r.code).not.toBe(0);
    expect(r.output).toContain("LESSON_BOUNDS");
    expect(r.output).toContain("LESSON_LISTENING");
    expect(r.output).toContain("LESSON_SPEAKING_COUNT");
    expect(r.output).toContain("READING_COPIED_DIALOGUE");
    expect(r.output).toContain("LESSON_WRITING");
  });

  it("classifies tokens across the 6 coverage buckets and measures multi-factor difficulty", () => {
    const makeVocab = (id: string, simplified: string, hskLevel: 1 | 2 | 3 | 4 | 5 | 6): VocabEntry => ({
      id,
      hskLevel,
      legacyHsk2Level: null,
      simplified,
      traditional: simplified,
      homographIndex: null,
      levelLabel: String(hskLevel),
      pinyinDisplay: "test",
      pinyinNumbered: "test1",
      pinyinPlain: "test",
      pos: "动",
      posVi: "Động từ",
      viMeaning: simplified,
      hanViet: null,
      hanVietWarning: null,
      senses: [{ senseId: `${id}-s1`, pos: "动", viMeaning: simplified, usageContext: "test", register: "neutral", collocations: [], commonPhrases: [], examples: [] }],
      collocations: [],
      commonPhrases: [],
      nearSynonyms: [],
      antonyms: [],
      componentChars: [],
      audioType: "tts",
      provenance: { sourceId: "test", sourceVersion: "1", verificationStatus: "automated_checked" }
    });

    const vocabByWord = new Map<string, VocabEntry[]>([
      ["我", [makeVocab("v-1", "我", 1)]],
      ["喜欢", [makeVocab("v-2", "喜欢", 1)]],
      ["听", [makeVocab("v-3", "听", 1)]],
      ["音乐", [makeVocab("v-4", "音乐", 2)]],
      ["探讨", [makeVocab("v-5", "探讨", 5)]]
    ]);

    const res = analyzeTextCoverage("我喜欢和林娜一起听音乐并探讨文化。", {
      targetLevel: 2,
      currentLessonWordIds: new Set(["v-2", "v-4"]),
      priorLessonWordIds: new Set(["v-1", "v-3"]),
      vocabByWord,
      properNouns: new Set(["林娜"])
    });

    expect(res.uniqueCurrentLessonWords).toEqual(["喜欢", "音乐"]);
    expect(res.uniquePriorLessonWords).toEqual(["我", "听"]);
    expect(res.bucketCounts.higher_level).toBe(1);
    expect(res.bucketCounts.proper_noun_or_term).toBe(1);
    expect(res.difficultyReasonsVi.length).toBeGreaterThan(0);
  });
});
