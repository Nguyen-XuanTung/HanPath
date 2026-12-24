import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Filter, GitBranch, Layers } from "lucide-react";
import { readerCardContent } from "@domain/reader/readerReviewCard";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import {
  ALL_SKILL_DIMENSIONS,
  computeAdaptiveQueueBudget,
  evaluateEightDimensionProfile,
  extractTonePattern,
  normalizePinyinForCompare,
  scheduleFSRSReview,
  selectLongTermRetentionCards,
  SKILL_DIMENSION_LABELS_VI,
  type FSRSGrade
} from "@domain/fsrs/fsrsEngine";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type {
  ConfusableGroup,
  ContextualChunk,
  ErrorEntry,
  FSRSCardState,
  GrammarPoint,
  HanziEntry,
  ReadingPassage,
  SentencePlaybookGroup,
  SkillDimension,
  TranslationItem,
  VocabEntry
} from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { HanziStrokePad } from "@ui/components/HanziStrokePad";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

type ReviewDeckFilter =
  | "due_today"
  | "long_term_retention"
  | "new_cards"
  | "hard_cards"
  | "lapsed_cards"
  | "confusable_items"
  | "same_radical"
  | "same_level"
  | "homophones"
  | "error_history"
  | "visual_cards";

const DECK_OPTIONS: Array<{ id: ReviewDeckFilter; labelVi: string }> = [
  { id: "due_today", labelVi: "Đến hạn hôm nay" },
  { id: "long_term_retention", labelVi: "Kiểm tra trí nhớ dài hạn" },
  { id: "new_cards", labelVi: "Thẻ mới" },
  { id: "hard_cards", labelVi: "Thẻ khó" },
  { id: "lapsed_cards", labelVi: "Thẻ đã quên" },
  { id: "confusable_items", labelVi: "Từ dễ nhầm" },
  { id: "same_radical", labelVi: "Cùng bộ thủ" },
  { id: "same_level", labelVi: "Theo cấp hiện tại" },
  { id: "homophones", labelVi: "Từ đồng âm" },
  { id: "error_history", labelVi: "Lịch sử lỗi sai" },
  { id: "visual_cards", labelVi: "Có minh họa trực quan" }
];

export const DailyReviewPage: React.FC = () => {
  const { prefs } = useAppState();
  const [deck, setDeck] = useState<ReviewDeckFilter>("due_today");
  const [dimFilter, setDimFilter] = useState<"all" | SkillDimension>("all");
  const [cards, setCards] = useState<FSRSCardState[]>([]);
  const [vocabMap, setVocabMap] = useState<Map<string, VocabEntry>>(new Map());
  const [hanziMap, setHanziMap] = useState<Map<string, HanziEntry>>(new Map());
  const [confusables, setConfusables] = useState<ConfusableGroup[]>([]);
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [readings, setReadings] = useState<ReadingPassage[]>([]);
  const [chunkMap, setChunkMap] = useState<Map<string, ContextualChunk>>(new Map());
  const [playbookMap, setPlaybookMap] = useState<Map<string, SentencePlaybookGroup>>(new Map());
  const [grammarMap, setGrammarMap] = useState<Map<string, GrammarPoint>>(new Map());
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [recallInput, setRecallInput] = useState("");
  const [selectedOption, setSelectedOption] = useState("");
  const [interactiveFeedback, setInteractiveFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [writingBlindMode, setWritingBlindMode] = useState(true);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [toolsOpen, setToolsOpen] = useState(false);

  useEffect(() => {
    const ownCards = db.fsrsCards.toArray();
    // With no card yet the page can say so at once; the word data is only needed to show a card.
    void ownCards.then((c) => { if (c.length === 0) { setCards(c); setLoadState("ready"); } }).catch(() => undefined);
    void Promise.all([
      ownCards,
      db.errors.toArray(),
      // Words HanPath added for 新HSK教程3 (服务台, 充电宝) live in vocab/extra.json, outside the HSK lists.
      Promise.all([
        fetch("/data/vocab/hsk-all.json").then((r) => r.json() as Promise<VocabEntry[]>),
        fetch("/data/vocab/extra.json").then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : [])).catch(() => [] as VocabEntry[])
      ]).then(([all, extra]) => [...all, ...extra]),
      fetch("/data/hanzi/hsk-all.json").then((r) => r.json() as Promise<HanziEntry[]>),
      fetch("/data/confusables.json")
        .then((r) => (r.ok ? (r.json() as Promise<ConfusableGroup[]>) : []))
        .catch(() => [] as ConfusableGroup[]),
      fetch("/data/translations.json")
        .then((r) => (r.ok ? (r.json() as Promise<TranslationItem[]>) : []))
        .catch(() => [] as TranslationItem[]),
      fetch("/data/readings.json")
        .then((r) => (r.ok ? (r.json() as Promise<ReadingPassage[]>) : []))
        .catch(() => [] as ReadingPassage[]),
      fetch("/data/discovery/chunks-index.json")
        .then((r) => (r.ok ? (r.json() as Promise<ContextualChunk[]>) : []))
        .catch(() => [] as ContextualChunk[]),
      fetch("/data/playbook/sentence-playbook.json")
        .then((r) => (r.ok ? (r.json() as Promise<SentencePlaybookGroup[]>) : []))
        .catch(() => [] as SentencePlaybookGroup[]),
      loadGrammarIndex().catch(() => [] as GrammarPoint[])
    ]).then(([c, errs, vocabs, hanzis, confs, trans, rds, chs, pbs, grams]) => {
      setCards(c);
      setErrors(errs);
      setVocabMap(new Map(vocabs.map((v) => [v.id, v])));
      setHanziMap(new Map(hanzis.map((h) => [h.char, h])));
      setConfusables(confs);
      setTranslations(trans);
      setReadings(rds);
      setChunkMap(new Map(chs.map((ch) => [ch.id, ch])));
      setPlaybookMap(new Map(pbs.map((pb) => [pb.id, pb])));
      setGrammarMap(new Map(grams.map((g) => [g.id, g])));
      setLoadState("ready");
    }).catch(() => setLoadState((state) => (state === "ready" ? state : "failed")));
  }, []);

  const nowIso = new Date().toISOString();
  const budget = useMemo(
    () =>
      computeAdaptiveQueueBudget({
        allCards: cards,
        dailyMinutes: prefs.dailyMinutes,
        recentErrorRate: cards.length ? Math.min(1, errors.filter((e) => e.status !== "resolved").length / Math.max(10, cards.length)) : 0,
        nowIso
      }),
    [cards, prefs.dailyMinutes, errors, nowIso]
  );

  const dimProfile = useMemo(() => evaluateEightDimensionProfile(cards, nowIso), [cards, nowIso]);

  const filteredQueue = useMemo(() => {
    const confWords = new Set(confusables.flatMap((g) => g.items));
    const errIds = new Set(errors.map((e) => e.relatedKnowledgeId));
    const longTermIds = new Set(selectLongTermRetentionCards(cards, nowIso, 14).map((c) => c.key));

    const pyFreq = new Map<string, number>();
    for (const v of vocabMap.values()) {
      pyFreq.set(v.pinyinPlain, (pyFreq.get(v.pinyinPlain) ?? 0) + 1);
    }

    const base = cards.filter((c) => {
      if (dimFilter !== "all" && c.dimension !== dimFilter) return false;
      const v = c.entityType === "vocab" ? vocabMap.get(c.entityId) : undefined;
      switch (deck) {
        case "due_today":
          if (dimFilter !== "all" && c.state === "new" && cards.every((x) => x.dimension !== dimFilter || x.dueAt > nowIso)) {
            return true;
          }
          return c.dueAt <= nowIso;
        case "long_term_retention":
          return longTermIds.has(c.key);
        case "new_cards":
          return c.state === "new" || c.reps === 0;
        case "hard_cards":
          return c.difficulty >= 6.5;
        case "lapsed_cards":
          return c.lapses > 0 || c.state === "relearning";
        case "confusable_items":
          return v ? confWords.has(v.simplified) : false;
        case "same_radical": {
          const ch = v?.componentChars[0] ?? (c.entityType === "hanzi" ? c.entityId : undefined);
          const hz = ch ? hanziMap.get(ch) : undefined;
          return Boolean(
            hz &&
              (hz.radical === "氵" ||
                hz.radical === "讠" ||
                hz.radical === "亻" ||
                hz.radical === "口" ||
                hz.radical === "心" ||
                hz.radical === "忄")
          );
        }
        case "same_level":
          return c.hskLevel === prefs.currentEstimatedLevel;
        case "homophones":
          return v ? (pyFreq.get(v.pinyinPlain) ?? 0) > 1 : false;
        case "error_history":
          return errIds.has(c.entityId) || c.lapses > 0;
        case "visual_cards":
          return Boolean(v?.assetPath);
      }
    });

    if (deck === "long_term_retention") {
      return selectLongTermRetentionCards(base, nowIso, 14);
    }
    return base;
  }, [cards, deck, dimFilter, nowIso, confusables, errors, vocabMap, hanziMap, prefs.currentEstimatedLevel]);

  const currentCard = filteredQueue[0] ?? null;
  const currentVocab =
    currentCard && currentCard.entityType === "vocab" ? vocabMap.get(currentCard.entityId) : undefined;
  const currentHanzi =
    currentCard && currentCard.entityType === "hanzi"
      ? hanziMap.get(currentCard.entityId)
      : currentVocab
      ? hanziMap.get(currentVocab.componentChars[0] ?? "")
      : undefined;
  const currentChunk =
    currentCard && currentCard.entityType === "chunk" ? chunkMap.get(currentCard.entityId) : undefined;
  const readerCard = currentCard?.entityType === "chunk" ? readerCardContent(currentCard.entityId) : undefined;
  const currentPlaybook =
    currentCard && currentCard.entityType === "playbook" ? playbookMap.get(currentCard.entityId) : undefined;
  const currentGrammar =
    currentCard && currentCard.entityType === "grammar" ? grammarMap.get(currentCard.entityId) : undefined;

  const vocabPool = useMemo(() => Array.from(vocabMap.values()), [vocabMap]);

  // Sinh bài tập chuyển hóa ngữ cảnh mới (không lặp nguyên văn câu gốc basicExample)
  const transferPrompt = useMemo(() => {
    if (!currentVocab) return null;
    const w = currentVocab.simplified;
    const baseZh = currentVocab.basicExample?.zh ?? "";
    const freshTrans = translations.find(
      (t) => t.zh.includes(w) && t.zh !== baseZh
    );
    const freshReading = readings
      .flatMap((r) => r.sentences)
      .find((s) => s.zh.includes(w) && s.zh !== baseZh);

    let contextZh = "";
    let contextVi = "";
    if (freshTrans) {
      contextZh = freshTrans.zh;
      contextVi = freshTrans.vi;
    } else if (freshReading) {
      contextZh = freshReading.zh;
      contextVi = freshReading.vi;
    } else {
      contextZh = `今天大家聊天时正好提到了${w}，我很快就能听懂意思。`;
      contextVi = `Hôm nay lúc trò chuyện mọi người vừa nhắc đến '${currentVocab.viMeaning.split(";")[0]}', tôi hiểu ngay ý câu.`;
    }

    const maskedZh = contextZh.includes(w)
      ? contextZh.replace(w, "（   ）")
      : `${contextZh}（   ）`;

    const distractors = vocabPool
      .filter((v) => v.id !== currentVocab.id && v.hskLevel === currentVocab.hskLevel && v.simplified.length === w.length)
      .slice(0, 3)
      .map((v) => v.simplified);
    while (distractors.length < 3) {
      const fallback = vocabPool.find((v) => v.id !== currentVocab.id && !distractors.includes(v.simplified));
      if (!fallback) break;
      distractors.push(fallback.simplified);
    }
    const options = Array.from(new Set([w, ...distractors])).sort();
    return { maskedZh, fullZh: contextZh, contextVi, options };
  }, [currentVocab, translations, readings, vocabPool]);

  const toneOptions = useMemo(() => {
    if (!currentVocab) return [];
    const correct = extractTonePattern(currentVocab.pinyinDisplay);
    const sylCount = correct.split("-").length;
    const cands = new Set<string>([correct]);
    const seeds = ["1", "2", "3", "4"];
    let cursor = 0;
    while (cands.size < 4 && cursor < 24) {
      const alt = Array.from({ length: sylCount }, (_, i) => seeds[(cursor + i) % 4]).join("-");
      cands.add(alt);
      cursor++;
    }
    return Array.from(cands).sort();
  }, [currentVocab]);

  const listeningOptions = useMemo(() => {
    if (!currentVocab) return [];
    const others = vocabPool
      .filter((v) => v.id !== currentVocab.id && v.hskLevel === currentVocab.hskLevel)
      .slice(0, 3);
    return [currentVocab, ...others].sort((a, b) => a.simplified.localeCompare(b.simplified));
  }, [currentVocab, vocabPool]);

  const verifyCurrentDimensionInput = () => {
    if (!currentCard || (!currentVocab && !readerCard && !currentChunk && !currentPlaybook && !currentHanzi)) return;
    if (!currentVocab) {
      setRevealed(true);
      return;
    }
    const dim = currentCard.dimension;

    if (dim === "pinyin_recall") {
      const userNorm = normalizePinyinForCompare(recallInput, currentVocab.pinyinNumbered);
      const targetNorm = normalizePinyinForCompare(currentVocab.pinyinDisplay, currentVocab.pinyinNumbered);
      const ok = userNorm === targetNorm || recallInput.trim().toLowerCase() === currentVocab.pinyinDisplay.toLowerCase();
      setInteractiveFeedback({
        ok,
        msg: ok
          ? `Chính xác! Pinyin chuẩn là ${currentVocab.pinyinDisplay}.`
          : `Chưa khớp. Pinyin chuẩn là ${currentVocab.pinyinDisplay} (${currentVocab.pinyinNumbered}).`
      });
      setRevealed(true);
      return;
    }

    if (dim === "tone_accuracy") {
      const targetTone = extractTonePattern(currentVocab.pinyinDisplay);
      const chosen = (selectedOption || recallInput).trim();
      const ok = chosen === targetTone;
      setInteractiveFeedback({
        ok,
        msg: ok
          ? `Chính xác thanh điệu ${targetTone} (${currentVocab.pinyinDisplay}).`
          : `Chưa đúng thanh điệu. Mẫu chuẩn là ${targetTone} (${currentVocab.pinyinDisplay}).`
      });
      setRevealed(true);
      return;
    }

    if (dim === "listening_recognition") {
      const ok = selectedOption === currentVocab.id;
      const pickedVocab = listeningOptions.find((o) => o.id === selectedOption);
      setInteractiveFeedback({
        ok,
        msg: ok
          ? `Nghe nhận đúng: ${currentVocab.simplified} (${currentVocab.pinyinDisplay} - ${currentVocab.viMeaning}).`
          : `Đáp án đúng là ${currentVocab.simplified} (${currentVocab.pinyinDisplay} - ${currentVocab.viMeaning}).${pickedVocab ? ` Bạn đã chọn nhầm "${pickedVocab.simplified}" (${pickedVocab.pinyinDisplay}: ${pickedVocab.viMeaning.split(";")[0]}).` : ""}`
      });
      setRevealed(true);
      return;
    }

    if (dim === "contextual_usage" && transferPrompt) {
      const ok = selectedOption === currentVocab.simplified;
      const pickedV = vocabPool.find((v) => v.simplified === selectedOption);
      setInteractiveFeedback({
        ok,
        msg: ok
          ? `Chuyển hóa ngữ cảnh chuẩn xác: ${transferPrompt.fullZh}`
          : `Từ đúng điền vào ngữ cảnh này là "${currentVocab.simplified}" (${currentVocab.pinyinDisplay}: ${currentVocab.viMeaning}).${pickedV ? ` Bạn đã chọn "${pickedV.simplified}" (${pickedV.pinyinDisplay}: ${pickedV.viMeaning.split(";")[0]}).` : ""}`
      });
      setRevealed(true);
      return;
    }

    if (dim === "active_production") {
      const report = evaluateChineseWriting(recallInput.trim(), {
        hskLevel: currentVocab.hskLevel,
        targetWords: [currentVocab.simplified],
        minChars: 5,
        taskType: "make_sentence"
      });
      const ok = report.isCleanPass && recallInput.trim() !== currentVocab.simplified;
      setInteractiveFeedback({
        ok,
        msg: ok
          ? "Câu tự đặt đạt chuẩn và dùng đúng từ mục tiêu trong ngữ cảnh mới."
          : report.diagnostics.map((d) => d.explanationVi).join(" ") ||
            `Cần viết câu hoàn chỉnh dài hơn 5 chữ và chứa từ "${currentVocab.simplified}".`
      });
      setRevealed(true);
      return;
    }

    setRevealed(true);
  };

  const handleGrade = async (grade: FSRSGrade) => {
    if (!currentCard) return;
    const now = new Date();
    const updated = scheduleFSRSReview(currentCard, grade, now);
    await db.fsrsCards.put(updated);
    await db.studyLogs.add({
      dateKey: now.toISOString().slice(0, 10),
      minutes: 1,
      module: "review",
      itemsReviewed: 1,
      correctCount: grade >= 2 ? 1 : 0,
      skillDimension: currentCard.dimension
    });

    if (grade === 1 && currentVocab) {
      const pickedLabel =
        currentCard.dimension === "listening_recognition"
          ? listeningOptions.find((o) => o.id === selectedOption)?.simplified ?? "(bỏ trống)"
          : selectedOption || recallInput || "(quên khi ôn tập)";
      await db.errors.put({
        id: `err-rev-${currentVocab.id}-${currentCard.dimension}`,
        module: "vocabulary",
        category:
          currentCard.dimension === "tone_accuracy" || currentCard.dimension === "pinyin_recall"
            ? "tone_or_pinyin"
            : currentCard.dimension === "hanzi_writing"
            ? "hanzi_mistake"
            : "word_choice",
        hskLevel: currentVocab.hskLevel,
        originalInput: pickedLabel,
        correctedAnswer: currentVocab.simplified,
        correctedPinyin: currentVocab.pinyinDisplay,
        correctedVi: currentVocab.viMeaning,
        sourceSentenceZh: currentVocab.basicExample?.zh,
        sourceSentencePinyin: currentVocab.basicExample?.pinyin,
        sourceSentenceVi: currentVocab.basicExample?.vi,
        explanationVi: `Ôn lại chiều "${SKILL_DIMENSION_LABELS_VI[currentCard.dimension]}": ${currentVocab.simplified} (${currentVocab.pinyinDisplay}) - ${currentVocab.viMeaning}`,
        relatedKnowledgeId: currentVocab.id,
        relatedKnowledgeLabel: currentVocab.simplified,
        occurrences: 1,
        detectedAt: now.toISOString(),
        nextReviewAt: now.toISOString(),
        status: "open"
      });
    }

    setCards((prev) => prev.map((c) => (c.key === updated.key ? updated : c)));
    setRecallInput("");
    setSelectedOption("");
    setInteractiveFeedback(null);
    setRevealed(false);
    setSessionCount((n) => n + 1);
  };

  const renderCardBody = () => {
    if (!currentCard) return null;
    if (readerCard) return <div className="space-y-2 text-center"><p>Nhớ lại nghĩa tiếng Việt của đoạn đã lưu:</p><p lang="zh-Hans" className="font-hanzi text-2xl">{readerCard.zh}</p></div>;
    if (!currentVocab && currentChunk) {
      return (
        <div className="space-y-2 text-center">
          <Badge tone="jade">Cụm từ theo ngữ cảnh</Badge>
          <p className="text-xs text-[var(--text-muted)]">
            {currentCard.dimension === "meaning_recall"
              ? "Nhớ lại cụm tiếng Trung diễn đạt ý sau:"
              : "Đọc cả cụm và nhớ lại nghĩa theo ngữ cảnh (không dịch từng chữ):"}
          </p>
          {currentCard.dimension === "meaning_recall" ? (
            <p className="text-xl font-semibold">{currentChunk.idiomaticVi}</p>
          ) : (
            <p className="font-hanzi text-4xl font-medium">{currentChunk.zh}</p>
          )}
        </div>
      );
    }

    if (!currentVocab && currentPlaybook) {
      const t1 = currentPlaybook.tiers[0];
      return (
        <div className="space-y-2 text-center">
          <Badge tone="amber">Bộ khung Playbook: {currentPlaybook.functionLabelVi}</Badge>
          <p className="text-xs text-[var(--text-muted)]">
            {currentCard.dimension === "meaning_recall" || currentCard.dimension === "active_production"
              ? `Nhớ lại khung câu cho mục đích "${currentPlaybook.titleVi}":`
              : "Nhìn khung câu và đặt lại một biến thể đúng trật tự từ:"}
          </p>
          {currentCard.dimension === "meaning_recall" ? (
            <p className="text-base font-semibold">{currentPlaybook.titleVi}</p>
          ) : (
            <p className="font-hanzi text-2xl font-semibold">{t1.patternZh}</p>
          )}
        </div>
      );
    }

    if (!currentVocab && currentGrammar) {
      return (
        <div className="space-y-2 text-center">
          <Badge tone="jade">Ngữ pháp: {currentGrammar.functionalGroupLabelVi ?? currentGrammar.category}</Badge>
          <p className="text-xs text-[var(--text-muted)]">
            {currentCard.dimension === "meaning_recall"
              ? "Nhớ lại cấu trúc & công thức diễn đạt ý sau:"
              : "Nhớ lại cách dùng, sắc thái và đặt ví dụ cho cấu trúc:"}
          </p>
          {currentCard.dimension === "meaning_recall" ? (
            <p className="text-base font-semibold">{currentGrammar.simpleMeaningVi}</p>
          ) : (
            <>
              <p className="font-hanzi text-3xl font-bold">{currentGrammar.hanziHeadword ?? currentGrammar.pattern}</p>
              {currentGrammar.pinyin && <PinyinText pinyin={currentGrammar.pinyin} className="block text-sm font-semibold" />}
            </>
          )}
        </div>
      );
    }

    if (!currentVocab && currentHanzi) {
      return (
        <div className="space-y-3 text-center">
          <p className="text-xs text-[var(--text-muted)]">
            {currentCard.dimension === "hanzi_writing"
              ? `Nhớ và viết lại chữ Hán theo âm ${currentHanzi.pinyin.join(", ")} (${currentHanzi.viMeaning}):`
              : "Nhớ nghĩa và bộ thủ của chữ Hán sau:"}
          </p>
          {currentCard.dimension === "hanzi_writing" ? (
            <div className="flex flex-col items-center gap-2">
              <HanziStrokePad
                char={currentHanzi.char}
                levelHint={currentHanzi.writingLevel ?? currentHanzi.recognitionLevel}
                mode={writingBlindMode ? "blind" : "faded"}
              />
              <Button size="sm" variant="secondary" onClick={() => setWritingBlindMode((b) => !b)}>
                {writingBlindMode ? "Bật nét mờ gợi ý" : "Tắt gợi ý (viết tự nhớ)"}
              </Button>
            </div>
          ) : (
            <p className="font-hanzi text-6xl font-medium">{currentHanzi.char}</p>
          )}
        </div>
      );
    }

    if (!currentVocab) return null;
    const dim = currentCard.dimension;

    if (dim === "meaning_recall") {
      return (
        <div className="space-y-2 text-center">
          <p className="text-xs text-[var(--text-muted)]">Nhìn nghĩa tiếng Việt, hãy nhớ lại chữ Hán và Pinyin:</p>
          <p className="text-xl font-semibold">{currentVocab.viMeaning}</p>
          <Badge tone="neutral">{currentVocab.posVi}</Badge>
        </div>
      );
    }

    if (dim === "pinyin_recall") {
      return (
        <div className="space-y-2 text-center">
          <p className="text-xs text-[var(--text-muted)]">Nhìn mặt chữ và gõ chính xác Pinyin (ví dụ: xue2 xi2 hoặc xué xí):</p>
          <p className="font-hanzi text-5xl font-medium">{currentVocab.simplified}</p>
          <p className="text-sm text-[var(--text-secondary)]">{currentVocab.viMeaning}</p>
        </div>
      );
    }

    if (dim === "tone_accuracy") {
      return (
        <div className="space-y-3 text-center">
          <p className="text-xs text-[var(--text-muted)]">
            Chọn mẫu thanh điệu đúng cho âm tiết "{currentVocab.pinyinPlain}" (5 = thanh nhẹ):
          </p>
          <p className="font-hanzi text-5xl font-medium">{currentVocab.simplified}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {toneOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSelectedOption(opt)}
                className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold ${
                  selectedOption === opt
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                    : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                }`}
              >
                Thanh {opt}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (dim === "hanzi_writing") {
      const targetChar = currentVocab.componentChars[0] ?? Array.from(currentVocab.simplified)[0] ?? "好";
      return (
        <div className="space-y-3 text-center">
          <p className="text-xs text-[var(--text-muted)]">
            Viết chữ Hán tương ứng với "{currentVocab.pinyinDisplay}" ({currentVocab.viMeaning}):
          </p>
          <div className="flex flex-col items-center gap-2">
            <HanziStrokePad
              char={targetChar}
              levelHint={currentVocab.hskLevel}
              mode={writingBlindMode ? "blind" : "faded"}
            />
            <Button size="sm" variant="secondary" onClick={() => setWritingBlindMode((b) => !b)}>
              {writingBlindMode ? "Hiện nét mờ gợi ý" : "Tắt gợi ý nét"}
            </Button>
          </div>
        </div>
      );
    }

    if (dim === "listening_recognition") {
      return (
        <div className="space-y-3 text-center">
          <p className="text-xs text-[var(--text-muted)]">
            {prefs.includeListening
              ? "Nghe phát âm mẫu (TTS) và chọn từ đúng bên dưới:"
              : "Đang tắt luyện nghe: nhìn gợi ý nghĩa và chọn từ Hán tương ứng:"}
          </p>
          {prefs.includeListening ? (
            <div className="flex justify-center">
              <AudioButton textZh={currentVocab.simplified} label="Nghe âm mẫu (TTS)" />
            </div>
          ) : (
            <p className="text-base font-medium">{currentVocab.viMeaning}</p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {listeningOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedOption(opt.id)}
                className={`cursor-pointer rounded-lg border p-2.5 text-sm ${
                  selectedOption === opt.id
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                    : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                }`}
              >
                <span className="font-hanzi text-lg">{opt.simplified}</span>
                {revealed && <span className="ml-2 text-xs text-[var(--text-muted)]">({opt.viMeaning.split(";")[0]})</span>}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (dim === "contextual_usage" && transferPrompt) {
      return (
        <div className="space-y-3 text-center">
          <Badge tone="amber">Kiểm tra chuyển hóa ngữ cảnh mới</Badge>
          <p className="text-xs text-[var(--text-muted)]">
            Chọn từ phù hợp nhất điền vào chỗ trống trong ngữ cảnh mới dưới đây:
          </p>
          <p className="font-hanzi text-2xl font-medium">{transferPrompt.maskedZh}</p>
          <p className="text-xs text-[var(--text-secondary)]">{transferPrompt.contextVi}</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {transferPrompt.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSelectedOption(opt)}
                className={`font-hanzi cursor-pointer rounded-lg border px-4 py-2 text-lg ${
                  selectedOption === opt
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                    : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (dim === "active_production") {
      return (
        <div className="space-y-2 text-center">
          <Badge tone="jade">Chiều sản sinh chủ động</Badge>
          <p className="text-xs text-[var(--text-muted)]">
            Tự đặt một câu hoàn chỉnh bằng tiếng Trung có chứa từ "{currentVocab.simplified}" ({currentVocab.viMeaning}):
          </p>
          <p className="font-hanzi text-4xl font-medium">{currentVocab.simplified}</p>
        </div>
      );
    }

    // hanzi_recognition default
    return (
      <div className="space-y-2 text-center">
        <p className="text-xs text-[var(--text-muted)]">Nhìn mặt chữ Hán và nhớ lại nghĩa tiếng Việt cùng Pinyin:</p>
        <p className="font-hanzi text-5xl font-medium">{currentVocab.simplified}</p>
        {prefs.includeListening && <AudioButton textZh={currentVocab.simplified} label="Nghe âm mẫu (TTS)" />}
        {currentVocab.assetPath && (
          <div className="mx-auto max-w-[180px] pt-2 text-left">
            <VisualAssetFigure
              assetId={currentVocab.assetId}
              assetPath={currentVocab.assetPath}
              altVi={`Gợi ý trực quan cho ${currentVocab.simplified}`}
              showAttribution={revealed}
              aspectClass="aspect-[4/3]"
            />
          </div>
        )}
      </div>
    );
  };

  const resetAnswer = () => {
    setRevealed(false);
    setRecallInput("");
    setSelectedOption("");
    setInteractiveFeedback(null);
  };
  const shownDims = ALL_SKILL_DIMENSIONS.filter((dim) => dimProfile[dim].total > 0);
  const filtering = deck !== "due_today" || dimFilter !== "all";
  const activeFilter = [deck !== "due_today" ? DECK_OPTIONS.find((o) => o.id === deck)?.labelVi : undefined,
    dimFilter !== "all" ? SKILL_DIMENSION_LABELS_VI[dimFilter] : undefined].filter(Boolean).join(" · ");
  // Filters and the memory profile come after the card: what to review now comes first.
  const tools = cards.length > 0 && (
    <details className="hp-review-tools" open={toolsOpen} onToggle={(e) => setToolsOpen(e.currentTarget.open)}>
      <summary>
        <Filter className="h-4 w-4" aria-hidden="true" />
        <span>Lọc thẻ và hồ sơ trí nhớ</span>
        {filtering && <span className="hp-review-active">Đang lọc: {activeFilter}</span>}
      </summary>
      <div className="space-y-4 pt-2">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--brand-jade)]" aria-hidden="true" />
              Hồ sơ 8 chiều trí nhớ FSRS (bấm vào chiều để lọc ôn chuyên sâu)
            </span>
            {dimFilter !== "all" && (
              <Button size="sm" variant="secondary" onClick={() => setDimFilter("all")}>
                Bỏ lọc theo chiều
              </Button>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {shownDims.map((dim) => {
              const st = dimProfile[dim];
              return (
                <button
                  key={dim}
                  type="button"
                  aria-pressed={dimFilter === dim}
                  onClick={() => {
                    const nextDim = dimFilter === dim ? "all" : dim;
                    setDimFilter(nextDim);
                    if (nextDim !== "all" && st.due === 0 && st.total > 0 && deck === "due_today") {
                      setDeck("new_cards");
                    }
                    resetAnswer();
                  }}
                  className={`min-h-11 cursor-pointer rounded-lg border p-2 text-left text-xs transition-colors ${
                    dimFilter === dim
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>{SKILL_DIMENSION_LABELS_VI[dim]}</span>
                    <span className="text-[var(--brand-jade)]">{st.due}/{st.total}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Ổn định TB: {st.avgStability} ngày · Vững: {st.stableCount}
                  </p>
                </button>
              );
            })}
          </div>
          {shownDims.length < ALL_SKILL_DIMENSIONS.length && (
            <p className="text-xs text-[var(--text-muted)]">Chiều chưa có thẻ nào không hiện ở đây.</p>
          )}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Ôn theo nhóm</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Nhóm thẻ ôn">
            {DECK_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                size="sm"
                variant={deck === opt.id ? "primary" : "secondary"}
                aria-pressed={deck === opt.id}
                onClick={() => {
                  setDeck(opt.id);
                  resetAnswer();
                }}
              >
                {opt.labelVi}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </details>
  );

  return (
    <div className="hp-review space-y-5">
      <PageHeader
        title="Ôn tập"
        subtitle={loadState === "loading" ? "Đang mở thẻ ôn…" : cards.length === 0 ? "Chưa có thẻ ôn nào." : `${budget.dueCount} thẻ đến hạn · đã ôn ${sessionCount} thẻ trong phiên này`}
        actions={
          <Link className="inline-flex min-h-11 items-center text-sm text-[var(--brand-jade)] underline" to="/practice?set=saved">Câu đã lưu</Link>
        }
      />
      {loadState === "ready" && budget.throttledByBacklog && (
        <p className="mx-auto max-w-2xl text-sm text-[var(--accent-seal)]">{budget.reasonVi}</p>
      )}

      {loadState === "loading" ? (
        <Card className="mx-auto max-w-2xl"><p role="status" className="text-sm text-[var(--text-secondary)]">Đang mở thẻ ôn…</p></Card>
      ) : loadState === "failed" ? (
        <Card className="mx-auto max-w-2xl space-y-2"><p role="alert" className="font-semibold">Không mở được dữ liệu ôn tập.</p>
          <p className="text-sm text-[var(--text-secondary)]">Thẻ ôn vẫn được giữ trên thiết bị. Kiểm tra kết nối rồi tải lại trang.</p></Card>
      ) : currentCard && (currentVocab || currentHanzi || readerCard || currentChunk || currentPlaybook || currentGrammar) ? (
        <Card className="mx-auto max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="jade">HSK {currentCard.hskLevel}</Badge>
              <Badge tone="neutral">{SKILL_DIMENSION_LABELS_VI[currentCard.dimension]}</Badge>
              {currentCard.reps > 0 && <span className="text-xs text-[var(--text-muted)]">Lần ôn thứ {currentCard.reps + 1}</span>}
            </div>
            <span className="text-xs text-[var(--text-muted)]">Còn {filteredQueue.length} thẻ</span>
          </div>

          {renderCardBody()}

          {(currentCard.dimension === "hanzi_recognition" ||
            currentCard.dimension === "meaning_recall" ||
            currentCard.dimension === "pinyin_recall" ||
            currentCard.dimension === "active_production") && (
            <div>
              <label className="block text-xs font-medium" htmlFor="review-recall-input">
                {currentCard.dimension === "pinyin_recall"
                  ? "Nhập Pinyin chuẩn (có dấu hoặc số thanh điệu)"
                  : currentCard.dimension === "active_production"
                  ? "Viết câu tiếng Trung hoàn chỉnh của riêng bạn"
                  : "Gõ câu trả lời hoặc tự nhẩm trước khi kiểm tra"}
              </label>
              <input
                id="review-recall-input"
                type="text"
                value={recallInput}
                onChange={(e) => setRecallInput(e.target.value)}
                placeholder={
                  currentCard.dimension === "pinyin_recall"
                    ? "Ví dụ: ni3 hao3 hoặc nǐ hǎo"
                    : "Gõ nghĩa, chữ Hán hoặc câu đặt thử..."
                }
                className="font-hanzi mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              />
            </div>
          )}

          {interactiveFeedback && currentVocab && (
            <CorrectiveFeedbackCard
              isCorrect={interactiveFeedback.ok}
              userAnswer={
                currentCard.dimension === "listening_recognition"
                  ? listeningOptions.find((o) => o.id === selectedOption)?.simplified ?? ""
                  : selectedOption || recallInput
              }
              correctAnswer={currentVocab.simplified}
              correctAnswerPinyin={currentVocab.pinyinDisplay}
              correctAnswerVi={currentVocab.viMeaning}
              fullSentenceZh={
                currentCard.dimension === "contextual_usage" && transferPrompt
                  ? transferPrompt.fullZh
                  : undefined
              }
              fullSentenceVi={
                currentCard.dimension === "contextual_usage" && transferPrompt
                  ? transferPrompt.contextVi
                  : undefined
              }
              explanationVi={interactiveFeedback.msg}
              similarExamples={
                currentVocab.basicExample
                  ? [
                      {
                        zh: currentVocab.basicExample.zh,
                        pinyin: currentVocab.basicExample.pinyin,
                        vi: currentVocab.basicExample.vi
                      }
                    ]
                  : undefined
              }
              onRetry={() => {
                setRevealed(false);
                setInteractiveFeedback(null);
                setRecallInput("");
                setSelectedOption("");
              }}
            />
          )}

          {!revealed ? (
            <div className="flex justify-center">
              <Button className="min-h-[48px] w-full sm:w-auto" onClick={verifyCurrentDimensionInput}>
                Kiểm tra đáp án và chấm mức nhớ
              </Button>
            </div>
          ) : (
            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
              {currentVocab ? (
                <div className="space-y-3 rounded-lg bg-[var(--bg-canvas)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Badge tone="neutral">{currentVocab.posVi}</Badge>
                    {currentVocab.basicExample && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setKnowledgeSentence(currentVocab.basicExample!.zh)}
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        Bản đồ kiến thức
                      </Button>
                    )}
                  </div>
                  <ChineseTextBlock
                    zh={currentVocab.simplified}
                    pinyin={currentVocab.pinyinDisplay}
                    vi={currentVocab.viMeaning}
                    mode="full"
                    allowModeToggle
                    showAudio
                    size="lg"
                  />
                  {currentVocab.basicExample && (
                    <ChineseTextBlock
                      label="Ví dụ ngữ cảnh"
                      zh={currentVocab.basicExample.zh}
                      pinyin={currentVocab.basicExample.pinyin}
                      vi={currentVocab.basicExample.vi}
                      mode="full"
                      showAudio
                      size="sm"
                    />
                  )}
                </div>
              ) : readerCard ? (<p lang="vi" className="rounded-lg p-4">{readerCard.vi}</p>) : currentChunk ? (
                <div className="space-y-3 rounded-lg bg-[var(--bg-canvas)] p-4">
                  <ChineseTextBlock
                    label="Cụm từ ngữ cảnh"
                    zh={currentChunk.zh}
                    pinyin={currentChunk.pinyin}
                    vi={currentChunk.idiomaticVi}
                    mode="full"
                    allowModeToggle
                    showAudio
                    size="lg"
                  />
                  {currentChunk.literalTrapVi && (
                    <p className="text-xs text-[var(--accent-seal)]">
                      Tránh dịch từng chữ: {currentChunk.literalTrapVi}
                    </p>
                  )}
                  <ChineseTextBlock
                    label="Ví dụ chuyển hóa"
                    zh={currentChunk.primaryExample.zh}
                    pinyin={currentChunk.primaryExample.pinyin}
                    vi={currentChunk.primaryExample.vi}
                    mode="full"
                    showAudio
                    size="sm"
                  />
                </div>
              ) : currentPlaybook ? (
                <div className="space-y-3 rounded-lg bg-[var(--bg-canvas)] p-4">
                  <ChineseTextBlock
                    label={`Khung: ${currentPlaybook.titleVi}`}
                    zh={currentPlaybook.tiers[0].exampleZh}
                    pinyin={currentPlaybook.tiers[0].examplePinyin}
                    vi={currentPlaybook.tiers[0].exampleVi}
                    mode="full"
                    allowModeToggle
                    showAudio
                    size="md"
                  />
                  <p className="text-xs text-[var(--text-secondary)]">
                    Khung: <span className="font-hanzi font-semibold">{currentPlaybook.tiers[0].patternZh}</span>. {currentPlaybook.coreRuleVi}
                  </p>
                </div>
              ) : currentGrammar ? (
                <div className="space-y-3 rounded-lg bg-[var(--bg-canvas)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-hanzi text-lg font-bold text-[var(--brand-jade)]">
                      {currentGrammar.hanziHeadword ?? currentGrammar.pattern}
                    </span>
                    <Link
                      to={`/grammar?id=${currentGrammar.id}`}
                      className="text-xs font-semibold text-[var(--brand-jade)] hover:underline"
                    >
                      Mở bài đầy đủ trong Cẩm nang
                    </Link>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-primary)]">{currentGrammar.simpleMeaningVi}</p>
                  <p className="font-mono-code rounded bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--brand-jade)]">
                    {currentGrammar.structureFormula}
                  </p>
                  {currentGrammar.easyExamples[0] && (
                    <ChineseTextBlock
                      label="Ví dụ tiêu biểu"
                      zh={currentGrammar.easyExamples[0].zh}
                      pinyin={currentGrammar.easyExamples[0].pinyin}
                      vi={currentGrammar.easyExamples[0].vi}
                      mode="full"
                      allowModeToggle
                      showAudio
                      size="sm"
                    />
                  )}
                </div>
              ) : (
                currentHanzi && (
                  <ChineseTextBlock
                    label={`Bộ ${currentHanzi.radical} (${currentHanzi.strokeCount} nét)`}
                    zh={currentHanzi.char}
                    pinyin={currentHanzi.pinyin.join(", ")}
                    vi={currentHanzi.viMeaning}
                    mode="full"
                    allowModeToggle
                    showAudio
                    size="lg"
                  />
                )
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    [1, "Quên (10 phút)", "danger"],
                    [2, "Khó", "secondary"],
                    [3, "Nhớ tốt", "primary"],
                    [4, "Rất dễ", "secondary"]
                  ] as Array<[FSRSGrade, string, "danger" | "secondary" | "primary"]>
                ).map(([g, label, variant]) => {
                  const preview = scheduleFSRSReview(currentCard, g);
                  return (
                    <Button
                      key={g}
                      variant={variant}
                      size="sm"
                      onClick={() => void handleGrade(g)}
                      className="min-h-[52px] flex-col py-2.5"
                    >
                      <span>{label}</span>
                      <span className="text-[10px] opacity-80">
                        {preview.scheduledDays === 0 ? "hôm nay" : `+${preview.scheduledDays} ngày`}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card className="mx-auto max-w-2xl space-y-2 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--brand-jade)]" aria-hidden="true" />
          {cards.length === 0 ? <>
            <p className="font-semibold">Chưa có thẻ ôn nào</p>
            <p className="text-sm text-[var(--text-secondary)]">Thẻ ôn được tạo khi bạn học xong một nhóm từ trong bài và bấm “Xong nhóm này”.</p>
            <p className="flex flex-wrap justify-center gap-x-4">
              <Link className="inline-flex min-h-11 items-center font-semibold text-[var(--brand-jade)] underline" to="/">Học tiếp bài đang học</Link>
              <Link className="inline-flex min-h-11 items-center text-[var(--brand-jade)] underline" to="/practice?set=saved">Câu đã lưu</Link>
            </p>
          </> : <>
            <p className="font-semibold">{filtering ? "Không có thẻ nào trong bộ lọc này" : "Đã ôn hết thẻ đến hạn"}</p>
            <p className="text-sm text-[var(--text-secondary)]">{budget.reasonVi}</p>
            <p className="flex flex-wrap justify-center gap-x-4">
              {filtering && <button type="button" className="inline-flex min-h-11 items-center font-semibold text-[var(--brand-jade)] underline" onClick={() => { setDeck("due_today"); setDimFilter("all"); resetAnswer(); }}>Bỏ lọc</button>}
              <Link className="inline-flex min-h-11 items-center text-[var(--brand-jade)] underline" to="/practice?set=learned">Đọc câu của từ đã học</Link>
              <Link className="inline-flex min-h-11 items-center text-[var(--brand-jade)] underline" to="/practice?set=saved">Câu đã lưu</Link>
            </p>
          </>}
        </Card>
      )}

      {tools}

      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
    </div>
  );
};
