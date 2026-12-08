import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type {
  ExamPoolQuestion,
  GrammarPoint,
  HanziEntry,
  Lesson,
  TranslationItem,
  VocabEntry
} from "@domain/schemas";

const DATA_DIR = path.join(process.cwd(), "public", "data");

describe("Pedagogical Quality Remediation & 7 Rescue Buttons (M33)", () => {
  it("strips 100% of CC-CEDICT leaks and ensures basicExample on all 5,400 vocab entries", () => {
    const vocab = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "vocab", "hsk-all.json"), "utf8")) as VocabEntry[];
    const hanzi = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "hanzi", "hsk-all.json"), "utf8")) as HanziEntry[];

    expect(vocab).toHaveLength(5400);
    for (const v of vocab) {
      expect(v.viMeaning).not.toContain("LT:");
      expect(v.viMeaning).not.toContain("CL:");
      expect(v.viMeaning).not.toContain("[");
      expect(v.basicExample?.zh.length).toBeGreaterThan(2);
    }
    for (const h of hanzi) {
      expect(h.viMeaning).not.toContain("LT:");
      expect(h.viMeaning).not.toContain("[");
    }
  });

  it("eliminates grammar stubs, cloned lesson dialogues, duplicate translations, and exam-pool bottlenecks", () => {
    const grammar = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "grammar", "hsk1-6.json"), "utf8")) as GrammarPoint[];
    const lessons = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "lessons.json"), "utf8")) as Lesson[];
    const translations = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "translations.json"), "utf8")) as TranslationItem[];
    const examPool = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "exam-pool.json"), "utf8")) as ExamPoolQuestion[];

    expect(grammar.every((g) => !g.simpleMeaningVi.startsWith("Mục ngữ pháp chính thức HSK"))).toBe(true);
    expect(grammar.every((g) => g.easyExamples.length > 0 && !g.easyExamples[0]!.pinyin.includes("Tham khảo"))).toBe(true);
    expect(lessons.every((l) => !l.dialogue.lines[0]!.zh.startsWith("A：请问，我们今天先学习“"))).toBe(true);
    expect(new Set(translations.map((t) => t.zh)).size).toBe(translations.length);
    expect(new Set(examPool.map((q) => q.stimulusZh)).size).toBeGreaterThanOrEqual(1100);
  });

  it("exposes all 7 functional offline rescue buttons directly in LessonPlayerPage.tsx", () => {
    const playerSrc = fs.readFileSync(path.join(process.cwd(), "src", "ui", "pages", "LessonPlayerPage.tsx"), "utf8");
    const rescueSrc = fs.readFileSync(path.join(process.cwd(), "src", "ui", "components", "LessonRescueSection.tsx"), "utf8");
    expect(playerSrc).toContain("RESCUE_BUTTONS");
    expect(playerSrc).toContain("LessonRescueSection");
    for (const label of [
      "Tôi chưa hiểu",
      "Giải thích lại",
      "Cho ví dụ dễ hơn",
      "Cho thêm hình minh họa",
      "Tại sao câu này sai?",
      "Luyện thêm",
      "Ôn kiến thức liên quan"
    ]) {
      expect(rescueSrc).toContain(label);
    }
  });
});
