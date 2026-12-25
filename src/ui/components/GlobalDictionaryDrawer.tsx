import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Plus, Search, Volume2, X } from "lucide-react";
import { db } from "@db/hanpathDb";
import { scheduleLearnedWords } from "@domain/fsrs/learnedWords";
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
import { PinyinText } from "./Primitives";
import { speakOnce } from "./learn/speech";
import "./search-drawer.css";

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
  const panelRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus returns to whatever opened the panel (the search button, or the page under Ctrl+K).
  useEffect(() => {
    if (!dictOpen) return;
    openerRef.current = document.activeElement;
    inputRef.current?.focus();
    return () => {
      const el = openerRef.current;
      if (el instanceof HTMLElement && document.contains(el)) el.focus({ preventScroll: true });
    };
  }, [dictOpen]);

  const onPanelKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); setDictOpen(false); return; }
    if (e.key !== "Tab" || !panelRef.current) return;
    // Keep Tab inside the panel while it is open (it is a modal dialog).
    const items = panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])");
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  // The indexes load once per mounted drawer. The guard must not depend on the pool state the
  // load itself sets: an effect re-run would cancel the full word list (hsk-all.json) after it
  // was downloaded, and only the current level's words were ever searchable.
  const mounted = useRef(false);
  const loadStarted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!dictOpen || loadStarted.current) return;
    loadStarted.current = true;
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
      if (!mounted.current) return;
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
      return loadAllVocabCached().then((allData) => {
        if (!mounted.current) return;
        if (allData.length > 0) setVocabPool(allData);
        // Offline or a failed download: try again the next time the drawer opens.
        if (allData.length === 0 || core.length === 0) loadStarted.current = false;
      });
    }).catch(() => {
      loadStarted.current = false;
      if (mounted.current) setLoading(false);
    });
  }, [dictOpen, prefs.currentEstimatedLevel]);

  // One meaning card per word, as a lesson gives; a card the word already has keeps its history.
  const handleSaveVocabToFsrs = async (item: VocabEntry) => {
    await scheduleLearnedWords(db, [{ id: item.id, level: item.hskLevel }]);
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

  const close = () => setDictOpen(false);
  const go = (to: string) => { close(); navigate(to); };
  const filters = [
    ["all", "Tất cả"],
    ["vocab_chunk", "Từ và cụm"],
    ["playbook_grammar", "Khung câu, ngữ pháp"],
    ["story", "Truyện"],
    ["video", "Video"],
    ["knowledge", "Kiến thức"]
  ] as const;
  const isZh = (t: string) => /[\u3400-\u9fff]/.test(t);
  const openLabel = (kind: string) =>
    kind === "story" || kind === "serial" ? "Đọc truyện"
      : kind === "video" ? "Xem video"
      : kind === "grammar" ? "Mở điểm ngữ pháp"
      : kind === "lesson" ? "Mở bài"
      : "Mở";

  return (
    <div className="hp-find" role="dialog" aria-modal="true" aria-label="Tìm kiếm toàn cục và từ điển nhanh" onKeyDown={onPanelKey}>
      <div className="hp-find-scrim" onClick={close} aria-hidden="true" />
      <div className="hp-find-panel pb-safe" ref={panelRef}>
        <div className="hp-find-head">
          <h2>Tìm trong HanPath <kbd>Ctrl K</kbd></h2>
          <button type="button" onClick={close} className="hp-find-close" aria-label="Đóng bảng tra cứu">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="hp-find-controls">
          <label className="hp-find-search">
            <Search size={18} aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Từ khoá tìm kiếm"
              placeholder="Nhập chữ Hán, pinyin (ba3 / nihao), tiếng Việt có/không dấu, truyện, video..."
            />
          </label>
          <div className="hp-find-filters" role="group" aria-label="Loại kết quả">
            {filters.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={kindFilter === k} onClick={() => setKindFilter(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="hp-find-results">
          {loading && <p className="hp-find-note" role="status">Đang nạp chỉ mục tìm kiếm...</p>}
          {!loading && query.trim() !== "" && matches.length === 0 && (
            <p className="hp-find-note">
              Không thấy mục nào khớp "{query}". Thử từ khoá ngắn hơn: 了, ba3, so thich, truyen HSK 2.
            </p>
          )}
          {!loading && wordGrammarUsages.length > 0 && (
            <section className="hp-find-usage" aria-label="Cách dùng và ngữ pháp">
              <h3>Cách dùng và ngữ pháp</h3>
              {wordGrammarUsages.slice(0, 2).map((wu) => (
                <div key={`${wu.primaryGrammarId}-${wu.word}`} className="hp-find-usage-item">
                  <p className="hp-find-usage-word">
                    <span lang="zh-Hans" className="hp-find-zh">{wu.word}</span>
                    <PinyinText pinyin={wu.pinyin} />
                    <small>HSK {wu.hskLevel}</small>
                  </p>
                  <p className="hp-find-sub">{wu.quickSummaryVi}</p>
                  {wu.usages.slice(0, 2).map((u, idx) => (
                    <div key={`${wu.word}-u-${idx}`} className="hp-find-usage-ex">
                      <p><b>{u.usageTitleVi}</b> · <span className="hp-find-formula">{u.formulaText}</span></p>
                      <p><span lang="zh-Hans" className="hp-find-zh-line">{u.exampleZh}</span> <span className="hp-find-sub">{u.exampleVi}</span></p>
                    </div>
                  ))}
                  <p className="hp-find-actions">
                    <button type="button" className="hp-find-link" onClick={() => go(`/grammar?id=${wu.primaryGrammarId}`)}>Mở cẩm nang</button>
                    {wu.comparisonIds[0] && (
                      <button type="button" className="hp-find-link" onClick={() => go(`/grammar?tab=comparisons&cmp=${wu.comparisonIds[0]}`)}>Phân biệt</button>
                    )}
                  </p>
                </div>
              ))}
            </section>
          )}
          {matches.length > 0 && (
            <ul className="hp-find-list">
              {matches.map((item) => {
                const vocabObj = item.kind === "vocab" ? (hydratedById[item.id] ?? vocabById.get(item.id)) : undefined;
                const headword = vocabObj
                  ? prefs.scriptVariant === "traditional" ? vocabObj.traditional : vocabObj.simplified
                  : item.zh || item.title;
                const big = item.kind === "vocab" ? headword : item.title;
                const isSaved = Boolean(savedIds[item.id]);
                return (
                  <li key={`${item.kind}-${item.id}`}>
                    <p className="hp-find-kind">{SEARCH_KIND_LABELS_VI[item.kind]} · HSK {item.hsk}</p>
                    <div className="hp-find-row">
                      <div className="hp-find-text">
                        <p lang={isZh(big) ? "zh-Hans" : undefined} className={!isZh(big) ? "hp-find-title" : big.length > 6 ? "hp-find-zh is-long" : "hp-find-zh"}>{big}</p>
                        {item.kind !== "vocab" && item.zh && item.zh !== item.title && (
                          <p lang="zh-Hans" className="hp-find-zh-line">{item.zh}</p>
                        )}
                        {item.py && <PinyinText pinyin={vocabObj ? vocabObj.pinyinDisplay : item.py} className="hp-find-py" />}
                        <p className="hp-find-sub">{item.sub}</p>
                        {vocabObj?.hanViet && (
                          <p className="hp-find-hv">
                            Hán Việt <b>{vocabObj.hanViet}</b>
                            {vocabObj.hanVietWarning && <span className="hp-find-trap"> Dễ hiểu nhầm: {vocabObj.hanVietWarning}</span>}
                          </p>
                        )}
                        {vocabObj?.memoryTipVi && (
                          <p className="hp-find-tip"><b>Mẹo nhớ</b> <small>(liên tưởng)</small> {vocabObj.memoryTipVi}</p>
                        )}
                      </div>
                      {item.zh && (
                        <button type="button" className="hp-find-say" aria-label={`Nghe ${item.zh}`} onClick={() => speakOnce(item.zh ?? "", 0.85)}>
                          <Volume2 size={18} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <p className="hp-find-actions">
                      {vocabObj ? (
                        <>
                          <Link className="hp-find-link" to={`/word/${encodeURIComponent(vocabObj.id)}`} onClick={close}>
                            Mở trang từ <ArrowRight size={15} aria-hidden="true" />
                          </Link>
                          <button type="button" className="hp-find-save" aria-pressed={isSaved} disabled={isSaved} onClick={() => void handleSaveVocabToFsrs(vocabObj)}>
                            {isSaved ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
                            {isSaved ? "Đã lưu" : "Lưu ôn"}
                          </button>
                        </>
                      ) : (
                        <button type="button" className="hp-find-link" aria-label={`${openLabel(item.kind)}: ${item.title}`} onClick={() => go(item.to)}>
                          {openLabel(item.kind)} <ArrowRight size={15} aria-hidden="true" />
                        </button>
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="hp-find-foot">
            <Link to="/dictionary" onClick={close} className="hp-find-link">Mở Từ điển đầy đủ</Link>
          </p>
        </div>
      </div>
    </div>
  );
};
