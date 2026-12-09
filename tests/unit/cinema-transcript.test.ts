import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { activeCue, MAX_TRANSCRIPT_BYTES, parseTranscript, timeLabel } from "../../src/domain/cinema/transcript";
import { cinemaSeries, episodeById, episodeHref } from "../../src/domain/cinema/catalog";
import { studioChapters, studioSeasons } from "../../src/domain/cinema/studio";

describe("Cinema transcript", () => {
  it("reads SRT commas, cue ids, BOM and multiline text", () => {
    const cues = parseTranscript("\uFEFF1\r\n00:00:01,200 --> 00:00:03,500\r\n你好\r\n同学", "srt");
    expect(cues[0]).toMatchObject({ zh: "你好\n同学", start: 1.2, end: 3.5 });
    expect(activeCue(cues, 1.19)).toBeUndefined();
    expect(activeCue(cues, 1.2)?.zh).toBe("你好\n同学");
    expect(activeCue(cues, 3.5)).toBeUndefined();
  });
  it("reads WebVTT with notes, named cues and settings", () => {
    const cues = parseTranscript("WEBVTT\n\nNOTE metadata\nexample\n\nchapter\n00:00.000 --> 00:02.500 align:start\n图书馆", "vtt");
    expect(cues).toHaveLength(1);
    expect(activeCue(cues, 1)?.zh).toBe("图书馆");
  });
  it("preserves source-supplied text as text", () => {
    expect(parseTranscript("<b>学校</b>", "txt")[0]?.zh).toBe("<b>学校</b>");
  });
  it("keeps untimed TXT untimed, never invents subtitles", () => {
    const cues = parseTranscript("今天去哪儿？\n去学校。", "txt");
    expect(cues).toHaveLength(2);
    expect(cues.every(c => c.start === null && c.end === null)).toBe(true);
    expect(activeCue(cues, 0)).toBeUndefined();
  });
  it("reads licensed user JSON without borrowing provider captions", () => {
    const [cue] = parseTranscript(JSON.stringify({ segments: [{ startSeconds: 0, endSeconds: 1, chinese: "茶", pinyin: "chá", translationVi: "trà" }] }), "json");
    expect(cue).toMatchObject({ start: 0, end: 1, zh: "茶", vi: "trà", pinyin: "chá" });
  });
  it("rejects invalid timing and out of order cues", () => {
    expect(() => parseTranscript("1\n00:01:00,000 --> 00:00:59,999\n茶", "srt")).toThrow();
    expect(() => parseTranscript("00:01:61,000 --> 00:02:02,000\n茶", "srt")).toThrow();
    expect(() => parseTranscript('[{"start":2,"end":3,"zh":"甲"},{"start":0,"end":1,"zh":"乙"}]', "json")).toThrow();
    expect(() => parseTranscript('[{"start":0,"zh":"茶"}]', "json")).toThrow();
    expect(() => parseTranscript('[{"start":-1,"end":2,"zh":"茶"}]', "json")).toThrow();
  });
  it("rejects oversized/empty imports, missing headers and non-text fields", () => {
    expect(() => parseTranscript("x".repeat(MAX_TRANSCRIPT_BYTES + 1), "txt")).toThrow();
    expect(() => parseTranscript("", "txt")).toThrow();
    expect(() => parseTranscript("00:00.000 --> 00:02.000\n茶", "vtt")).toThrow();
    expect(() => parseTranscript('[{"zh":42}]', "json")).toThrow();
  });
  it("follows the latest current cue during overlap and distinguishes gaps", () => {
    const cues = parseTranscript('[{"start":0,"end":4,"zh":"甲"},{"start":1,"end":2,"zh":"乙"}]', "json");
    expect(activeCue(cues, 1.5)?.zh).toBe("乙");
    expect(activeCue(cues, 3)?.zh).toBe("甲");
    expect(activeCue(cues, 4)).toBeUndefined();
    expect(timeLabel(65)).toBe("1:05");
  });
});
describe("Cinema sources", () => {
  it("counts compilations as uploads rather than fabricated episodes", () => {
    expect(cinemaSeries).toHaveLength(2);
    expect(cinemaSeries.flatMap(s => s.episodes)).toHaveLength(3);
    const episode = episodeById("fox-journey-1-4");
    expect(episode && episodeHref(episode)).toBe("https://www.youtube.com/watch?v=vhsG3GQSPCs");
  });
  it("keeps original illustrated chapters untimed and bilingual", () => {
    expect(studioSeasons.map(s => s.chapters.length)).toEqual([3, 3]);
    expect(studioSeasons.flatMap(s => s.chapters)).toEqual(studioChapters);
    expect(new Set(studioChapters.map(c => c.id)).size).toBe(6);
    const core = studioChapters.flatMap(ch => ch.cues.filter(q => /^line-[1-5]$/.test(q.id)).map(q => [ch.id, q.id, q.zh, q.pinyin, q.vi]));
    expect(core).toHaveLength(30);
    // From cc717de: older FSRS cards identify these original sentences by text and translation.
    expect(createHash("sha256").update(JSON.stringify(core)).digest("hex")).toBe("668cb969834654c64df0c79d981dd2bf47cb2ce369f1ae0018f4510183634efa");
    expect(studioChapters.map(c => c.cues.at(-1)?.id)).toEqual(["photo-back","ticket-stub","three-windows","bridge-name","stone-arch","home-address"]);
    expect(new Set(studioChapters.flatMap(c => c.cues.map(q => q.zh))).size).toBe(36);
    for (const chapter of studioChapters) {
      expect(chapter.cues).toHaveLength(6);
      expect(chapter.cues.every(cue => cue.zh && cue.pinyin && cue.vi && cue.start === null && cue.end === null)).toBe(true);
    }
  });
});
