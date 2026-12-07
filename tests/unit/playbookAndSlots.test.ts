import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ContentStateRecord } from "@db/hanpathDb";
import { validateTemplateComposition } from "@domain/playbook/templateSlotValidator";
import { reconcileContentRevision } from "@domain/sync/contentRevisionGuard";
import {
  SentencePlaybookGroupSchema,
  GrammarPlaybookItemSchema,
  SpeakingWritingPlaybookSchema,
  EmergencyPhraseSchema,
  PersonalStoryTemplateSchema,
  ConversationPlaybookScenarioSchema,
  IdeaBankItemSchema,
  SituationalDialogueItemSchema,
  WritingSpeakingModelSchema,
  PlaybookMemoryDrillSchema,
  KnowledgeArticleSchema,
  StoryItemSchema,
  SerialStoryBibleSchema,
  CuratedVideoSchema,
  ThinkInChineseSceneSchema,
  ContextualChunkSchema,
  MeaningExerciseSchema,
  ShadowingToneItemSchema
} from "@domain/schemas";

const ROOT = process.cwd();

function loadJson<T>(relPath: string): T {
  const fullPath = path.join(ROOT, relPath);
  return JSON.parse(readFileSync(fullPath, "utf8")) as T;
}

describe("Playbook template slot validator & curriculum dataset integrity", () => {
  it("detects measure word, 二/两, pre-verbal place order, and intransitive VO traps", () => {
    const numTrap = validateTemplateComposition({ sentenceZh: "我买了二本书。" });
    expect(numTrap.ok).toBe(false);
    expect(numTrap.issuesVi.join(" ")).toMatch(/两/);
    expect(numTrap.suggestedFixZh).toContain("两本");

    const mwTrap = validateTemplateComposition({ sentenceZh: "我买了一杯书。" });
    expect(mwTrap.ok).toBe(false);
    expect(mwTrap.issuesVi.join(" ")).toMatch(/本/);

    const placeTrap = validateTemplateComposition({ sentenceZh: "我看书在图书馆" });
    expect(placeTrap.ok).toBe(false);
    expect(placeTrap.issuesVi.join(" ")).toMatch(/nơi chốn|đặt trước động từ/i);

    const voTrap = validateTemplateComposition({ sentenceZh: "我明天见面朋友。" });
    expect(voTrap.ok).toBe(false);
    expect(voTrap.suggestedFixZh).toContain("跟朋友见面");

    const valid = validateTemplateComposition({ sentenceZh: "我在图书馆看书。" });
    expect(valid.ok).toBe(true);
    expect(valid.issuesVi).toHaveLength(0);
    expect(valid.uncertaintyNoteVi).toContain("Bộ kiểm tra theo quy tắc");
  });

  it("validates Playbook JSON files against Zod schemas with expected wave-2/3 counts", () => {
    const sentences = loadJson<
      Array<{ isCorePriority?: boolean; tiers: Array<{ slots?: unknown[] }> }>
    >("public/data/playbook/sentence-playbook.json");
    expect(sentences).toHaveLength(300);
    expect(sentences.filter((s) => s.isCorePriority === true)).toHaveLength(80);
    for (const s of sentences) {
      expect((s.tiers[0]?.slots?.length ?? 0)).toBeGreaterThan(0);
    }
    for (const s of sentences.slice(0, 20)) {
      SentencePlaybookGroupSchema.parse(s);
    }

    const grammars = loadJson<unknown[]>("public/data/playbook/grammar-playbook.json");
    expect(grammars).toHaveLength(60);
    for (const g of grammars.slice(0, 15)) {
      GrammarPlaybookItemSchema.parse(g);
    }

    const swh = loadJson<{
      playbooks: unknown[];
      emergencyKit: unknown[];
    }>("public/data/playbook/speaking-writing-hskk.json");
    expect(swh.playbooks).toHaveLength(87);
    expect(swh.emergencyKit).toHaveLength(45);
    SpeakingWritingPlaybookSchema.parse(swh.playbooks[0]);
    EmergencyPhraseSchema.parse(swh.emergencyKit[0]);

    const stories = loadJson<unknown[]>("public/data/playbook/personal-story-bank.json");
    expect(stories).toHaveLength(42);
    PersonalStoryTemplateSchema.parse(stories[0]);

    const convs = loadJson<unknown[]>("public/data/playbook/conversation-playbook.json");
    expect(convs).toHaveLength(60);
    ConversationPlaybookScenarioSchema.parse(convs[0]);

    const ideas = loadJson<unknown[]>("public/data/playbook/idea-bank.json");
    expect(ideas).toHaveLength(800);
    IdeaBankItemSchema.parse(ideas[0]);

    const dlgs = loadJson<unknown[]>("public/data/playbook/situational-dialogues.json");
    expect(dlgs).toHaveLength(600);
    SituationalDialogueItemSchema.parse(dlgs[0]);

    const wsm = loadJson<unknown[]>("public/data/playbook/writing-speaking-models.json");
    expect(wsm).toHaveLength(900);
    WritingSpeakingModelSchema.parse(wsm[0]);

    const pbDrills = loadJson<unknown[]>("public/data/playbook/playbook-drills.json");
    expect(pbDrills).toHaveLength(1200);
    PlaybookMemoryDrillSchema.parse(pbDrills[0]);
  });

  it("verifies live oEmbed-checked YouTube videos, unique story titles, and context Pinyin in Discovery", () => {
    const videos = loadJson<
      Array<{
        youtubeVideoId: string;
        canonicalUrl: string;
        availabilityStatus: string;
        verificationLevel: string;
        speechRate: string;
        comprehensionQuestions: unknown[];
        provenance: { verificationStatus: string };
      }>
    >("public/data/discovery/videos.json");
    expect(videos).toHaveLength(741);
    expect(videos.filter((v) => v.verificationLevel === "content_verified")).toHaveLength(170);
    for (const v of videos) {
      CuratedVideoSchema.parse(v);
      expect(v.youtubeVideoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(v.canonicalUrl).toContain(v.youtubeVideoId);
      expect(["verified_oembed", "fallback_external"]).toContain(v.availabilityStatus);
      if (v.verificationLevel === "oembed_only") {
        expect(v.speechRate).toBe("unverified");
        expect(v.comprehensionQuestions).toHaveLength(0);
      }
    }

    const shorts = loadJson<Array<{ id: string; titleZh: string; gradedEditions?: unknown[] }>>(
      "public/data/discovery/stories-short.json"
    );
    expect(shorts).toHaveLength(600);
    StoryItemSchema.parse(shorts[0]);
    const uniqueTitles = new Set(shorts.map((s) => s.titleZh));
    expect(uniqueTitles.size).toBe(shorts.length);
    const gradedCount = shorts.filter((s) => (s.gradedEditions?.length ?? 0) >= 3).length;
    expect(gradedCount).toBeGreaterThanOrEqual(60);
    expect(shorts.some((s) => s.titleZh.includes("一把奇怪的钥匙"))).toBe(true);

    const serialData = loadJson<{
      seriesBibles: unknown[];
      chapters: Array<{ id: string; chapterNumber: number; titleZh: string; titlePinyin: string }>;
    }>("public/data/discovery/stories-serial.json");
    expect(serialData.seriesBibles).toHaveLength(30);
    expect(serialData.chapters).toHaveLength(300);
    SerialStoryBibleSchema.parse(serialData.seriesBibles[0]);
    StoryItemSchema.parse(serialData.chapters[0]);
    const futurePhone = serialData.chapters.find((c) => c.titleZh.includes("来自未来的手机"));
    expect(futurePhone?.titlePinyin.toLowerCase()).toContain("láizì");
    expect(futurePhone?.titlePinyin.toLowerCase()).toContain("wèilái");

    const thinkScenes = loadJson<
      Array<{ id: string; original: { zh: string }; contrastPair?: unknown }>
    >("public/data/discovery/think-in-chinese.json");
    expect(thinkScenes).toHaveLength(200);
    ThinkInChineseSceneSchema.parse(thinkScenes[0]);
    expect(thinkScenes[0]?.id).toBe("tic-001");
    expect(thinkScenes[0]?.original.zh).toContain("我差点儿忘了带钥匙");
    expect(thinkScenes[0]?.contrastPair).toBeDefined();

    const worlds = loadJson<unknown[]>("public/data/discovery/world-articles.json");
    expect(worlds).toHaveLength(500);
    KnowledgeArticleSchema.parse(worlds[0]);

    const whatIf = loadJson<unknown[]>("public/data/discovery/what-if.json");
    expect(whatIf).toHaveLength(200);
    KnowledgeArticleSchema.parse(whatIf[0]);

    const culture = loadJson<unknown[]>("public/data/discovery/culture-discovery.json");
    expect(culture).toHaveLength(60);
    KnowledgeArticleSchema.parse(culture[0]);

    const chunks1 = loadJson<unknown[]>("public/data/discovery/chunks-hsk1.json");
    expect(chunks1.length).toBeGreaterThan(200);
    ContextualChunkSchema.parse(chunks1[0]);
    const chunksIndex = loadJson<unknown[]>("public/data/discovery/chunks-index.json");
    expect(chunksIndex).toHaveLength(5000);

    const drills = loadJson<unknown[]>("public/data/discovery/meaning-drills.json");
    expect(drills).toHaveLength(1643);
    MeaningExerciseSchema.parse(drills[0]);

    const sr = loadJson<Array<{ kind: string }>>(
      "public/data/discovery/shadowing-retell.json"
    );
    expect(sr).toHaveLength(2400);
    expect(sr.filter((x) => x.kind !== "retell")).toHaveLength(1200);
    expect(sr.filter((x) => x.kind === "retell")).toHaveLength(1200);
    ShadowingToneItemSchema.parse(sr[0]);
    ShadowingToneItemSchema.parse(sr[sr.length - 1]);
  });

  it("reconciles contentRevision without overwriting learner bookmarks/notes when content upgrades", () => {
    const fresh = reconcileContentRevision({ existing: undefined, nextRevision: 2 });
    expect(fresh).toEqual({
      consumptionStatus: "reading",
      practiceStatus: "none",
      seenContentRevision: 2
    });

    const baseRecord: ContentStateRecord = {
      key: "story:story-0001",
      contentType: "story",
      contentId: "story-0001",
      hskLevel: 2,
      consumptionStatus: "read",
      practiceStatus: "comprehension_checked",
      bookmarked: true,
      wantRevisit: true,
      collection: "Ôn kỹ HSK 2",
      seenContentRevision: 1,
      lastPosition: { sentenceIndex: 4 },
      updatedAt: "2026-12-01T00:00:00.000Z"
    };

    const upgraded = reconcileContentRevision({ existing: baseRecord, nextRevision: 2 });
    expect(upgraded).toEqual({
      consumptionStatus: "reading",
      practiceStatus: "none",
      seenContentRevision: 2
    });

    const sameRevision = reconcileContentRevision({
      existing: { ...baseRecord, seenContentRevision: 2 },
      nextRevision: 2
    });
    expect(sameRevision).toEqual({
      consumptionStatus: "read",
      practiceStatus: "comprehension_checked",
      seenContentRevision: 2
    });
  });
});
