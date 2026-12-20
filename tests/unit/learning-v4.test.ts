import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { HanPathDatabase } from "@db/hanpathDb";
import { scheduleLearnedWords, setWordHard } from "@domain/fsrs/learnedWords";
import { listSavedSentences, saveSentence, savedMarks, unsaveSentence } from "@domain/sentences/savedSentences";
import { alignHanziPinyin, normalizeYiBu } from "@domain/pinyin/sandhi";

const fresh = () => new HanPathDatabase(`hanpath_v4_${Date.now()}_${Math.random().toString(36).slice(2)}`);
const data = (p: string) => JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data", p), "utf8"));

describe("scheduleLearnedWords", () => {
  it("adds one meaning-recall card per word and never duplicates", async () => {
    const db = fresh();
    const words = [{ id: "v-147", level: 1 as const }, { id: "v-146", level: 1 as const }];
    expect(await scheduleLearnedWords(db, words, "2026-12-19T00:00:00Z")).toBe(2);
    expect(await scheduleLearnedWords(db, words, "2026-12-20T00:00:00Z")).toBe(0);
    const cards = await db.fsrsCards.toArray();
    expect(cards.map((c) => c.key).sort()).toEqual(["vocab:v-146:meaning_recall", "vocab:v-147:meaning_recall"]);
    expect(new Set(cards.map((c) => c.dimension))).toEqual(new Set(["meaning_recall"]));
  });

  it("keeps an existing card and its review history untouched", async () => {
    const db = fresh();
    await scheduleLearnedWords(db, [{ id: "v-71", level: 1 }], "2026-01-01T00:00:00Z");
    const old = (await db.fsrsCards.get("vocab:v-71:meaning_recall"))!;
    const reviewed = { ...old, reps: 7, lapses: 1, stability: 42, state: "review" as const, dueAt: "2027-02-01T00:00:00Z" };
    await db.fsrsCards.put(reviewed);
    await scheduleLearnedWords(db, [{ id: "v-71", level: 1 }, { id: "v-13", level: 1 }], "2026-12-19T00:00:00Z");
    expect(await db.fsrsCards.get("vocab:v-71:meaning_recall")).toEqual(reviewed);
    expect(await db.fsrsCards.count()).toBe(2);
  });

  it("marking a word hard keeps personal notes and does not add other dimensions", async () => {
    const db = fresh();
    await db.personalVocab.put({ entityKey: "vocab:v-82", entityType: "vocab", entityId: "v-82", hskLevel: 1, isHard: false, priorityLearn: true,
      customMnemonic: "mẹo riêng", personalNote: "ghi chú", savedExampleIds: ["x"], ownSentences: [], customTags: ["a"], updatedAt: "2026-01-01T00:00:00Z" });
    await setWordHard(db, { id: "v-82", level: 1 }, true);
    const row = (await db.personalVocab.get("vocab:v-82"))!;
    expect(row.isHard).toBe(true);
    expect(row.personalNote).toBe("ghi chú");
    expect(row.customMnemonic).toBe("mẹo riêng");
    expect(row.priorityLearn).toBe(true);
    expect((await db.fsrsCards.toArray()).map((c) => c.key)).toEqual(["vocab:v-82:meaning_recall"]);
    await setWordHard(db, { id: "v-82", level: 1 }, false);
    expect((await db.personalVocab.get("vocab:v-82"))!.isHard).toBe(false);
    expect(await db.fsrsCards.count()).toBe(1);
  });
});

describe("saved sentences", () => {
  it("saves, re-marks and archives without deleting", async () => {
    const db = fresh();
    const s = { id: "s-abc", zh: "我会说汉语。", py: "Wǒ huì shuō Hànyǔ.", vi: "Tôi biết nói tiếng Trung.", level: 1 as const, from: "test" };
    await saveSentence(db, s, "hay");
    expect(await savedMarks(db, ["s-abc", "s-none"])).toEqual({ "s-abc": "hay" });
    await saveSentence(db, s, "khó");
    expect(await savedMarks(db, ["s-abc"])).toEqual({ "s-abc": "khó" });
    expect((await listSavedSentences(db)).length).toBe(1);
    await unsaveSentence(db, "s-abc");
    expect(await listSavedSentences(db)).toEqual([]);
    expect((await db.userTemplates.get("sentence:s-abc"))?.archived).toBe(true);
  });
});

describe("v4 lesson overlays", () => {
  const index = data("curriculum/v4/index.json") as { lessons: string[] };
  for (const id of index.lessons) {
    it(`${id}: groups cover exactly the lesson's new words and lines have aligned pinyin`, () => {
      const level = Number(id.match(/^hp3-h(\d)/)![1]);
      const lesson = (data(`curriculum/v3/hsk${level}.json`).lessons as Array<{ id: string; newVocabIds: string[] }>).find((l) => l.id === id)!;
      const overlay = data(`curriculum/v4/lessons/${id}.json`);
      const ids = overlay.sessions.flatMap((s: { vocabIds: string[] }) => s.vocabIds);
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort()).toEqual([...lesson.newVocabIds].sort());
      expect(overlay.reviewStatus).toMatch(/not_native_reviewed/);
      const lines = [...overlay.dialogues.flatMap((d: { lines: unknown[] }) => d.lines), ...overlay.reading.lines, ...overlay.reflexes] as Array<{ zh: string; py: string }>;
      for (const l of lines) {
        expect(alignHanziPinyin(l.zh, l.py), l.zh).not.toBeNull();
        expect(normalizeYiBu(l.zh, l.py), l.zh).toBe(l.py);
      }
    });
  }

  it("word notes and sets only point at real vocabulary ids", () => {
    const all = new Set<string>();
    for (let l = 1; l <= 6; l++) for (const v of data(`vocab/hsk${l}.json`) as Array<{ id: string }>) all.add(v.id);
    const notes = data("curriculum/v4/word-notes.json") as Record<string, unknown>;
    for (const id of Object.keys(notes).filter((k) => !k.startsWith("_"))) expect(all.has(id), id).toBe(true);
    for (const set of data("curriculum/v4/word-sets.json") as Array<{ groups: Array<{ vocabIds: string[] }> }>)
      for (const g of set.groups) for (const id of g.vocabIds) expect(all.has(id), id).toBe(true);
  });

  it("sentence bank: every word of every level has sentences in its own lesson file", () => {
    const index = (data("curriculum/lesson-words.json") as { lessons: Record<string, string[]> }).lessons;
    // Violations are collected and asserted once: one expect per sentence made this test slow under load.
    const seen = new Set<string>();
    const wordsWithoutSentences: string[] = [], filesWithDuplicateIds: string[] = [], sentencesMissingPinyinOrVi: string[] = [], wordsInNoLesson: string[] = [];
    for (const [lesson, ids] of Object.entries(index)) {
      const file = data(`sentences/lessons/${lesson}.json`) as { words: Record<string, unknown[]>; sentences: Array<{ id: string; zh: string; py: string; vi: string }> };
      for (const id of ids) { if (!(file.words[id] ?? []).length) wordsWithoutSentences.push(`${lesson}:${id}`); seen.add(id); }
      if (new Set(file.sentences.map((s) => s.id)).size !== file.sentences.length) filesWithDuplicateIds.push(lesson);
      for (const s of file.sentences) if (!s.py.length || !s.vi.length) sentencesMissingPinyinOrVi.push(`${lesson}:${s.id}`);
    }
    for (let l = 1; l <= 6; l++) for (const v of data(`vocab/hsk${l}.json`) as Array<{ id: string }>) if (!seen.has(v.id)) wordsInNoLesson.push(v.id);
    expect(seen.size).toBeGreaterThan(5000);
    expect({ wordsWithoutSentences, filesWithDuplicateIds, sentencesMissingPinyinOrVi, wordsInNoLesson }).toEqual({ wordsWithoutSentences: [], filesWithDuplicateIds: [], sentencesMissingPinyinOrVi: [], wordsInNoLesson: [] });
  });

  it("sentence bank: HSK 3-6 words open with at least 3 basic sentences, basic before extended", () => {
    const index = (data("curriculum/lesson-words.json") as { lessons: Record<string, string[]> }).lessons;
    const fewerThan3: string[] = [], misordered: string[] = [];
    for (const [lesson, ids] of Object.entries(index)) {
      const level = Number(/^hp3-h(\d)-/.exec(lesson)?.[1] ?? 0);
      const file = data(`sentences/lessons/${lesson}.json`) as { basic: Record<string, number>; words: Record<string, Array<number | [number, string]>>; sentences: Array<{ x?: 1 }> };
      for (const id of ids) {
        const refs = (file.words[id] ?? []).map((r) => (Array.isArray(r) ? r[0] : r));
        const n = file.basic[id] ?? 0;
        if (level >= 3 && n < 3) fewerThan3.push(`${lesson}:${id}`);
        if (refs.some((i, k) => (k < n) === Boolean(file.sentences[i]?.x))) misordered.push(`${lesson}:${id}`);
      }
    }
    expect({ fewerThan3, misordered }).toEqual({ fewerThan3: [], misordered: [] });
  });

  it("sentence bank: basic sentences fit their level's length and use no construction a later lesson teaches", () => {
    const lessons: string[] = [];
    for (let l = 1; l <= 6; l++) for (const x of (data(`curriculum/v3/hsk${l}.json`) as { lessons: Array<{ id: string }> }).lessons) lessons.push(x.id);
    const at = (id: string) => lessons.indexOf(id);
    // 90th percentile of the vocabulary's extended examples at each level, as in scripts/build-sentence-bank.ts.
    const MAX = [0, 26, 31, 35, 37, 42, 46];
    // 不是……吗？ uses HSK 1 words but is taught at hp3-h3-10 (the 3.0 bank had it in basic sentences of h3-02, h3-03,
    // h3-06); 越……越…… comes with the word 越 (hp3-h3-04; 越来越 is a word of its own).
    const later = [
      { name: "不是……吗", rx: /不是[^。！？!?]+吗[？?]/, skip: /是不是/, from: at("hp3-h3-10") },
      { name: "越……越", rx: /越[^。！？!?]+越/, skip: /越来越/, from: at("hp3-h3-04") }
    ];
    const tooLong: string[] = [], early: string[] = [];
    for (const lesson of lessons) {
      const level = Number(/^hp3-h(\d)-/.exec(lesson)?.[1] ?? 0);
      const file = data(`sentences/lessons/${lesson}.json`) as { sentences: Array<{ zh: string; x?: 1 }> };
      for (const s of file.sentences) {
        if (s.x) continue;
        if ((s.zh.match(/\p{Script=Han}/gu) ?? []).length > MAX[level]!) tooLong.push(`${lesson}: ${s.zh}`);
        for (const c of later) if (at(lesson) < c.from && c.rx.test(s.zh) && !c.skip.test(s.zh)) early.push(`${lesson} ${c.name}: ${s.zh}`);
      }
    }
    expect(later.every((c) => c.from > 0)).toBe(true);
    expect({ tooLong, early }).toEqual({ tooLong: [], early: [] });
  });

  it("sentences written for HanPath say they are not native reviewed", () => {
    const authored = JSON.parse(readFileSync(path.resolve(__dirname, "../../content/v4/sentences.compiled.json"), "utf8")) as { reviewStatus: string; sentences: unknown[] };
    expect(authored.reviewStatus).toBe("authored_by_claude_not_native_reviewed");
    expect(authored.sentences.length).toBeGreaterThan(1000);
  });
});
