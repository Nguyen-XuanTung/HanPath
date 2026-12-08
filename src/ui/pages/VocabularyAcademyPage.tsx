import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Network,
  Sparkles,
  Star
} from "lucide-react";
import { db, type PersonalVocabRecord } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import {
  createInitialCard,
  evaluateEntityMastery,
  scheduleFSRSReview,
  seedEntityDimensions,
  type MasteryStage
} from "@domain/fsrs/fsrsEngine";
import {
  buildVocabDrill,
  evaluateVocabDrillResponse,
  VISUAL_VOCAB_DRILL_MODES,
  VOCAB_DRILL_MODES,
  type VocabDrillMode
} from "@domain/vocabulary/vocabPracticeEngine";
import type {
  ConfusableGroup,
  ExampleSentence,
  FSRSCardState,
  HanziEntry,
  HskLevel,
  VocabEntry,
  VocabExtendedExample,
  WordFamily
} from "@domain/schemas";
import { loadHanziAll, loadWordFamilies } from "@infra/data/hanziLoader";
import { loadVocabForLevel } from "@infra/data/vocabLoader";
import { CharacterBreakdownView } from "@ui/components/CharacterBreakdownView";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

type VocabTab = "browse" | "practice" | "visual_practice" | "confusables" | "families" | "notebook";
type CardDetailTab = "structure" | "usage" | "examples" | "network" | "personal";

const VISUAL_CATEGORIES: Array<{ id: string; labelVi: string }> = [
  { id: "all", labelVi: "Mọi nhóm trực quan" },
  { id: "objects", labelVi: "Đồ vật" },
  { id: "animals", labelVi: "Động vật" },
  { id: "plants", labelVi: "Thực vật" },
  { id: "fruits", labelVi: "Trái cây" },
  { id: "vegetables", labelVi: "Rau củ" },
  { id: "food", labelVi: "Thức ăn" },
  { id: "drinks", labelVi: "Đồ uống" },
  { id: "clothing", labelVi: "Quần áo" },
  { id: "colors", labelVi: "Màu sắc" },
  { id: "body", labelVi: "Bộ phận cơ thể" },
  { id: "professions", labelVi: "Nghề nghiệp" },
  { id: "transport", labelVi: "Phương tiện giao thông" },
  { id: "places", labelVi: "Địa điểm" },
  { id: "home", labelVi: "Nhà cửa" },
  { id: "school", labelVi: "Trường học" },
  { id: "nature", labelVi: "Thiên nhiên" },
  { id: "weather", labelVi: "Thời tiết" },
  { id: "actions", labelVi: "Hành động" },
  { id: "emotions", labelVi: "Cảm xúc" },
  { id: "daily_life", labelVi: "Hoạt động đời sống" }
];

const MASTERY_BADGE: Record<MasteryStage, { label: string; tone: "neutral" | "amber" | "jade" | "seal" }> = {
  unseen: { label: "Chưa học", tone: "neutral" },
  exposed: { label: "Đã tiếp xúc", tone: "amber" },
  recognized: { label: "Nhận diện được", tone: "jade" },
  active_mastered: { label: "Chủ động sử dụng", tone: "jade" }
};

export const VocabularyAcademyPage: React.FC = () => {
  const { prefs } = useAppState();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<VocabTab>("browse");
  const [levelFilter, setLevelFilter] = useState<HskLevel>(prefs.currentEstimatedLevel);
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [onlyVisual, setOnlyVisual] = useState<boolean>(false);
  const [vocabPool, setVocabPool] = useState<VocabEntry[]>([]);
  const [hanziMap, setHanziMap] = useState<Map<string, HanziEntry>>(new Map());
  const [wordFamilies, setWordFamilies] = useState<WordFamily[]>([]);
  const [confusables, setConfusables] = useState<ConfusableGroup[]>([]);
  const [cards, setCards] = useState<FSRSCardState[]>([]);
  const [personalMap, setPersonalMap] = useState<Map<string, PersonalVocabRecord>>(new Map());

  const [drillMode, setDrillMode] = useState<VocabDrillMode>("hanzi_to_vi");
  const [drillIdx, setDrillIdx] = useState(0);
  const [userResp, setUserResp] = useState("");
  const [drillChecked, setDrillChecked] = useState<boolean | null>(null);
  const [confAnswers, setConfAnswers] = useState<Record<string, { choice: string; ok: boolean }>>({});
  const [confLimit, setConfLimit] = useState<number>(25);

  const [expandedCards, setExpandedCards] = useState<Record<string, CardDetailTab | false>>({});
  const [selectedCharByCard, setSelectedCharByCard] = useState<Record<string, string>>({});
  const [showHigherNetwork, setShowHigherNetwork] = useState<boolean>(false);
  const [familyQuery, setFamilyQuery] = useState("");
  const [notebookFilter, setNotebookFilter] = useState<"all" | "hard" | "priority" | "mnemonic" | "lapses">("all");
  const [draftNote, setDraftNote] = useState<Record<string, { mnemonic: string; note: string; ownZh: string; ownVi: string }>>({});
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadVocabForLevel(levelFilter),
      loadHanziAll(),
      loadWordFamilies(),
      fetch("/data/confusables.json")
        .then((r) => (r.ok ? (r.json() as Promise<ConfusableGroup[]>) : []))
        .catch(() => [] as ConfusableGroup[]),
      db.fsrsCards.where("entityType").equals("vocab").toArray(),
      db.personalVocab.toArray()
    ]).then(([v, hz, wf, conf, c, pv]) => {
      if (!active) return;
      setVocabPool(v);
      setHanziMap(new Map(hz.map((h) => [h.char, h])));
      setWordFamilies(wf);
      setConfusables(conf);
      setCards(c);
      setPersonalMap(new Map(pv.map((p) => [p.entityKey, p])));
      setDrillIdx(0);
      setDrillChecked(null);
      setUserResp("");
    });
    return () => {
      active = false;
    };
  }, [levelFilter]);

  const cardsByVocab = useMemo(() => {
    const map = new Map<string, FSRSCardState[]>();
    for (const c of cards) {
      const arr = map.get(c.entityId) ?? [];
      arr.push(c);
      map.set(c.entityId, arr);
    }
    return map;
  }, [cards]);

  const wordFamilyById = useMemo(() => new Map(wordFamilies.map((f) => [f.id, f])), [wordFamilies]);

  const upsertPersonalVocab = async (
    v: VocabEntry,
    updater: (prev: PersonalVocabRecord) => PersonalVocabRecord,
    feedback?: string
  ) => {
    const key = `vocab:${v.id}`;
    const existing = personalMap.get(key) ?? (await db.personalVocab.get(key));
    const base: PersonalVocabRecord = existing ?? {
      entityKey: key,
      entityType: "vocab",
      entityId: v.id,
      hskLevel: v.hskLevel,
      isHard: false,
      priorityLearn: false,
      customMnemonic: "",
      personalNote: "",
      savedExampleIds: [],
      ownSentences: [],
      customTags: [],
      updatedAt: new Date().toISOString()
    };
    const next = { ...updater(base), updatedAt: new Date().toISOString() };
    await db.personalVocab.put(next);
    setPersonalMap((prev) => {
      const copy = new Map(prev);
      copy.set(key, next);
      return copy;
    });
    if (feedback) setStatusMsg(feedback);
  };

  const handleSaveToPlaybook = async (v: VocabEntry, sentenceZh: string, sentencePy: string, sentenceVi: string) => {
    const now = new Date().toISOString();
    await db.userTemplates.put({
      id: `tpl-vocab-${v.id}`,
      sourceTemplateId: v.id,
      category: "sentence",
      hskLevel: v.hskLevel,
      titleVi: `Mẫu từ "${v.simplified}" (${v.pinyinDisplay})`,
      zh: sentenceZh,
      pinyin: sentencePy,
      vi: sentenceVi,
      notes: v.viMeaning,
      customSlots: [],
      familiarWords: [v.simplified],
      isFavorite: true,
      isFallback: false,
      archived: false,
      previousVersions: [],
      createdAt: now,
      updatedAt: now
    });
    setStatusMsg(`Đã lưu câu mẫu của "${v.simplified}" vào My Chinese Playbook.`);
  };

  const filteredVocab = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vocabPool
      .filter((v) => {
        if (onlyVisual && !v.assetPath) return false;
        if (categoryFilter !== "all" && v.visualCategory !== categoryFilter) return false;
        if (!q) return true;
        return (
          v.simplified.includes(q) ||
          v.traditional.includes(q) ||
          v.pinyinPlain.toLowerCase().includes(q) ||
          v.viMeaning.toLowerCase().includes(q) ||
          (v.lessonId?.toLowerCase().includes(q) ?? false)
        );
      })
      .slice(0, 80);
  }, [vocabPool, search, onlyVisual, categoryFilter]);

  const notebookVocab = useMemo(() => {
    return vocabPool.filter((v) => {
      const rec = personalMap.get(`vocab:${v.id}`);
      const vCards = cardsByVocab.get(v.id) ?? [];
      const hasLapses = vCards.some((c) => c.lapses > 0);
      if (notebookFilter === "hard") return Boolean(rec?.isHard);
      if (notebookFilter === "priority") return Boolean(rec?.priorityLearn);
      if (notebookFilter === "mnemonic") return Boolean(rec?.customMnemonic.trim() || rec?.personalNote.trim());
      if (notebookFilter === "lapses") return hasLapses;
      return Boolean(rec && (rec.isHard || rec.priorityLearn || rec.customMnemonic || rec.personalNote || rec.ownSentences.length > 0)) || hasLapses;
    });
  }, [vocabPool, personalMap, cardsByVocab, notebookFilter]);

  const visualVocabPool = useMemo(
    () => vocabPool.filter((v) => Boolean(v.assetPath && v.assetId)),
    [vocabPool]
  );

  const activePoolForTab = tab === "visual_practice" ? visualVocabPool : vocabPool;
  const activeTarget = activePoolForTab[drillIdx % Math.max(1, activePoolForTab.length)] ?? null;
  const currentDrill = useMemo(() => {
    if (!activeTarget) return null;
    return buildVocabDrill(activeTarget, drillMode, activePoolForTab);
  }, [activeTarget, drillMode, activePoolForTab]);

  const handleEnrollInFSRS = async (v: VocabEntry) => {
    const now = new Date().toISOString();
    const newCards: FSRSCardState[] = [];
    const seeded = seedEntityDimensions({
      entityType: "vocab",
      entityId: v.id,
      hskLevel: v.hskLevel,
      includeListening: prefs.includeListening,
      includeWriting: v.hskLevel >= 2,
      nowIso: now
    });
    for (const card of seeded) {
      const existing = await db.fsrsCards.get(card.key);
      if (!existing) {
        await db.fsrsCards.put(card);
        newCards.push(card);
      }
    }
    if (newCards.length > 0) {
      setCards((prev) => [...prev, ...newCards]);
    }
    setStatusMsg(`Đã thêm "${v.simplified}" vào hàng đợi ôn tập FSRS đủ các chiều.`);
  };

  const handleCheckDrill = async (responseOverride?: string) => {
    if (!currentDrill) return;
    const ans = responseOverride ?? userResp;
    const ok = evaluateVocabDrillResponse(currentDrill, ans);
    setUserResp(ans);
    setDrillChecked(ok);

    const key = `vocab:${currentDrill.target.id}:${currentDrill.dimension}`;
    const existing =
      (await db.fsrsCards.get(key)) ??
      createInitialCard({
        entityType: "vocab",
        entityId: currentDrill.target.id,
        dimension: currentDrill.dimension,
        hskLevel: currentDrill.target.hskLevel
      });
    const updated = scheduleFSRSReview(existing, ok ? 3 : 1);
    await db.fsrsCards.put(updated);
    setCards((prev) => {
      const rest = prev.filter((c) => c.key !== updated.key);
      return [...rest, updated];
    });

    if (!ok) {
      const now = new Date().toISOString();
      await db.errors.put({
        id: `err-vocab-${currentDrill.target.id}-${currentDrill.mode}`,
        module: "vocabulary",
        category: currentDrill.mode === "tone_id" ? "tone_or_pinyin" : "word_choice",
        hskLevel: currentDrill.target.hskLevel,
        originalInput: ans || "(bỏ trống)",
        correctedAnswer: currentDrill.acceptedAnswers[0] ?? currentDrill.target.simplified,
        explanationVi: currentDrill.explanationVi,
        relatedKnowledgeId: currentDrill.target.id,
        relatedKnowledgeLabel: `${currentDrill.target.simplified} (${currentDrill.target.pinyinDisplay})`,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const handleConfusableDrill = async (group: ConfusableGroup, opt: string) => {
    const drill = group.drills[0];
    if (!drill) return;
    const ok = opt === drill.answer;
    setConfAnswers((prev) => ({ ...prev, [group.id]: { choice: opt, ok } }));
    if (!ok) {
      const firstDrill = group.drills[0]!;
      const now = new Date().toISOString();
      await db.errors.put({
        id: `err-conf-${group.id}`,
        module: "vocabulary",
        category: "word_choice",
        hskLevel: group.hskLevel,
        originalInput: opt,
        originalPinyin: firstDrill.optionsMeta?.find((o) => o.text === opt)?.pinyin,
        originalVi: firstDrill.optionsMeta?.find((o) => o.text === opt)?.vi,
        correctedAnswer: drill.answer,
        correctedPinyin: drill.answerPinyin,
        correctedVi: drill.answerVi,
        sourceSentenceZh: drill.fullSentenceZh ?? drill.sentenceWithBlank,
        sourceSentencePinyin: drill.fullSentencePinyin ?? drill.sentencePinyin,
        sourceSentenceVi: drill.fullSentenceVi ?? drill.sentenceVi,
        explanationVi: `${group.title}: ${drill.explanationVi}`,
        relatedKnowledgeId: group.id,
        relatedKnowledgeLabel: group.title,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const renderVocabList = (list: VocabEntry[]) => (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map((v) => {
        const mastery = evaluateEntityMastery(cardsByVocab.get(v.id) ?? []);
        const badgeInfo = MASTERY_BADGE[mastery];
        const headword = prefs.scriptVariant === "traditional" ? v.traditional : v.simplified;
        const activeDetailTab = expandedCards[v.id];
        const personal = personalMap.get(`vocab:${v.id}`);
        const rawExamples: Array<VocabExtendedExample | ExampleSentence> =
          v.examples && v.examples.length > 0
            ? v.examples
            : [v.basicExample, v.senses[0]?.examples[0], v.advancedExample].filter(
                (ex): ex is ExampleSentence => Boolean(ex)
              );
        const uniqueExamples = rawExamples.filter(
          (ex, idx, arr) => arr.findIndex((x) => x.zh === ex.zh) === idx
        );
        const phrases = Array.from(new Set([...v.collocations, ...v.commonPhrases])).slice(0, 4);
        const hanziChars = Array.from(v.simplified).filter((ch) => hanziMap.has(ch));
        const activeChar = selectedCharByCard[v.id] ?? hanziChars[0] ?? "";
        const activeHanziEntry = activeChar ? hanziMap.get(activeChar) ?? null : null;
        const matchedFamilies = (v.wordFamilyIds ?? [])
          .map((fid) => wordFamilyById.get(fid))
          .filter((f): f is WordFamily => Boolean(f));
        const draft = draftNote[v.id] ?? {
          mnemonic: personal?.customMnemonic ?? "",
          note: personal?.personalNote ?? "",
          ownZh: "",
          ownVi: ""
        };

        return (
          <Card key={v.id} padding="sm" className="min-w-0 flex flex-col justify-between gap-2.5">
            <div className="space-y-2">
              {/* Tầng Hiểu nhanh */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex flex-wrap items-baseline gap-2">
                  <span className="font-hanzi text-3xl font-medium">{headword}</span>
                  <PinyinText pinyin={v.pinyinDisplay} className="text-sm font-semibold" />
                  <Badge tone="neutral">{v.posVi}</Badge>
                  <Badge tone={badgeInfo.tone}>{badgeInfo.label}</Badge>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Đánh dấu từ khó nhớ"
                    onClick={() =>
                      void upsertPersonalVocab(
                        v,
                        (prev) => ({ ...prev, isHard: !prev.isHard }),
                        personal?.isHard ? `Đã bỏ đánh dấu khó "${v.simplified}".` : `Đã đánh dấu "${v.simplified}" vào từ khó nhớ.`
                      )
                    }
                    className={`cursor-pointer rounded-md border px-2 py-1 text-xs ${
                      personal?.isHard
                        ? "border-[var(--accent-seal)] bg-[var(--accent-seal-soft)] text-[var(--accent-seal)]"
                        : "border-[var(--border-subtle)] text-[var(--text-muted)]"
                    }`}
                  >
                    <Star className="h-3.5 w-3.5" />
                  </button>
                  <AudioButton textZh={v.simplified} label="Nghe (TTS)" />
                </div>
              </div>

              <p className="text-sm font-medium text-[var(--text-primary)]">{v.viMeaning}</p>

              {(personal?.customMnemonic || v.memoryTipVi) && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5 text-xs">
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    {personal?.customMnemonic ? "Mẹo riêng của bạn: " : "Mẹo ghi nhớ: "}
                  </span>
                  <span className="text-[var(--text-primary)]">
                    {personal?.customMnemonic || v.memoryTipVi}
                  </span>
                </div>
              )}

              {v.assetPath && (
                <div className="max-w-[140px]">
                  <VisualAssetFigure
                    assetId={v.assetId}
                    assetPath={v.assetPath}
                    altVi={`Hình minh họa từ ${v.simplified}: ${v.viMeaning}`}
                    showAttribution={false}
                    aspectClass="aspect-[4/3]"
                  />
                </div>
              )}

              {uniqueExamples.length > 0 && (
                <div className="space-y-1.5 rounded-lg bg-[var(--bg-canvas)] p-2.5 text-xs">
                  {uniqueExamples.slice(0, 2).map((ex, idx) => (
                    <div key={ex.id ?? idx} className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-hanzi text-sm text-[var(--text-primary)]">{ex.zh}</p>
                        <PinyinText pinyin={ex.pinyin} className="text-[11px]" />
                        <p className="text-[var(--text-secondary)]">{ex.vi}</p>
                      </div>
                      <AudioButton textZh={ex.zh} label="Nghe" />
                    </div>
                  ))}
                </div>
              )}

              {phrases.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[var(--text-muted)]">Kết hợp từ:</span>
                  {phrases.map((ph) => (
                    <span
                      key={ph}
                      className="font-hanzi rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs"
                    >
                      {ph}
                    </span>
                  ))}
                </div>
              )}

              {/* Thanh mở rộng chuyên sâu */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedCards((prev) => ({
                      ...prev,
                      [v.id]: prev[v.id] ? false : "structure"
                    }))
                  }
                  className="cursor-pointer text-xs font-medium text-[var(--brand-jade)] hover:underline"
                >
                  {activeDetailTab ? "Thu gọn chi tiết" : "Xem thêm chi tiết"}
                </button>
                {(
                  [
                    ["structure", "Chữ Hán & Từ ghép"],
                    ["usage", "Cách dùng"],
                    ["examples", `Ví dụ (${uniqueExamples.length})`],
                    ["network", "Họ từ & Liên quan"],
                    ["personal", "Sổ tay cá nhân"]
                  ] as Array<[CardDetailTab, string]>
                ).map(([dt, lbl]) => (
                  <button
                    key={dt}
                    type="button"
                    onClick={() =>
                      setExpandedCards((prev) => ({
                        ...prev,
                        [v.id]: prev[v.id] === dt ? false : dt
                      }))
                    }
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium ${
                      activeDetailTab === dt
                        ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--brand-jade)]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {activeDetailTab === "structure" && (
                <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  {v.compoundAnalysis && (
                    <div className="space-y-1.5">
                      <p className="font-semibold text-[var(--text-primary)]">
                        Phân tích ghép từ ({v.compoundAnalysis.kind === "idiomatic" ? "Nghĩa tổng thể không cộng cơ học" : "Cấu tạo từ ghép"}):
                      </p>
                      <p className="text-[var(--text-secondary)]">{v.compoundAnalysis.summaryVi}</p>
                      {v.compoundAnalysis.parts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {v.compoundAnalysis.parts.map((pt, i) => (
                            <span
                              key={`${pt.segment}-${i}`}
                              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1"
                            >
                              <strong className="font-hanzi text-sm">{pt.segment}</strong> ({pt.pinyin}): {pt.meaningVi}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {hanziChars.length > 0 && (
                    <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold">Phân tích từng chữ Hán:</span>
                        {hanziChars.map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setSelectedCharByCard((p) => ({ ...p, [v.id]: ch }))}
                            className={`cursor-pointer rounded border px-2 py-0.5 font-hanzi text-base ${
                              activeChar === ch
                                ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-bold"
                                : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                            }`}
                          >
                            {ch}
                          </button>
                        ))}
                      </div>
                      {activeHanziEntry && <CharacterBreakdownView hanzi={activeHanziEntry} compact />}
                    </div>
                  )}
                </div>
              )}

              {activeDetailTab === "usage" && (
                <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
                  <p>
                    <strong className="text-[var(--text-primary)]">Ngữ cảnh chính:</strong>{" "}
                    {v.senses[0]?.usageContext}
                  </p>
                  {v.usageDetails?.measureWords && v.usageDetails.measureWords.length > 0 && (
                    <p>
                      <strong className="text-[var(--text-primary)]">Lượng từ thường đi kèm:</strong>{" "}
                      <span className="font-hanzi">{v.usageDetails.measureWords.join(" · ")}</span>
                    </p>
                  )}
                  {v.usageDetails?.sentencePositionVi && (
                    <p>
                      <strong className="text-[var(--text-primary)]">Vị trí trong câu:</strong>{" "}
                      {v.usageDetails.sentencePositionVi}
                    </p>
                  )}
                  {v.usageDetails?.nuanceVi && (
                    <p>
                      <strong className="text-[var(--text-primary)]">Sắc thái:</strong>{" "}
                      {v.usageDetails.nuanceVi}
                    </p>
                  )}
                  {v.usageDetails?.spokenVsWrittenVi && (
                    <p>
                      <strong className="text-[var(--text-primary)]">Văn nói và văn viết:</strong>{" "}
                      {v.usageDetails.spokenVsWrittenVi}
                    </p>
                  )}
                  {v.collocationItems && v.collocationItems.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <p className="font-semibold text-[var(--text-primary)]">Cụm kết hợp tự nhiên:</p>
                      {v.collocationItems.map((c, idx) => (
                        <div key={idx} className="rounded bg-[var(--bg-surface)] px-2 py-1">
                          <span className="font-hanzi font-semibold text-[var(--text-primary)]">{c.zh}</span>{" "}
                          <span className="text-[var(--brand-jade)]">({c.pinyin})</span>: {c.vi}
                        </div>
                      ))}
                    </div>
                  )}
                  {v.commonMistake && (
                    <p className="rounded border border-[var(--accent-seal)]/30 bg-[var(--accent-seal-soft)]/15 p-2 text-[var(--text-primary)]">
                      <strong>Lỗi cần tránh:</strong> {v.commonMistake}
                    </p>
                  )}
                </div>
              )}

              {activeDetailTab === "examples" && (
                <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  {uniqueExamples.map((ex, idx) => {
                    const extEx = ex as Partial<VocabExtendedExample>;
                    return (
                    <div key={ex.id ?? idx} className="space-y-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="neutral">
                              {extEx.kind === "conversational"
                                ? "Giao tiếp"
                                : extEx.kind === "extended"
                                  ? "Mở rộng"
                                  : "Đơn giản"}
                            </Badge>
                            {extEx.isExtendedKnowledge && (
                              <Badge tone="amber">Có từ mở rộng</Badge>
                            )}
                          </div>
                          <p className="mt-1 font-hanzi text-base text-[var(--text-primary)]">{ex.zh}</p>
                          <PinyinText pinyin={ex.pinyin} className="text-[11px]" />
                          <p className="text-[var(--text-secondary)]">{ex.vi}</p>
                        </div>
                        <div className="flex flex-col gap-1">
                          <AudioButton textZh={ex.zh} label="Nghe" />
                          <button
                            type="button"
                            onClick={() => void handleSaveToPlaybook(v, ex.zh, ex.pinyin, ex.vi)}
                            className="cursor-pointer rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] hover:border-[var(--brand-jade)]"
                          >
                            Lưu Playbook
                          </button>
                        </div>
                      </div>
                      {extEx.vocabNotes && extEx.vocabNotes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-1 text-[11px] text-[var(--text-muted)]">
                          <span>Chú thích:</span>
                          {extEx.vocabNotes.map((vn, viIdx) => (
                            <span key={viIdx}>
                              <strong className="font-hanzi text-[var(--text-primary)]">{vn.word}</strong> ({vn.pinyin}): {vn.vi}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );})}
                </div>
              )}

              {activeDetailTab === "network" && (
                <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  {v.nearSynonyms.length > 0 && (
                    <p>
                      <strong>Từ gần nghĩa:</strong> <span className="font-hanzi">{v.nearSynonyms.join(" · ")}</span>
                    </p>
                  )}
                  {v.antonyms.length > 0 && (
                    <p>
                      <strong>Từ trái nghĩa:</strong> <span className="font-hanzi">{v.antonyms.join(" · ")}</span>
                    </p>
                  )}
                  {matchedFamilies.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--brand-jade)]">Mạng lưới họ từ</span>
                        <label className="flex cursor-pointer items-center gap-1 text-[11px]">
                          <input
                            type="checkbox"
                            checked={showHigherNetwork}
                            onChange={(e) => setShowHigherNetwork(e.target.checked)}
                          />
                          Hiện cả từ cấp cao hơn
                        </label>
                      </div>
                      {matchedFamilies.map((fam) => {
                        const visibleMembers = fam.members.filter(
                          (m) => showHigherNetwork || m.hskLevel <= v.hskLevel
                        );
                        return (
                          <div key={fam.id} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
                            <p className="font-semibold">
                              Nhóm "{fam.anchor}" ({fam.anchorMeaningVi})
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {visibleMembers.slice(0, 8).map((m) => (
                                <span
                                  key={m.vocabId}
                                  className="rounded border border-[var(--border-subtle)] px-2 py-0.5"
                                >
                                  <strong className="font-hanzi">{m.simplified}</strong> ({m.pinyin}) - {m.viMeaning} [HSK {m.hskLevel}]
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {v.lessonId && (
                    <Link
                      to={`/lessons/${v.lessonId}`}
                      className="inline-flex items-center gap-1 font-medium text-[var(--brand-jade)] hover:underline"
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      Mở bài học chứa từ này ({v.lessonId})
                    </Link>
                  )}
                </div>
              )}

              {activeDetailTab === "personal" && (
                <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={personal?.isHard ? "danger" : "secondary"}
                      onClick={() =>
                        void upsertPersonalVocab(
                          v,
                          (prev) => ({ ...prev, isHard: !prev.isHard }),
                          "Đã cập nhật trạng thái từ khó nhớ."
                        )
                      }
                    >
                      <Star className="h-3.5 w-3.5" />
                      {personal?.isHard ? "Đang đánh dấu khó nhớ" : "Đánh dấu khó nhớ"}
                    </Button>
                    <Button
                      size="sm"
                      variant={personal?.priorityLearn ? "primary" : "secondary"}
                      onClick={() =>
                        void upsertPersonalVocab(
                          v,
                          (prev) => ({ ...prev, priorityLearn: !prev.priorityLearn }),
                          "Đã cập nhật danh sách ưu tiên học trước."
                        )
                      }
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {personal?.priorityLearn ? "Ưu tiên học trước" : "Chọn học trước"}
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold">Mẹo ghi nhớ riêng của bạn (bảo toàn khi cập nhật):</label>
                    <input
                      type="text"
                      value={draft.mnemonic}
                      onChange={(e) =>
                        setDraftNote((p) => ({ ...p, [v.id]: { ...draft, mnemonic: e.target.value } }))
                      }
                      placeholder="Nhập mẹo liên tưởng riêng..."
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    />
                    <label className="font-semibold">Ghi chú cá nhân:</label>
                    <input
                      type="text"
                      value={draft.note}
                      onChange={(e) =>
                        setDraftNote((p) => ({ ...p, [v.id]: { ...draft, note: e.target.value } }))
                      }
                      placeholder="Ngữ cảnh bạn hay dùng từ này..."
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        void upsertPersonalVocab(
                          v,
                          (prev) => ({
                            ...prev,
                            customMnemonic: draft.mnemonic.trim(),
                            personalNote: draft.note.trim()
                          }),
                          `Đã lưu ghi chú và mẹo riêng cho "${v.simplified}".`
                        )
                      }
                    >
                      Lưu mẹo & ghi chú
                    </Button>
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                    <p className="font-semibold">Tự đặt câu với "{v.simplified}":</p>
                    <div className="flex flex-col gap-1.5 sm:flex-row">
                      <input
                        type="text"
                        value={draft.ownZh}
                        onChange={(e) =>
                          setDraftNote((p) => ({ ...p, [v.id]: { ...draft, ownZh: e.target.value } }))
                        }
                        placeholder={`Câu tiếng Trung chứa ${v.simplified}...`}
                        className="font-hanzi flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={draft.ownVi}
                        onChange={(e) =>
                          setDraftNote((p) => ({ ...p, [v.id]: { ...draft, ownVi: e.target.value } }))
                        }
                        placeholder="Nghĩa tiếng Việt..."
                        className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!draft.ownZh.trim()}
                        onClick={() => {
                          const zh = draft.ownZh.trim();
                          const vi = draft.ownVi.trim();
                          void upsertPersonalVocab(
                            v,
                            (prev) => ({
                              ...prev,
                              ownSentences: [
                                ...prev.ownSentences,
                                { id: `own-${Date.now()}`, zh, vi, createdAt: new Date().toISOString() }
                              ]
                            }),
                            `Đã lưu câu tự đặt của "${v.simplified}".`
                          );
                          setDraftNote((p) => ({ ...p, [v.id]: { ...draft, ownZh: "", ownVi: "" } }));
                        }}
                      >
                        Thêm câu
                      </Button>
                    </div>
                    {personal && personal.ownSentences.length > 0 && (
                      <ul className="space-y-1">
                        {personal.ownSentences.map((os) => (
                          <li key={os.id} className="rounded bg-[var(--bg-surface)] px-2 py-1">
                            <span className="font-hanzi text-sm">{os.zh}</span>
                            {os.vi ? ` - ${os.vi}` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
              <Button size="sm" variant="secondary" onClick={() => void handleEnrollInFSRS(v)}>
                Thêm vào ôn FSRS
              </Button>
              <button
                type="button"
                onClick={() => {
                  const idx = vocabPool.findIndex((x) => x.id === v.id);
                  if (idx >= 0) setDrillIdx(idx);
                  setTab("practice");
                  setDrillChecked(null);
                  setUserResp("");
                }}
                className="cursor-pointer text-xs font-medium text-[var(--brand-jade)] hover:underline"
              >
                Luyện từ này ngay
              </button>
            </div>
          </Card>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Học viện từ vựng"
        subtitle="Đủ 5.400 mục từ HSK 1 đến 6 kèm cấu tạo chữ Hán, phân tích từ ghép, 3+ ví dụ phân cấp, mạng lưới họ từ, sổ tay cá nhân và ôn tập FSRS 8 chiều."
        actions={
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant={tab === "browse" ? "primary" : "secondary"} onClick={() => setTab("browse")}>
              <Layers className="h-3.5 w-3.5" />
              Danh mục từ vựng
            </Button>
            <Button
              size="sm"
              variant={tab === "families" ? "primary" : "secondary"}
              onClick={() => setTab("families")}
            >
              <Network className="h-3.5 w-3.5" />
              Họ từ ({wordFamilies.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "notebook" ? "primary" : "secondary"}
              onClick={() => setTab("notebook")}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Sổ tay cá nhân
            </Button>
            <Button
              size="sm"
              variant={tab === "practice" ? "primary" : "secondary"}
              onClick={() => {
                setTab("practice");
                setDrillMode("hanzi_to_vi");
                setDrillChecked(null);
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Luyện 14 chiều
            </Button>
            <Button
              size="sm"
              variant={tab === "visual_practice" ? "primary" : "secondary"}
              onClick={() => {
                setTab("visual_practice");
                setDrillMode("image_to_word");
                setDrillChecked(null);
              }}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Học qua hình ảnh
            </Button>
            <Button
              size="sm"
              variant={tab === "confusables" ? "primary" : "secondary"}
              onClick={() => setTab("confusables")}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Từ gần nghĩa ({confusables.length})
            </Button>
          </div>
        }
      />

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] px-4 py-2 text-xs font-medium text-[var(--brand-jade)]"
        >
          {statusMsg}
        </div>
      )}

      {tab !== "confusables" && (
        <div className="flex flex-wrap items-center gap-2">
          {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
            <Button
              key={lv}
              size="sm"
              variant={levelFilter === lv ? "primary" : "secondary"}
              onClick={() => setLevelFilter(lv)}
            >
              HSK {lv}
            </Button>
          ))}
          {tab === "browse" && (
            <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={onlyVisual}
                  onChange={(e) => setOnlyVisual(e.target.checked)}
                />
                <span>Có hình ảnh ({visualVocabPool.length})</span>
              </label>
              <select
                aria-label="Lọc theo nhóm nghĩa trực quan"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="max-w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
              >
                {VISUAL_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.labelVi}
                  </option>
                ))}
              </select>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Lọc nhanh trong ${vocabPool.length} từ HSK ${levelFilter}...`}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm sm:min-w-[200px]"
              />
            </div>
          )}
        </div>
      )}

      {tab === "browse" && renderVocabList(filteredVocab)}

      {tab === "notebook" && (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "Tất cả sổ tay"],
                  ["hard", "Từ khó nhớ"],
                  ["priority", "Ưu tiên học trước"],
                  ["mnemonic", "Có mẹo & ghi chú riêng"],
                  ["lapses", "Thường quên (FSRS)"]
                ] as const
              ).map(([fk, lbl]) => (
                <Button
                  key={fk}
                  size="sm"
                  variant={notebookFilter === fk ? "primary" : "secondary"}
                  onClick={() => setNotebookFilter(fk)}
                >
                  {lbl}
                </Button>
              ))}
            </div>
            <Badge tone="jade">{notebookVocab.length} mục ở HSK {levelFilter}</Badge>
          </Card>
          {notebookVocab.length > 0 ? (
            renderVocabList(notebookVocab)
          ) : (
            <Card>
              <p className="text-sm text-[var(--text-secondary)]">
                Chưa có từ nào trong nhóm này ở HSK {levelFilter}. Bạn có thể bấm biểu tượng ngôi sao hoặc mở mục "Sổ tay cá nhân" trên từng thẻ từ để lưu từ khó, mẹo nhớ và câu tự đặt.
              </p>
            </Card>
          )}
        </div>
      )}

      {tab === "families" && (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={familyQuery}
              onChange={(e) => setFamilyQuery(e.target.value)}
              placeholder="Tìm mạng lưới họ từ (电, 学, 车, Giao thông, Cảm xúc...)..."
              className="min-w-[220px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
            />
            <label className="flex cursor-pointer items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={showHigherNetwork}
                onChange={(e) => setShowHigherNetwork(e.target.checked)}
              />
              Hiện từ vượt trên HSK {levelFilter}
            </label>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {wordFamilies
              .filter((fam) => {
                const hasRelevantLevel = showHigherNetwork || fam.members.some((m) => m.hskLevel <= levelFilter);
                if (!hasRelevantLevel) return false;
                const q = familyQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  fam.anchor.includes(q) ||
                  fam.anchorMeaningVi.toLowerCase().includes(q) ||
                  fam.members.some((m) => m.simplified.includes(q) || m.viMeaning.toLowerCase().includes(q))
                );
              })
              .slice(0, 40)
              .map((fam) => {
                const shownMembers = fam.members.filter((m) => showHigherNetwork || m.hskLevel <= levelFilter);
                return (
                  <Card key={fam.id} padding="sm" className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-hanzi text-2xl font-bold text-[var(--brand-jade)]">{fam.anchor}</span>
                          {fam.anchorPinyin && <span className="text-xs font-semibold">({fam.anchorPinyin})</span>}
                          <span className="text-sm font-semibold">{fam.anchorMeaningVi}</span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">{fam.summaryVi}</p>
                      </div>
                      <Badge tone={fam.familyType === "shared_morpheme" ? "jade" : "amber"}>
                        {fam.familyType === "shared_morpheme" ? "Chung thành tố" : "Trường nghĩa"}
                      </Badge>
                    </div>
                    <p className="rounded bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)]">
                      Lưu ý: {fam.cautionVi}
                    </p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {shownMembers.map((m) => (
                        <div
                          key={m.vocabId}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-hanzi text-base font-bold">{m.simplified}</span>
                            <Badge tone="neutral">HSK {m.hskLevel}</Badge>
                          </div>
                          <PinyinText pinyin={m.pinyin} className="text-[11px]" />
                          <p className="text-[var(--text-primary)]">{m.viMeaning}</p>
                          <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">{m.relationNoteVi}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                );
              })}
          </div>
        </div>
      )}

      {(tab === "practice" || tab === "visual_practice") && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="min-w-0 space-y-2 lg:col-span-4">
            <h2 className="text-sm font-semibold">
              {tab === "visual_practice" ? "9 bài luyện từ bằng hình ảnh" : "14 chế độ luyện từ"}
            </h2>
            <div className="grid grid-cols-1 gap-1.5">
              {(tab === "visual_practice" ? VISUAL_VOCAB_DRILL_MODES : VOCAB_DRILL_MODES).map((m) => (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => {
                    setDrillMode(m.mode);
                    setDrillChecked(null);
                    setUserResp("");
                  }}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left text-xs ${
                    drillMode === m.mode
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold text-[var(--brand-jade)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                  }`}
                >
                  <span>{m.labelVi}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {m.category === "productive" ? "Chủ động" : "Nhận diện"}
                  </span>
                </button>
              ))}
            </div>
          </Card>

          <Card className="min-w-0 space-y-4 lg:col-span-8">
            {currentDrill ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div className="flex items-center gap-2">
                    <Badge tone="jade">HSK {currentDrill.target.hskLevel}</Badge>
                    <Badge tone="neutral">
                      Từ {(drillIdx % Math.max(1, activePoolForTab.length)) + 1}/{activePoolForTab.length}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setDrillIdx((i) => i + 1);
                        setDrillChecked(null);
                        setUserResp("");
                      }}
                    >
                      Từ tiếp theo <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <p className="text-base font-medium">{currentDrill.promptVi}</p>
                {currentDrill.promptAssetPath && !currentDrill.contrastAsset && (
                  <div className="max-w-sm">
                    <VisualAssetFigure
                      assetId={currentDrill.promptAssetId}
                      assetPath={currentDrill.promptAssetPath}
                      altVi="Hình minh họa câu hỏi từ vựng"
                      showAttribution={drillChecked !== null}
                      aspectClass="aspect-[4/3]"
                    />
                  </div>
                )}
                {currentDrill.promptAssetPath && currentDrill.contrastAsset && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-[var(--brand-jade)]">Hình A</span>
                      <VisualAssetFigure
                        assetId={currentDrill.promptAssetId}
                        assetPath={currentDrill.promptAssetPath}
                        altVi="Hình A để phân biệt"
                        showAttribution={drillChecked !== null}
                        aspectClass="aspect-[4/3]"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-[var(--accent-seal)]">Hình B</span>
                      <VisualAssetFigure
                        assetId={currentDrill.contrastAsset.assetId}
                        assetPath={currentDrill.contrastAsset.assetPath}
                        altVi="Hình B để đối chiếu"
                        showAttribution={drillChecked !== null}
                        aspectClass="aspect-[4/3]"
                      />
                    </div>
                  </div>
                )}
                {currentDrill.promptZh && (
                  <p className="font-hanzi rounded-lg bg-[var(--bg-canvas)] px-4 py-3 text-3xl">
                    {currentDrill.promptZh}
                  </p>
                )}
                {currentDrill.audioZh && (
                  <div>
                    <AudioButton textZh={currentDrill.audioZh} label="Nghe âm mẫu (TTS)" />
                  </div>
                )}

                {currentDrill.inputType === "image_choice" && currentDrill.imageOptions && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {currentDrill.imageOptions.map((imgOpt) => {
                      const isRight = drillChecked !== null && imgOpt.value === currentDrill.acceptedAnswers[0];
                      const isWrongPicked = userResp === imgOpt.value && drillChecked === false;
                      return (
                        <button
                          key={imgOpt.assetId || imgOpt.value}
                          type="button"
                          onClick={() => void handleCheckDrill(imgOpt.value)}
                          className={`cursor-pointer overflow-hidden rounded-xl border p-2 text-left transition-colors ${
                            isRight
                              ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50"
                              : isWrongPicked
                                ? "border-[var(--accent-seal)] bg-[var(--accent-seal-soft)]/50"
                                : "border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--brand-jade)]"
                          }`}
                        >
                          <VisualAssetFigure
                            assetId={imgOpt.assetId}
                            assetPath={imgOpt.assetPath}
                            altVi={imgOpt.labelVi}
                            showAttribution={false}
                            aspectClass="aspect-[4/3]"
                          />
                          {drillChecked !== null && (
                            <p className="mt-1.5 text-center text-xs font-semibold">
                              {imgOpt.value} ({imgOpt.labelVi})
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentDrill.inputType === "choice" && currentDrill.options && (
                  <div className="space-y-2">
                    {currentDrill.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => void handleCheckDrill(opt)}
                        className={`w-full cursor-pointer rounded-lg border px-4 py-2.5 text-left text-sm ${
                          drillChecked !== null && opt === currentDrill.acceptedAnswers[0]
                            ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                            : userResp === opt && drillChecked === false
                            ? "border-[var(--accent-seal)] bg-[var(--accent-seal-soft)]"
                            : "border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--brand-jade)]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {currentDrill.inputType === "text" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleCheckDrill();
                    }}
                    className="space-y-3"
                  >
                    <input
                      type="text"
                      value={userResp}
                      onChange={(e) => setUserResp(e.target.value)}
                      placeholder="Nhập câu trả lời bằng chữ Hán..."
                      className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-lg"
                    />
                    <Button type="submit" disabled={!userResp.trim()}>
                      Kiểm tra và chấm FSRS
                    </Button>
                  </form>
                )}

                {currentDrill.inputType === "hanzi_link" && (
                  <Link to={`/hanzi-lab?char=${encodeURIComponent(currentDrill.target.simplified[0] ?? "")}`}>
                    <Button>
                      Mở Phòng luyện chữ Hán cho "{currentDrill.target.simplified}"
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                )}

                {drillChecked !== null && (
                  <CorrectiveFeedbackCard
                    isCorrect={drillChecked}
                    promptVi={currentDrill.promptVi}
                    stimulusZh={currentDrill.target.simplified}
                    stimulusPinyin={currentDrill.target.pinyinDisplay}
                    stimulusVi={currentDrill.target.viMeaning}
                    userAnswer={userResp || undefined}
                    correctAnswer={currentDrill.acceptedAnswers[0] ?? currentDrill.target.simplified}
                    correctAnswerPinyin={currentDrill.target.pinyinDisplay}
                    correctAnswerVi={currentDrill.target.viMeaning}
                    explanationVi={currentDrill.explanationVi}
                    similarExamples={
                      currentDrill.target.basicExample
                        ? [
                            {
                              zh: currentDrill.target.basicExample.zh,
                              pinyin: currentDrill.target.basicExample.pinyin,
                              vi: currentDrill.target.basicExample.vi
                            }
                          ]
                        : undefined
                    }
                    onRetry={() => {
                      setDrillChecked(null);
                      setUserResp("");
                    }}
                  />
                )}
              </>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">Đang nạp từ vựng...</p>
            )}
          </Card>
        </div>
      )}

      {tab === "confusables" && (
        <div className="space-y-4">
          {confusables.slice(0, confLimit).map((grp) => {
            const drill = grp.drills[0];
            const ansState = confAnswers[grp.id];
            return (
              <Card key={grp.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold">{grp.title}</h2>
                  <div className="flex gap-1.5">
                    <Badge tone="jade">HSK {grp.hskLevel}</Badge>
                    <Badge tone="neutral">
                      {grp.kind === "vocabulary" ? "Từ gần nghĩa" : "Cấu trúc dễ nhầm"}
                    </Badge>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="font-semibold text-[var(--text-primary)]">Điểm giống nhau</p>
                    <p className="mt-1 text-[var(--text-secondary)]">{grp.similarityVi}</p>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="font-semibold text-[var(--text-primary)]">Điểm khác biệt cốt lõi</p>
                    <p className="mt-1 text-[var(--text-secondary)]">{grp.differencesVi}</p>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {grp.usageContextsVi.map((u) => (
                    <div key={u.item} className="rounded-lg border border-[var(--border-subtle)] p-2.5 text-xs">
                      <span className="font-hanzi text-base font-semibold text-[var(--brand-jade)]">
                        {u.item}
                      </span>
                      <p className="mt-0.5 text-[var(--text-secondary)]">{u.context}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5 text-xs">
                    <p className="font-semibold text-[var(--brand-jade)]">Câu đúng</p>
                    {grp.correctSentences.map((s) => (
                      <div key={s.id} className="rounded bg-[var(--brand-jade-soft)]/40 p-2">
                        <p className="font-hanzi text-sm">{s.zh}</p>
                        <PinyinText pinyin={s.pinyin} className="text-[11px]" />
                        <p className="text-[var(--text-secondary)]">{s.vi}</p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 text-xs">
                    <p className="font-semibold text-[var(--accent-seal)]">Câu sai thường gặp</p>
                    {grp.wrongSentences.map((w, idx) => (
                      <div key={idx} className="space-y-1.5 rounded bg-[var(--accent-seal-soft)]/25 p-2.5">
                        <ChineseTextBlock
                          label="Câu sai"
                          zh={w.wrongZh}
                          pinyin={w.wrongPinyin}
                          vi={w.wrongVi}
                          mode="full"
                          tone="seal"
                          size="sm"
                        />
                        <ChineseTextBlock
                          label="Sửa đúng"
                          zh={w.correctedZh}
                          pinyin={w.correctedPinyin}
                          vi={w.correctedVi}
                          mode="full"
                          tone="jade"
                          showAudio
                          size="sm"
                        />
                        <p className="text-[var(--text-secondary)]">{w.explanationVi}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                  <p>
                    <strong>Khi nào thay thế được:</strong> {grp.interchangeableCasesVi}
                  </p>
                  <p>
                    <strong>Khi nào không thay thế được:</strong> {grp.nonInterchangeableCasesVi}
                  </p>
                  {grp.exceptionsNoteVi && (
                    <p>
                      <strong>Ngoại lệ thực tế:</strong> {grp.exceptionsNoteVi}
                    </p>
                  )}
                </div>

                {drill && (
                  <div className="space-y-3 rounded-lg border border-[var(--border-strong)] p-3">
                    <p className="text-xs font-semibold">Bài tập phân biệt: {drill.promptVi}</p>
                    <p className="font-hanzi mt-1 text-lg">{drill.sentenceWithBlank}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {drill.options.map((opt) => (
                        <Button
                          key={opt}
                          size="sm"
                          variant={ansState?.choice === opt ? (ansState.ok ? "primary" : "danger") : "secondary"}
                          onClick={() => void handleConfusableDrill(grp, opt)}
                        >
                          {opt}
                        </Button>
                      ))}
                    </div>
                    {ansState && (
                      <CorrectiveFeedbackCard
                        isCorrect={ansState.ok}
                        promptVi={drill.promptVi}
                        stimulusZh={drill.sentenceWithBlank}
                        stimulusPinyin={drill.sentencePinyin}
                        stimulusVi={drill.sentenceVi}
                        userAnswer={ansState.choice}
                        correctAnswer={drill.answer}
                        correctAnswerPinyin={drill.answerPinyin}
                        correctAnswerVi={drill.answerVi}
                        fullSentenceZh={drill.fullSentenceZh}
                        fullSentencePinyin={drill.fullSentencePinyin}
                        fullSentenceVi={drill.fullSentenceVi}
                        optionsMeta={drill.optionsMeta}
                        explanationVi={drill.explanationVi}
                        similarExamples={drill.similarExample ? [drill.similarExample] : undefined}
                        onRetry={() =>
                          setConfAnswers((prev) => {
                            const next = { ...prev };
                            delete next[grp.id];
                            return next;
                          })
                        }
                      />
                    )}
                  </div>
                )}
              </Card>
            );
          })}
          {confusables.length > confLimit && (
            <div className="flex justify-center pt-2">
              <Button variant="secondary" onClick={() => setConfLimit((prev) => prev + 25)}>
                Xem thêm 25 nhóm từ gần nghĩa (còn {confusables.length - confLimit} nhóm)
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
