import type { FSRSCardState, HskLevel, VocabEntry } from "@domain/schemas";
import { ChineseSegmenter, isCjk } from "@domain/segmentation/segmenter";

export type VocabCoverageBucket =
  | "current_lesson"
  | "prior_lessons"
  | "same_level_unlearned"
  | "higher_level"
  | "supplement"
  | "proper_noun_or_term";

export interface TokenCoverageItem {
  token: string;
  bucket: VocabCoverageBucket;
  vocabId?: string;
  hskLevel?: HskLevel;
  pinyin?: string;
  viMeaning?: string;
  masteredViaFsrs: boolean;
}

export interface TextCoverageAnalysis {
  tokens: TokenCoverageItem[];
  cjkTokenCount: number;
  bucketCounts: Record<VocabCoverageBucket, number>;
  uniqueCurrentLessonWords: string[];
  uniquePriorLessonWords: string[];
  unseenOrSupplementWords: string[];
  masteredRatio: number;
  difficultyBand: "basic" | "appropriate" | "stretch" | "above_level";
  difficultyScore: number;
  difficultyReasonsVi: string[];
}

export interface CoverageContext {
  targetLevel: HskLevel;
  currentLessonWordIds: Set<string>;
  priorLessonWordIds: Set<string>;
  vocabByWord: Map<string, VocabEntry[]>;
  supplementNotes?: Map<string, { pinyin: string; vi: string; wordHskLevel?: HskLevel }>;
  properNouns?: Set<string>;
  fsrsCards?: FSRSCardState[];
  segmenter?: ChineseSegmenter;
}

const COMPLEX_GRAMMAR_MARKERS = [
  "虽然",
  "但是",
  "尽管",
  "然而",
  "之所以",
  "是因为",
  "不但",
  "而且",
  "既然",
  "只要",
  "只有",
  "即使",
  "与其",
  "宁可",
  "从而",
  "以免",
  "把",
  "被"
];

/**
 * Đánh giá độ phủ từ vựng và độ khó đa yếu tố của một câu hoặc đoạn văn.
 * Không chấm độ khó chỉ theo số chữ Hán; xét đồng thời cấp từ vựng,
 * mật độ từ ngoài bài, độ dài câu, dấu hiệu câu phức và trạng thái FSRS thực tế.
 */
export function analyzeTextCoverage(text: string, ctx: CoverageContext): TextCoverageAnalysis {
  const seg =
    ctx.segmenter ??
    new ChineseSegmenter([
      ...ctx.vocabByWord.keys(),
      ...(ctx.supplementNotes ? ctx.supplementNotes.keys() : []),
      ...(ctx.properNouns ?? [])
    ]);

  const rawTokens = seg.segmentSentence(text);
  const masteredVocabIds = new Set<string>();
  if (ctx.fsrsCards) {
    for (const c of ctx.fsrsCards) {
      if (c.entityType === "vocab" && c.reps >= 2 && c.stability >= 7) {
        masteredVocabIds.add(c.entityId);
      }
    }
  }

  const bucketCounts: Record<VocabCoverageBucket, number> = {
    current_lesson: 0,
    prior_lessons: 0,
    same_level_unlearned: 0,
    higher_level: 0,
    supplement: 0,
    proper_noun_or_term: 0
  };

  const tokens: TokenCoverageItem[] = [];
  const currentWords = new Set<string>();
  const priorWords = new Set<string>();
  const unseenWords = new Set<string>();
  let cjkTokenCount = 0;
  let masteredCount = 0;

  for (const tok of rawTokens) {
    const hasCjk = Array.from(tok).some((ch) => isCjk(ch));
    if (!hasCjk) {
      tokens.push({ token: tok, bucket: "supplement", masteredViaFsrs: true });
      continue;
    }

    cjkTokenCount++;
    const entries = ctx.vocabByWord.get(tok) ?? [];
    const matchedCurrent = entries.find((e) => ctx.currentLessonWordIds.has(e.id));
    const matchedPrior = entries.find((e) => ctx.priorLessonWordIds.has(e.id));
    const lowestLevelEntry = entries.length
      ? [...entries].sort((a, b) => a.hskLevel - b.hskLevel)[0]
      : undefined;

    let bucket: VocabCoverageBucket;
    let chosen = matchedCurrent ?? matchedPrior ?? lowestLevelEntry;

    if (ctx.properNouns?.has(tok)) {
      bucket = "proper_noun_or_term";
    } else if (matchedCurrent) {
      bucket = "current_lesson";
      currentWords.add(tok);
    } else if (matchedPrior) {
      bucket = "prior_lessons";
      priorWords.add(tok);
    } else if (lowestLevelEntry) {
      if (lowestLevelEntry.hskLevel <= ctx.targetLevel) {
        bucket = "same_level_unlearned";
      } else {
        bucket = "higher_level";
      }
      unseenWords.add(tok);
    } else {
      bucket = "supplement";
      unseenWords.add(tok);
      chosen = undefined;
    }

    const supp = ctx.supplementNotes?.get(tok);
    const masteredViaFsrs = chosen ? masteredVocabIds.has(chosen.id) : false;
    if (masteredViaFsrs) masteredCount++;
    bucketCounts[bucket]++;

    tokens.push({
      token: tok,
      bucket,
      vocabId: chosen?.id,
      hskLevel: chosen?.hskLevel ?? supp?.wordHskLevel,
      pinyin: chosen?.pinyinDisplay ?? supp?.pinyin,
      viMeaning: chosen?.viMeaning ?? supp?.vi,
      masteredViaFsrs
    });
  }

  const totalCjk = Math.max(1, cjkTokenCount);
  const higherOrSuppRatio =
    (bucketCounts.higher_level + bucketCounts.supplement) / totalCjk;
  const knownCurriculumRatio =
    (bucketCounts.current_lesson + bucketCounts.prior_lessons) / totalCjk;
  const sentenceCount = Math.max(1, text.split(/[。！？!?]+/).filter((s) => s.trim()).length);
  const avgTokensPerSentence = totalCjk / sentenceCount;
  const complexMarkersFound = COMPLEX_GRAMMAR_MARKERS.filter((m) => text.includes(m));

  let score = 0;
  score += Math.min(40, higherOrSuppRatio * 120);
  score += Math.min(25, Math.max(0, avgTokensPerSentence - 6) * 2.2);
  score += Math.min(20, complexMarkersFound.length * 6);
  score += Math.min(15, (bucketCounts.same_level_unlearned / totalCjk) * 40);
  const difficultyScore = Math.round(score);

  const reasons: string[] = [];
  if (higherOrSuppRatio > 0.2) {
    reasons.push("Có tỷ lệ từ vượt cấp hoặc từ bổ trợ cần chú thích.");
  }
  if (avgTokensPerSentence >= 15) {
    reasons.push("Câu trung bình dài, nhiều thành phần mở rộng.");
  }
  if (complexMarkersFound.length > 0) {
    reasons.push(`Sử dụng cấu trúc câu phức: ${complexMarkersFound.slice(0, 3).join(", ")}.`);
  }
  if (reasons.length === 0) {
    reasons.push(
      `Độ phủ từ quen thuộc đạt ${Math.round(knownCurriculumRatio * 100)}%, phù hợp HSK ${ctx.targetLevel}.`
    );
  }

  const difficultyBand: TextCoverageAnalysis["difficultyBand"] =
    difficultyScore >= 65
      ? "above_level"
      : difficultyScore >= 40
      ? "stretch"
      : difficultyScore >= 18
      ? "appropriate"
      : "basic";

  return {
    tokens,
    cjkTokenCount,
    bucketCounts,
    uniqueCurrentLessonWords: Array.from(currentWords),
    uniquePriorLessonWords: Array.from(priorWords),
    unseenOrSupplementWords: Array.from(unseenWords),
    masteredRatio: Number((masteredCount / totalCjk).toFixed(2)),
    difficultyBand,
    difficultyScore,
    difficultyReasonsVi: reasons
  };
}
