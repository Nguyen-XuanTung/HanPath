import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { exportBackup, importBackup } from "@db/backup";
import { createInitialCard, scheduleFSRSReview } from "@domain/fsrs/fsrsEngine";
import { searchHanPathItems, vocabToSearchItem, type SearchIndexItem } from "@domain/search/globalSearchEngine";
import type { VocabEntry } from "@domain/schemas";
import { mergeBackups } from "@domain/sync/backupMerge";
import { isValidYouTubeId } from "@ui/components/YouTubeEmbedPlayer";

const ROOT = process.cwd();

function loadSearchPool(): SearchIndexItem[] {
  const core = JSON.parse(readFileSync(path.join(ROOT, "public/data/search/index-core.json"), "utf8")) as SearchIndexItem[];
  const media = JSON.parse(readFileSync(path.join(ROOT, "public/data/search/index-media.json"), "utf8")) as SearchIndexItem[];
  const vocab = JSON.parse(readFileSync(path.join(ROOT, "public/data/vocab/hsk-all.json"), "utf8")) as VocabEntry[];
  return [...vocab.map(vocabToSearchItem), ...core, ...media];
}

describe("Global multi-index search, YouTube ID guard, FSRS chunk/playbook, and Dexie v2", () => {
  it("resolves all natural Vietnamese, Hanzi, and Pinyin queries cleanly", () => {
    const pool = loadSearchPool();
    expect(pool.length).toBeGreaterThan(3000);

    const q1 = searchHanPathItems({ query: "hoc cach dung chu le", items: pool, limit: 15 });
    expect(q1.some((x) => x.zh.includes("了") || x.title.includes("了"))).toBe(true);

    const q2 = searchHanPathItems({ query: "了", items: pool, limit: 15 });
    expect(q2.some((x) => x.zh.includes("了"))).toBe(true);

    const q3 = searchHanPathItems({ query: "把", items: pool, limit: 15 });
    expect(q3.some((x) => x.zh.includes("把"))).toBe(true);

    const q4 = searchHanPathItems({ query: "ba3", items: pool, limit: 15 });
    expect(q4.some((x) => x.zh.includes("把"))).toBe(true);
    expect(q4.slice(0, 5).some((x) => x.zh === "把")).toBe(true);

    const q5 = searchHanPathItems({ query: "truyen de doc HSK 2", items: pool, limit: 15 });
    expect(q5.some((x) => (x.kind === "story" || x.kind === "serial") && x.hsk <= 2)).toBe(true);

    const q6 = searchHanPathItems({ query: "video giao tiep", items: pool, limit: 15 });
    expect(q6.some((x) => x.kind === "video")).toBe(true);

    const q7 = searchHanPathItems({ query: "luong tu dem sach", items: pool, limit: 15 });
    expect(q7.some((x) => x.zh.includes("本") || x.sub.toLowerCase().includes("sách"))).toBe(true);

    const q8 = searchHanPathItems({ query: "cach noi ve so thich", items: pool, limit: 15 });
    expect(q8.some((x) => x.kind === "playbook" || x.kind === "idea" || x.zh.includes("喜欢"))).toBe(true);

    const q9 = searchHanPathItems({ query: "cau chuyen lap trinh", items: pool, limit: 15 });
    expect(q9.some((x) => x.kind === "story_bank" || x.kind === "story" || x.sub.toLowerCase().includes("lập trình"))).toBe(true);

    const q10 = searchHanPathItems({ query: "为什么天空是蓝色的", items: pool, limit: 15 });
    expect(q10.some((x) => x.zh.includes("为什么天空是蓝色的") || x.title.includes("bầu trời"))).toBe(true);
  });

  it("rejects malformed or XSS YouTube IDs while accepting valid 11-character IDs", () => {
    expect(isValidYouTubeId("dQw4w9WgXcQ")).toBe(true);
    expect(isValidYouTubeId("A_1-b2C3d4E")).toBe(true);
    expect(isValidYouTubeId("too_short")).toBe(false);
    expect(isValidYouTubeId("javascript:alert(1)")).toBe(false);
    expect(isValidYouTubeId("abc<script>1")).toBe(false);
  });

  it("schedules FSRS 8-dimension cards for chunk and playbook entityTypes", () => {
    const chunkCard = createInitialCard({
      entityType: "chunk",
      entityId: "chk-hsk2-01",
      dimension: "listening_recognition",
      hskLevel: 2
    });
    const playbookCard = createInitialCard({
      entityType: "playbook",
      entityId: "sp-g01",
      dimension: "active_production",
      hskLevel: 2
    });
    const out1 = scheduleFSRSReview(chunkCard, 3);
    const out2 = scheduleFSRSReview(playbookCard, 4);
    expect(out1.reps).toBe(1);
    expect(out1.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(out2.reps).toBe(1);
    expect(out2.stability).toBeGreaterThan(out1.stability);
  });

  it("supports Dexie v2 userTemplates versioning, contentStates without premature read, v1 restore, and v2 merge", async () => {
    const db1 = new HanPathDatabase(`hanpath_v2_test1_${Date.now()}`);
    await db1.userTemplates.put({
      id: "ut-1",
      sourceTemplateId: "sp-g01",
      category: "sentence",
      hskLevel: 2,
      titleVi: "Khung giới thiệu công việc",
      zh: "我是软件工程师。",
      pinyin: "Wǒ shì ruǎnjiàn gōngchéngshī.",
      vi: "Tôi là kỹ sư phần mềm.",
      notes: "Bản gốc",
      customSlots: [{ slotKey: "job", filledZh: "软件工程师", filledPinyin: "ruǎnjiàn gōngchéngshī", filledVi: "kỹ sư phần mềm" }],
      familiarWords: ["我", "软件"],
      isFavorite: true,
      isFallback: false,
      archived: false,
      previousVersions: [
        {
          savedAt: "2026-12-05T10:00:00Z",
          zh: "我做IT工作。",
          pinyin: "Wǒ zuò IT gōngzuò.",
          vi: "Tôi làm công việc IT.",
          notes: "Bản cũ"
        }
      ],
      createdAt: "2026-12-05T10:00:00Z",
      updatedAt: "2026-12-06T09:00:00Z"
    });
    await db1.contentStates.put({
      key: "story:st-001",
      contentType: "story",
      contentId: "st-001",
      hskLevel: 2,
      consumptionStatus: "reading",
      practiceStatus: "none",
      bookmarked: true,
      wantRevisit: false,
      collection: "Yêu thích",
      lastPosition: {
        scrollRatio: 0.35,
        sentenceIndex: 4
      },
      updatedAt: "2026-12-06T09:01:00Z"
    });

    const exported = await exportBackup(db1);
    expect(exported.schemaVersion).toBe(1);
    expect(exported.data.userTemplates).toHaveLength(1);
    expect(exported.data.contentStates?.[0]?.consumptionStatus).toBe("reading");

    // Simulate v1 legacy backup without new v2 arrays
    const v1Legacy = JSON.parse(JSON.stringify(exported)) as typeof exported;
    delete v1Legacy.data.userTemplates;
    delete v1Legacy.data.contentStates;
    delete v1Legacy.data.offlinePacks;

    const db2 = new HanPathDatabase(`hanpath_v2_test2_${Date.now()}`);
    const v1Result = await importBackup(v1Legacy, db2);
    expect(v1Result.importedRecords).toBeGreaterThanOrEqual(0);
    expect(await db2.userTemplates.count()).toBe(0);

    // Full v2 import + merge check
    const db3 = new HanPathDatabase(`hanpath_v2_test3_${Date.now()}`);
    await importBackup(exported, db3);
    const merged = mergeBackups(exported, await exportBackup(db3));
    expect(merged.data.userTemplates).toHaveLength(1);
    expect(merged.data.contentStates?.[0]?.lastPosition.scrollRatio).toBe(0.35);

    const restoredTpl = await db3.userTemplates.get("ut-1");
    expect(restoredTpl?.previousVersions).toHaveLength(1);
    expect(restoredTpl?.previousVersions[0]?.zh).toBe("我做IT工作。");
  });
});
