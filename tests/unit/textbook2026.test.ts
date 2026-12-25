import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { alignHanziPinyin, normalizeYiBu } from "@domain/pinyin/sandhi";
import { isTextbookLesson, normalizeCurriculumV3Lesson } from "@infra/data/curriculumV3";

// 新HSK教程3 (2026): the course manifest, the lessons HanPath wrote for it, its sentence track and the bridge words.
const ROOT = path.resolve(__dirname, "../../public/data");
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON files read for checks
const data = (p: string): any => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));
const course = data("curriculum/textbook-2026/hsk3.json");
const vocab = new Map<string, { id: string; simplified: string; senses: Array<{ senseId: string }> }>();
for (let l = 1; l <= 6; l++) for (const v of data(`vocab/hsk${l}.json`)) vocab.set(v.id, v);
for (const v of data("vocab/extra.json")) vocab.set(v.id, v);
const handbook = new Set<string>();
for (let l = 1; l <= 6; l++) for (const g of data(`grammar/handbook-hsk${l}.json`)) handbook.add(g.id);
const comparisons = new Set((data("grammar/comparisons.json") as Array<{ id: string }>).map((c) => c.id));
type Lesson = { id: string; ordinal: number; newVocabIds: string[]; grammarIds: string[]; book: { words: Array<{ id: string; w: string; sense?: string }>; points: Array<{ n: number; grammarIds: string[]; comparisonIds: string[] }> } };
const lessons = course.lessons as Lesson[];

describe("新HSK教程3 course manifest", () => {
  it("has the book's 18 lessons and 63 language points, in order, with new ids", () => {
    expect(lessons.map((l) => l.id)).toEqual(Array.from({ length: 18 }, (_, i) => `nhsk2026-h3-${String(i + 1).padStart(2, "0")}`));
    expect(lessons.reduce((n, l) => n + l.book.points.length, 0)).toBe(63);
    for (const l of lessons) expect(isTextbookLesson(l.id)).toBe(true);
    expect(isTextbookLesson("hp3-h3-01")).toBe(false);
  });

  it("normalizes like a 3.0 lesson and keeps what the book has", () => {
    const l = normalizeCurriculumV3Lesson(lessons[0], (level, n) => `nhsk2026-h${level}-${String(n).padStart(2, "0")}`);
    expect(l.id).toBe("nhsk2026-h3-01");
    expect(l.book?.words.length).toBe(27);
    expect(() => normalizeCurriculumV3Lesson(lessons[0])).toThrow(/lesson ID/);
  });

  it("every word, sense and grammar id it names exists; words are those of the book list", () => {
    const missing: string[] = [];
    for (const l of lessons) {
      expect(l.newVocabIds).toEqual([...new Set(l.book.words.map((w) => w.id))]);
      for (const w of l.book.words) {
        const v = vocab.get(w.id);
        if (!v || v.simplified !== w.w) missing.push(`${l.id} ${w.w} ${w.id}`);
        if (w.sense && !v?.senses.some((s) => s.senseId === w.sense)) missing.push(`${l.id} ${w.w} sense ${w.sense}`);
      }
      for (const p of l.book.points) {
        for (const g of p.grammarIds) if (!handbook.has(g)) missing.push(`${l.id} point ${p.n} ${g}`);
        for (const c of p.comparisonIds) if (!comparisons.has(c)) missing.push(`${l.id} point ${p.n} ${c}`);
      }
    }
    expect(missing).toEqual([]);
    expect(course.coverage.bookWords).toBe(483);
  });

  it("the words HanPath added for the course are outside the HSK lists and say so", () => {
    const extra = data("vocab/extra.json") as Array<{ id: string; curriculumSource: string; levelLabel: string }>;
    expect(extra.length).toBeGreaterThan(0);
    for (let l = 1; l <= 6; l++) for (const v of data(`vocab/hsk${l}.json`) as Array<{ id: string }>) expect(extra.some((x) => x.id === v.id)).toBe(false);
    for (const v of extra) { expect(v.curriculumSource).toBe("textbook_2026_extension"); expect(v.levelLabel).not.toBe(""); }
  });
});

describe("lessons written for 新HSK教程3", () => {
  const index = data("curriculum/textbook-2026/lessons/index.json") as { lessons: string[] };
  it("are listed in course order", () => {
    const order = lessons.map((l) => l.id);
    expect(index.lessons).toEqual(order.filter((id) => index.lessons.includes(id)));
    expect(index.lessons.length).toBeGreaterThan(0);
  });
  it("all 18 lessons are written", () => expect(index.lessons).toEqual(lessons.map((l) => l.id)));
  for (const id of index.lessons) {
    it(`${id}: groups in book order, a note for every point, aligned pinyin, not marked as native reviewed`, () => {
      const l = lessons.find((x) => x.id === id)!;
      const o = data(`curriculum/textbook-2026/lessons/${id}.json`);
      expect(o.sessions.flatMap((s: { vocabIds: string[] }) => s.vocabIds)).toEqual(l.newVocabIds);
      for (const s of o.sessions) expect(s.vocabIds.length).toBeLessThanOrEqual(10);
      expect(o.points.map((p: { n: number }) => p.n)).toEqual(l.book.points.map((p) => p.n));
      expect(o.reviewStatus).toMatch(/not_native_reviewed/);
      const lines = [
        ...o.dialogues.flatMap((d: { lines: unknown[] }) => d.lines), ...o.reading.lines, ...(o.reflexes ?? []),
        ...o.points.flatMap((p: { examples: unknown[]; wrong: unknown[]; contrast: unknown[] }) => [...p.examples, ...p.wrong, ...p.contrast]),
        ...(o.exercises ?? []), ...(o.questions ?? []), ...(o.sentences ?? [])
      ] as Array<{ zh: string; py: string }>;
      for (const x of lines) {
        expect(alignHanziPinyin(x.zh, x.py), x.zh).not.toBeNull();
        expect(normalizeYiBu(x.zh, x.py), x.zh).toBe(x.py);
      }
      for (const ex of o.exercises ?? []) if (ex.kind === "choose") expect(ex.gapZh.replace("___", ex.options[ex.correct])).toBe(ex.zh);
    });
  }
});

describe("sentence track of 新HSK教程3", () => {
  const idx = data("curriculum/lesson-words.json") as { lessons: Record<string, string[]>; textbook2026: Record<string, string[]> };
  it("every word of every lesson has sentences in the lesson's own file, read against the book's order", () => {
    const without: string[] = [];
    for (const l of lessons) {
      expect(idx.textbook2026[l.id]).toEqual(l.newVocabIds);
      const f = data(`sentences/lessons/${l.id}.json`) as { words: Record<string, unknown[]> };
      for (const id of l.newVocabIds) if (!(f.words[id] ?? []).length) without.push(`${l.id}:${id}`);
      expect(existsSync(path.join(ROOT, `vocab/lessons/${l.id}.json`))).toBe(true);
    }
    expect(without).toEqual([]);
  });
  it("every word of the book has at least three easy sentences at its lesson, and the 3.0 track still does", () => {
    const m = data("sentences/manifest.json");
    expect(m.textbook2026.words).toBe(lessons.reduce((n, l) => n + l.newVocabIds.length, 0));
    expect(m.textbook2026.wordsWithFewerThan3Basic).toBe(0);
    expect(m.hsk3to6.wordsWithFewerThan3Basic).toBe(0);
    expect(m.authoredProblems).toBe(0);
    for (const l of lessons) {
      const f = data(`sentences/lessons/${l.id}.json`) as { basic: Record<string, number> };
      for (const id of l.newVocabIds) expect(f.basic[id] ?? 0, `${l.id} ${id}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("glosses in the lessons read the old trouble spots right", () => {
    // 才能 before a verb is 才 + 能; 他的话 is not 的话 "if"; 发了两天烧 is 发烧; 几千万 is a number; 再见面 is 再 + 见面.
    for (const id of lessons.map((l) => l.id)) {
      const o = JSON.stringify(data(`curriculum/textbook-2026/lessons/${id}.json`));
      for (const bad of ['["才能"', '["千万"', '["天真"', '["再见"']) expect(o.includes(bad), `${id} ${bad}`).toBe(false);
    }
    const l8 = data("curriculum/textbook-2026/lessons/nhsk2026-h3-08.json");
    const fever = l8.points.flatMap((p: { examples: Array<{ zh: string; gl?: string[][] }> }) => p.examples).find((x: { zh: string }) => x.zh.startsWith("他发了两天烧"));
    expect(fever.gl ?? []).toEqual([]);
  });
  it("sentence glosses take the sense the sentence uses (content/v4/homographs.txt)", () => {
    // 把 after a numeral is a measure word ("cái"), elsewhere the 把 of 把-sentences ("đem, lấy"); 张 likewise "tờ".
    const glosses = new Map<string, string[]>();
    for (const f of readdirSync(path.join(ROOT, "sentences/lessons")).filter((x) => x.endsWith(".json"))) {
      for (const s of data(`sentences/lessons/${f}`).sentences as Array<{ zh: string; gl?: string[][] }>) {
        for (const g of s.gl ?? []) glosses.set(`${g[0]} ${s.zh}`, [...(glosses.get(`${g[0]} ${s.zh}`) ?? []), String(g[2])]);
      }
    }
    const of = (w: string, zh: string) => glosses.get(`${w} ${zh}`)?.[0];
    expect(of("把", "房间里有一把椅子。")).toMatch(/^cái/);
    expect(of("把", "请大家五点前把作业交给我。")).toMatch(/^đem/);
    expect(of("张", "这张机票一千多块钱。")).toBe("tấm");
  });
  it("the 3.0 index keeps only 3.0 lessons", () => {
    for (const lesson of Object.keys(idx.lessons)) expect(lesson).toMatch(/^hp3-h[1-6]-\d\d$/);
  });
});

describe("Bù HSK 1-2 for the course", () => {
  const bg = data("curriculum/v4/background-hsk2.json") as { words: Array<{ id: string; tier: number }>; lessons: Record<string, string[]>; compounds: Record<string, string[]>; textbookFirstUse: Record<string, string>; textbookGroups: Array<{ vocabIds: string[]; from: number | null; to: number | null }> };
  it("groups hold every bridge word once, in the order the book first needs them", () => {
    const all = bg.textbookGroups.flatMap((g) => g.vocabIds);
    expect([...all].sort()).toEqual(bg.words.map((w) => w.id).sort());
    expect(new Set(all).size).toBe(all.length);
    for (const g of bg.textbookGroups) expect(g.vocabIds.length).toBeLessThanOrEqual(12);
    const firsts = bg.textbookGroups.map((g) => g.from ?? 99);
    expect(firsts).toEqual([...firsts].sort((a, b) => a - b));
  });
  it("a textbook lesson shows each bridge word once, at its first use, tier 1 words four at most", () => {
    const seen = new Set<string>();
    for (const l of lessons) {
      for (const id of [...(bg.lessons[l.id] ?? []), ...(bg.compounds[l.id] ?? [])]) {
        expect(seen.has(id), id).toBe(false);
        seen.add(id);
        expect(bg.textbookFirstUse[id]).toBe(l.id);
      }
      expect((bg.compounds[l.id] ?? []).length).toBeLessThanOrEqual(4);
    }
  });
});

describe("Thực hành giao tiếp (two-person practice)", () => {
  type Line = { sp?: string; zh: string; py: string; vi: string; tk: string[]; fn?: string; alt?: Line[] };
  type Practice = { id: string; provenance: { official: boolean; nativeReview: boolean }; marks: { words: string[]; grammar: string[] }; dict: Record<string, unknown>; scenes: Array<{ lines: Line[]; unfamiliar: number; roles: { A: string; B: string } }>; guides: Array<{ type: string; steps: string[] }> };
  const index = data("curriculum/textbook-2026/practice/index.json") as { lessons: string[] };
  const all = index.lessons.map((id) => data(`curriculum/textbook-2026/practice/${id}.json`) as Practice);
  it("every lesson of the book has 3-5 scenes and 2+ guides, written by HanPath and not claimed as the book's", () => {
    expect(index.lessons).toEqual(lessons.map((l) => l.id));
    for (const p of all) {
      expect(p.scenes.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.scenes.length, p.id).toBeLessThanOrEqual(5);
      expect(p.guides.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.provenance.official).toBe(false);
      expect(p.provenance.nativeReview).toBe(false);
      // no page or exercise number of the book: there are no exercise pages to check against
      expect(JSON.stringify(p.guides), p.id).not.toMatch(/trang \d|bài tập (số )?\d|练习\d/i);
    }
  });
  it("scenes: 6-12 turns, both roles speak, open and close, an ask-back turn per lesson, the first scene the easiest", () => {
    for (const p of all) {
      for (const s of p.scenes) {
        expect(s.lines.length, p.id).toBeGreaterThanOrEqual(6);
        expect(s.lines.length, p.id).toBeLessThanOrEqual(12);
        expect(new Set(s.lines.map((l) => l.sp))).toEqual(new Set(["A", "B"]));
        expect(s.lines[0]!.fn, p.id).toBe("open");
        expect(s.lines.at(-1)!.fn, p.id).toBe("close");
      }
      expect(p.scenes.some((s) => s.lines.some((l) => l.fn === "ask")), p.id).toBe(true);
      expect(p.scenes[0]!.unfamiliar, p.id).toBe(Math.min(...p.scenes.map((s) => s.unfamiliar)));
    }
  });
  it("every line has Vietnamese and pinyin aligned to its hanzi, with 一/不 changed as spoken", () => {
    for (const p of all) {
      for (const l of p.scenes.flatMap((s) => s.lines.flatMap((x) => [x, ...(x.alt ?? [])]))) {
        expect(l.vi, l.zh).toBeTruthy();
        expect(l.tk.join(""), l.zh).toBe(l.zh);
        expect(alignHanziPinyin(l.zh, l.py), l.zh).not.toBeNull();
        expect(normalizeYiBu(l.zh, l.py), l.zh).toBe(l.py);
      }
    }
  });
  it("grammar marks are the lesson's forms, never a lone common word", () => {
    for (const p of all) for (const f of p.marks.grammar) expect(["就", "在", "不", "也", "了", "都", "一"], `${p.id} ${f}`).not.toContain(f);
    expect(all[12]!.marks.grammar).toContain("的话……就");
    expect(all[13]!.marks.grammar).toContain("被");
  });
  type Entry = [string, string, number, string?];
  const linesOf = (p: Practice) => p.scenes.flatMap((s) => s.lines.flatMap((x) => [x, ...(x.alt ?? [])])) as Array<Line & { dk?: Record<string, string> }>;
  /** What the card says for the nth `word` of a line: its own key (dk) or the word. */
  const tap = (lesson: number, zh: string, word: string, nth = 0): Entry => {
    const p = all[lesson - 1]!;
    const l = linesOf(p).find((x) => x.zh === zh);
    expect(l, zh).toBeTruthy();
    const k = l!.tk.flatMap((t, i) => (t === word ? [i] : []))[nth]!;
    return p.dict[l!.dk?.[String(k)] ?? word] as Entry;
  };
  it("a tapped word shows the reading and meaning of its own line", () => {
    expect(tap(1, "是的，我来接你。你现在在哪儿？", "接")[1]).toBe("đón");
    expect(tap(3, "明天就还你。", "还")[0]).toBe("huán");
    expect(tap(3, "知道了。对了，你借我的书什么时候还？", "还")[1]).toMatch(/^trả lại/);
    expect(tap(6, "车不是十点半吗？还早呢。", "还")[0]).toBe("hái");
    expect(tap(18, "时间过得真快！你叔叔总说想你。", "过")[0]).toBe("guò");
    expect(tap(12, "我就一把伞，借给你雨衣吧。", "把")[1]).toMatch(/^cái/);
    expect(tap(12, "我就一把伞，借给你雨衣吧。", "就")[1]).toBe("chỉ");
    expect(tap(10, "能把你的笔记给我看看吗？", "把")[1]).toMatch(/^đem/);
    expect(tap(9, "下个月学校有运动会，你参加吗？", "下")[1]).toMatch(/^sau/);
    expect(tap(1, "我没见过她，只看过她的照片。她看上去很年轻，个子很高。", "上去")[1]).toMatch(/^trông/);
    expect(tap(16, "关于野生动物的。你看，这只小动物一会儿跑，一会儿跳。", "一会儿")[1]).toMatch(/^lúc thì/);
    expect(tap(18, "从明天起，我每天早上跑步。", "起")[1]).toMatch(/trở đi/);
    expect(tap(11, "可以。别人发来的邮件，我都要回吗？", "回")[1]).toMatch(/^trả lời/);
    // 长什么样: "trông", "kiểu, dáng", not "lớn lên" and "loại"
    expect(tap(1, "你长什么样？", "长")[1]).toMatch(/^trông/);
    expect(tap(1, "你长什么样？", "样")[1]).toMatch(/^kiểu/);
    expect(tap(3, "你好，我想在你们银行办一张信用卡。", "张")[1]).toBe("tờ, tấm, bức, chiếc");
    expect(tap(16, "找吃的要很长时间吗？", "要")[1]).toMatch(/^mất/);
  });
  it("的 and 呢 take their sense from the words around them", () => {
    expect(tap(10, "你说的外语是英语吗？", "的")[1]).toMatch(/nối định ngữ/);
    expect(tap(7, "能给我换一个新的吗？", "的")[1]).toMatch(/^cái/);
    expect(tap(8, "昨天晚上开始的。", "的")[1]).toMatch(/是……的/);
    expect(tap(3, "冰箱挺好的，不用打扫。", "的")[1]).toMatch(/khẳng định/);
    expect(tap(16, "其实它是在找吃的。", "的")[1]).toMatch(/đồ ăn/);
    expect(tap(11, "对我来说，好的工作机会很重要。", "的")[1]).toMatch(/nối định ngữ/);
    expect(tap(6, "车不是十点半吗？还早呢。", "呢")[1]).toMatch(/^đấy/);
    expect(tap(6, "我想去上海，你呢？", "呢")[1]).toMatch(/^còn/);
    expect(tap(18, "叔叔呢？", "呢")[1]).toMatch(/đâu/);
    // 会 in 音乐会 is the noun "buổi", not 会 "biết"
    expect(tap(5, "学校的音乐会没选我。", "会")[1]).toMatch(/hòa nhạc/);
    expect(tap(5, "学校的音乐会没选我。", "会")[3]).toBe("v-683");
    expect(tap(3, "好，那我们快点儿开始吧！", "点")[1]).toBe("chút, ít");
    expect(tap(4, "晚点了？要等多久？", "多")[1]).toMatch(/^bao nhiêu/);
  });
  it("separable words and verb complements written apart open the whole word", () => {
    expect(tap(7, "对，朋友说话我听不见。", "见")[1]).toBe("nghe thấy");
    expect(tap(9, "我们班的男生都比我快，我参加了也得不到好成绩。", "得")[0]).toBe("dédào");
    expect(tap(9, "每天早上？我起不来。", "起")[0]).toBe("qǐlái");
  });
  it("every key a line names is in the dictionary, and a word read two ways in a lesson shows each line's reading", () => {
    const plain = (s: string) => s.normalize("NFC").toLowerCase().replace(/[\s'’]/g, "");
    for (const p of all) {
      for (const l of linesOf(p)) {
        const aligned = alignHanziPinyin(l.zh, l.py)!;
        let at = 0;
        l.tk.forEach((t, k) => {
          const from = at; at += Array.from(t).filter((c) => /\p{Script=Han}/u.test(c)).length;
          const key = l.dk?.[String(k)];
          if (key) expect(p.dict[key], `${p.id} ${l.zh} ${key}`).toBeTruthy();
          // A word with another reading elsewhere in the lesson (还 hái / huán): the card reads it as this line does.
          // (A part of a separable word names the whole word: 睡 -> 睡觉.)
          if ((key ?? t).split("#")[0] !== t || (!(key ?? t).includes("#") && !(`${t}#2` in p.dict))) return;
          const e = p.dict[key ?? t] as Entry;
          // 点 in 点儿 is read diǎnr with the 儿 after it: the card says diǎn.
          const said = [...new Set(Array.from(t).map((_, i) => aligned.map[from + i]!))].map((s) => aligned.sylls[s]!)
            .map((s) => (s.erhua && !t.endsWith("儿") ? s.text.replace(/r$/i, "") : s.text)).join("");
          expect(plain(e[0]), `${p.id} ${l.zh} ${t}`).toBe(plain(said));
        });
      }
    }
  });
});
