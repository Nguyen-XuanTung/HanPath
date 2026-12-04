import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  buildDailyChineseSession,
  DAILY_DURATION_PRESETS,
  getDailyStepsForDuration
} from "@domain/daily-chinese/dailySessionEngine";
import { buildDailyStudyPlan } from "@domain/curriculum/studyPlanEngine";
import type {
  GrammarPoint,
  HanziEntry,
  IllustratedConversation,
  Lesson,
  ReadingPassage,
  SpeakingTask,
  TopicEntry,
  VocabEntry,
  WritingTask
} from "@domain/schemas";

const DATA = path.join(process.cwd(), "public", "data");
function readJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(DATA, rel), "utf8")) as T;
}

describe("Mobile-First Short Sessions & Duration Scaling", () => {
  it("supports all 6 session duration presets (5, 10, 15, 30, 60, 90 min) with compact step mapping", () => {
    expect(DAILY_DURATION_PRESETS).toEqual([5, 10, 15, 30, 60, 90]);
    expect(getDailyStepsForDuration(5).map((s) => s.id)).toEqual(["review", "vocab", "exit_check"]);
    expect(getDailyStepsForDuration(10).map((s) => s.id)).toEqual([
      "review",
      "vocab",
      "grammar",
      "exit_check"
    ]);
    expect(getDailyStepsForDuration(15).map((s) => s.id)).toEqual([
      "review",
      "vocab",
      "hanzi",
      "grammar",
      "exit_check"
    ]);
    expect(getDailyStepsForDuration(30)).toHaveLength(9);
    expect(getDailyStepsForDuration(90)).toHaveLength(9);
  });

  it("scales vocab/exit workload across 5m vs 60m sessions and respects 5-min study planner", () => {
    const datasets = {
      topics: readJson<TopicEntry[]>("topics.json"),
      vocabs: readJson<VocabEntry[]>("vocab/hsk2.json"),
      hanzis: readJson<HanziEntry[]>("hanzi/hsk-all.json"),
      grammars: readJson<GrammarPoint[]>("grammar/hsk1-6.json"),
      lessons: readJson<Lesson[]>("lessons.json"),
      conversations: readJson<IllustratedConversation[]>("visual/conversations.json"),
      readings: readJson<ReadingPassage[]>("readings.json"),
      writings: readJson<WritingTask[]>("writings.json"),
      speakings: readJson<SpeakingTask[]>("speakings.json")
    };

    const p5 = buildDailyChineseSession({
      dateKey: "2026-12-04",
      currentLevel: 2,
      dailyMinutes: 5,
      includeListening: false,
      fsrsCards: [],
      errors: [],
      datasets
    });
    expect(p5.activeSteps).toHaveLength(3);
    expect(p5.targetVocabs).toHaveLength(2);
    expect(p5.exitQuestions).toHaveLength(2);

    const p60 = buildDailyChineseSession({
      dateKey: "2026-12-04",
      currentLevel: 2,
      dailyMinutes: 60,
      includeListening: true,
      fsrsCards: [],
      errors: [],
      datasets
    });
    expect(p60.activeSteps).toHaveLength(9);
    expect(p60.targetVocabs).toHaveLength(5);
    expect(p60.exitQuestions).toHaveLength(3);

    const shortPlan = buildDailyStudyPlan({
      currentLevel: 2,
      targetLevel: 6,
      dailyMinutes: 5,
      targetMonths: 20,
      includeListening: false,
      cards: [],
      errors: []
    });
    expect(shortPlan.totalMinutes).toBe(5);
    expect(shortPlan.blocks.some((b) => b.id === "listening")).toBe(false);
  });
});
