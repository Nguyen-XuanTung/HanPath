import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Filter, GitBranch, Layers, Volume2 } from "lucide-react";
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
  SentencePlaybookGroup,
  SkillDimension,
  VocabEntry
} from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { loadHanziSlim, loadLessonWords, loadWordSentences } from "@infra/data/learnData";
import { loadAllVocabCached, loadExtraVocab, loadVocabForIds } from "@infra/data/vocabLoader";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { HanziStrokePad } from "@ui/components/HanziStrokePad";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { PinyinText } from "@ui/components/Primitives";
import { speakOnce } from "@ui/components/learn/speech";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";
import "@ui/components/learn/learn.css";
import "./pages.css";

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

/** What a card needs of a character: read from the slim character shards (16 files of about 70 KB), not hanzi/hsk-all.json. */
interface ReviewHanzi { char: string; pinyin: string[]; viMeaning: string; radical: string; strokeCount: number | null }
/** Filters that look at every card's word (or its first character) need the whole word list; the others only the cards on screen. */
const DECKS_NEEDING_ALL_WORDS: ReviewDeckFilter[] = ["confusable_items", "same_radical", "homophones", "visual_cards"];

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
  const [hanziMap, setHanziMap] = useState<Map<string, ReviewHanzi>>(new Map());
  const [confusables, setConfusables] = useState<ConfusableGroup[]>([]);
  // A second sentence of the word for the context card, from the sentence bank (graded at the word's lesson).
  const [contextLines, setContextLines] = useState<Record<string, { zh: string; vi: string } | null>>({});
  const [chunkMap, setChunkMap] = useState<Map<string, ContextualChunk>>(new Map());
  const [playbookMap, setPlaybookMap] = useState<Map<string, SentencePlaybookGroup>>(new Map());
  const [grammarMap, setGrammarMap] = useState<Map<string, GrammarPoint>>(new Map());
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [missingIds, setMissingIds] = useState<Set<string>>(new Set());
  const [recallInput, setRecallInput] = useState("");
  const [selectedOption, setSelectedOption] = useState("");
  const [interactiveFeedback, setInteractiveFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [writingBlindMode, setWritingBlindMode] = useState(true);
  const [dbState, setDbState] = useState<"loading" | "ready" | "failed">("loading");
  const [dbTick, setDbTick] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);

  // Cards and errors live on this device: read them first and on their own, so a failed download can never make
  // the page say there is no card when there is one.
  useEffect(() => {
    let alive = true;
    void Promise.all([db.fsrsCards.toArray(), db.errors.toArray()])
      .then(([c, errs]) => { if (!alive) return; setCards(c); setErrors(errs); setDbState("ready"); })
      .catch(() => { if (alive) setDbState("failed"); });
    return () => { alive = false; };
  }, [dbTick]);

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
      if (missingIds.has(c.entityId)) return false;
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
  }, [cards, deck, dimFilter, nowIso, confusables, errors, vocabMap, hanziMap, prefs.currentEstimatedLevel, missingIds]);

  // What the next cards need, loaded on demand: the lesson file of each word (its lesson-mates serve as answer
  // choices), the character shards, and the grammar, chunk and playbook lists only when such a card comes up.
  const lookahead = filteredQueue.slice(0, 5);
  const needAll = DECKS_NEEDING_ALL_WORDS.includes(deck);
  const needVocab = [...new Set(lookahead.filter((c) => c.entityType === "vocab").map((c) => c.entityId))].sort();
  const needChars = [...new Set((deck === "same_radical" ? cards : lookahead).flatMap((c) =>
    c.entityType === "hanzi" ? [c.entityId] : c.entityType === "vocab" ? [vocabMap.get(c.entityId)?.componentChars[0] ?? ""] : []
  ).filter(Boolean))].sort();
  const needRes = [
    needAll ? "vocabAll" : "",
    deck === "confusable_items" ? "confusables" : "",
    lookahead.some((c) => c.entityType === "grammar") ? "grammar" : "",
    lookahead.some((c) => c.entityType === "playbook") ? "playbook" : "",
    lookahead.some((c) => c.entityType === "chunk" && !readerCardContent(c.entityId)) ? "chunks" : ""
  ].filter(Boolean);
  const needKey = JSON.stringify([needRes, needVocab, needChars]);
  const loadedRes = useRef(new Set<string>());
  const triedChars = useRef(new Set<string>());
  const vocabRef = useRef(vocabMap);
  vocabRef.current = vocabMap;
  const inflight = useRef(0);
  const [busy, setBusy] = useState(false);
  const [contentError, setContentError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (dbState !== "ready") return;
    const [res, vocabIds, chars] = JSON.parse(needKey) as [string[], string[], string[]];
    const mergeVocab = (list: VocabEntry[]) => setVocabMap((prev) => {
      const next = new Map(prev);
      for (const v of list) next.set(v.id, v);
      return next;
    });
    const jobs: Array<Promise<void>> = [];
    const once = (name: string, job: () => Promise<void>) => {
      if (res.includes(name) && !loadedRes.current.has(name)) jobs.push(job().then(() => { loadedRes.current.add(name); }));
    };
    once("vocabAll", async () => {
      const [all, extra] = await Promise.all([loadAllVocabCached(), loadExtraVocab().catch(() => [] as VocabEntry[])]);
      if (all.length === 0) throw new Error("vocab");
      mergeVocab([...all, ...extra]);
    });
    once("confusables", async () => {
      const r = await fetch("/data/confusables.json");
      if (!r.ok) throw new Error("confusables");
      setConfusables((await r.json()) as ConfusableGroup[]);
    });
    once("grammar", async () => {
      const grams = await loadGrammarIndex();
      if (grams.length === 0) throw new Error("grammar");
      setGrammarMap(new Map(grams.map((g) => [g.id, g])));
    });
    once("playbook", async () => {
      const r = await fetch("/data/playbook/sentence-playbook.json");
      if (!r.ok) throw new Error("playbook");
      setPlaybookMap(new Map(((await r.json()) as SentencePlaybookGroup[]).map((pb) => [pb.id, pb])));
    });
    once("chunks", async () => {
      const r = await fetch("/data/discovery/chunks-index.json");
      if (!r.ok) throw new Error("chunks");
      setChunkMap(new Map(((await r.json()) as ContextualChunk[]).map((ch) => [ch.id, ch])));
    });
    const wanted = vocabIds.filter((id) => !vocabRef.current.has(id));
    if (wanted.length > 0 && !loadedRes.current.has("vocabAll")) {
      jobs.push((async () => {
        const words = await loadLessonWords();
        const ids = new Set(wanted);
        for (const id of wanted) {
          const lesson = words.lessonOf.get(id);
          for (const other of lesson ? words.lessons[lesson] ?? [] : []) ids.add(other);
        }
        const list = await loadVocabForIds([...ids]);
        mergeVocab(list);
        const got = new Set(list.map((v) => v.id));
        const lost = wanted.filter((id) => !got.has(id));
        // A word the lesson index knows but that did not arrive is a failed download, not missing data.
        if (lost.some((id) => words.lessonOf.has(id) || words.textbookOf.has(id))) throw new Error("vocab");
        if (lost.length) setMissingIds((prev) => new Set([...prev, ...lost]));
      })());
    }
    const charsToLoad = chars.filter((ch) => !triedChars.current.has(ch));
    if (charsToLoad.length > 0) {
      jobs.push(loadHanziSlim(charsToLoad).then((found) => {
        for (const ch of charsToLoad) triedChars.current.add(ch);
        setHanziMap((prev) => {
          const next = new Map(prev);
          for (const h of found.values()) {
            // The shards store pinyin as a list although SlimHanzi types it as a string.
            const py: unknown = h.py;
            next.set(h.c, { char: h.c, pinyin: Array.isArray(py) ? py.map(String) : String(py).split(/[,，]\s*/), viMeaning: h.vi, radical: h.r, strokeCount: h.n });
          }
          return next;
        });
      }));
    }
    if (jobs.length === 0) return;
    // Runs are not cancelled: what arrives is merged even if the queue moved on meanwhile.
    inflight.current += 1;
    setBusy(true);
    void Promise.all(jobs)
      .then(() => setContentError(false))
      .catch(() => setContentError(true))
      .finally(() => { inflight.current -= 1; setBusy(inflight.current > 0); });
  }, [dbState, needKey, retryTick]);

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
    const line = contextLines[currentVocab.id];
    let contextZh = "";
    let contextVi = "";
    if (line) {
      contextZh = line.zh;
      contextVi = line.vi;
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
  }, [currentVocab, contextLines, vocabPool]);

  const contextPending = Boolean(currentCard?.dimension === "contextual_usage" && currentVocab && !(currentVocab.id in contextLines));
  useEffect(() => {
    if (!contextPending || !currentVocab) return;
    const v = currentVocab;
    const baseZh = v.basicExample?.zh ?? "";
    let alive = true;
    void loadWordSentences(v.id, v.hskLevel)
      .then((rows) => {
        const pick = rows.find((r) => !r.x && r.zh.includes(v.simplified) && r.zh !== baseZh)
          ?? rows.find((r) => r.zh.includes(v.simplified) && r.zh !== baseZh);
        return pick ? { zh: pick.zh, vi: pick.vi } : null;
      })
      .catch(() => null)
      .then((line) => { if (alive) setContextLines((prev) => ({ ...prev, [v.id]: line })); });
    return () => { alive = false; };
  }, [contextPending, currentVocab]);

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

  const hint = (text: string) => <p className="hp-rv-hint">{text}</p>;
  const renderCardBody = () => {
    if (!currentCard) return null;
    if (readerCard) return <>{hint("Câu đã lưu này nghĩa là gì?")}<p lang="zh-Hans" className="hp-rv-zh is-line">{readerCard.zh}</p></>;
    if (!currentVocab && currentChunk) {
      return (
        <>
          {hint(currentCard.dimension === "meaning_recall"
            ? "Cụm từ theo ngữ cảnh: nói ý sau bằng tiếng Trung"
            : "Cụm từ theo ngữ cảnh: hiểu cả cụm, đừng dịch từng chữ")}
          {currentCard.dimension === "meaning_recall" ? (
            <p className="hp-rv-vi">{currentChunk.idiomaticVi}</p>
          ) : (
            <p lang="zh-Hans" className="hp-rv-zh is-line">{currentChunk.zh}</p>
          )}
        </>
      );
    }

    if (!currentVocab && currentPlaybook) {
      const t1 = currentPlaybook.tiers[0];
      return (
        <>
          {hint(currentCard.dimension === "meaning_recall" || currentCard.dimension === "active_production"
            ? "Nhớ lại khung câu cho ý này"
            : "Đặt một câu khác theo đúng trật tự của khung")}
          {currentCard.dimension === "meaning_recall" ? (
            <p className="hp-rv-vi">{currentPlaybook.titleVi}</p>
          ) : (
            <p lang="zh-Hans" className="hp-rv-zh is-line is-form">{t1.patternZh}</p>
          )}
          <p className="hp-rv-sub">Khung câu · {currentPlaybook.functionLabelVi}</p>
        </>
      );
    }

    if (!currentVocab && currentGrammar) {
      return (
        <>
          {hint(currentCard.dimension === "meaning_recall"
            ? "Cấu trúc nào diễn đạt ý này?"
            : "Cấu trúc này dùng khi nào? Thử đặt một câu.")}
          {currentCard.dimension === "meaning_recall" ? (
            <p className="hp-rv-vi">{currentGrammar.simpleMeaningVi}</p>
          ) : (
            <>
              <p lang="zh-Hans" className="hp-rv-zh is-line is-form">{currentGrammar.hanziHeadword ?? currentGrammar.pattern}</p>
              {currentGrammar.pinyin && <PinyinText pinyin={currentGrammar.pinyin} className="block text-base" />}
            </>
          )}
          <p className="hp-rv-sub">{currentGrammar.functionalGroupLabelVi ?? currentGrammar.category}</p>
        </>
      );
    }

    if (!currentVocab && currentHanzi) {
      return (
        <>
          {hint(currentCard.dimension === "hanzi_writing"
            ? `Viết chữ đọc là ${currentHanzi.pinyin.join(", ")}, nghĩa "${currentHanzi.viMeaning}"`
            : "Chữ này nghĩa là gì, thuộc bộ nào?")}
          {currentCard.dimension === "hanzi_writing" ? (
            <div className="flex flex-col items-center gap-2">
              <HanziStrokePad
                char={currentHanzi.char}
                levelHint={currentCard.hskLevel}
                mode={writingBlindMode ? "blind" : "faded"}
              />
              <button type="button" className="hp-btn-ghost" aria-pressed={!writingBlindMode} onClick={() => setWritingBlindMode((b) => !b)}>
                {writingBlindMode ? "Hiện nét mờ gợi ý" : "Tắt gợi ý, tự viết"}
              </button>
            </div>
          ) : (
            <p lang="zh-Hans" className="hp-rv-zh">{currentHanzi.char}</p>
          )}
        </>
      );
    }

    if (!currentVocab) return null;
    const dim = currentCard.dimension;

    if (dim === "meaning_recall") {
      return (
        <>
          {hint("Từ tiếng Trung nào có nghĩa này? Nhớ cả chữ và pinyin.")}
          <p className="hp-rv-vi">{currentVocab.viMeaning}</p>
          <p className="hp-rv-sub">{currentVocab.posVi}</p>
        </>
      );
    }

    if (dim === "pinyin_recall") {
      return (
        <>
          {hint("Gõ pinyin của từ này, có dấu hoặc số thanh (xué xí hoặc xue2 xi2)")}
          <p lang="zh-Hans" className="hp-rv-zh">{currentVocab.simplified}</p>
          <p className="hp-rv-sub">{currentVocab.viMeaning}</p>
        </>
      );
    }

    if (dim === "tone_accuracy") {
      return (
        <>
          {hint(`Chọn thanh điệu của "${currentVocab.pinyinPlain}" (5 là thanh nhẹ)`)}
          <p lang="zh-Hans" className="hp-rv-zh">{currentVocab.simplified}</p>
          <div className="hp-rv-options" role="group" aria-label="Mẫu thanh điệu">
            {toneOptions.map((opt) => (
              <button key={opt} type="button" className="hp-choice" aria-pressed={selectedOption === opt} onClick={() => setSelectedOption(opt)}>
                Thanh {opt}
              </button>
            ))}
          </div>
        </>
      );
    }

    if (dim === "hanzi_writing") {
      const targetChar = currentVocab.componentChars[0] ?? Array.from(currentVocab.simplified)[0] ?? "好";
      return (
        <>
          {hint(`Viết chữ đầu của từ "${currentVocab.pinyinDisplay}" (${currentVocab.viMeaning})`)}
          <div className="flex flex-col items-center gap-2">
            <HanziStrokePad char={targetChar} levelHint={currentVocab.hskLevel} mode={writingBlindMode ? "blind" : "faded"} />
            <button type="button" className="hp-btn-ghost" aria-pressed={!writingBlindMode} onClick={() => setWritingBlindMode((b) => !b)}>
              {writingBlindMode ? "Hiện nét mờ gợi ý" : "Tắt gợi ý nét"}
            </button>
          </div>
        </>
      );
    }

    if (dim === "listening_recognition") {
      return (
        <>
          {hint(prefs.includeListening ? "Nghe rồi chọn từ đúng" : "Đang tắt luyện nghe: chọn từ có nghĩa này")}
          {prefs.includeListening ? (
            <button type="button" className="hp-say" aria-label="Nghe từ cần chọn" onClick={() => speakOnce(currentVocab.simplified, 0.8)}>
              <Volume2 size={22} aria-hidden="true" />
            </button>
          ) : (
            <p className="hp-rv-vi">{currentVocab.viMeaning}</p>
          )}
          <div className="hp-rv-options is-grid" role="group" aria-label="Chọn từ">
            {listeningOptions.map((opt) => (
              <button key={opt.id} type="button" className="hp-choice" aria-pressed={selectedOption === opt.id} onClick={() => setSelectedOption(opt.id)}>
                <span lang="zh-Hans" className="hp-zh text-[1.5rem] font-normal">{opt.simplified}</span>
                {revealed && <small>{opt.viMeaning.split(";")[0]}</small>}
              </button>
            ))}
          </div>
        </>
      );
    }

    if (dim === "contextual_usage" && transferPrompt) {
      return (
        <>
          {hint("Câu mới: chọn từ điền vào chỗ trống")}
          <p lang="zh-Hans" className="hp-rv-zh is-line">{transferPrompt.maskedZh}</p>
          <p className="hp-rv-sub">{transferPrompt.contextVi}</p>
          <div className="hp-rv-options" role="group" aria-label="Chọn từ điền vào chỗ trống">
            {transferPrompt.options.map((opt) => (
              <button key={opt} type="button" lang="zh-Hans" className="hp-choice is-zh" aria-pressed={selectedOption === opt} onClick={() => setSelectedOption(opt)}>
                {opt}
              </button>
            ))}
          </div>
        </>
      );
    }

    if (dim === "active_production") {
      return (
        <>
          {hint(`Đặt một câu tiếng Trung của riêng bạn có từ này (${currentVocab.viMeaning})`)}
          <p lang="zh-Hans" className="hp-rv-zh">{currentVocab.simplified}</p>
        </>
      );
    }

    // hanzi_recognition default
    return (
      <>
        {hint("Từ này nghĩa là gì, đọc thế nào?")}
        <p lang="zh-Hans" className="hp-rv-zh">{currentVocab.simplified}</p>
        {prefs.includeListening && (
          <button type="button" className="hp-say" aria-label={"Nghe " + currentVocab.simplified} onClick={() => speakOnce(currentVocab.simplified, 0.8)}>
            <Volume2 size={22} aria-hidden="true" />
          </button>
        )}
        {currentVocab.assetPath && (
          <div className="mx-auto w-full max-w-[180px] pt-1 text-left">
            <VisualAssetFigure
              assetId={currentVocab.assetId}
              assetPath={currentVocab.assetPath}
              altVi={`Gợi ý trực quan cho ${currentVocab.simplified}`}
              showAttribution={revealed}
              aspectClass="aspect-[4/3]"
            />
          </div>
        )}
      </>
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
      <div className="space-y-5 pt-2">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)]">
              <Layers className="h-4 w-4 text-[var(--brand-jade)]" aria-hidden="true" />
              Hồ sơ 8 chiều trí nhớ FSRS: chọn một chiều để chỉ ôn chiều đó
            </p>
            {dimFilter !== "all" && (
              <button type="button" className="hp-link" onClick={() => setDimFilter("all")}>Bỏ lọc theo chiều</button>
            )}
          </div>
          <div className="hp-review-dims">
            {shownDims.map((dim) => {
              const st = dimProfile[dim];
              return (
                <button
                  key={dim}
                  type="button"
                  className="hp-review-dim"
                  aria-pressed={dimFilter === dim}
                  onClick={() => {
                    const nextDim = dimFilter === dim ? "all" : dim;
                    setDimFilter(nextDim);
                    if (nextDim !== "all" && st.due === 0 && st.total > 0 && deck === "due_today") {
                      setDeck("new_cards");
                    }
                    resetAnswer();
                  }}
                >
                  <span>{SKILL_DIMENSION_LABELS_VI[dim]}<span>{st.due}/{st.total}</span></span>
                  <small>đến hạn/tổng · ổn định trung bình {st.avgStability} ngày · {st.stableCount} thẻ vững</small>
                </button>
              );
            })}
          </div>
          {shownDims.length < ALL_SKILL_DIMENSIONS.length && (
            <p className="hp-meta">Chiều chưa có thẻ nào không hiện ở đây.</p>
          )}
        </div>
        <div>
          <p className="text-sm font-semibold text-[var(--text-secondary)]">Ôn theo nhóm</p>
          <div className="hp-chips" role="group" aria-label="Nhóm thẻ ôn">
            {DECK_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="hp-chip"
                aria-pressed={deck === opt.id}
                onClick={() => {
                  setDeck(opt.id);
                  resetAnswer();
                }}
              >
                {opt.labelVi}
              </button>
            ))}
          </div>
        </div>
      </div>
    </details>
  );

  const reviewedShare = sessionCount + filteredQueue.length > 0 ? sessionCount / (sessionCount + filteredQueue.length) : 0;
  const answerRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  // After checking, focus moves to the answer (keys 1 to 4 grade from there); after grading, to the next card.
  useEffect(() => { if (revealed) answerRef.current?.focus(); }, [revealed]);
  useEffect(() => { if (sessionCount > 0) promptRef.current?.focus({ preventScroll: true }); }, [sessionCount]);
  const cardReady = Boolean(currentCard && (currentVocab || currentHanzi || readerCard || currentChunk || currentPlaybook || currentGrammar) && !contextPending);
  // A card whose word, character or pattern is not in this version's data is set aside (never deleted).
  useEffect(() => {
    if (!currentCard || cardReady || busy || contentError) return;
    const t = currentCard.entityType;
    const settled = t === "vocab" ? loadedRes.current.has("vocabAll")
      : t === "hanzi" ? triedChars.current.has(currentCard.entityId)
      : t === "grammar" ? loadedRes.current.has("grammar")
      : t === "playbook" ? loadedRes.current.has("playbook")
      : t === "chunk" ? Boolean(readerCard) || loadedRes.current.has("chunks")
      : true;
    if (settled) setMissingIds((prev) => new Set(prev).add(currentCard.entityId));
  }, [currentCard, cardReady, busy, contentError, readerCard]);
  const setAside = cards.filter((c) => missingIds.has(c.entityId)).length;

  const grades: Array<[FSRSGrade, string, string]> = [[1, "Quên", "is-again"], [2, "Khó", ""], [3, "Nhớ tốt", "is-good"], [4, "Rất dễ", ""]];
  const onCardKey = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (!revealed || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const g = Number(e.key);
    if (g >= 1 && g <= 4) { e.preventDefault(); void handleGrade(g as FSRSGrade); }
  };

  return (
    <div className="hp-page hp-review">
      <header className="hp-page-head">
        <div>
          <h1>Ôn tập</h1>
          <p className="hp-page-meta">{dbState === "loading" ? "Đang mở thẻ ôn…" : dbState === "failed" ? "Chưa đọc được thẻ ôn trên thiết bị." : cards.length === 0 ? "Chưa có thẻ ôn nào."
            : `${budget.dueCount} thẻ đến hạn${sessionCount ? ` · đã ôn ${sessionCount} thẻ trong phiên này` : ""}`}</p>
        </div>
        <div className="hp-page-actions"><Link className="hp-link" to="/practice?set=saved">Câu đã lưu</Link></div>
      </header>
      <div>
      {dbState === "ready" && sessionCount > 0 && (
        <div className="hp-rv-bar" role="progressbar" aria-label="Tiến độ phiên ôn" aria-valuemin={0} aria-valuemax={sessionCount + filteredQueue.length} aria-valuenow={sessionCount}>
          <span style={{ width: `${Math.round(reviewedShare * 100)}%` }} />
        </div>
      )}
      {dbState === "ready" && budget.throttledByBacklog && <p className="hp-callout">{budget.reasonVi}</p>}

      {dbState === "loading" ? (
        <div className="hp-sheet"><p role="status" className="hp-meta">Đang mở thẻ ôn…</p></div>
      ) : dbState === "failed" ? (
        <div className="hp-sheet hp-rv-problem" role="alert">
          <p className="font-semibold">Chưa đọc được thẻ ôn trên thiết bị này.</p>
          <p className="hp-meta">Dữ liệu học không bị xoá. Thử lại; nếu vẫn lỗi, đóng các tab HanPath khác rồi mở lại.</p>
          <button type="button" className="hp-btn" onClick={() => { setDbState("loading"); setDbTick((n) => n + 1); }}>Thử lại</button>
        </div>
      ) : cards.length > 0 && contentError && (!currentCard || !cardReady) ? (
        <div className="hp-sheet hp-rv-problem" role="alert">
          <p className="font-semibold">Không tải được nội dung thẻ ôn.</p>
          <p className="hp-meta">Bạn có {budget.dueCount} thẻ đến hạn và thẻ vẫn nằm trên thiết bị; chỉ phần chữ và nghĩa của thẻ chưa tải về được. Kiểm tra kết nối rồi thử lại.</p>
          <button type="button" className="hp-btn" disabled={busy} onClick={() => setRetryTick((n) => n + 1)}>{busy ? "Đang thử lại…" : "Thử lại"}</button>
        </div>
      ) : cards.length > 0 && ((currentCard && !cardReady) || (!currentCard && busy)) ? (
        <div className="hp-sheet"><p role="status" className="hp-meta">Đang mở thẻ ôn…</p></div>
      ) : currentCard && cardReady ? (
        <section className="hp-sheet hp-rv-card" key={currentCard.key} aria-label="Thẻ ôn" onKeyDown={onCardKey}>
          <div className="hp-rv-top">
            <span><b>{SKILL_DIMENSION_LABELS_VI[currentCard.dimension]}</b> · HSK {currentCard.hskLevel}{currentCard.reps > 0 ? ` · lần ôn thứ ${currentCard.reps + 1}` : ""}</span>
            <span>Còn {filteredQueue.length} thẻ</span>
          </div>

          <div className="hp-rv-ask" ref={promptRef} tabIndex={-1}>{renderCardBody()}</div>

          {(currentCard.dimension === "hanzi_recognition" ||
            currentCard.dimension === "meaning_recall" ||
            currentCard.dimension === "pinyin_recall" ||
            currentCard.dimension === "active_production") && !revealed && (
            <div className="hp-rv-entry">
              <label htmlFor="review-recall-input">
                {currentCard.dimension === "pinyin_recall"
                  ? "Pinyin (có dấu hoặc số thanh)"
                  : currentCard.dimension === "active_production"
                  ? "Câu tiếng Trung của bạn"
                  : "Gõ câu trả lời, hoặc chỉ nhẩm trong đầu"}
              </label>
              <input
                id="review-recall-input"
                type="text"
                className="hp-input"
                autoComplete="off"
                value={recallInput}
                onChange={(e) => setRecallInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); verifyCurrentDimensionInput(); } }}
                placeholder={
                  currentCard.dimension === "pinyin_recall"
                    ? "Ví dụ: ni3 hao3 hoặc nǐ hǎo"
                    : "Gõ nghĩa, chữ Hán hoặc câu đặt thử..."
                }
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
              fullSentenceZh={currentCard.dimension === "contextual_usage" && transferPrompt ? transferPrompt.fullZh : undefined}
              fullSentenceVi={currentCard.dimension === "contextual_usage" && transferPrompt ? transferPrompt.contextVi : undefined}
              explanationVi={interactiveFeedback.msg}
              similarExamples={
                currentVocab.basicExample
                  ? [{ zh: currentVocab.basicExample.zh, pinyin: currentVocab.basicExample.pinyin, vi: currentVocab.basicExample.vi }]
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
            <button type="button" className="hp-btn hp-rv-check" onClick={verifyCurrentDimensionInput}>
              Kiểm tra đáp án và chấm mức nhớ
            </button>
          ) : (
            <div className="hp-rv-answer" ref={answerRef} tabIndex={-1} aria-label="Đáp án">
              {currentVocab ? (
                <>
                  <div className="hp-rv-answer-head">
                    <span className="hp-meta">{currentVocab.posVi}</span>
                    <span className="flex flex-wrap gap-x-4">
                      <Link className="hp-link" to={"/word/" + encodeURIComponent(currentVocab.id)}>Mở trang từ</Link>
                      {currentVocab.basicExample && (
                        <button type="button" className="hp-link" onClick={() => setKnowledgeSentence(currentVocab.basicExample!.zh)}>
                          <GitBranch className="mr-1 h-4 w-4" aria-hidden="true" />
                          Bản đồ kiến thức
                        </button>
                      )}
                    </span>
                  </div>
                  <ChineseTextBlock zh={currentVocab.simplified} pinyin={currentVocab.pinyinDisplay} vi={currentVocab.viMeaning} mode="full" allowModeToggle showAudio size="lg" />
                  {currentVocab.basicExample && (
                    <ChineseTextBlock label="Ví dụ" zh={currentVocab.basicExample.zh} pinyin={currentVocab.basicExample.pinyin} vi={currentVocab.basicExample.vi} mode="full" showAudio size="sm" />
                  )}
                </>
              ) : readerCard ? (<p lang="vi" className="hp-rv-vi text-center">{readerCard.vi}</p>) : currentChunk ? (
                <>
                  <ChineseTextBlock label="Cụm từ" zh={currentChunk.zh} pinyin={currentChunk.pinyin} vi={currentChunk.idiomaticVi} mode="full" allowModeToggle showAudio size="lg" />
                  {currentChunk.literalTrapVi && <p className="hp-callout">Đừng dịch từng chữ: {currentChunk.literalTrapVi}</p>}
                  <ChineseTextBlock label="Câu ví dụ" zh={currentChunk.primaryExample.zh} pinyin={currentChunk.primaryExample.pinyin} vi={currentChunk.primaryExample.vi} mode="full" showAudio size="sm" />
                </>
              ) : currentPlaybook ? (
                <>
                  <ChineseTextBlock label={`Khung: ${currentPlaybook.titleVi}`} zh={currentPlaybook.tiers[0].exampleZh} pinyin={currentPlaybook.tiers[0].examplePinyin} vi={currentPlaybook.tiers[0].exampleVi} mode="full" allowModeToggle showAudio size="md" />
                  <p className="hp-meta">
                    Khung: <span lang="zh-Hans" className="hp-zh hp-seal text-base">{currentPlaybook.tiers[0].patternZh}</span>. {currentPlaybook.coreRuleVi}
                  </p>
                </>
              ) : currentGrammar ? (
                <>
                  <div className="hp-rv-answer-head">
                    <span lang="zh-Hans" className="hp-zh hp-seal text-xl">{currentGrammar.hanziHeadword ?? currentGrammar.pattern}</span>
                    <Link to={`/grammar?id=${currentGrammar.id}`} className="hp-link">Mở bài trong sổ tay ngữ pháp</Link>
                  </div>
                  <p className="font-semibold">{currentGrammar.simpleMeaningVi}</p>
                  <p className="font-mono-code rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]">{currentGrammar.structureFormula}</p>
                  {currentGrammar.easyExamples[0] && (
                    <ChineseTextBlock label="Ví dụ" zh={currentGrammar.easyExamples[0].zh} pinyin={currentGrammar.easyExamples[0].pinyin} vi={currentGrammar.easyExamples[0].vi} mode="full" allowModeToggle showAudio size="sm" />
                  )}
                </>
              ) : (
                currentHanzi && (
                  <ChineseTextBlock label={`Bộ ${currentHanzi.radical}${currentHanzi.strokeCount ? ` (${currentHanzi.strokeCount} nét)` : ""}`} zh={currentHanzi.char} pinyin={currentHanzi.pinyin.join(", ")} vi={currentHanzi.viMeaning} mode="full" allowModeToggle showAudio size="lg" />
                )
              )}

              <div className="hp-rv-grades" role="group" aria-label="Bạn nhớ thẻ này thế nào?">
                {grades.map(([g, label, tone]) => {
                  const preview = scheduleFSRSReview(currentCard, g);
                  return (
                    <button key={g} type="button" className={"hp-rv-grade " + tone} aria-keyshortcuts={String(g)} onClick={() => void handleGrade(g)}>
                      <span>{label} <span className="hp-rv-key" aria-hidden="true">{g}</span></span>
                      <small>{g === 1 ? "gặp lại sau 10 phút" : preview.scheduledDays === 0 ? "gặp lại hôm nay" : `gặp lại sau ${preview.scheduledDays} ngày`}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="hp-sheet hp-rv-done">
          <CheckCircle2 className="h-8 w-8 text-[var(--brand-jade)]" aria-hidden="true" />
          {cards.length === 0 ? <>
            <p className="font-semibold">Chưa có thẻ ôn nào</p>
            <p className="hp-meta">Thẻ ôn được tạo khi bạn học xong một nhóm từ trong bài và bấm “Xong nhóm này”.</p>
            <p className="hp-row">
              <Link className="hp-btn" to="/">Học tiếp bài đang học</Link>
              <Link className="hp-link" to="/practice?set=saved">Câu đã lưu</Link>
            </p>
          </> : <>
            <p className="font-semibold">{filtering ? "Không có thẻ nào trong bộ lọc này" : "Đã ôn hết thẻ đến hạn"}</p>
            <p className="hp-meta">{budget.reasonVi}</p>
            {setAside > 0 && <p className="hp-meta">{setAside} thẻ để riêng vì nội dung không còn trong bản dữ liệu này (thẻ vẫn được giữ).</p>}
            <p className="hp-row">
              {filtering && <button type="button" className="hp-btn-ghost" onClick={() => { setDeck("due_today"); setDimFilter("all"); resetAnswer(); }}>Bỏ lọc</button>}
              <Link className="hp-link" to="/practice?set=learned">Đọc câu của từ đã học</Link>
              <Link className="hp-link" to="/practice?set=saved">Câu đã lưu</Link>
            </p>
          </>}
        </div>
      )}
      </div>

      <div className="mt-5">{tools}</div>

      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
    </div>
  );
};
