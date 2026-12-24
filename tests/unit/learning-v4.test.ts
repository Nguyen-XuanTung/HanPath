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

  describe("sentence bank: a word page shows the word itself, in the sense it teaches", () => {
    type Row = { zh: string; vi: string; gl?: Array<[string, string, string, number]> };
    const file = (lesson: string) => data(`sentences/lessons/${lesson}.json`) as { words: Record<string, Array<number | [number, string]>>; sentences: Row[] };
    const page = (lesson: string, id: string) => {
      const f = file(lesson);
      return (f.words[id] ?? []).map((r) => ({ ...f.sentences[Array.isArray(r) ? r[0] : r]!, sense: Array.isArray(r) ? r[1] : undefined }));
    };
    const zh = (lesson: string, id: string) => page(lesson, id).map((s) => s.zh);

    it("word boundaries: 不得|以, 才|能, 几点|十分, names and punctuation", () => {
      expect(zh("hp3-h6-01", "v-3883").length).toBeGreaterThanOrEqual(3);
      expect(zh("hp3-h6-01", "v-3883").filter((z) => z.includes("不得以"))).toEqual([]);
      expect(zh("hp3-h4-11", "v-1657").filter((z) => /点十分/.test(z))).toEqual([]);
      expect(zh("hp3-h6-19", "v-4526").filter((z) => /明，明/.test(z))).toEqual([]);
      // 张老师, 张伟: a surname is not the measure word 张.
      expect(zh("hp3-h3-05", "v-967").filter((z) => /^张(老师|先生|奶奶|伟)/.test(z))).toEqual([]);
      // 才能 "tài năng" is glossed and listed only where it is a noun, not in 只有……才能 + verb.
      const verbAfter = /才能(?![，。！？、的和与]|$)/;
      const nounUse = /[有的其展挥]才能|才能[，。！？、的和与]|才能$/;
      const wrong: string[] = [];
      for (let l = 3; l <= 6; l++) for (const lesson of Object.keys((data("curriculum/lesson-words.json") as { lessons: Record<string, string[]> }).lessons).filter((x) => x.startsWith(`hp3-h${l}-`)))
        for (const s of file(lesson).sentences) if (verbAfter.test(s.zh) && !nounUse.test(s.zh) && s.gl?.some((g) => g[0] === "才能")) wrong.push(s.zh);
      expect(wrong).toEqual([]);
      expect(zh("hp3-h6-18", "v-3697").filter((z) => !nounUse.test(z))).toEqual([]);
    });

    it("same form, other word: 两 lạng, 才 tài, 会 cuộc họp, 生 sinh", () => {
      // 两 "lạng" weighs (二两, 五两); 两千, 两个, 一两次 count.
      expect(zh("hp3-h4-10", "v-1473").filter((z) => /两[百千万个次下点]/.test(z) && !/[二三四五六七八九十]两/.test(z))).toEqual([]);
      expect(zh("hp3-h5-01", "v-2083").filter((z) => !/有才|才艺|爱才|之才|德才|人才|才华|才干/.test(z))).toEqual([]);
      expect(zh("hp3-h3-12", "v-683")).not.toContain("没关系，如果飞机晚点，可能会把会议推迟到下午。");
      expect(zh("hp3-h4-13", "v-1646").filter((z) => /实习生|交换生|新生|高中生/.test(z))).toEqual([]);
    });

    it("senses: 部 after a numeral or demonstrative is the measure word", () => {
      const bu = page("hp3-h4-05", "v-1050");
      expect(bu.filter((s) => s.sense === "v-1050-s1" && /[一这那哪每几两]部(?!门|分)/.test(s.zh))).toEqual([]);
      expect(bu.some((s) => s.sense === "v-1050-s2")).toBe(true);
    });

    it("variety: 保持 opens with three different uses", () => {
      const first = zh("hp3-h5-01", "v-2024").slice(0, 3).map((z) => z.slice(z.indexOf("保持") + 2, z.indexOf("保持") + 4));
      expect(new Set(first).size).toBe(3);
    });

    it("background words: every HSK 1-2 word missing from the old lists is placed in an HSK 3-6 lesson", () => {
      const bg = data("curriculum/v4/background-hsk2.json") as { words: Array<{ id: string }>; lessons: Record<string, string[]> };
      const placed = new Set(Object.entries(bg.lessons).filter(([l]) => /^hp3-h[3-6]-/.test(l)).flatMap(([, ids]) => ids));
      expect(bg.words.filter((w) => !placed.has(w.id))).toEqual([]);
    });

    it("background words built from old characters come once each, in a lesson that uses them, four a lesson at most", () => {
      const bg = data("curriculum/v4/background-hsk2.json") as { words: Array<{ id: string; w: string; tier: number }>; lessons: Record<string, string[]>; compounds: Record<string, string[]> };
      const form = new Map(bg.words.map((w) => [w.id, w.w]));
      const tier1 = bg.words.filter((w) => w.tier === 1).map((w) => w.id);
      // The 3.0 path; the lessons of 新HSK教程3 have their own entries (tests/unit/textbook2026.test.ts).
      const hp3 = Object.entries(bg.compounds).filter(([l]) => l.startsWith("hp3-"));
      const shown = hp3.flatMap(([, ids]) => ids);
      // 哪儿, 那儿, 这儿 are not background words: the 2012 list has them (哪（哪儿）), the tags only 哪/那/这.
      expect(tier1.length).toBe(124);
      expect([...shown].sort()).toEqual([...tier1].sort());
      expect(Object.values(bg.compounds).filter((ids) => ids.length > 4)).toEqual([]);
      for (const [lesson, ids] of hp3) {
        const f = file(lesson);
        const inPages = new Set(Object.values(f.words).flatMap((rs) => rs.slice(0, 3).map((r) => f.sentences[Array.isArray(r) ? r[0] : r]!.zh)));
        for (const id of ids) {
          const w = form.get(id)!;
          expect((bg.lessons[lesson] ?? []).includes(id) || [...inPages].some((z) => z.includes(w)), `${w} in ${lesson}`).toBe(true);
        }
      }
    });

    it("an erhua word written without 儿 is that word: 面条 is 面条儿, 小偷偷走 is 小偷 + 偷", () => {
      expect(zh("hp3-h1-08", "v-127").some((z) => /面条(?!儿)/.test(z))).toBe(true);
      expect(zh("hp3-h6-14", "v-4917").filter((z) => z.includes("小偷偷"))).toEqual([]);
      // 条款 is "điều khoản": no gloss reads its 款 as "khoản tiền" or its 条 as the measure word.
      const tiaokuan: string[] = [];
      for (const lesson of Object.keys((data("curriculum/lesson-words.json") as { lessons: Record<string, string[]> }).lessons))
        for (const s of file(lesson).sentences) if (s.zh.includes("条款") && s.gl?.some((g) => g[0] === "款" || g[0] === "条")) tiaokuan.push(s.zh);
      expect(tiaokuan).toEqual([]);
    });

    it("glosses: never empty or cut inside a word; 一直 is “thẳng” only where the line goes straight", () => {
      const bad: string[] = [];
      const yizhi: string[] = [];
      for (const lesson of Object.keys((data("curriculum/lesson-words.json") as { lessons: Record<string, string[]> }).lessons))
        for (const s of file(lesson).sentences) for (const [w, , vi] of s.gl ?? []) {
          if (!vi.trim() || /[,;:(\s]$/.test(vi) || vi.split("(").length !== vi.split(")").length || vi.length > 41) bad.push(`${w} ${vi}`);
          if (w === "一直" && vi === "thẳng" && !/thẳng/.test(s.vi)) yizhi.push(s.zh);
        }
      expect({ bad, yizhi }).toEqual({ bad: [], yizhi: [] });
    });

    it("order: no sentence among the first three runs long while a short, fully known one waits behind it", () => {
      const COMFY = [0, 11, 12, 15, 18, 19, 20];
      const han = (z: string) => Array.from(z).filter((c) => /\p{Script=Han}/u.test(c)).length;
      const clauses = (z: string) => 1 + (z.replace(/[，,；;：:]+\s*$/, "").match(/[，,；;：:]/g)?.length ?? 0);
      const wrong: string[] = [];
      for (const lesson of Object.keys((data("curriculum/lesson-words.json") as { lessons: Record<string, string[]> }).lessons).filter((l) => /^hp3-h[3-6]-/.test(l))) {
        const f = data(`sentences/lessons/${lesson}.json`) as { level: number; words: Record<string, Array<number | [number, string]>>; basic: Record<string, number>; sentences: Array<Row & { h?: number }> };
        for (const [id, rs] of Object.entries(f.words)) {
          const list = rs.slice(0, f.basic[id]).map((r) => f.sentences[Array.isArray(r) ? r[0] : r]!);
          list.slice(0, 3).forEach((s, i) => {
            if (han(s.zh) > COMFY[f.level]! + 3 && list.slice(i + 1).some((t) => han(t.zh) <= COMFY[f.level]! && !t.h && clauses(t.zh) <= 2)) wrong.push(`${id} ${s.zh}`);
          });
        }
      }
      expect(wrong).toEqual([]);
    });
  });

  it("memory tips of 北 and 尤其 give an association, not a history or a wrong structure", () => {
    const tip = (level: number, id: string) => (data(`vocab/hsk${level}.json`) as Array<{ id: string; memoryTipVi?: string }>).find((v) => v.id === id)!.memoryTipVi ?? "";
    expect(tip(3, "v-517")).not.toMatch(/nghĩa ban đầu|nay viết|người xưa/);
    expect(tip(3, "v-517")).toContain("Để nhớ");
    expect(tip(4, "v-1886")).not.toMatch(/giống chữ 无|nên 尤其/);
    expect(tip(4, "v-1886")).toContain("尢");
  });

  it("sentences written for HanPath say they are not native reviewed", () => {
    const authored = JSON.parse(readFileSync(path.resolve(__dirname, "../../content/v4/sentences.compiled.json"), "utf8")) as { reviewStatus: string; sentences: unknown[] };
    expect(authored.reviewStatus).toBe("authored_by_claude_not_native_reviewed");
    expect(authored.sentences.length).toBeGreaterThan(1000);
  });
});
