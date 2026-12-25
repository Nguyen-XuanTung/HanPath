import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Compass, Download, Layers, Play, Scale } from "lucide-react";
import { db, type GrammarProgressRecord } from "@db/hanpathDb";
import {
  GRAMMAR_FUNCTIONAL_GROUPS,
  type GrammarComparisonGroup,
  type GrammarExercise,
  type GrammarHandbookDetail,
  type GrammarPoint,
  type HskLevel,
  type ThinkInChineseScene,
  type VisualGrammar
} from "@domain/schemas";
import {
  loadGrammarComparisons,
  loadGrammarDiagrams,
  loadGrammarExercisesForLevel,
  loadGrammarHandbookForLevel,
  loadGrammarIndex
} from "@infra/data/grammarLoader";
import { useAppState } from "@ui/context/AppStateContext";
import { GrammarArticleDetail } from "@ui/components/grammar/GrammarArticleDetail";
import { GrammarComparisonView } from "@ui/components/grammar/GrammarComparisonView";
import { GrammarExportView } from "@ui/components/grammar/GrammarExportView";
import { GrammarPracticeView } from "@ui/components/grammar/GrammarPracticeView";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

type AcademyTab = "handbook" | "comparisons" | "practice" | "export";

function buildFallbackHandbookDetail(g: GrammarPoint): GrammarHandbookDetail {
  const fg = (g.functionalGroup ?? "phrases_register") as GrammarHandbookDetail["functionalGroup"];
  const fgLabel =
    g.functionalGroupLabelVi ??
    GRAMMAR_FUNCTIONAL_GROUPS.find((x) => x.id === fg)?.labelVi ??
    g.category;
  const exs = [...g.easyExamples, ...g.advancedExamples].map((ex, i) => ({
    id: ex.id || `${g.id}-ex-${i + 1}`,
    zh: ex.zh,
    pinyin: ex.pinyin,
    vi: ex.vi,
    highlightTokens: [],
    sentenceForm: "affirmative" as const,
    topicTag: "hsk",
    level: ex.level ?? g.hskLevel,
    register: ex.register ?? ("neutral" as const),
    vocabNotes: [],
    audioType: "tts" as const
  }));
  const formula = {
    id: `${g.id}-f1`,
    labelVi: "Công thức cốt lõi",
    formulaText: g.structureFormula,
    parts: [{ text: g.structureFormula, role: "required" as const }],
    conditionNoteVi: g.whenToUseVi
  };
  return {
    id: g.id,
    hskLevel: g.hskLevel,
    introLevel: g.introLevel ?? g.hskLevel,
    extendedLevels: g.extendedLevels ?? [],
    legacyHsk2Level: g.legacyHsk2Level ?? null,
    syllabusStandard: g.syllabusStandard ?? "hsk-3.0-2025-11",
    syllabusNoteVi: g.syllabusNoteVi ?? `Điểm ngữ pháp HSK ${g.hskLevel}.`,
    functionalGroup: fg,
    functionalGroupLabelVi: fgLabel,
    hanziHeadword: g.hanziHeadword ?? g.pattern,
    pinyin: g.pinyin ?? "",
    titleVi: g.title,
    pattern: g.pattern,
    quickUnderstandingVi: g.simpleMeaningVi,
    usages: [
      {
        id: `${g.id}-u1`,
        usageNumber: 1,
        titleVi: g.title,
        meaningVi: g.simpleMeaningVi,
        situationVi: g.whenToUseVi,
        hskLevel: g.hskLevel,
        formula,
        conditionsVi: g.whenToUseVi,
        specialNoteVi: g.whenNotToUseVi,
        examples: exs
      }
    ],
    formulas: [formula],
    notes: {
      commonCasesVi: [g.whenToUseVi].filter(Boolean),
      inappropriateCasesVi: [g.whenNotToUseVi].filter(Boolean),
      nuanceAndRegisterVi: g.vietnameseComparisonVi || "",
      importantExceptionsVi: [],
      vietnameseTrapsVi: g.vietnameseComparisonVi ? [g.vietnameseComparisonVi] : []
    },
    commonErrors: g.commonErrors.map((ce) => ({
      wrongZh: ce.wrongZh,
      wrongPinyin: ce.wrongPinyin ?? "",
      wrongVi: ce.wrongVi ?? "",
      correctZh: ce.correctZh,
      correctPinyin: ce.correctPinyin ?? "",
      correctVi: ce.correctVi ?? "",
      whyWrongVi: ce.whyWrongVi
    })),
    comparisons: g.similarStructureComparison,
    comparisonIds: g.comparisonIds ?? [],
    parentSyllabusIds: g.parentSyllabusIds ?? [],
    childGrammarIds: g.childGrammarIds ?? [],
    contentRevision: g.contentRevision ?? 1,
    dialogues: [],
    thinkInChineseIds: g.thinkInChineseIds ?? [],
    selfApplyFrames: [],
    quickMemoryVi: g.quickMemoryVi?.length ? g.quickMemoryVi : [g.simpleMeaningVi],
    prerequisites: g.prerequisites,
    provenance: g.provenance
  };
}

export const GrammarAcademyPage: React.FC = () => {
  const { prefs } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = ((): AcademyTab => {
    const t = searchParams.get("tab");
    return t === "comparisons" || t === "practice" || t === "export" ? t : "handbook";
  })();

  const [activeTab, setActiveTab] = useState<AcademyTab>(initialTab);
  const [grammarList, setGrammarList] = useState<GrammarPoint[]>([]);
  // The loader answers an empty list when the file cannot be fetched; the index is never empty, so empty means failed.
  const [indexFailed, setIndexFailed] = useState(false);
  const [indexRetry, setIndexRetry] = useState(0);
  const [visualDiagrams, setVisualDiagrams] = useState<VisualGrammar[]>([]);
  const [comparisons, setComparisons] = useState<GrammarComparisonGroup[]>([]);
  const [thinkScenes, setThinkScenes] = useState<ThinkInChineseScene[]>([]);
  const [progressMap, setProgressMap] = useState<Map<string, GrammarProgressRecord>>(new Map());
  const [handbookById, setHandbookById] = useState<Map<string, GrammarHandbookDetail>>(new Map());
  const [exercisesByLevel, setExercisesByLevel] = useState<Map<number, GrammarExercise[]>>(new Map());

  const [levelFilter, setLevelFilter] = useState<number>(() => {
    const lv = Number(searchParams.get("level"));
    return lv >= 1 && lv <= 6 ? lv : prefs.currentEstimatedLevel;
  });
  const [groupFilter, setGroupFilter] = useState<string>(() => searchParams.get("group") || "all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [onlyVisual, setOnlyVisual] = useState<boolean>(false);
  const [query, setQuery] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>(() => searchParams.get("id") || "");
  const [activeCmpId, setActiveCmpId] = useState<string | undefined>(() => searchParams.get("cmp") || undefined);
  const [practiceFocusGid, setPracticeFocusGid] = useState<string | undefined>(undefined);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  // Sync URL query params if user navigates via deep link
  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "comparisons" || t === "practice" || t === "export" || t === "handbook") {
      setActiveTab(t);
    }
    const urlId = searchParams.get("id");
    if (urlId) setSelectedId(urlId);
    const urlLv = Number(searchParams.get("level"));
    if (urlLv >= 1 && urlLv <= 6) setLevelFilter(urlLv);
    const urlGrp = searchParams.get("group");
    if (urlGrp) setGroupFilter(urlGrp);
    const urlCmp = searchParams.get("cmp");
    if (urlCmp) setActiveCmpId(urlCmp);
  }, [searchParams]);

  // Initial lightweight load
  useEffect(() => {
    let active = true;
    void Promise.all([
      loadGrammarIndex(),
      loadGrammarDiagrams(),
      loadGrammarComparisons(),
      db.grammarProgress.toArray(),
      fetch("/data/discovery/think-in-chinese.json")
        .then((r) => (r.ok ? (r.json() as Promise<ThinkInChineseScene[]>) : []))
        .catch(() => [] as ThinkInChineseScene[])
    ]).then(([grams, diags, cmps, progRows, tics]) => {
      if (!active) return;
      setIndexFailed(grams.length === 0);
      setGrammarList(grams);
      setVisualDiagrams(diags);
      setComparisons(cmps);
      setProgressMap(new Map(progRows.map((p) => [p.grammarId, p])));
      setThinkScenes(tics);
      const urlId = searchParams.get("id");
      if (urlId && grams.some((g) => g.id === urlId)) {
        const target = grams.find((g) => g.id === urlId);
        if (target) {
          setSelectedId(target.id);
          setLevelFilter(target.hskLevel);
        }
      } else if (!selectedId && grams[0]) {
        const firstForLevel = grams.find((g) => g.hskLevel === prefs.currentEstimatedLevel) ?? grams[0];
        if (firstForLevel) setSelectedId(firstForLevel.id);
      }
    });
    return () => {
      active = false;
    };
  }, [prefs.currentEstimatedLevel, searchParams, selectedId, indexRetry]);

  const grammarById = useMemo(
    () => new Map(grammarList.map((g) => [g.id, g])),
    [grammarList]
  );

  const diagramByGrammarId = useMemo(
    () => new Map(visualDiagrams.map((d) => [d.grammarId, d])),
    [visualDiagrams]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return grammarList.filter((g) => {
      if (onlyVisual && !diagramByGrammarId.has(g.id)) return false;
      if (levelFilter > 0 && g.hskLevel !== levelFilter) return false;
      if (groupFilter !== "all" && g.functionalGroup !== groupFilter) return false;
      if (statusFilter !== "all") {
        const st = progressMap.get(g.id);
        if (statusFilter === "saved" && !st?.saved) return false;
        if (statusFilter !== "saved" && (st?.status ?? "unseen") !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        (g.hanziHeadword ?? "").toLowerCase().includes(q) ||
        (g.pinyin ?? "").toLowerCase().includes(q) ||
        g.pattern.toLowerCase().includes(q) ||
        g.simpleMeaningVi.toLowerCase().includes(q) ||
        (g.keywords ?? []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [grammarList, onlyVisual, diagramByGrammarId, levelFilter, groupFilter, statusFilter, progressMap, query]);

  const currentSummary = useMemo(
    () => filtered.find((g) => g.id === selectedId) ?? grammarById.get(selectedId) ?? filtered[0] ?? grammarList[0] ?? null,
    [filtered, grammarById, grammarList, selectedId]
  );

  // Lazy-load shard for current article & active practice level
  const neededLevel = (currentSummary?.hskLevel ?? (levelFilter > 0 ? levelFilter : prefs.currentEstimatedLevel)) as HskLevel;
  const practiceLevel = (levelFilter > 0 ? levelFilter : prefs.currentEstimatedLevel) as HskLevel;

  useEffect(() => {
    let active = true;
    if (!currentSummary || handbookById.has(currentSummary.id)) return;
    void loadGrammarHandbookForLevel(neededLevel).then((list) => {
      if (!active || list.length === 0) return;
      setHandbookById((prev) => {
        const next = new Map(prev);
        for (const item of list) next.set(item.id, item);
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [currentSummary, neededLevel, handbookById]);

  useEffect(() => {
    let active = true;
    const lvToLoad = Array.from(new Set<HskLevel>([neededLevel, practiceLevel]));
    for (const lv of lvToLoad) {
      if (exercisesByLevel.has(lv)) continue;
      void loadGrammarExercisesForLevel(lv).then((exs) => {
        if (!active) return;
        setExercisesByLevel((prev) => {
          const next = new Map(prev);
          next.set(lv, exs);
          return next;
        });
      });
    }
    return () => {
      active = false;
    };
  }, [neededLevel, practiceLevel, exercisesByLevel]);

  const currentArticle = useMemo(() => {
    if (!currentSummary) return null;
    return handbookById.get(currentSummary.id) ?? buildFallbackHandbookDetail(currentSummary);
  }, [currentSummary, handbookById]);

  const linkedComparisons = useMemo(() => {
    if (!currentArticle) return [];
    const ids = new Set(currentArticle.comparisonIds);
    return comparisons.filter((c) => ids.has(c.id) || c.relatedGrammarIds.includes(currentArticle.id));
  }, [currentArticle, comparisons]);

  const linkedThinkScenes = useMemo(() => {
    if (!currentArticle) return [];
    const ids = new Set(currentArticle.thinkInChineseIds ?? []);
    if (ids.size > 0) return thinkScenes.filter((t) => ids.has(t.id));
    return [];
  }, [currentArticle, thinkScenes]);

  const progressStats = useMemo(() => {
    let learned = 0;
    let saved = 0;
    let review = 0;
    let latest: GrammarProgressRecord | null = null;
    for (const p of progressMap.values()) {
      if (p.status === "understood" || p.status === "practiced") learned += 1;
      if (p.saved) saved += 1;
      if (p.status === "needs_review") review += 1;
      if (!latest || p.lastVisitedAt.localeCompare(latest.lastVisitedAt) > 0) {
        latest = p;
      }
    }
    return { learned, saved, review, latest };
  }, [progressMap]);

  const handleOpenGrammarId = (gid: string) => {
    const target = grammarById.get(gid);
    setSelectedId(gid);
    if (target) {
      setLevelFilter(target.hskLevel);
    }
    setActiveTab("handbook");
    setSearchParams({ id: gid, tab: "handbook" });
  };

  const handleOpenComparison = (cmpId: string) => {
    setActiveCmpId(cmpId);
    setActiveTab("comparisons");
    setSearchParams({ tab: "comparisons", cmp: cmpId });
  };

  const activePracticeExercises = useMemo(() => {
    const list = exercisesByLevel.get(practiceLevel) ?? [];
    if (practiceFocusGid) {
      const targetG = grammarById.get(practiceFocusGid);
      if (targetG && targetG.hskLevel !== practiceLevel) {
        return exercisesByLevel.get(targetG.hskLevel) ?? list;
      }
    }
    return list;
  }, [exercisesByLevel, practiceLevel, practiceFocusGid, grammarById]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Học viện ngữ pháp"
        subtitle={`Cẩm nang ngữ pháp HSK 1-6 chuẩn HSK 3.0 (${grammarList.length} cấu trúc, ${comparisons.length} bảng phân biệt dễ nhầm, 16 dạng bài luyện tập tương tác).`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {progressStats.latest && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleOpenGrammarId(progressStats.latest!.grammarId)}
              >
                <Play className="h-3.5 w-3.5" />
                Tiếp tục bài đang học
              </Button>
            )}
            <Link to="/sentence-builder">
              <Button size="sm">
                Mở Xưởng ghép câu
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        }
      />
      {indexFailed && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-[var(--accent-seal)]">
          Chưa tải được danh sách ngữ pháp{typeof navigator !== "undefined" && !navigator.onLine ? " (đang ngoại tuyến)" : ""}.
          <Button size="sm" variant="secondary" onClick={() => setIndexRetry((n) => n + 1)}>Thử lại</Button>
        </p>
      )}

      {/* Dải tóm tắt tiến độ + 4 tab chính */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Chức năng Học viện ngữ pháp">
          {(
            [
              ["handbook", `Cẩm nang (${grammarList.length})`, BookOpen],
              ["comparisons", `Phân biệt (${comparisons.length})`, Scale],
              ["practice", "Luyện tập (16 dạng)", Layers],
              ["export", "Xuất PDF", Download]
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => {
                setActiveTab(id);
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set("tab", id);
                  return next;
                });
              }}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--brand-jade)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone="jade">Đã nắm: {progressStats.learned}/{grammarList.length}</Badge>
          <Badge tone="amber">Đã lưu: {progressStats.saved}</Badge>
          {progressStats.review > 0 && <Badge tone="seal">Cần ôn: {progressStats.review}</Badge>}
        </div>
      </div>

      {/* TAB 1: CẨM NANG */}
      {activeTab === "handbook" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={levelFilter === 0 ? "primary" : "secondary"}
              onClick={() => setLevelFilter(0)}
            >
              Tất cả ({grammarList.length})
            </Button>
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

            <select
              aria-label="Lọc theo nhóm chức năng"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">Mọi nhóm chức năng (13)</option>
              {GRAMMAR_FUNCTIONAL_GROUPS.map((grp) => (
                <option key={grp.id} value={grp.id}>
                  {grp.labelVi}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo trạng thái học"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">Mọi trạng thái</option>
              <option value="saved">Đã lưu</option>
              <option value="unseen">Chưa học</option>
              <option value="studying">Đang học</option>
              <option value="understood">Đã hiểu</option>
              <option value="practiced">Đã luyện</option>
              <option value="needs_review">Cần ôn lại</option>
            </select>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs">
              <input
                type="checkbox"
                checked={onlyVisual}
                onChange={(e) => setOnlyVisual(e.target.checked)}
              />
              <span>Có sơ đồ ({visualDiagrams.length})</span>
            </label>

            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm cấu trúc (总是, 已经, 把, bổ ngữ, pinyin...)"
              className="min-w-0 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm sm:w-auto sm:min-w-[210px] sm:flex-1 sm:max-w-xs"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="min-w-0 max-h-[680px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
              {filtered.length === 0 ? (
                <Card className="space-y-2 text-xs text-[var(--text-secondary)]">
                  <p>Không thấy cấu trúc khớp bộ lọc hiện tại.</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setLevelFilter(0);
                      setGroupFilter("all");
                      setStatusFilter("all");
                      setOnlyVisual(false);
                      setQuery("");
                    }}
                  >
                    Đặt lại bộ lọc
                  </Button>
                </Card>
              ) : (
                filtered.slice(0, 180).map((g) => {
                  const st = progressMap.get(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(g.id);
                        setSearchParams({ id: g.id, tab: "handbook" });
                      }}
                      className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                        currentSummary?.id === g.id
                          ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Badge tone="jade">HSK {g.hskLevel}</Badge>
                          {st?.saved && <Badge tone="amber">Đã lưu</Badge>}
                          {(st?.status === "understood" || st?.status === "practiced") && (
                            <Badge tone="jade">Đã nắm</Badge>
                          )}
                        </div>
                        <span className="truncate text-[10px] text-[var(--text-muted)]">
                          {g.functionalGroupLabelVi ?? g.category}
                        </span>
                      </div>
                      <p className="font-hanzi mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                        {g.hanziHeadword ?? g.pattern}
                        {g.pinyin ? <span className="ml-1.5 font-sans text-xs font-normal text-[var(--brand-jade)]">{g.pinyin}</span> : null}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-secondary)]">{g.simpleMeaningVi}</p>
                    </button>
                  );
                })
              )}
            </div>

            <div className="min-w-0 lg:col-span-8">
              {currentArticle ? (
                <GrammarArticleDetail
                  article={currentArticle}
                  diagram={diagramByGrammarId.get(currentArticle.id) ?? null}
                  linkedComparisons={linkedComparisons}
                  linkedExercises={exercisesByLevel.get(currentArticle.hskLevel)?.filter((e) => e.grammarId === currentArticle.id) ?? []}
                  linkedThinkScenes={linkedThinkScenes}
                  progress={progressMap.get(currentArticle.id) ?? null}
                  onProgressChange={(next) =>
                    setProgressMap((prev) => new Map(prev).set(next.grammarId, next))
                  }
                  onOpenGrammarId={handleOpenGrammarId}
                  onOpenComparison={handleOpenComparison}
                  onStartPracticeForPoint={(gid) => {
                    setPracticeFocusGid(gid);
                    setActiveTab("practice");
                    setSearchParams({ tab: "practice", id: gid });
                  }}
                  onOpenKnowledgeMap={(zh) => setKnowledgeSentence(zh)}
                />
              ) : (
                <Card className="space-y-2 text-sm text-[var(--text-secondary)]">
                  <Compass className="h-5 w-5 text-[var(--brand-jade)]" />
                  <p>Chọn một điểm ngữ pháp ở cột bên trái để đọc cẩm nang 10 phần.</p>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PHÂN BIỆT CẤU TRÚC DỄ NHẦM */}
      {activeTab === "comparisons" && (
        <GrammarComparisonView
          comparisons={comparisons}
          initialComparisonId={activeCmpId}
          defaultHskLevel={levelFilter || prefs.currentEstimatedLevel}
          onOpenGrammarId={handleOpenGrammarId}
        />
      )}

      {/* TAB 3: LUYỆN TẬP 16 DẠNG */}
      {activeTab === "practice" && (
        <GrammarPracticeView
          exercises={activePracticeExercises}
          grammarById={grammarById}
          activeHskLevel={practiceLevel}
          focusGrammarId={practiceFocusGid}
          onClearFocusGrammar={() => setPracticeFocusGid(undefined)}
          onOpenGrammarId={handleOpenGrammarId}
          onOpenKnowledgeMap={(zh) => setKnowledgeSentence(zh)}
        />
      )}

      {/* TAB 4: XUẤT CẨM NANG PDF */}
      {activeTab === "export" && (
        <GrammarExportView
          defaultHskLevel={practiceLevel}
          comparisons={comparisons}
          progressMap={progressMap}
        />
      )}

      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
      <PlaybookQuickDrawer
        open={playbookOpen}
        onClose={() => setPlaybookOpen(false)}
        examLock={false}
        initialFocus="sentence"
      />
    </div>
  );
};
