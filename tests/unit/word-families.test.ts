import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

type Member = [string, string, string, string, number];
interface Group { py: string; m: string; suffix?: 1; w: Member[] }

const data = (p: string) => JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data", p), "utf8"));
const shards: Record<string, Record<string, Group[]>> = Object.fromEntries(
  "0123456789abcdef".split("").map((k) => [k, data(`vocab/families/${k}.json`)]));
const vocab = new Map<string, { simplified: string; compoundAnalysis?: { kind?: string } }>();
for (let l = 1; l <= 6; l++) for (const v of data(`vocab/hsk${l}.json`) as { id: string; simplified: string; compoundAnalysis?: { kind?: string } }[]) vocab.set(v.id, v);
const groupsOf = (c: string): Group[] => shards[(c.codePointAt(0)! % 16).toString(16)]?.[c] ?? [];

describe("word families", () => {
  it("each character sits in the shard its code point names, and every member is a real word containing it", () => {
    for (const [key, shard] of Object.entries(shards)) for (const [char, groups] of Object.entries(shard)) {
      expect((char.codePointAt(0)! % 16).toString(16)).toBe(key);
      for (const g of groups) {
        expect(g.py.length).toBeGreaterThan(0);
        expect(g.m.length).toBeGreaterThan(0);
        expect(g.w.length).toBeGreaterThan(0);
        for (const [id, word] of g.w) {
          expect(vocab.get(id)?.simplified, id).toBe(word);
          expect(word.includes(char), `${word} in ${char}`).toBe(true);
        }
      }
    }
  });

  it("a compound appears at most once under each of its characters; a root word only in groups of its own reading", () => {
    for (const shard of Object.values(shards)) for (const [char, groups] of Object.entries(shard)) {
      const ids = groups.flatMap((g) => g.w.filter((m) => m[1].length > 1).map((m) => m[0]));
      expect(new Set(ids).size, char).toBe(ids.length);
      for (const g of groups) for (const [id, word, py] of g.w) if (word === char) expect(py.toLowerCase(), `${char} ${id}`).toBe(g.py);
    }
  });

  it("the root word joins the compounds that share its meaning, not every compound with its character", () => {
    const together = (char: string, a: string, b: string) => groupsOf(char).some((g) => g.w.some((m) => m[1] === a) && g.w.some((m) => m[1] === b));
    expect(together("学", "学", "学习")).toBe(true);
    expect(together("学", "学", "同学")).toBe(true);
    expect(together("学", "学", "数学")).toBe(false);
    expect(together("学", "数学", "科学")).toBe(true);
    expect(together("发", "发", "发送")).toBe(true);
    expect(together("发", "发", "头发")).toBe(false);
    expect(together("生", "生", "学生")).toBe(false);
    expect(together("生", "学生", "留学生")).toBe(true);
    const raw = groupsOf("生").find((g) => g.w.some((m) => m[0] === "v-1647" ) && g.w.some((m) => m[1] === "生活"));
    expect(raw).toBeUndefined();
    expect(together("长", "长", "长期")).toBe(true);
    expect(together("长", "长", "校长")).toBe(true);
    const chang = groupsOf("长").find((g) => g.w.some((m) => m[0] === "v-314"))!;
    expect(chang.w.some((m) => m[1] === "校长")).toBe(false);
    expect(chang.w.some((m) => m[0] === "v-968")).toBe(false);
  });

  it("multi-character loanwords and idiomatic words are not split into characters", () => {
    // A one-character loanword is a whole word, not split: 卡 "thẻ" rightly heads 信用卡 and 银行卡.
    for (const shard of Object.values(shards)) for (const groups of Object.values(shard)) for (const g of groups) for (const [id, word] of g.w) {
      if (word.length > 1) expect(["loanword", "idiomatic"], `${word}`).not.toContain(vocab.get(id)?.compoundAnalysis?.kind);
    }
    expect(Object.values(shards).some((s) => (s["沙"] ?? []).some((g) => g.w.some((m) => m[1] === "沙发")))).toBe(false);
  });

  it("one character with two readings or meanings gives separate families", () => {
    const fa = groupsOf("发");
    const hair = fa.find((g) => g.w.some((m) => m[1] === "头发"))!;
    const emit = fa.find((g) => g.w.some((m) => m[1] === "发现"))!;
    expect(hair).toBeTruthy();
    expect(emit).toBeTruthy();
    expect(hair).not.toBe(emit);
    expect(hair.py).toBe("fà");
    const chang = groupsOf("长").find((g) => g.w.some((m) => m[1] === "长期"))!;
    const zhang = groupsOf("长").find((g) => g.w.some((m) => m[1] === "校长"))!;
    expect(chang).not.toBe(zhang);
  });
});
