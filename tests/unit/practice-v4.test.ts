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

  it("covers the lessons of HSK 1-2 and 4-6 with ids of real 3.0 lessons, and never the book's HSK 3 lessons", () => {
    const v4 = data("curriculum/v4/index.json") as { lessons: Array<{ id: string } | string> };
    const ids = new Set(v4.lessons.map((l) => (typeof l === "string" ? l : l.id)));
    for (const id of index.lessons) expect(ids.has(id), id).toBe(true);
    for (const lv of [1, 2, 4, 5]) expect(index.lessons.filter((id) => id.startsWith(`hp3-h${lv}-`)), `HSK ${lv}`).toHaveLength(15);
    expect(index.lessons.filter((id) => id.startsWith("hp3-h6-")), "HSK 6").toHaveLength(20);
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
    expect(tap("hp3-h1-12", "下雪了？真好看！", "下")[1]).toMatch(/^rơi/);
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
    expect(tap("hp3-h1-15", "有。我很喜欢这个房间，我想住这儿。", "住")[1]).toMatch(/^sống/);
  });
  it("HSK 4: taps read numbers, measures, complements and set phrases in their line", () => {
    expect(tap("hp3-h4-07", "二十分钟左右。您可以先在大厅坐一会儿。", "左右")[1]).toMatch(/^khoảng/);
    expect(tap("hp3-h4-08", "不是，原来他在那儿工作。", "原来")[1]).toMatch(/^hóa ra/);
    expect(tap("hp3-h4-08", "你的寒假过得怎么样？", "过")).toEqual(expect.arrayContaining(["guò"]));
    expect(tap("hp3-h4-08", "你的寒假过得怎么样？", "过")[1]).toMatch(/trải qua/);
    expect(tap("hp3-h4-06", "你老家离这儿多远？", "多")[1]).toMatch(/^bao nhiêu/);
    expect(tap("hp3-h4-14", "你看，你一直在进步。无论多难，都别放弃。", "多")[1]).toMatch(/^bao nhiêu/);
    expect(tap("hp3-h4-09", "那这样吧，这个月我先多给你一百，下个月你自己算一算怎么用。", "多")[1]).toMatch(/thêm/);
    expect(tap("hp3-h4-11", "下次聚会，我直接给你打电话。", "下")[1]).toMatch(/^sau/);
    expect(tap("hp3-h4-06", "我记得放在桌子上，可是房间太乱了。", "上")[1]).toMatch(/^trên/);
    expect(tap("hp3-h4-12", "去公园散散步，然后找个地方喝咖啡。", "散")[1]).toBe("đi dạo");
    expect(tap("hp3-h4-13", "然后把西红柿切成小块。", "成")[1]).toMatch(/^thành/);
    expect(tap("hp3-h4-13", "带点儿水果就行，不用太客气。", "点")[1]).toBe("chút, ít");
    expect(tap("hp3-h4-13", "好，我记住了。真羡慕你们家这么热闹。", "住")[1]).not.toMatch(/sống/);
    expect(tap("hp3-h4-13", "先炒鸡蛋，炒熟了拿出来，再炒西红柿。", "熟")[0]).toBe("shú");
    expect(tap("hp3-h4-14", "可是我对自己没有信心。", "对")[1]).toMatch(/^đối với/);
    expect(tap("hp3-h4-10", "贵是贵一点儿，不过就是多花一百块，我也觉得值得。", "就是")[1]).toMatch(/^dù/);
    expect(tap("hp3-h4-11", "不客气。有什么想法，随便来找我就是了。", "就是")[1]).toMatch(/là được/);
    expect(tap("hp3-h4-02", "好，我相信你下次能达到九十分。", "分")[1]).toMatch(/điểm/);
    expect(tap("hp3-h4-04", "明天下大雨，我们的旅游计划怎么办？", "下")[1]).toMatch(/^rơi/);
  });
  it("HSK 5: taps read potential complements, measures and set phrases in their line", () => {
    const yong = tap("hp3-h5-04", "还有一个小时呢，用不着这么着急。", "着");
    expect(yong[0]).toBe("zháo");
    expect(yong[1]).toMatch(/không cần/);
    expect(tap("hp3-h5-13", "你觉得这部电影怎么样？", "部")[1]).toMatch(/^bộ/);
    expect(tap("hp3-h5-13", "订好了，第五排，离舞台很近！", "排")[1]).toMatch(/^hàng/);
    expect(tap("hp3-h5-10", "不是，现在拍正好。再过十分钟天就黑了。", "过")[1]).toMatch(/trải qua/);
    expect(tap("hp3-h5-10", "不是，现在拍正好。再过十分钟天就黑了。", "黑")[1]).toMatch(/^tối/);
    expect(tap("hp3-h5-10", "为什么下完雨才有？", "下")[1]).toMatch(/^rơi/);
    expect(tap("hp3-h5-11", "听起来不错。那我早上用本子，晚上用软件复习。", "起来")[1]).toMatch(/nghe có vẻ/);
    expect(tap("hp3-h5-15", "星期六上午有空。主要做什么？", "空")[1]).toMatch(/rảnh/);
    expect(tap("hp3-h5-15", "填一张表就行，下周开始。", "表")[1]).toMatch(/đơn/);
    expect(tap("hp3-h5-05", "你为什么不早说？我以为你睡得很熟。", "熟")[1]).toMatch(/^say/);
    expect(tap("hp3-h5-01", "那好吧，搬家的时候叫我，我来帮你。", "那")[1]).toMatch(/^vậy thì/);
    expect(tap("hp3-h1-04", "小林，那是谁？", "那")[1]).not.toMatch(/vậy thì/);
  });
  it("HSK 6: taps read set structures and complements in their line", () => {
    expect(tap("hp3-h6-03", "对。研究归研究，结论能不能用在所有人身上，还得看样本。", "归")[1]).toMatch(/X归X/);
    expect(tap("hp3-h6-03", "那就有一个问题：喝得起咖啡的人，可能收入高，更重视保健，看病也方便。", "起")[1]).toMatch(/nổi/);
    expect(tap("hp3-h6-07", "最近的新闻净是坏消息，看得我心情都不好了。", "净")[1]).toMatch(/toàn/);
    expect(tap("hp3-h6-07", "最近的新闻净是坏消息，看得我心情都不好了。", "坏")[1]).toMatch(/^xấu/);
    expect(tap("hp3-h6-08", "平时穿大号，不过冬天里面要穿毛衣。", "号")[1]).toMatch(/^cỡ/);
    expect(tap("hp3-h6-09", "非带不可，要不然新旧号码对不上。", "可")[1]).toMatch(/非……不可/);
    expect(tap("hp3-h6-10", "那倒也是，第一次都这样。下次再去，肯定好多了。", "倒")[1]).toMatch(/ngược lại/);
    expect(tap("hp3-h6-13", "爷爷也说下雨了！他说他全身都湿透了。", "透")[1]).toMatch(/hết mức/);
    expect(tap("hp3-h6-14", "你出什么事了？", "出")[1]).toMatch(/xảy ra/);
    expect(tap("hp3-h6-15", "对啊！她的话前后对不上。", "上")[1]).toMatch(/khớp/);
    expect(tap("hp3-h6-04", "您好，这个吹风机上个月买的，现在打不开了。", "打")[0]).toBe("dǎkāi");
  });
});

describe("cụm từ trong reader", () => {
  it("长什么样 and 什么样 read as phrases, not as 长 'lớn lên' and 样 'loại'", () => {
    expect(readerPhrase("长什么样")?.vi).toMatch(/^trông thế nào/);
    expect(readerPhrase("什么样")?.vi).toMatch(/như thế nào/);
  });
});
