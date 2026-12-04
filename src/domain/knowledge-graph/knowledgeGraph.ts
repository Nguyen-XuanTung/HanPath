import { evaluateEntityMastery, type MasteryStage } from "@domain/fsrs/fsrsEngine";
import type {
  ErrorEntry,
  FSRSCardState,
  GrammarPoint,
  HanziEntry,
  HskLevel,
  IllustratedConversation,
  ReadingPassage,
  VocabEntry,
  WritingTask
} from "@domain/schemas";

export interface KnowledgeGraphData {
  vocabList: VocabEntry[];
  vocabById: Map<string, VocabEntry>;
  vocabBySimp: Map<string, VocabEntry>;
  hanziByChar: Map<string, HanziEntry>;
  grammarById: Map<string, GrammarPoint>;
  grammarList: GrammarPoint[];
  readings: ReadingPassage[];
  writings: WritingTask[];
  conversations: IllustratedConversation[];
}

export interface PrerequisiteTrace {
  sentenceZh: string;
  vocabNodes: Array<{
    vocab: VocabEntry;
    mastery: MasteryStage;
    openErrors: ErrorEntry[];
    hanziComponents: HanziEntry[];
    route: string;
  }>;
  hanziNodes: Array<{
    hanzi: HanziEntry;
    openErrors: ErrorEntry[];
    sameRadicalChars: HanziEntry[];
    route: string;
  }>;
  grammarNodes: Array<{
    grammar: GrammarPoint;
    prerequisitePoints: GrammarPoint[];
    route: string;
  }>;
  relatedReadings: ReadingPassage[];
  relatedWritings: WritingTask[];
  relatedConversations: IllustratedConversation[];
  openErrors: ErrorEntry[];
  weakestPriorityList: Array<{
    kind: "error" | "vocab" | "hanzi" | "grammar";
    label: string;
    detailVi: string;
    hskLevel: HskLevel;
    route: string;
  }>;
}

let cachedGraph: KnowledgeGraphData | null = null;

export function buildKnowledgeGraph(params: {
  vocabList: VocabEntry[];
  hanziList: HanziEntry[];
  grammarList: GrammarPoint[];
  readings?: ReadingPassage[];
  writings?: WritingTask[];
  conversations?: IllustratedConversation[];
}): KnowledgeGraphData {
  const vocabById = new Map<string, VocabEntry>();
  const vocabBySimp = new Map<string, VocabEntry>();
  for (const v of params.vocabList) {
    vocabById.set(v.id, v);
    if (!vocabBySimp.has(v.simplified)) {
      vocabBySimp.set(v.simplified, v);
    }
  }
  const hanziByChar = new Map<string, HanziEntry>(params.hanziList.map((h) => [h.char, h]));
  const grammarById = new Map<string, GrammarPoint>(params.grammarList.map((g) => [g.id, g]));

  return {
    vocabList: params.vocabList,
    vocabById,
    vocabBySimp,
    hanziByChar,
    grammarById,
    grammarList: params.grammarList,
    readings: params.readings ?? [],
    writings: params.writings ?? [],
    conversations: params.conversations ?? []
  };
}

export async function loadKnowledgeGraph(): Promise<KnowledgeGraphData> {
  if (cachedGraph) return cachedGraph;
  const [vocabList, hanziList, grammarList, readings, writings, conversations] = await Promise.all([
    fetch("/data/vocab/hsk-all.json").then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : [])).catch(() => []),
    fetch("/data/hanzi/hsk-all.json").then((r) => (r.ok ? (r.json() as Promise<HanziEntry[]>) : [])).catch(() => []),
    fetch("/data/grammar/hsk1-6.json").then((r) => (r.ok ? (r.json() as Promise<GrammarPoint[]>) : [])).catch(() => []),
    fetch("/data/readings.json").then((r) => (r.ok ? (r.json() as Promise<ReadingPassage[]>) : [])).catch(() => []),
    fetch("/data/writings.json").then((r) => (r.ok ? (r.json() as Promise<WritingTask[]>) : [])).catch(() => []),
    fetch("/data/visual/conversations.json")
      .then((r) => (r.ok ? (r.json() as Promise<IllustratedConversation[]>) : []))
      .catch(() => [])
  ]);

  cachedGraph = buildKnowledgeGraph({
    vocabList,
    hanziList,
    grammarList,
    readings,
    writings,
    conversations
  });
  return cachedGraph;
}

function segmentWordsGreedy(sentenceZh: string, vocabBySimp: Map<string, VocabEntry>): VocabEntry[] {
  const matched: VocabEntry[] = [];
  const seenIds = new Set<string>();
  const chars = Array.from(sentenceZh);
  let i = 0;

  while (i < chars.length) {
    let found: VocabEntry | undefined;
    let span = 1;
    for (let len = Math.min(4, chars.length - i); len >= 1; len--) {
      const slice = chars.slice(i, i + len).join("");
      const hit = vocabBySimp.get(slice);
      if (hit) {
        found = hit;
        span = len;
        break;
      }
    }
    if (found && !seenIds.has(found.id)) {
      matched.push(found);
      seenIds.add(found.id);
    }
    i += span;
  }
  return matched;
}

function extractGrammarMarkers(pattern: string): string[] {
  const cleaned = pattern.replace(
    /(主语|谓语|宾语|动词|名词|形容词|数量词|数量|时间|处所|小句\d*|句子\d*|分句\d*|短语|结构|成分|代词|副词|介词|连词|助词|词组|人名)/g,
    " "
  );
  const tokens = cleaned.match(/[\u4e00-\u9fff]{1,4}/g) ?? [];
  return Array.from(new Set(tokens));
}

export function traceSentencePrerequisites(
  sentenceZh: string,
  data: KnowledgeGraphData,
  fsrsCards: FSRSCardState[] = [],
  errors: ErrorEntry[] = []
): PrerequisiteTrace {
  const cardsByEntity = new Map<string, FSRSCardState[]>();
  for (const c of fsrsCards) {
    const arr = cardsByEntity.get(c.entityId) ?? [];
    arr.push(c);
    cardsByEntity.set(c.entityId, arr);
  }

  const activeErrors = errors.filter((e) => e.status !== "resolved");
  const vocabMatches = segmentWordsGreedy(sentenceZh, data.vocabBySimp);

  const vocabNodes = vocabMatches
    .map((v) => {
      const mastery = evaluateEntityMastery(cardsByEntity.get(v.id) ?? []);
      const openErrs = activeErrors.filter(
        (e) => e.relatedKnowledgeId === v.id || e.correctedAnswer.includes(v.simplified) || e.originalInput.includes(v.simplified)
      );
      const hanziComponents = v.componentChars
        .map((ch) => data.hanziByChar.get(ch))
        .filter((h): h is HanziEntry => Boolean(h));
      return {
        vocab: v,
        mastery,
        openErrors: openErrs,
        hanziComponents,
        route: `/vocabulary?q=${encodeURIComponent(v.simplified)}`
      };
    })
    .sort((a, b) => a.vocab.hskLevel - b.vocab.hskLevel);

  const cjkChars = Array.from(new Set(Array.from(sentenceZh).filter((ch) => /[\u4e00-\u9fff]/.test(ch))));
  const hanziNodes = cjkChars
    .map((ch) => data.hanziByChar.get(ch))
    .filter((h): h is HanziEntry => Boolean(h))
    .map((hz) => {
      const sameRadical: HanziEntry[] = [];
      for (const cand of data.hanziByChar.values()) {
        if (cand.radical === hz.radical && cand.char !== hz.char) {
          sameRadical.push(cand);
          if (sameRadical.length >= 4) break;
        }
      }
      const openErrs = activeErrors.filter((e) => e.relatedKnowledgeId === hz.char || e.correctedAnswer.includes(hz.char));
      return {
        hanzi: hz,
        openErrors: openErrs,
        sameRadicalChars: sameRadical,
        route: `/hanzi-lab?char=${encodeURIComponent(hz.char)}`
      };
    })
    .sort((a, b) => a.hanzi.recognitionLevel - b.hanzi.recognitionLevel);

  const grammarMatches: Array<{ score: number; grammar: GrammarPoint }> = [];
  for (const g of data.grammarList) {
    const markers = extractGrammarMarkers(g.pattern);
    if (markers.length === 0) continue;
    const hitCount = markers.filter((m) => sentenceZh.includes(m)).length;
    if (hitCount > 0 && (markers.length === 1 || hitCount >= Math.min(2, markers.length))) {
      grammarMatches.push({ score: hitCount * 10 - g.hskLevel, grammar: g });
    }
  }
  grammarMatches.sort((a, b) => b.score - a.score);
  const grammarNodes = grammarMatches.slice(0, 6).map(({ grammar }) => ({
    grammar,
    prerequisitePoints: grammar.prerequisites
      .map((pid) => data.grammarById.get(pid))
      .filter((p): p is GrammarPoint => Boolean(p)),
    route: `/grammar?id=${encodeURIComponent(grammar.id)}`
  }));

  const targetVids = new Set(vocabNodes.map((n) => n.vocab.id));
  const targetWords = new Set(vocabNodes.map((n) => n.vocab.simplified));

  const relatedReadings = data.readings
    .filter((r) => r.keyVocabIds.some((id) => targetVids.has(id)))
    .slice(0, 4);

  const relatedWritings = data.writings
    .filter((w) => w.targetWords.some((tw) => targetWords.has(tw)))
    .slice(0, 4);

  const relatedConversations = data.conversations
    .filter((c) => c.keyVocab.some((kv) => targetWords.has(kv.word)))
    .slice(0, 4);

  const sentenceOpenErrors = activeErrors.filter(
    (e) =>
      vocabNodes.some((v) => v.vocab.id === e.relatedKnowledgeId || e.correctedAnswer.includes(v.vocab.simplified)) ||
      hanziNodes.some((h) => h.hanzi.char === e.relatedKnowledgeId)
  );

  const weakestPriorityList: PrerequisiteTrace["weakestPriorityList"] = [];
  for (const err of sentenceOpenErrors.slice(0, 3)) {
    weakestPriorityList.push({
      kind: "error",
      label: `Lỗi đang mở: ${err.relatedKnowledgeLabel || err.correctedAnswer}`,
      detailVi: err.explanationVi,
      hskLevel: err.hskLevel,
      route: "/errors"
    });
  }
  const weakVocabs = [...vocabNodes].sort((a, b) => {
    const rank = { unseen: 0, exposed: 1, recognized: 2, active_mastered: 3 };
    if (rank[a.mastery] !== rank[b.mastery]) return rank[a.mastery] - rank[b.mastery];
    return a.vocab.hskLevel - b.vocab.hskLevel;
  });
  for (const vn of weakVocabs.slice(0, 5)) {
    weakestPriorityList.push({
      kind: "vocab",
      label: `${vn.vocab.simplified} (${vn.vocab.pinyinDisplay})`,
      detailVi: `HSK ${vn.vocab.hskLevel}: ${vn.vocab.viMeaning}`,
      hskLevel: vn.vocab.hskLevel,
      route: vn.route
    });
  }
  for (const gn of grammarNodes.slice(0, 3)) {
    weakestPriorityList.push({
      kind: "grammar",
      label: `Ngữ pháp: ${gn.grammar.pattern}`,
      detailVi: `HSK ${gn.grammar.hskLevel}: ${gn.grammar.simpleMeaningVi}`,
      hskLevel: gn.grammar.hskLevel,
      route: gn.route
    });
  }
  for (const hn of hanziNodes.slice(0, 4)) {
    weakestPriorityList.push({
      kind: "hanzi",
      label: `Chữ ${hn.hanzi.char} (bộ ${hn.hanzi.radical})`,
      detailVi: `${hn.hanzi.radicalMeaningVi || "Bộ thủ"} · ${hn.hanzi.viMeaning}`,
      hskLevel: hn.hanzi.recognitionLevel,
      route: hn.route
    });
  }

  return {
    sentenceZh,
    vocabNodes,
    hanziNodes,
    grammarNodes,
    relatedReadings,
    relatedWritings,
    relatedConversations,
    openErrors: sentenceOpenErrors,
    weakestPriorityList
  };
}
