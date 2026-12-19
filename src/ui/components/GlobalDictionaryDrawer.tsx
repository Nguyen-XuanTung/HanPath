import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ExternalLink, Plus, Search, X } from "lucide-react";
import { db } from "@db/hanpathDb";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { lookupWordGrammarUsages } from "@domain/grammar/grammarContextDetector";
import type { GrammarWordUsageEntry, VocabEntry } from "@domain/schemas";
import {
  SEARCH_KIND_LABELS_VI,
  searchHanPathItems,
  vocabToSearchItem,
  type SearchIndexItem
} from "@domain/search/globalSearchEngine";
import { loadGrammarWordUsageIndex } from "@infra/data/grammarLoader";
import { loadAllVocabCached, loadVocabForLevel } from "@infra/data/vocabLoader";
import { useAppState } from "@ui/context/AppStateContext";
import { AudioButton, Badge, PinyinText } from "./Primitives";

type SearchFilterTab = "all" | "vocab_chunk" | "playbook_grammar" | "story" | "video" | "knowledge";

export const GlobalDictionaryDrawer: React.FC = () => {
  const { dictOpen, setDictOpen, prefs } = useAppState();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<SearchFilterTab>("all");
  const [vocabPool, setVocabPool] = useState<VocabEntry[]>([]);
  const [hydratedById, setHydratedById] = useState<Record<string, VocabEntry>>({});
  const [coreIndex, setCoreIndex] = useState<SearchIndexItem[]>([]);
  const [mediaIndex, setMediaIndex] = useState<SearchIndexItem[]>([]);
  const [wordUsageIndex, setWordUsageIndex] = useState<GrammarWordUsageEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!dictOpen || (vocabPool.length > 0 && coreIndex.length > 0)) return;
    let active = true;
    setLoading(true);
    void Promise.all([
      loadVocabForLevel(prefs.currentEstimatedLevel),
      fetch("/data/search/index-core.json")
        .then((r) => (r.ok ? (r.json() as Promise<SearchIndexItem[]>) : []))
        .catch(() => [] as SearchIndexItem[]),
      fetch("/data/search/index-media.json")
        .then((r) => (r.ok ? (r.json() as Promise<SearchIndexItem[]>) : []))
        .catch(() => [] as SearchIndexItem[]),
      loadGrammarWordUsageIndex().catch(() => [] as GrammarWordUsageEntry[])
    ]).then(([levelVocab, core, media, wordUsages]) => {
      if (!active) return;
      if (levelVocab.length > 0) {
        setVocabPool(levelVocab);
        setHydratedById((prev) => ({
          ...prev,
          ...Object.fromEntries(levelVocab.map((v) => [v.id, v]))
        }));
      }
      setCoreIndex(core);
      setMediaIndex(media);
      setWordUsageIndex(wordUsages);
      setLoading(false);
      void loadAllVocabCached().then((allData) => {
        if (active && allData.length > 0) setVocabPool(allData);
      });
    });
    return () => {
      active = false;
    };
  }, [dictOpen, prefs.currentEstimatedLevel, vocabPool.length, coreIndex.length]);

  const handleSaveVocabToFsrs = async (item: VocabEntry) => {
    const nowIso = new Date().toISOString();
    const cards = seedEntityDimensions({
      entityType: "vocab",
      entityId: item.id,
      hskLevel: item.hskLevel,
      includeListening: prefs.includeListening,
      includeWriting: item.hskLevel >= 2,
      nowIso
    });
    for (const c of cards) {
      const existing = await db.fsrsCards.get(c.key);
      if (!existing) await db.fsrsCards.put(c);
    }
    setSavedIds((prev) => ({ ...prev, [item.id]: true }));
  };

  const vocabById = useMemo(() => new Map(vocabPool.map((v) => [v.id, v])), [vocabPool]);

  const combinedItems = useMemo(() => {
    const vocabItems = vocabPool.map(vocabToSearchItem);
    return [...vocabItems, ...coreIndex, ...mediaIndex];
  }, [vocabPool, coreIndex, mediaIndex]);

  const matches = useMemo(
    () =>
      searchHanPathItems({
        query,
        items: combinedItems,
        kindFilter,
        userHskLevel: prefs.currentEstimatedLevel,
        limit: 24
      }),
    [query, combinedItems, kindFilter, prefs.currentEstimatedLevel]
  );

  // Each level is loaded at most once. Some search items of kind "vocab" (confusable families,
  // ids "cf-*") never appear in a level file, so asking again would loop forever.
  const requestedLevels = useRef(new Set<number>());
  useEffect(() => {
    if (!dictOpen || matches.length === 0) return;
    const neededLevels = new Set<1 | 2 | 3 | 4 | 5 | 6>();
    for (const m of matches) {
      if (m.kind === "vocab" && !hydratedById[m.id]?.compoundAnalysis && m.hsk >= 1 && m.hsk <= 6 && !requestedLevels.current.has(m.hsk)) {
        neededLevels.add(m.hsk as 1 | 2 | 3 | 4 | 5 | 6);
      }
    }
    if (neededLevels.size === 0) return;
    neededLevels.forEach((lv) => requestedLevels.current.add(lv));
    let active = true;
    void Promise.all(Array.from(neededLevels).map((lv) => loadVocabForLevel(lv))).then((shards) => {
      if (!active) { neededLevels.forEach((lv) => requestedLevels.current.delete(lv)); return; }
      const merged: Record<string, VocabEntry> = {};
      for (const list of shards) {
        for (const v of list) merged[v.id] = v;
      }
      if (Object.keys(merged).length > 0) {
        setHydratedById((prev) => ({ ...prev, ...merged }));
      }
    });
    return () => {
      active = false;
    };
  }, [dictOpen, matches, hydratedById]);

  const wordGrammarUsages = useMemo(() => {
    const q = query.trim();
    if (!q || wordUsageIndex.length === 0) return [];
    const direct = lookupWordGrammarUsages(q, wordUsageIndex);
    if (direct.length > 0) return direct;
    const topZh = matches[0]?.zh;
    return topZh ? lookupWordGrammarUsages(topZh, wordUsageIndex) : [];
  }, [query, matches, wordUsageIndex]);

  if (!dictOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm toàn cục và từ điển nhanh"
    >
      <div className="fixed inset-0" onClick={() => setDictOpen(false)} aria-hidden="true" />
      <div className="pb-safe relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-[var(--brand-jade)]" />
            <h2 className="text-sm font-semibold">Tìm kiếm & Từ điển (Ctrl+K)</h2>
          </div>
          <button
            type="button"
            onClick={() => setDictOpen(false)}
            className="min-h-[36px] cursor-pointer rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            aria-label="Đóng bảng tra cứu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-[var(--border-subtle)] p-3.5 sm:p-4">
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập chữ Hán, pinyin (ba3 / nihao), tiếng Việt có/không dấu, truyện, video..."
            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ["all", "Tất cả"],
                ["vocab_chunk", "Từ & Cụm"],
                ["playbook_grammar", "Khung & Ngữ pháp"],
                ["story", "Truyện"],
                ["video", "Video"],
                ["knowledge", "Kiến thức"]
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`min-h-[32px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                  kindFilter === k
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>
              {combinedItems.length > 0
                ? `${combinedItems.length} mục từ, khung, truyện & video sẵn sàng`
                : "Đang nạp chỉ mục..."}
            </span>
            <Link
              to="/dictionary"
              onClick={() => setDictOpen(false)}
              className="inline-flex items-center gap-1 font-medium text-[var(--brand-jade)] hover:underline"
            >
              Mở Từ điển đầy đủ
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3.5 sm:p-4">
          {loading && <p className="text-sm text-[var(--text-secondary)]">Đang nạp chỉ mục tìm kiếm...</p>}
          {!loading && matches.length === 0 && (
            <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)]">
              Chưa thấy mục khớp từ khóa "{query}". Hãy thử đổi từ khóa ngắn hơn (ví dụ: 了, ba3, so thich, truyen HSK 2).
            </p>
          )}
          {!loading && wordGrammarUsages.length > 0 && (
            <div className="space-y-2 rounded-lg border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--brand-jade)]">Cách dùng và ngữ pháp</p>
                <Badge tone="jade">{wordGrammarUsages.length} mục liên quan</Badge>
              </div>
              {wordGrammarUsages.slice(0, 2).map((wu) => (
                <div key={`${wu.primaryGrammarId}-${wu.word}`} className="space-y-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-hanzi text-base font-bold text-[var(--text-primary)]">{wu.word}</span>
                      <PinyinText pinyin={wu.pinyin} className="text-xs font-semibold" />
                      <Badge tone="neutral">HSK {wu.hskLevel}</Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {wu.comparisonIds[0] && (
                        <button
                          type="button"
                          onClick={() => {
                            setDictOpen(false);
                            navigate(`/grammar?tab=comparisons&cmp=${wu.comparisonIds[0]}`);
                          }}
                          className="cursor-pointer rounded border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-medium hover:border-[var(--brand-jade)]"
                        >
                          Phân biệt
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDictOpen(false);
                          navigate(`/grammar?id=${wu.primaryGrammarId}`);
                        }}
                        className="cursor-pointer rounded bg-[var(--brand-jade)] px-2 py-0.5 text-[11px] font-semibold text-white"
                      >
                        Mở cẩm nang
                      </button>
                    </div>
                  </div>
                  <p className="text-[var(--text-secondary)]">{wu.quickSummaryVi}</p>
                  {wu.usages.slice(0, 2).map((u, idx) => (
                    <div key={`${wu.word}-u-${idx}`} className="rounded bg-[var(--bg-canvas)] px-2 py-1">
                      <p className="font-medium text-[var(--text-primary)]">
                        {u.usageTitleVi} · <span className="font-mono-code text-[11px] text-[var(--brand-jade)]">{u.formulaText}</span>
                      </p>
                      <p className="font-hanzi text-xs">{u.exampleZh} <span className="text-[var(--text-muted)]">({u.exampleVi})</span></p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
          {matches.map((item) => {
            const vocabObj = item.kind === "vocab" ? (hydratedById[item.id] ?? vocabById.get(item.id)) : undefined;
            const headword = vocabObj
              ? prefs.scriptVariant === "traditional"
                ? vocabObj.traditional
                : vocabObj.simplified
              : item.zh || item.title;
            const isSaved = Boolean(savedIds[item.id]);

            return (
              <div
                key={`${item.kind}-${item.id}`}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={item.kind === "vocab" || item.kind === "chunk" ? "jade" : "amber"}>
                        {SEARCH_KIND_LABELS_VI[item.kind]}
                      </Badge>
                      <Badge tone="neutral">HSK {item.hsk}</Badge>
                    </div>
                    <p className="font-hanzi mt-1 text-lg font-medium text-[var(--text-primary)]">
                      {item.kind === "vocab" ? headword : item.title}
                    </p>
                    {item.kind !== "vocab" && item.zh && item.zh !== item.title && (
                      <p className="font-hanzi text-sm font-medium text-[var(--brand-jade)]">{item.zh}</p>
                    )}
                    {item.py && (
                      <PinyinText pinyin={vocabObj ? vocabObj.pinyinDisplay : item.py} className="mt-0.5 block text-xs font-semibold" />
                    )}
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.sub}</p>
                    {vocabObj?.compoundAnalysis?.summaryVi && (
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        Ghép từ: {vocabObj.compoundAnalysis.summaryVi}
                      </p>
                    )}
                    {vocabObj?.memoryTipVi && (
                      <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                        Mẹo nhớ: {vocabObj.memoryTipVi}
                      </p>
                    )}
                    {vocabObj?.hanViet && (
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Hán Việt: {vocabObj.hanViet}
                        {vocabObj.hanVietWarning ? ` (Lưu ý: ${vocabObj.hanVietWarning})` : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    {item.zh && <AudioButton textZh={item.zh} label="Nghe" />}
                    {vocabObj ? (
                      <button
                        type="button"
                        onClick={() => void handleSaveVocabToFsrs(vocabObj)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-medium text-[var(--brand-jade)] hover:border-[var(--brand-jade)]"
                      >
                        {isSaved ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                        {isSaved ? "Đã lưu" : "Lưu ôn"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDictOpen(false);
                          navigate(item.to);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50 px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-jade)]"
                      >
                        Mở ngay <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
