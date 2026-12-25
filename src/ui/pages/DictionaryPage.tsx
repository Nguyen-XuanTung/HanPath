import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Bookmark, Plus, Search, Trash2, Volume2 } from "lucide-react";
import { db, type CustomDictionaryRecord } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { lookupWordGrammarUsages } from "@domain/grammar/grammarContextDetector";
import { normalizePinyinQuery, numberedSyllableToMarked } from "@domain/pinyin/pinyinEngine";
import { ChineseSegmenter, isCjk } from "@domain/segmentation/segmenter";
import { loadGrammarWordUsageIndex } from "@infra/data/grammarLoader";
import { loadVocabById } from "@infra/data/vocabLoader";
import { PinyinText } from "@ui/components/Primitives";
import { speakOnce } from "@ui/components/learn/speech";
import "@ui/components/learn/learn.css";
import "./pages.css";
import type { GrammarWordUsageEntry, HanziEntry, HskLevel, VocabEntry } from "@domain/schemas";

interface ExtendedDictRow {
  s: string;
  t: string;
  p: string;
  pp: string;
  m: string;
  hv: string;
}

type SearchMode = "word" | "sentence" | "radical" | "custom";

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
}

export const DictionaryPage: React.FC = () => {
  const { prefs } = useAppState();
  const [params] = useSearchParams();
  const requestedId = params.get("word")?.trim() || "";
  const requestedText = params.get("q")?.trim() || "";
  const [mode, setMode] = useState<SearchMode>("word");
  const [query, setQuery] = useState(requestedText);
  const [hskFilter, setHskFilter] = useState<string>("all");
  const [vocab, setVocab] = useState<VocabEntry[]>([]);
  const [hanzi, setHanzi] = useState<HanziEntry[]>([]);
  const [extDict, setExtDict] = useState<ExtendedDictRow[]>([]);
  const [wordUsageIndex, setWordUsageIndex] = useState<GrammarWordUsageEntry[]>([]);
  const [customWords, setCustomWords] = useState<CustomDictionaryRecord[]>([]);
  const [selectedWord, setSelectedWord] = useState<VocabEntry | null>(null);
  const [sentenceInput, setSentenceInput] = useState("我每天早上坐公共汽车去学校学习汉语。");
  const [newWord, setNewWord] = useState({
    simplified: "",
    traditional: "",
    pinyin: "",
    viMeaning: "",
    notes: ""
  });
  const [statusMsg, setStatusMsg] = useState("");

  // "loading" until the HSK list arrives; "failed" says so and offers a retry instead of an empty list.
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [loadTick, setLoadTick] = useState(0);
  const [extFailed, setExtFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void db.customDictionary.toArray().then((cust) => { if (active) setCustomWords(cust); }).catch(() => undefined);
    void Promise.all([
      getJson<VocabEntry[]>("/data/vocab/hsk-all.json"),
      getJson<ExtendedDictRow[]>("/data/dict/cedict-vi-extended.json").catch(() => null),
      loadGrammarWordUsageIndex().catch(() => [] as GrammarWordUsageEntry[])
    ]).then(([v, ext, wu]) => {
      if (!active) return;
      setVocab(v);
      setExtDict(ext ?? []);
      setExtFailed(ext === null);
      setWordUsageIndex(wu);
      setLoadState("ready");
    }).catch(() => { if (active) setLoadState("failed"); });
    return () => {
      active = false;
    };
  }, [loadTick]);

  // Characters (hanzi/hsk-all.json, about 6 MB) are only for the radical view: loaded when it is opened.
  const [hanziState, setHanziState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  useEffect(() => {
    if (mode !== "radical" || hanziState !== "idle") return;
    setHanziState("loading");
    void getJson<HanziEntry[]>("/data/hanzi/hsk-all.json")
      .then((h) => { setHanzi(h); setHanziState("ready"); })
      .catch(() => setHanziState("failed"));
  }, [mode, hanziState]);
  const retryLoad = () => { setLoadState("loading"); setLoadTick((n) => n + 1); };

  useEffect(() => {
    if (!vocab.length) return;
    const match = (requestedId ? vocab.find(v => v.id === requestedId) : undefined)
      ?? (requestedText ? vocab.find(v => v.simplified === requestedText || v.traditional === requestedText) : undefined);
    setMode("word");
    setQuery(requestedText || match?.simplified || "");
    setSelectedWord(match ?? (!requestedId && !requestedText ? vocab[0] : null) ?? null);
  }, [requestedId, requestedText, vocab]);

  // The slim index entry is replaced by the full entry once, when a word is selected.
  const selectedId = selectedWord?.id;
  const selectedLevel = selectedWord?.hskLevel;
  const selectedIsFull = Boolean(selectedWord?.compoundAnalysis);
  useEffect(() => {
    if (!selectedId || !selectedLevel || selectedIsFull) return;
    let active = true;
    void loadVocabById(selectedId, selectedLevel).then((rich) => {
      if (active && rich) {
        setSelectedWord((cur) => (cur?.id === rich.id ? rich : cur));
      }
    });
    return () => {
      active = false;
    };
  }, [selectedId, selectedLevel, selectedIsFull]);

  const vocabBySimp = useMemo(() => {
    const map = new Map<string, VocabEntry[]>();
    for (const v of vocab) {
      const arr = map.get(v.simplified) ?? [];
      arr.push(v);
      map.set(v.simplified, arr);
    }
    return map;
  }, [vocab]);

  const extBySimp = useMemo(() => {
    const map = new Map<string, ExtendedDictRow>();
    for (const r of extDict) {
      if (!map.has(r.s)) map.set(r.s, r);
    }
    return map;
  }, [extDict]);

  const selectedGrammarUsages = useMemo(() => {
    if (!selectedWord || wordUsageIndex.length === 0) return [];
    return lookupWordGrammarUsages(selectedWord.simplified, wordUsageIndex);
  }, [selectedWord, wordUsageIndex]);

  const segmenter = useMemo(() => {
    const allWords: string[] = [];
    for (const v of vocab) allWords.push(v.simplified);
    for (const r of extDict) allWords.push(r.s);
    for (const c of customWords) allWords.push(c.simplified);
    return new ChineseSegmenter(allWords);
  }, [vocab, extDict, customWords]);

  const wordResults = useMemo(() => {
    const raw = query.trim();
    const low = raw.toLowerCase();
    const normPy = normalizePinyinQuery(raw);
    const numNorm = low.replace(/\s+/g, "");

    const filteredHsk = vocab.filter((v) => {
      if (hskFilter !== "all" && String(v.hskLevel) !== hskFilter) return false;
      if (!raw) return true;
      return (
        v.simplified.includes(raw) ||
        v.traditional.includes(raw) ||
        v.pinyinDisplay.toLowerCase().includes(low) ||
        v.pinyinNumbered.replace(/\s+/g, "").toLowerCase().includes(numNorm) ||
        (normPy.length > 0 && v.pinyinPlain.replace(/\s+/g, "").toLowerCase().includes(normPy)) ||
        v.viMeaning.toLowerCase().includes(low) ||
        (v.hanViet ? v.hanViet.toLowerCase().includes(low) : false)
      );
    });

    const filteredExt =
      hskFilter === "all" && raw.length > 0
        ? extDict
            .filter(
              (r) =>
                r.s.includes(raw) ||
                r.t.includes(raw) ||
                r.p.replace(/\s+/g, "").toLowerCase().includes(numNorm) ||
                (normPy.length > 0 && r.pp.includes(normPy)) ||
                r.m.toLowerCase().includes(low) ||
                r.hv.toLowerCase().includes(low)
            )
            .slice(0, 25)
        : [];

    return { hsk: filteredHsk.slice(0, 40), ext: filteredExt };
  }, [query, hskFilter, vocab, extDict]);

  const radicalGroups = useMemo(() => {
    const q = query.trim();
    const chars = hanzi.filter((h) => {
      if (hskFilter !== "all" && String(h.recognitionLevel) !== hskFilter) return false;
      if (!q) return true;
      return (
        h.radical === q ||
        h.radicalMeaningVi.toLowerCase().includes(q.toLowerCase()) ||
        h.char === q ||
        (h.hanViet ? h.hanViet.toLowerCase().includes(q.toLowerCase()) : false)
      );
    });
    return chars.slice(0, 48);
  }, [hanzi, query, hskFilter]);

  const sentenceTokens = useMemo(() => {
    if (!sentenceInput.trim()) return [];
    const tokens = segmenter.segmentSentence(sentenceInput.trim());
    return tokens.map((tok, idx) => {
      const hskMatches = vocabBySimp.get(tok);
      const extMatch = extBySimp.get(tok);
      const custMatch = customWords.find((c) => c.simplified === tok);
      return {
        key: `${idx}-${tok}`,
        token: tok,
        isHanzi: Array.from(tok).some((c) => isCjk(c)),
        hsk: hskMatches?.[0] ?? null,
        ext: extMatch ?? null,
        custom: custMatch ?? null
      };
    });
  }, [sentenceInput, segmenter, vocabBySimp, extBySimp, customWords]);

  const handleBookmarkVocab = async (entry: VocabEntry) => {
    await db.bookmarks.put({
      id: `bm-vocab-${entry.id}`,
      entityType: "vocab",
      entityId: entry.id,
      label: `${entry.simplified} (${entry.pinyinDisplay})`,
      collection: `HSK ${entry.hskLevel}`,
      createdAt: new Date().toISOString()
    });
    setStatusMsg(`Đã lưu "${entry.simplified}" vào mục Đánh dấu.`);
  };

  const handleAddCustomWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.simplified.trim() || !newWord.viMeaning.trim()) return;
    const record: CustomDictionaryRecord = {
      id: `cust-${Date.now()}`,
      simplified: newWord.simplified.trim(),
      traditional: newWord.traditional.trim() || newWord.simplified.trim(),
      pinyin: newWord.pinyin.trim() || "chưa rõ",
      viMeaning: newWord.viMeaning.trim(),
      notes: newWord.notes.trim(),
      createdAt: new Date().toISOString()
    };
    await db.customDictionary.put(record);
    setCustomWords((prev) => [record, ...prev]);
    setNewWord({ simplified: "", traditional: "", pinyin: "", viMeaning: "", notes: "" });
    setStatusMsg(`Đã lưu từ cá nhân "${record.simplified}".`);
  };

  const handleDeleteCustom = async (id: string) => {
    await db.customDictionary.delete(id);
    setCustomWords((prev) => prev.filter((c) => c.id !== id));
  };

  const formatExtPinyin = (pyNum: string): string =>
    pyNum
      .split(/\s+/)
      .map((s) => numberedSyllableToMarked(s))
      .join(" ");

  const statusVi: Record<string, string> = { source_verified: "đã đối chiếu nguồn", automated_checked: "kiểm tra tự động", human_review_needed: "cần người duyệt", human_reviewed: "đã có người duyệt" };
  const script = (simp: string, trad: string) => (prefs.scriptVariant === "traditional" ? trad || simp : simp);
  const selectWord = (item: VocabEntry) => {
    setSelectedWord(item);
    // On a phone the entry is under the list: bring it into view.
    if (window.matchMedia?.("(max-width: 63.99rem)").matches) {
      requestAnimationFrame(() => document.getElementById("dict-entry")?.scrollIntoView({ block: "start" }));
    }
  };
  const q = query.trim();
  // A word opened by link or typed in full shows before the list on a phone.
  const entryFirst = Boolean(selectedWord && (!q || q === selectedWord.simplified || q === selectedWord.traditional));
  const modes: Array<[SearchMode, string]> = [["word", "Tra từ"], ["sentence", "Tách câu"], ["radical", "Bộ thủ"], ["custom", `Từ của tôi (${customWords.length})`]];

  return (
    <div className="hp-page hp-dict">
      <header className="hp-page-head">
        <div>
          <h1>Từ điển</h1>
          <p className="hp-page-meta">Tra bằng chữ Hán, pinyin (có dấu, không dấu hoặc số thanh), nghĩa Việt hay âm Hán Việt.</p>
        </div>
      </header>
      <div className="hp-toggles hp-dict-modes" role="group" aria-label="Cách tra">
        {modes.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>

      {statusMsg && <p role="status" className="hp-status">{statusMsg}</p>}

      {(mode === "word" || mode === "radical") && (
        <div className="hp-dict-search">
          <label className="hp-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              className="hp-input"
              aria-label={mode === "word" ? "Từ cần tra" : "Bộ thủ hoặc nghĩa của bộ"}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === "word" ? "Ví dụ: 把, ba3, xuexi, cà phê, tiện nghi" : "Bộ thủ (氵, 讠, 心) hoặc nghĩa của bộ (nước, lời nói)"}
            />
          </label>
          <select aria-label="Lọc theo cấp HSK" value={hskFilter} onChange={(e) => setHskFilter(e.target.value)} className="hp-input">
            <option value="all">Mọi cấp</option>
            {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
              <option key={lv} value={String(lv)}>HSK {lv}</option>
            ))}
          </select>
        </div>
      )}

      {mode === "word" && (
        <div className={"hp-dict-grid" + (entryFirst ? " is-entry-first" : "")}>
          <div className="hp-dict-results">
            {loadState === "failed" ? (
              <div className="hp-empty" role="alert">
                <b>Không tải được dữ liệu từ điển.</b>
                Kiểm tra kết nối mạng rồi thử lại. Từ của tôi vẫn tra được ở thẻ bên cạnh.
                <p className="hp-row"><button type="button" className="hp-btn" onClick={retryLoad}>Thử lại</button></p>
              </div>
            ) : <p className="hp-meta mb-1.5" role="status">
              {loadState === "loading" ? "Đang mở từ điển…"
                : wordResults.hsk.length === 0 ? (q ? `Không có từ HSK nào khớp "${q}".` : "Không có từ nào ở cấp này.")
                : q ? `${wordResults.hsk.length === 40 ? "40 từ HSK đầu tiên" : `${wordResults.hsk.length} từ HSK`} khớp "${q}"`
                : `${wordResults.hsk.length} từ đầu tiên trong ${vocab.length.toLocaleString("vi-VN")} từ HSK 3.0`}
            </p>}
            {wordResults.hsk.length > 0 && <ul className="hp-rows">
              {wordResults.hsk.map((item) => (
                <li key={item.id}>
                  <button type="button" className="hp-dict-hit" aria-pressed={selectedWord?.id === item.id} onClick={() => selectWord(item)}>
                    <span lang="zh-Hans" className="hp-dict-zh">{script(item.simplified, item.traditional)}</span>
                    <span className="hp-dict-hit-text">
                      <PinyinText pinyin={item.pinyinDisplay} className="text-[.95rem]" />
                      {item.homographIndex && <span className="hp-meta"> (đồng hình {item.homographIndex})</span>}
                      <span className="hp-dict-vi">{item.viMeaning}</span>
                    </span>
                    <span className="hp-meta whitespace-nowrap">HSK {item.hskLevel}</span>
                  </button>
                </li>
              ))}
            </ul>}

            {extFailed && q && (
              <p className="hp-meta">
                Phần từ ngoài HSK (CVDICT) chưa tải được.{" "}
                <button type="button" className="hp-textbtn" onClick={retryLoad}>Thử lại</button>
              </p>
            )}

            {wordResults.ext.length > 0 && (
              <section className="hp-section" aria-labelledby="dict-ext">
                <h2 className="hp-section-title" id="dict-ext">Ngoài danh sách HSK <small>CVDICT, CC BY-SA 4.0</small></h2>
                <ul className="hp-rows">
                  {wordResults.ext.map((row, idx) => (
                    <li key={`${row.s}-${idx}`} className="hp-dict-hit is-static">
                      <span lang="zh-Hans" className="hp-dict-zh">{script(row.s, row.t)}</span>
                      <span className="hp-dict-hit-text">
                        <PinyinText pinyin={formatExtPinyin(row.p)} className="text-[.95rem]" />
                        <span className="hp-dict-vi">{row.m}</span>
                        {row.hv && <span className="hp-meta"><span className="hp-gold font-semibold">Hán Việt</span> {row.hv}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <div className="hp-dict-detail">
            {selectedWord ? (
              <article className="hp-sheet hp-dict-entry" aria-labelledby="dict-entry-title" id="dict-entry" tabIndex={-1}>
                <div className="hp-dict-entry-head">
                  <div className="min-w-0">
                    <h2 id="dict-entry-title" lang="zh-Hans" className="hp-dict-entry-zh">
                      {script(selectedWord.simplified, selectedWord.traditional)}
                      {selectedWord.traditional !== selectedWord.simplified && (
                        <span className="hp-dict-trad">{prefs.scriptVariant === "traditional" ? selectedWord.simplified : selectedWord.traditional}</span>
                      )}
                    </h2>
                    <p className="hp-dict-entry-py">
                      <PinyinText pinyin={selectedWord.pinyinDisplay} />
                      <span className="font-mono-code hp-meta">{selectedWord.pinyinNumbered}</span>
                    </p>
                    <p className="hp-meta">HSK {selectedWord.hskLevel} · {selectedWord.posVi}{selectedWord.legacyHsk2Level ? ` · HSK cũ cấp ${selectedWord.legacyHsk2Level}` : ""}</p>
                  </div>
                  <div className="hp-dict-entry-actions">
                    <button type="button" className="hp-say" aria-label={"Nghe " + selectedWord.simplified} onClick={() => speakOnce(selectedWord.simplified, 0.75)}>
                      <Volume2 size={20} aria-hidden="true" />
                    </button>
                    <button type="button" className="hp-btn-ghost" onClick={() => void handleBookmarkVocab(selectedWord)}>
                      <Bookmark size={16} aria-hidden="true" /> Lưu
                    </button>
                  </div>
                </div>

                <ol className="hp-dict-senses">
                  {selectedWord.senses.map((s) => (
                    <li key={s.senseId}><b>{s.viMeaning}</b>{s.usageContext && <span>{s.usageContext}</span>}</li>
                  ))}
                </ol>

                {selectedWord.hanViet && (
                  <div>
                    <p className="hp-word-hv">Hán Việt <b>{selectedWord.hanViet}</b></p>
                    {selectedWord.hanVietWarning
                      ? <p className="hp-trap"><b>Dễ hiểu nhầm: </b>{selectedWord.hanVietWarning}</p>
                      : <p className="hp-meta">Âm Hán Việt giúp liên hệ gốc từ; nghĩa trong câu hiện đại vẫn theo phần nghĩa ở trên.</p>}
                  </div>
                )}

                {selectedWord.compoundAnalysis && (
                  <div className="hp-dict-block">
                    <h3>Cấu tạo</h3>
                    <p>{selectedWord.compoundAnalysis.summaryVi}</p>
                    {selectedWord.memoryTipVi && (
                      <div className="hp-mnemonic mt-2">
                        <p className="hp-mnemonic-label">Mẹo nhớ <span>liên tưởng, không phải nguồn gốc chữ</span></p>
                        <p>{selectedWord.memoryTipVi}</p>
                      </div>
                    )}
                  </div>
                )}

                {selectedGrammarUsages.length > 0 && (
                  <div className="hp-dict-block">
                    <h3>Trong ngữ pháp</h3>
                    {selectedGrammarUsages.slice(0, 2).map((wu) => (
                      <div key={wu.primaryGrammarId} className="hp-dict-usage">
                        <p className="hp-meta">{wu.quickSummaryVi}</p>
                        {wu.usages.slice(0, 3).map((u, idx) => (
                          <div key={`${wu.word}-d-${idx}`} className="hp-dict-usage-item">
                            <p className="font-semibold">{u.usageTitleVi} <span className="hp-meta font-normal">HSK {u.hskLevel}</span></p>
                            <p className="font-mono-code hp-seal text-[.85rem]">{u.formulaText}</p>
                            <p lang="zh-Hans" className="hp-zh text-[1.15rem]">{u.exampleZh}</p>
                            <p className="hp-meta">{u.examplePinyin}</p>
                            <p className="text-[.92rem]">{u.exampleVi}</p>
                          </div>
                        ))}
                        <p className="flex flex-wrap gap-x-4">
                          <Link to={`/grammar?id=${wu.primaryGrammarId}`} className="hp-link">Mở trong sổ tay ngữ pháp</Link>
                          {wu.comparisonIds[0] && <Link to={`/grammar?tab=comparisons&cmp=${wu.comparisonIds[0]}`} className="hp-link">So sánh cấu trúc gần nghĩa</Link>}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="hp-dict-next">
                  <Link className="hp-btn" to={"/word/" + encodeURIComponent(selectedWord.id)}>Mở trang từ <ArrowRight size={16} aria-hidden="true" /></Link>
                  <Link to={"/knowledge-map?word=" + encodeURIComponent(selectedWord.id)} className="hp-link">Bản đồ tri thức</Link>
                  {selectedWord.lessonId && <Link to={`/lessons/${selectedWord.lessonId}`} className="hp-link">Bài học có từ này</Link>}
                </div>
                <p className="hp-meta">
                  Chữ: <span lang="zh-Hans" className="hp-zh text-base text-[var(--text-primary)]">{selectedWord.componentChars.join(" · ")}</span>
                </p>
                <p className="hp-dict-source">
                  Nguồn: {selectedWord.provenance.sourceId}, {statusVi[selectedWord.provenance.verificationStatus] ?? selectedWord.provenance.verificationStatus}. {selectedWord.provenance.notes}
                </p>
              </article>
            ) : (
              loadState === "ready" && <p className="hp-empty">Chọn một từ trong danh sách để xem nghĩa, cấu tạo và cách dùng.</p>
            )}
          </div>
        </div>
      )}

      {mode === "sentence" && (
        <div className="space-y-4">
          <div className="hp-sheet-quiet hp-form">
            <label className="hp-field" htmlFor="sentence-analyzer-input">
              <span>Câu hoặc đoạn văn tiếng Trung</span>
              <textarea id="sentence-analyzer-input" rows={3} value={sentenceInput} onChange={(e) => setSentenceInput(e.target.value)} className="hp-input is-zh" />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="hp-meta">Tách theo từ điển HSK 3.0 và CVDICT, không tách lẻ từng chữ.</span>
              <button type="button" className="hp-btn-ghost" onClick={() => speakOnce(sentenceInput, 0.8)}><Volume2 size={16} aria-hidden="true" /> Đọc cả câu</button>
            </div>
          </div>

          {loadState === "failed" && (
            <div className="hp-empty" role="alert">
              <b>Chưa tải được từ điển nên chưa tách được câu.</b>
              <p className="hp-row"><button type="button" className="hp-btn" onClick={retryLoad}>Thử lại</button></p>
            </div>
          )}
          <ul className="hp-dict-tokens">
            {sentenceTokens.filter((t) => t.isHanzi).map((t) => (
              <li key={t.key}>
                {t.hsk
                  ? <Link lang="zh-Hans" className="hp-dict-token-zh" to={"/word/" + encodeURIComponent(t.hsk.id)}>{t.token}</Link>
                  : <span lang="zh-Hans" className="hp-dict-token-zh">{t.token}</span>}
                {t.hsk && <><PinyinText pinyin={t.hsk.pinyinDisplay} className="block text-[.92rem]" /><p>{t.hsk.viMeaning}</p><small className="hp-meta">HSK {t.hsk.hskLevel}</small></>}
                {!t.hsk && t.custom && <><p className="hp-meta">{t.custom.pinyin}</p><p>{t.custom.viMeaning}</p><small className="hp-meta">Từ của tôi</small></>}
                {!t.hsk && !t.custom && t.ext && <><PinyinText pinyin={formatExtPinyin(t.ext.p)} className="block text-[.92rem]" /><p>{t.ext.m}</p><small className="hp-meta">Ngoài HSK</small></>}
                {!t.hsk && !t.custom && !t.ext && <p className="hp-meta">Chưa có trong từ điển trên máy.</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {mode === "radical" && hanziState === "failed" && (
        <div className="hp-empty" role="alert">
          <b>Không tải được dữ liệu chữ Hán.</b>
          Kiểm tra kết nối mạng rồi thử lại.
          <p className="hp-row"><button type="button" className="hp-btn" onClick={() => setHanziState("idle")}>Thử lại</button></p>
        </div>
      )}
      {mode === "radical" && hanziState === "loading" && <p className="hp-meta" role="status">Đang mở danh sách chữ…</p>}
      {mode === "radical" && hanziState === "ready" && (
        <ul className="hp-dict-chars">
          {radicalGroups.map((h) => (
            <li key={h.char}>
              <span lang="zh-Hans" className="hp-dict-char">{prefs.scriptVariant === "traditional" ? h.traditional || h.char : h.char}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{h.pinyin.join(", ")} <span className="hp-meta font-normal">· {h.strokeCount} nét · HSK {h.recognitionLevel}{h.writingLevel ? `, viết HSK ${h.writingLevel}` : ""}</span></span>
                <span className="block">{h.viMeaning}</span>
                <span className="hp-meta block">Bộ <span lang="zh-Hans" className="hp-zh">{h.radical}</span>{h.radicalMeaningVi ? ` (${h.radicalMeaningVi})` : ""}{h.hanViet ? <> · <span className="hp-gold">Hán Việt {h.hanViet}</span></> : null}</span>
              </span>
            </li>
          ))}
          {radicalGroups.length === 0 && <li className="hp-empty">Không có chữ nào khớp.</li>}
        </ul>
      )}

      {mode === "custom" && (
        <div className="hp-dict-custom">
          <section className="hp-sheet-quiet" aria-labelledby="custom-new">
            <h2 id="custom-new" className="mb-3 text-base font-semibold">Thêm từ ngoài danh sách HSK</h2>
            <form onSubmit={(e) => void handleAddCustomWord(e)} className="hp-form">
              <label className="hp-field" htmlFor="cust-simp"><span>Chữ giản thể (bắt buộc)</span>
                <input id="cust-simp" required value={newWord.simplified} onChange={(e) => setNewWord({ ...newWord, simplified: e.target.value })} className="hp-input is-zh" /></label>
              <div className="hp-form-row">
                <label className="hp-field" htmlFor="cust-trad"><span>Chữ phồn thể</span>
                  <input id="cust-trad" value={newWord.traditional} onChange={(e) => setNewWord({ ...newWord, traditional: e.target.value })} className="hp-input is-zh" /></label>
                <label className="hp-field" htmlFor="cust-py"><span>Pinyin</span>
                  <input id="cust-py" value={newWord.pinyin} onChange={(e) => setNewWord({ ...newWord, pinyin: e.target.value })} className="hp-input" /></label>
              </div>
              <label className="hp-field" htmlFor="cust-vi"><span>Nghĩa tiếng Việt (bắt buộc)</span>
                <input id="cust-vi" required value={newWord.viMeaning} onChange={(e) => setNewWord({ ...newWord, viMeaning: e.target.value })} className="hp-input" /></label>
              <label className="hp-field" htmlFor="cust-notes"><span>Ví dụ hoặc ghi chú</span>
                <textarea id="cust-notes" rows={2} value={newWord.notes} onChange={(e) => setNewWord({ ...newWord, notes: e.target.value })} className="hp-input" /></label>
              <p><button type="submit" className="hp-btn"><Plus size={16} aria-hidden="true" /> Lưu vào từ của tôi</button></p>
            </form>
          </section>

          <section aria-label="Từ của tôi">
            {customWords.length === 0 ? (
              <p className="hp-empty">Chưa có từ nào. Thêm từ chuyên ngành hoặc từ đời sống bạn gặp ngoài giáo trình.</p>
            ) : (
              <ul className="hp-rows">
                {customWords.map((cw) => (
                  <li key={cw.id} className="hp-dict-hit is-static">
                    <span lang="zh-Hans" className="hp-dict-zh">{prefs.scriptVariant === "traditional" ? cw.traditional : cw.simplified}</span>
                    <span className="hp-dict-hit-text">
                      <span className="text-[.95rem] text-[var(--text-secondary)]">{cw.pinyin}</span>
                      <span className="hp-dict-vi">{cw.viMeaning}</span>
                      {cw.notes && <span className="hp-meta">{cw.notes}</span>}
                    </span>
                    <span className="flex items-center">
                      <button type="button" className="hp-icon-btn" aria-label={"Nghe " + cw.simplified} onClick={() => speakOnce(cw.simplified, 0.75)}><Volume2 size={18} aria-hidden="true" /></button>
                      <button type="button" className="hp-icon-btn hp-dict-delete" aria-label={`Xóa từ ${cw.simplified}`}
                        onClick={() => { if (window.confirm(`Xóa từ "${cw.simplified}" khỏi từ của tôi?`)) void handleDeleteCustom(cw.id); }}>
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
