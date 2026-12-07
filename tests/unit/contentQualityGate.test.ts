import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { reconcileContentRevision } from "@domain/sync/contentRevisionGuard";

const ROOT = process.cwd();
const FIX_ROOT = path.join(ROOT, "tests", "fixtures", "quality_gate_bad");

function runQualityGateExpectFail(targetDir: string): string {
  try {
    execFileSync("python", ["scripts/validate_content_quality_gate.py", "--target", targetDir], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"]
    });
    throw new Error(`Expected quality gate failure on ${targetDir}, but it passed!`);
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    if (typeof e.status !== "number" || e.status === 0) throw err;
    return `${e.stdout ?? ""}\n${e.stderr ?? ""}`;
  }
}

describe("Content Quality Gate regression fixtures & revision guard (§6, §15)", () => {
  it("catches all 7 deliberately defective fixtures with explicit violation codes", () => {
    const prov = { sourceId: "bad-fixture", sourceVersion: "1", verificationStatus: "automated_checked" };

    // Fixture 1: 600 cloned meaning drills from 15 seeds + correctIndex=0
    const d1 = path.join(FIX_ROOT, "fix1_cloned_drills");
    mkdirSync(d1, { recursive: true });
    const drills600 = Array.from({ length: 600 }, (_, i) => ({
      id: `m-${i}`,
      exerciseKind: "emotion",
      hskLevel: (i % 4) + 1,
      promptVi: `[Lượt ${Math.floor(i / 15) + 1}] Tâm trạng câu ${i % 15}?`,
      stimulusZh: `我今天心情很好，第${i % 15}句。`,
      stimulusPinyin: "Wǒ jīntiān xīnqíng hěn hǎo.",
      options: ["Vui vẻ", "Buồn bã", "Tức giận"],
      optionsMeta: [
        { text: "Vui vẻ", vi: "Vui" },
        { text: "Buồn bã", whyWrongVi: "Sai" },
        { text: "Tức giận", whyWrongVi: "Sai" }
      ],
      correctIndex: 0,
      explanationVi: "Giải thích mẫu.",
      similarExample: { zh: "我很开心。", pinyin: "Wǒ hěn kāixīn.", vi: "Tôi rất vui." },
      provenance: prov
    }));
    writeFileSync(path.join(d1, "meaning-drills.json"), JSON.stringify(drills600));
    const out1 = runQualityGateExpectFail(d1);
    expect(out1).toContain("EXACT_DUP");
    expect(out1).toContain("MCQ_IMBALANCE");

    // Fixture 2: 300 cloned retell prompts from 4 seeds
    const d2 = path.join(FIX_ROOT, "fix2_cloned_retells");
    mkdirSync(d2, { recursive: true });
    const retells300 = Array.from({ length: 300 }, (_, i) => ({
      id: `ret-${i}`,
      kind: "retell",
      zh: `第${i % 4}个固定故事模板。`,
      pinyin: "Dì gùshì.",
      vi: "Mẫu kể lại cố định.",
      provenance: prov
    }));
    writeFileSync(path.join(d2, "shadowing-retell.json"), JSON.stringify(retells300));
    expect(runQualityGateExpectFail(d2)).toContain("EXACT_DUP");

    // Fixture 3: Synthetic video durationSeconds=300 & oembed_only carrying quiz
    const d3 = path.join(FIX_ROOT, "fix3_fake_video_dur");
    mkdirSync(d3, { recursive: true });
    const fakeVideos = Array.from({ length: 40 }, (_, i) => ({
      id: `v-${i}`,
      titleZh: `中文标题${i}`,
      titleVi: `Video ${i}`,
      durationSeconds: 300,
      verificationLevel: "oembed_only",
      speechRate: "slow",
      scaffoldSummary: { zh: "这是测试句子。", pinyin: "Zhè shì cèshì jùzi.", vi: "Câu kiểm thử." },
      comprehensionQuestions: [{ id: `q-${i}`, promptVi: "Hỏi?", options: ["A", "B"], correctIndex: 0, explanationVi: "G" }]
    }));
    writeFileSync(path.join(d3, "videos.json"), JSON.stringify(fakeVideos));
    const out3 = runQualityGateExpectFail(d3);
    expect(out3).toContain("VIDEO_FAKE_DURATION");
    expect(out3).toContain("VIDEO_OEMBED_WITH_QUIZ");
    expect(out3).toContain("VIDEO_UNVERIFIED_RATE");

    // Fixture 4: Mechanical chunk padding + missing chunk in primaryExample
    const d4 = path.join(FIX_ROOT, "fix4_bad_chunk");
    mkdirSync(d4, { recursive: true });
    writeFileSync(
      path.join(d4, "chunks-hsk2.json"),
      JSON.stringify([
        {
          id: "c-bad-1",
          zh: "用买",
          pinyin: "yòng mǎi",
          idiomaticVi: "Cách kết hợp phổ biến của 买",
          primaryExample: { zh: "我明天去商店买一本书。", pinyin: "Wǒ míngtiān qù shāngdiàn mǎi yì běn shū.", vi: "Mai đi mua sách." },
          transferExample: { zh: "他昨天买了水果。", pinyin: "Tā zuótiān mǎi le shuǐguǒ.", vi: "Hôm qua mua hoa quả." }
        }
      ])
    );
    const out4 = runQualityGateExpectFail(d4);
    expect(out4).toContain("CHUNK_MECHANICAL_PAD");
    expect(out4).toContain("CHUNK_MISSING_IN_EX1");

    // Fixture 5: Vietnamese diacritic leaked in zh + MCQ option/meta mismatch
    const d5 = path.join(FIX_ROOT, "fix5_mismatch_and_vi_in_zh");
    mkdirSync(d5, { recursive: true });
    writeFileSync(
      path.join(d5, "meaning-drills.json"),
      JSON.stringify([
        {
          id: "m-bad-5",
          exerciseKind: "emotion",
          promptVi: "Chọn ý đúng:",
          stimulusZh: "他在 quán cà phê 等你。",
          stimulusPinyin: "Tā zài děng nǐ.",
          options: ["Đáp án A", "Đáp án B"],
          optionsMeta: [{ text: "Khác hoàn toàn", vi: "Khác" }, { text: "Đáp án B" }],
          correctIndex: 0,
          explanationVi: "Giải thích."
        }
      ])
    );
    const out5 = runQualityGateExpectFail(d5);
    expect(out5).toContain("PURITY_VI_IN_ZH");
    expect(out5).toContain("MCQ_META_MISMATCH");

    // Fixture 6: Wrong polyphone (yínxíng) & tone-number leak (ma1)
    const d6 = path.join(FIX_ROOT, "fix6_bad_pinyin");
    mkdirSync(d6, { recursive: true });
    writeFileSync(
      path.join(d6, "think-in-chinese.json"),
      JSON.stringify([
        {
          id: "tic-bad-6",
          original: { zh: "我去银行取钱吗？", pinyin: "Wǒ qù yínxíng qǔ qián ma1?", vi: "Tôi đi ngân hàng rút tiền à?" },
          meaningCheck: { correctIndex: 0 }
        }
      ])
    );
    const out6 = runQualityGateExpectFail(d6);
    expect(out6).toContain("PINYIN_POLYPHONE");
    expect(out6).toContain("PINYIN_TONE_NUM");

    // Fixture 7: Actor/place-swapped near-duplicate short stories
    const d7 = path.join(FIX_ROOT, "fix7_actor_swap_stories");
    mkdirSync(d7, { recursive: true });
    const swapActors = ["林晨", "陈思", "张明", "周雨"];
    const swapLocs = ["早茶摊", "地铁站", "旧书店", "自习室"];
    const swapped = swapActors.map((a, i) => ({
      id: `st-bad-${i}`,
      titleZh: `${swapLocs[i]}的测试故事（${a}记）`,
      titlePinyin: "gùshi",
      titleVi: `Truyện ${i}`,
      sentences: [
        {
          index: 0,
          zh: `${a}傍晚经过${swapLocs[i]}时，本来只想快点办完事回宿舍，结果碰上了意想不到的小插曲。他没有慌，先停下来问清时间顺序，三句话就把误会理顺了。`,
          pinyin: "pàngwǎn jīngguò...",
          vi: "Tối đi ngang qua gặp chuyện nhỏ."
        }
      ]
    }));
    writeFileSync(path.join(d7, "stories-short.json"), JSON.stringify(swapped));
    const out7 = runQualityGateExpectFail(d7);
    expect(out7).toMatch(/NEAR_DUP|TEMPLATE_PREFIX/);
  }, 60000);

  it("preserves bookmarks/collections on contentRevision bump without falsely marking new content as read", () => {
    const oldRead = reconcileContentRevision({
      existing: {
        key: "story:story-short-002",
        contentType: "story",
        contentId: "story-short-002",
        hskLevel: 2,
        consumptionStatus: "read",
        practiceStatus: "comprehension_checked",
        bookmarked: true,
        wantRevisit: true,
        collection: "mystery",
        seenContentRevision: 1,
        lastPosition: { sentenceIndex: 3 },
        updatedAt: "2026-12-06T00:00:00Z"
      },
      nextRevision: 2
    });
    expect(oldRead.consumptionStatus).toBe("reading");
    expect(oldRead.practiceStatus).toBe("none");
    expect(oldRead.seenContentRevision).toBe(2);

    const sameRevision = reconcileContentRevision({
      existing: {
        key: "story:story-short-001",
        contentType: "story",
        contentId: "story-short-001",
        hskLevel: 2,
        consumptionStatus: "read",
        practiceStatus: "comprehension_checked",
        bookmarked: true,
        wantRevisit: false,
        collection: "daily_life",
        seenContentRevision: 2,
        lastPosition: { sentenceIndex: 0 },
        updatedAt: "2026-12-06T00:00:00Z"
      },
      nextRevision: 2
    });
    expect(sameRevision.consumptionStatus).toBe("read");
  });
});
