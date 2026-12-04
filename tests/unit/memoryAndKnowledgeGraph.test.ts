import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  ALL_SKILL_DIMENSIONS,
  computeAdaptiveQueueBudget,
  createInitialCard,
  evaluateEightDimensionProfile,
  evaluateEntityMastery,
  extractTonePattern,
  normalizePinyinForCompare,
  scheduleFSRSReview,
  seedEntityDimensions,
  selectLongTermRetentionCards
} from "@domain/fsrs/fsrsEngine";
import { buildKnowledgeGraph, traceSentencePrerequisites } from "@domain/knowledge-graph/knowledgeGraph";
import type { GrammarPoint, HanziEntry, VocabEntry } from "@domain/schemas";

const DATA = path.join(process.cwd(), "public", "data");

describe("8-Dimension FSRS Memory Engine & Knowledge Graph (M39)", () => {
  it("seeds all applicable 8 dimensions and never grants active_mastered from 1 correct answer or receptive alone", () => {
    const cards = seedEntityDimensions({
      entityType: "vocab",
      entityId: "v-1",
      hskLevel: 2,
      includeListening: true,
      includeWriting: true,
      nowIso: "2026-12-01T00:00:00Z"
    });
    expect(cards.map((c) => c.dimension).sort()).toEqual([...ALL_SKILL_DIMENSIONS].sort());

    const noListenCards = seedEntityDimensions({
      entityType: "vocab",
      entityId: "v-2",
      hskLevel: 2,
      includeListening: false,
      includeWriting: true,
      nowIso: "2026-12-01T00:00:00Z"
    });
    expect(noListenCards.some((c) => c.dimension === "listening_recognition")).toBe(false);

    // Even if active_production is strong, without receptive verification it cannot be active_mastered
    let prodOnly = createInitialCard({
      entityType: "vocab",
      entityId: "v-1",
      dimension: "active_production",
      hskLevel: 2,
      nowIso: "2026-12-01T00:00:00Z"
    });
    prodOnly = scheduleFSRSReview(prodOnly, 4, new Date("2026-12-01T00:00:00Z"));
    prodOnly = scheduleFSRSReview(prodOnly, 4, new Date("2026-12-10T00:00:00Z"));
    prodOnly = scheduleFSRSReview(prodOnly, 4, new Date("2026-12-28T00:00:00Z"));
    expect(prodOnly.stability).toBeGreaterThanOrEqual(21);
    expect(evaluateEntityMastery([prodOnly])).toBe("exposed");

    // Adding long-term receptive + productive cards yields active_mastered and enters longTermRetention selector
    let rec = createInitialCard({
      entityType: "vocab",
      entityId: "v-1",
      dimension: "meaning_recall",
      hskLevel: 2,
      nowIso: "2026-12-01T00:00:00Z"
    });
    rec = scheduleFSRSReview(rec, 4, new Date("2026-12-01T00:00:00Z"));
    rec = scheduleFSRSReview(rec, 4, new Date("2026-12-10T00:00:00Z"));
    expect(evaluateEntityMastery([rec, prodOnly])).toBe("active_mastered");

    const profile = evaluateEightDimensionProfile([rec, prodOnly], "2027-01-20T00:00:00Z");
    expect(profile.meaning_recall.total).toBe(1);
    expect(profile.active_production.stableCount).toBe(1);

    const longTerm = selectLongTermRetentionCards([rec, prodOnly], "2027-01-20T00:00:00Z", 14);
    expect(longTerm.length).toBeGreaterThanOrEqual(1);
  });

  it("freezes new cards to 0 when backlog >= 80 or error rate >= 0.42 and validates pinyin/tones", () => {
    const overdue = Array.from({ length: 85 }, (_, i) =>
      createInitialCard({
        entityType: "vocab",
        entityId: `v-${i + 1}`,
        dimension: "meaning_recall",
        hskLevel: 2,
        nowIso: "2026-11-01T00:00:00Z"
      })
    );
    const budget = computeAdaptiveQueueBudget({
      allCards: overdue,
      dailyMinutes: 60,
      recentErrorRate: 0.15,
      nowIso: "2026-12-04T00:00:00Z"
    });
    expect(budget.throttledByBacklog).toBe(true);
    expect(budget.recommendedNewItems).toBe(0);

    expect(extractTonePattern("xué xí")).toBe("2-2");
    expect(normalizePinyinForCompare("xué xí", "xue2 xi2")).toBe("xue2 xi2");
  });

  it("traces sentence prerequisites across vocab, hanzi, radicals, grammar, and open errors", () => {
    const vocabList = JSON.parse(fs.readFileSync(path.join(DATA, "vocab", "hsk-all.json"), "utf8")) as VocabEntry[];
    const hanziList = JSON.parse(fs.readFileSync(path.join(DATA, "hanzi", "hsk-all.json"), "utf8")) as HanziEntry[];
    const grammarList = JSON.parse(fs.readFileSync(path.join(DATA, "grammar", "hsk1-6.json"), "utf8")) as GrammarPoint[];

    const graph = buildKnowledgeGraph({ vocabList, hanziList, grammarList });
    const trace = traceSentencePrerequisites(
      "我昨天把茶杯放在桌子上了。",
      graph,
      [],
      [
        {
          id: "err-test-1",
          module: "grammar",
          category: "grammar_rule",
          hskLevel: 2,
          originalInput: "我昨天放茶杯。",
          correctedAnswer: "我昨天把茶杯放在桌子上了。",
          explanationVi: "Cần bổ ngữ địa điểm sau động từ trong câu chữ 把.",
          relatedKnowledgeId: "v-17",
          relatedKnowledgeLabel: "茶",
          occurrences: 1,
          detectedAt: "2026-12-01T00:00:00Z",
          nextReviewAt: "2026-12-02T00:00:00Z",
          status: "open"
        }
      ]
    );

    expect(trace.vocabNodes.length).toBeGreaterThan(0);
    expect(trace.hanziNodes.length).toBeGreaterThan(0);
    expect(trace.hanziNodes.every((h) => h.route.startsWith("/hanzi-lab?char="))).toBe(true);
    expect(trace.grammarNodes.length).toBeGreaterThan(0);
    expect(trace.weakestPriorityList[0]?.kind).toBe("error");
  });
});
