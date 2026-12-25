import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { alignHanziPinyin, normalizeYiBu } from "@domain/pinyin/sandhi";
import { readerPhrase } from "@domain/reader/phrases";

const data = (rel: string): unknown => JSON.parse(readFileSync(path.join(process.cwd(), "public", "data", rel), "utf8"));

type Line = { sp?: string; zh: string; py: string; vi: string; tk: string[]; fn?: string; dk?: Record<string, string>; alt?: Line[] };
type Guide = { type: string; titleVi: string; taskVi: string; steps: string[]; model?: Line[]; scene?: number; whyVi?: string };
type Practice = {
  id: string;
  reviewStatus: string;
  provenance: { official: boolean; nativeReview: boolean; basis: string };
  marks: { words: string[]; grammar: string[] };
  dict: Record<string, [string, string, number, string?]>;
  scenes: Array<{ titleVi: string; lines: Line[]; unfamiliar: number; roles: { A: string; B: string } }>;
  guides: Guide[];
};

/** Practice of the HSK 3.0 track (content/v4/practice/hskN.txt, compiled by scripts/textbook2026/compile_practice.py). */
describe("Thực hành giao tiếp, lộ trình HSK 3.0", () => {
  const index = data("curriculum/v4/practice/index.json") as { lessons: string[] };
  const all = index.lessons.map((id) => data(`curriculum/v4/practice/${id}.json`) as Practice);
  const level = (p: Practice) => Number(p.id.slice(5, 6));
  const turns: Record<number, [number, number]> = { 1: [4, 8], 2: [5, 10], 4: [6, 12], 5: [6, 12], 6: [6, 12] };
  const linesOf = (p: Practice) => p.scenes.flatMap((s) => s.lines.flatMap((x) => [x, ...(x.alt ?? [])]));

  it("covers the lessons of HSK 1-2 with ids of real 3.0 lessons, and never the book's HSK 3 lessons", () => {
    const v4 = data("curriculum/v4/index.json") as { lessons: Array<{ id: string } | string> };
    const ids = new Set(v4.lessons.map((l) => (typeof l === "string" ? l : l.id)));
    for (const id of index.lessons) expect(ids.has(id), id).toBe(true);
    for (const lv of [1, 2]) expect(index.lessons.filter((id) => id.startsWith(`hp3-h${lv}-`)), `HSK ${lv}`).toHaveLength(15);
    expect(index.lessons.some((id) => id.startsWith("nhsk2026-"))).toBe(false);
  });

  it("each lesson has 2-4 scenes and 2+ guides, written by HanPath on the syllabus and not claimed as reviewed or official", () => {
    for (const p of all) {
      expect(p.scenes.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.scenes.length, p.id).toBeLessThanOrEqual(4);
      expect(p.guides.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.provenance.official).toBe(false);
      expect(p.provenance.nativeReview).toBe(false);
      expect(p.reviewStatus).toBe("authored_by_claude_not_native_reviewed");
      expect(p.provenance.basis, p.id).toMatch(/đề cương HSK 3\.0/);
      expect(JSON.stringify(p.guides), p.id).not.toMatch(/trang \d|bài tập (số )?\d|练习\d/i);
    }
  });

  it("scenes fit their level: turns in range, both roles speak, open and close, the first scene the easiest", () => {
    for (const p of all) {
      const [lo, hi] = turns[level(p)]!;
      for (const s of p.scenes) {
        expect(s.lines.length, `${p.id} ${s.titleVi}`).toBeGreaterThanOrEqual(lo);
        expect(s.lines.length, `${p.id} ${s.titleVi}`).toBeLessThanOrEqual(hi);
        expect(new Set(s.lines.map((l) => l.sp))).toEqual(new Set(["A", "B"]));
        expect(s.lines[0]!.fn, p.id).toBe("open");
        expect(s.lines.at(-1)!.fn, p.id).toBe("close");
      }
      expect(p.scenes.some((s) => s.lines.some((l) => l.fn === "ask")), p.id).toBe(true);
      expect(p.scenes[0]!.unfamiliar, p.id).toBe(Math.min(...p.scenes.map((s) => s.unfamiliar)));
    }
  });

  it("guides say what to do, how, why, and show a model", () => {
    for (const p of all) {
      for (const g of p.guides) {
        expect(g.taskVi, `${p.id} ${g.titleVi}`).toBeTruthy();
        expect(g.steps.length, `${p.id} ${g.titleVi}`).toBeGreaterThanOrEqual(2);
        expect(g.whyVi, `${p.id} ${g.titleVi}`).toBeTruthy();
        // a model of its own, or one of the lesson's scenes (model: @N)
        expect((g.model ?? []).length > 0 || (g.scene !== undefined && g.scene < p.scenes.length), `${p.id} ${g.titleVi}`).toBe(true);
      }
    }
  });

  it("every line has Vietnamese and pinyin aligned to its hanzi, with 一/不 changed as spoken", () => {
    for (const p of all) {
      for (const l of [...linesOf(p), ...p.guides.flatMap((g) => g.model ?? [])]) {
        expect(l.vi, l.zh).toBeTruthy();
        expect(l.tk.join(""), l.zh).toBe(l.zh);
        expect(alignHanziPinyin(l.zh, l.py), l.zh).not.toBeNull();
        expect(normalizeYiBu(l.zh, l.py), l.zh).toBe(l.py);
      }
    }
  });

  it("every key a line names is in the dictionary", () => {
    for (const p of all) {
      for (const l of linesOf(p)) {
        for (const key of Object.values(l.dk ?? {})) expect(p.dict[key], `${p.id} ${l.zh} ${key}`).toBeTruthy();
      }
    }
  });

  const tap = (id: string, zh: string, word: string, nth = 0) => {
    const p = all.find((x) => x.id === id)!;
    const l = linesOf(p).find((x) => x.zh === zh);
    expect(l, zh).toBeTruthy();
    const k = l!.tk.flatMap((t, i) => (t === word ? [i] : []))[nth]!;
    return p.dict[l!.dk?.[String(k)] ?? word]!;
  };
  it("a tapped word shows the meaning of its own line", () => {
    expect(tap("hp3-h1-11", "火车要几个小时？", "要")[1]).toMatch(/^mất/);
    expect(tap("hp3-h1-12", "下雪了？真好看！", "下")[1]).toBe("rơi");
    expect(tap("hp3-h1-12", "在哪儿买的？", "的")[1]).toMatch(/是……的/);
    expect(tap("hp3-h1-12", "谢谢！是新的。", "的")[1]).toMatch(/^cái/);
    expect(tap("hp3-h1-12", "那个商店还有很多好看的衣服。", "的")[1]).toMatch(/nối định ngữ/);
    expect(tap("hp3-h1-12", "你的衣服真漂亮！", "的")[1]).toBe("của");
    expect(tap("hp3-h1-13", "我在学习呢。妈妈，你呢？", "呢", 0)[1]).toMatch(/^đấy/);
    expect(tap("hp3-h1-13", "我在学习呢。妈妈，你呢？", "呢", 1)[1]).toMatch(/^còn/);
    expect(tap("hp3-h1-04", "你弟弟呢？", "呢")[1]).toMatch(/đâu/);
    expect(tap("hp3-h1-08", "好的。还要什么？", "的")[1]).toMatch(/vâng/);
    expect(tap("hp3-h1-15", "没有狗，有两只猫。", "只")[1]).toBe("con");
    expect(tap("hp3-h2-01", "快点儿，八点就要上课了。", "要")[1]).toMatch(/sắp/);
    expect(tap("hp3-h2-01", "可能还要二十分钟。你们吃吧。", "要")[1]).toMatch(/^mất/);
    expect(tap("hp3-h2-04", "一万？太贵了！妈妈不会要的。", "要")[1]).toMatch(/^muốn/);
    expect(tap("hp3-h2-04", "好！我再给她画一张画儿。", "画")[1]).toMatch(/^vẽ/);
    expect(tap("hp3-h2-06", "在！门开着，你进来吧。", "在")[1]).toMatch(/^ở/);
    expect(tap("hp3-h2-01", "不好意思，我还在吃饭呢。", "在")[1]).toBe("đang");
    expect(tap("hp3-h2-07", "好啊，我做什么？", "好")[1]).toMatch(/đồng ý/);
    expect(tap("hp3-h2-08", "回去。你呢？你在哪儿过年？", "呢")[1]).toMatch(/^còn/);
    expect(tap("hp3-h2-09", "不用打电话，我回来以后叫我妻子告诉你。", "叫")[1]).toMatch(/^bảo/);
  });
});

describe("cụm từ trong reader", () => {
  it("长什么样 and 什么样 read as phrases, not as 长 'lớn lên' and 样 'loại'", () => {
    expect(readerPhrase("长什么样")?.vi).toMatch(/^trông thế nào/);
    expect(readerPhrase("什么样")?.vi).toMatch(/như thế nào/);
  });
});
