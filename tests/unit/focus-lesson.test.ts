import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { HanPathDatabase, type LessonProgressRecord } from "@db/hanpathDb";
import { scheduleLearnedWords } from "@domain/fsrs/learnedWords";
import { findFocusLesson } from "@ui/components/learn/focusLesson";

const publicDir = path.resolve(__dirname, "../../public");
const fresh = () => new HanPathDatabase(`hanpath_focus_${Date.now()}_${Math.random().toString(36).slice(2)}`);
const progress = (lessonId: string, over: Partial<LessonProgressRecord>): LessonProgressRecord => ({
  lessonId, hskLevel: Number(lessonId[5]) as LessonProgressRecord["hskLevel"], currentStep: 0, completedSteps: [],
  completedAt: null, lastStudiedAt: "2026-12-01T00:00:00.000Z", score: 0, ...over
});

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const file = path.join(publicDir, url.split("?")[0]!);
    if (!existsSync(file)) return { ok: false, status: 404, json: async () => null };
    return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(file, "utf8")) };
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("findFocusLesson", () => {
  it("starts a new learner on the first lesson of the level, first group", async () => {
    const db = fresh();
    const focus = await findFocusLesson(db, 1);
    expect(focus?.lesson.id).toBe("hp3-h1-01");
    expect(focus?.groupIndex).toBe(0);
    expect(focus?.newIds).toEqual(focus?.groups[0]?.vocabIds);
    expect(focus?.overlay?.id).toBe("hp3-h1-01");
  });

  it("moves to the next group once every word of a group has a card, without touching cards", async () => {
    const db = fresh();
    const first = await findFocusLesson(db, 1);
    const group = first!.groups[0]!.vocabIds;
    await scheduleLearnedWords(db, group.map((id) => ({ id, level: 1 })));
    const cardsBefore = await db.fsrsCards.count();
    const next = await findFocusLesson(db, 1);
    expect(next?.lesson.id).toBe("hp3-h1-01");
    expect(next?.groupIndex).toBe(1);
    expect(next?.newIds.some((id) => group.includes(id))).toBe(false);
    expect(await db.fsrsCards.count()).toBe(cardsBefore);
  });

  it("follows the unfinished lesson studied most recently, whatever the level argument", async () => {
    const db = fresh();
    await db.lessonProgress.bulkPut([
      progress("hp3-h1-03", { lastStudiedAt: "2026-12-10T08:00:00.000Z" }),
      progress("hp3-h2-05", { lastStudiedAt: "2026-12-18T08:00:00.000Z" }),
      progress("hp3-h2-06", { lastStudiedAt: "2026-12-19T08:00:00.000Z", completedAt: "2026-12-19T09:00:00.000Z" })
    ]);
    expect((await findFocusLesson(db, 1))?.lesson.id).toBe("hp3-h2-05");
  });

  it("skips completed lessons when nothing is open", async () => {
    const db = fresh();
    await db.lessonProgress.put(progress("hp3-h1-01", { completedAt: "2026-12-02T00:00:00.000Z" }));
    expect((await findFocusLesson(db, 1))?.lesson.id).toBe("hp3-h1-02");
  });
});
