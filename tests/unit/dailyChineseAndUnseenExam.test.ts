import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildDailyChineseSession, computeScaffoldPolicy } from "@domain/daily-chinese/dailySessionEngine";
import { checkExamRetakeStatus, composeUnseenAssessmentExam } from "@domain/exams/examComposer";
import { createInitialCard, scheduleFSRSReview } from "@domain/fsrs/fsrsEngine";
import { simulateLearnerJourney } from "@domain/simulation/learnerSimulator";
import type {
  ExamPoolQuestion,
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

describe("Daily Chinese Mode, Unseen Assessment & Multi-Month Simulation (M40-M41)", () => {
  it("builds cohesive Daily Chinese session with adaptive scaffold fading and includeListening=false safety", () => {
    const vocabs = readJson<VocabEntry[]>("vocab/hsk-all.json");
    const datasets = {
      topics: readJson<TopicEntry[]>("topics.json"),
      vocabs,
      hanzis: readJson<HanziEntry[]>("hanzi/hsk-all.json"),
      grammars: readJson<GrammarPoint[]>("grammar/hsk1-6.json"),
      lessons: readJson<Lesson[]>("lessons.json"),
      conversations: readJson<IllustratedConversation[]>("visual/conversations.json"),
      readings: readJson<ReadingPassage[]>("readings.json"),
      writings: readJson<WritingTask[]>("writings.json"),
      speakings: readJson<SpeakingTask[]>("speakings.json")
    };

    const plan = buildDailyChineseSession({
      dateKey: "2026-12-04",
      currentLevel: 2,
      dailyMinutes: 45,
      includeListening: false,
      fsrsCards: [],
      errors: [],
      datasets
    });

    expect(plan.includeListening).toBe(false);
    expect(plan.targetVocabs.length).toBeGreaterThanOrEqual(3);
    expect(plan.targetHanzi.length).toBeGreaterThanOrEqual(1);
    expect(plan.exitQuestions).toHaveLength(3);
    expect(plan.scaffold.pinyinOpacityMode).toBe("full");

    // Verify adaptive scaffold fades for stable HSK 4+ learner
    const strongCards = Array.from({ length: 12 }, (_, i) => {
      let c = createInitialCard({
        entityType: "vocab",
        entityId: `v-${i + 1}`,
        dimension: "meaning_recall",
        hskLevel: 4,
        nowIso: "2026-11-01T00:00:00Z"
      });
      c = scheduleFSRSReview(c, 4, new Date("2026-11-01T00:00:00Z"));
      c = scheduleFSRSReview(c, 4, new Date("2026-11-10T00:00:00Z"));
      return c;
    });
    expect(computeScaffoldPolicy(4, strongCards).pinyinOpacityMode).toBe("hidden_on_demand");
  });

  it("follows the learner's lesson: its words in lesson order and its grammar point", () => {
    const datasets = {
      topics: readJson<TopicEntry[]>("topics.json"),
      vocabs: readJson<VocabEntry[]>("vocab/hsk-all.json"),
      hanzis: readJson<HanziEntry[]>("hanzi/hsk-all.json"),
      grammars: readJson<GrammarPoint[]>("grammar/hsk1-6.json"),
      lessons: readJson<Lesson[]>("lessons.json"),
      conversations: readJson<IllustratedConversation[]>("visual/conversations.json"),
      readings: readJson<ReadingPassage[]>("readings.json"),
      writings: readJson<WritingTask[]>("writings.json"),
      speakings: readJson<SpeakingTask[]>("speakings.json")
    };
    const lessonWords = readJson<{ lessons: Record<string, string[]> }>("curriculum/lesson-words.json").lessons["hp3-h2-05"]!;
    const levelTwo = datasets.grammars.filter((g) => g.hskLevel === 2);
    const grammarId = levelTwo[levelTwo.length - 1]!.id;
    const focusIds = lessonWords.slice(2, 7);
    const base = { currentLevel: 2 as const, dailyMinutes: 45, includeListening: false, fsrsCards: [], errors: [], datasets };
    const a = buildDailyChineseSession({ ...base, dateKey: "2026-12-04", focus: { vocabIds: focusIds, grammarIds: [grammarId] } });
    const b = buildDailyChineseSession({ ...base, dateKey: "2026-12-05", focus: { vocabIds: focusIds, grammarIds: [grammarId] } });
    const ids = a.targetVocabs.map((v) => v.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).toEqual(focusIds.slice(0, ids.length));
    expect(b.targetVocabs.map((v) => v.id)).toEqual(ids);
    expect(a.targetGrammar?.id).toBe(grammarId);
  });

  it("detects exam retakes and composes unseen assessment exams cleanly", () => {
    const unseen = readJson<ExamPoolQuestion[]>("exam-unseen-assessment.json");
    const hsk2Unseen = composeUnseenAssessmentExam(2, unseen);
    expect(hsk2Unseen.descriptor.examId).toBe("hsk2-unseen-assessment");
    expect(hsk2Unseen.allQuestions).toHaveLength(60);

    const firstAttempt = checkExamRetakeStatus("hsk2-mock-01", []);
    expect(firstAttempt.isRetake).toBe(false);
    expect(firstAttempt.warningVi).toBeNull();

    const secondAttempt = checkExamRetakeStatus("hsk2-mock-01", [
      { examId: "hsk2-mock-01", takenAt: "2026-12-01T10:00:00Z" }
    ]);
    expect(secondAttempt.isRetake).toBe(true);
    expect(secondAttempt.warningVi).toContain("Cảnh báo làm lại đề đã gặp");
  });

  it("runs 30-day and 90-day hiatus learner simulations stably without dropping constraints", () => {
    const vocabs = readJson<VocabEntry[]>("vocab/hsk-all.json");
    const res = simulateLearnerJourney(
      {
        id: "test-hiatus-90d",
        labelVi: "Kiểm thử gián đoạn 90 ngày",
        startLevel: 2,
        targetLevel: 6,
        days: 90,
        dailyMinutes: 45,
        includeListening: false,
        baseForgetProb: 0.15,
        hiatusWindow: { startDay: 20, endDay: 33, newDailyMinutesAfter: 25 }
      },
      vocabs
    );
    expect(res.totalReviews).toBeGreaterThan(200);
    expect(res.includeListeningRespected).toBe(true);
    expect(res.entitiesRecognized).toBeGreaterThan(0);
  });
});
