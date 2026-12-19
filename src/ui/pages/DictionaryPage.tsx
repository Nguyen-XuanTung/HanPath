import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bookmark, BookOpen, Plus, Search, Trash2 } from "lucide-react";
import { db, type CustomDictionaryRecord } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { lookupWordGrammarUsages } from "@domain/grammar/grammarContextDetector";
import { normalizePinyinQuery, numberedSyllableToMarked } from "@domain/pinyin/pinyinEngine";
import { ChineseSegmenter, isCjk } from "@domain/segmentation/segmenter";
import { loadGrammarWordUsageIndex } from "@infra/data/grammarLoader";
import { loadVocabById } from "@infra/data/vocabLoader";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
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

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/data/vocab/hsk-all.json").then((r) => r.json() as Promise<VocabEntry[]>),
      fetch("/data/hanzi/hsk-all.json").then((r) => r.json() as Promise<HanziEntry[]>),
      fetch("/data/dict/cedict-vi-extended.json").then((r) => r.json() as Promise<ExtendedDictRow[]>),
      db.customDictionary.toArray(),
      loadGrammarWordUsageIndex().catch(() => [] as GrammarWordUsageEntry[])
    ]).then(([v, h, ext, cust, wu]) => {
      if (!active) return;
      setVocab(v);
      setHanzi(h);
      setExtDict(ext);
      setCustomWords(cust);
      setWordUsageIndex(wu);

    });
    return () => {
      active = false;
    };
  }, []);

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Từ điển tiếng Trung cá nhân"
        subtitle="Tra theo chữ Hán, Pinyin (có dấu, không dấu hoặc số thanh), nghĩa Việt, âm Hán Việt, bộ thủ và tra cứu cả câu."
        actions={
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["word", "Tra từ"],
                ["sentence", "Tra câu / đoạn văn"],
                ["radical", "Tra theo bộ thủ"],
                ["custom", `Từ ngoài HSK (${customWords.length})`]
              ] as Array<[SearchMode, string]>
            ).map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={mode === id ? "primary" : "secondary"}
                onClick={() => setMode(id)}
              >
                {label}
              </Button>
            ))}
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

      {(mode === "word" || mode === "radical") && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === "word"
                  ? "Ví dụ: 把, ba3, ban3, cà phê, tiện nghi..."
                  : "Nhập bộ thủ (氵, 讠, 心) hoặc nghĩa bộ (nước, lời nói)..."
              }
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-sm"
            />
          </div>
          <select
            aria-label="Lọc theo cấp độ HSK"
            value={hskFilter}
            onChange={(e) => setHskFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
          >
            <option value="all">Tất cả cấp độ</option>
            {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
              <option key={lv} value={String(lv)}>
                HSK {lv}
              </option>
            ))}
          </select>
        </div>
      )}

      {mode === "word" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-7">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Kết quả chính thức HSK 3.0 ({wordResults.hsk.length} hiển thị trên tổng {vocab.length} mục từ)
            </p>
            {wordResults.hsk.map((item) => {
              const displayChar =
                prefs.scriptVariant === "traditional" ? item.traditional : item.simplified;
              const isSelected = selectedWord?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedWord(item)}
                  className={`w-full cursor-pointer rounded-xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-hanzi text-2xl font-medium">{displayChar}</span>
                      {item.homographIndex && (
                        <span className="text-xs text-[var(--text-muted)]">
                          (đồng hình {item.homographIndex})
                        </span>
                      )}
                      <PinyinText pinyin={item.pinyinDisplay} className="text-sm font-semibold" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone="jade">HSK {item.hskLevel}</Badge>
                      {item.legacyHsk2Level && (
                        <Badge tone="neutral">HSK cũ {item.legacyHsk2Level}</Badge>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-[var(--text-primary)]">{item.viMeaning}</p>
                </button>
              );
            })}

            {wordResults.ext.length > 0 && (
              <div className="pt-4">
                <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">
                  Từ điển mở rộng CVDICT ngoài danh sách HSK 1 đến 6 (CC BY-SA 4.0)
                </p>
                <div className="space-y-2">
                  {wordResults.ext.map((row, idx) => (
                    <Card key={`${row.s}-${idx}`} padding="sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="font-hanzi text-xl">
                            {prefs.scriptVariant === "traditional" ? row.t : row.s}
                          </span>
                          <PinyinText pinyin={formatExtPinyin(row.p)} className="text-sm" />
                        </div>
                        <Badge tone="amber">Ngoài HSK</Badge>
                      </div>
                      <p className="mt-1 text-sm text-[var(--text-primary)]">{row.m}</p>
                      {row.hv && (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">Hán Việt: {row.hv}</p>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            {selectedWord ? (
              <Card className="sticky top-16 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-hanzi text-4xl font-medium">
                        {prefs.scriptVariant === "traditional"
                          ? selectedWord.traditional
                          : selectedWord.simplified}
                      </span>
                      {selectedWord.traditional !== selectedWord.simplified && (
                        <span className="font-hanzi text-lg text-[var(--text-muted)]">
                          ({prefs.scriptVariant === "traditional"
                            ? selectedWord.simplified
                            : selectedWord.traditional})
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <PinyinText pinyin={selectedWord.pinyinDisplay} className="text-base font-semibold" />
                      <span className="font-mono-code text-xs text-[var(--text-muted)]">
                        [{selectedWord.pinyinNumbered}]
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <AudioButton textZh={selectedWord.simplified} label="Nghe" />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleBookmarkVocab(selectedWord)}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Lưu
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="jade">HSK 3.0 Cấp {selectedWord.hskLevel}</Badge>
                  <Badge tone="neutral">{selectedWord.posVi}</Badge>
                  {selectedWord.legacyHsk2Level && (
                    <Badge tone="neutral">HSK 2.0 cũ: Cấp {selectedWord.legacyHsk2Level}</Badge>
                  )}
                </div>

                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">Nghĩa và cách dùng</h3>
                  {selectedWord.senses.map((s) => (
                    <div key={s.senseId} className="rounded-lg bg-[var(--bg-canvas)] p-2.5 text-sm">
                      <p className="font-medium text-[var(--text-primary)]">{s.viMeaning}</p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{s.usageContext}</p>
                    </div>
                  ))}
                </div>

                {selectedGrammarUsages.length > 0 && (
                  <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-jade)]">
                      <BookOpen className="h-3.5 w-3.5" />
                      Cách dùng và ngữ pháp
                    </h3>
                    {selectedGrammarUsages.slice(0, 2).map((wu) => (
                      <div key={wu.primaryGrammarId} className="space-y-1.5 rounded-lg border border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/25 p-2.5 text-xs">
                        <p className="text-[var(--text-secondary)]">{wu.quickSummaryVi}</p>
                        {wu.usages.slice(0, 3).map((u, idx) => (
                          <div key={`${wu.word}-d-${idx}`} className="rounded bg-[var(--bg-surface)] px-2.5 py-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[var(--text-primary)]">{u.usageTitleVi}</span>
                              <Badge tone="neutral">HSK {u.hskLevel}</Badge>
                            </div>
                            <p className="font-mono-code mt-0.5 text-[11px] text-[var(--brand-jade)]">{u.formulaText}</p>
                            <p className="font-hanzi mt-0.5 text-xs">{u.exampleZh} ({u.examplePinyin})</p>
                            <p className="text-[11px] text-[var(--text-secondary)]">{u.exampleVi}</p>
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Link
                            to={`/grammar?id=${wu.primaryGrammarId}`}
                            className="inline-flex items-center rounded-md bg-[var(--brand-jade)] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Xem chi tiết trong Cẩm nang
                          </Link>
                          {wu.comparisonIds[0] && (
                            <Link
                              to={`/grammar?tab=comparisons&cmp=${wu.comparisonIds[0]}`}
                              className="inline-flex items-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium"
                            >
                              So sánh cấu trúc gần nghĩa
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {selectedWord.compoundAnalysis && (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="font-semibold text-[var(--text-primary)]">Cấu tạo từ ghép</p>
                    <p className="mt-1 text-[var(--text-secondary)]">{selectedWord.compoundAnalysis.summaryVi}</p>
                    {selectedWord.memoryTipVi && (
                      <p className="mt-1 text-amber-700 dark:text-amber-300">
                        Mẹo nhớ: {selectedWord.memoryTipVi}
                      </p>
                    )}
                  </div>
                )}

                {selectedWord.hanViet && (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="font-medium text-[var(--text-primary)]">
                      Âm Hán Việt tham khảo: {selectedWord.hanViet}
                    </p>
                    {selectedWord.hanVietWarning ? (
                      <p className="mt-1 text-[var(--accent-seal)]">{selectedWord.hanVietWarning}</p>
                    ) : (
                      <p className="mt-1 text-[var(--text-muted)]">
                        Âm Hán Việt hỗ trợ liên hệ gốc từ, không dùng thay cho nghĩa thực tế trong câu hiện đại.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>
                    Chữ cấu thành:{" "}
                    <span className="font-hanzi text-sm text-[var(--text-primary)]">
                      {selectedWord.componentChars.join(" · ")}
                    </span>
                  </span>
                  <Link to={'/knowledge-map?word='+encodeURIComponent(selectedWord.id)} className="inline-flex min-h-11 items-center font-medium text-[var(--brand-jade)] underline">Xem trong bản đồ tri thức</Link>
                  {selectedWord.lessonId && (
                    <Link
                      to={`/lessons/${selectedWord.lessonId}`}
                      className="font-medium text-[var(--brand-jade)] hover:underline"
                    >
                      Mở bài học {selectedWord.lessonId}
                    </Link>
                  )}
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
                  Nguồn: {selectedWord.provenance.sourceId} ({selectedWord.provenance.verificationStatus}) ·{" "}
                  {selectedWord.provenance.notes}
                </div>
              </Card>
            ) : (
              <Card>Chọn một mục từ bên trái để xem chi tiết.</Card>
            )}
          </div>
        </div>
      )}

      {mode === "sentence" && (
        <div className="space-y-4">
          <Card>
            <label className="block text-sm font-medium" htmlFor="sentence-analyzer-input">
              Nhập câu hoặc đoạn văn tiếng Trung để tách từ và tra nhanh từng thành phần
            </label>
            <textarea
              id="sentence-analyzer-input"
              rows={3}
              value={sentenceInput}
              onChange={(e) => setSentenceInput(e.target.value)}
              className="font-hanzi mt-2 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-lg"
            />
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)]">
                Tách từ dựa trên từ điển HSK 3.0 + CVDICT (không mặc định tách từng chữ đơn lẻ).
              </span>
              <AudioButton textZh={sentenceInput} label="Đọc cả câu" />
            </div>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sentenceTokens
              .filter((t) => t.isHanzi)
              .map((t) => (
                <Card key={t.key} padding="sm">
                  <div className="flex items-baseline justify-between">
                    <span className="font-hanzi text-2xl font-medium">{t.token}</span>
                    {t.hsk ? (
                      <Badge tone="jade">HSK {t.hsk.hskLevel}</Badge>
                    ) : t.custom ? (
                      <Badge tone="amber">Từ cá nhân</Badge>
                    ) : (
                      <Badge tone="neutral">Ngoài HSK</Badge>
                    )}
                  </div>
                  {t.hsk && (
                    <>
                      <PinyinText pinyin={t.hsk.pinyinDisplay} className="mt-1 block text-xs font-semibold" />
                      <p className="mt-1 text-sm">{t.hsk.viMeaning}</p>
                    </>
                  )}
                  {!t.hsk && t.custom && (
                    <>
                      <p className="mt-1 text-xs font-semibold text-[var(--brand-jade)]">{t.custom.pinyin}</p>
                      <p className="mt-1 text-sm">{t.custom.viMeaning}</p>
                    </>
                  )}
                  {!t.hsk && !t.custom && t.ext && (
                    <>
                      <PinyinText pinyin={formatExtPinyin(t.ext.p)} className="mt-1 block text-xs" />
                      <p className="mt-1 text-sm">{t.ext.m}</p>
                    </>
                  )}
                  {!t.hsk && !t.custom && !t.ext && (
                    <p className="mt-1 text-xs text-[var(--text-muted)]">Chưa có mục khớp trong từ điển cục bộ.</p>
                  )}
                </Card>
              ))}
          </div>
        </div>
      )}

      {mode === "radical" && (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {radicalGroups.map((h) => (
            <Card key={h.char} padding="sm">
              <div className="flex items-baseline justify-between">
                <span className="font-hanzi text-3xl font-medium">
                  {prefs.scriptVariant === "traditional" ? h.traditional || h.char : h.char}
                </span>
                <div className="flex gap-1">
                  <Badge tone="jade">HSK {h.recognitionLevel}</Badge>
                  {h.writingLevel && <Badge tone="seal">Viết {h.writingLevel}</Badge>}
                </div>
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--brand-jade)]">
                {h.pinyin.join(", ")} · {h.strokeCount} nét
              </p>
              <p className="mt-1 text-sm">{h.viMeaning}</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Bộ thủ: {h.radical} {h.radicalMeaningVi ? `(${h.radicalMeaningVi})` : ""}
                {h.hanViet ? ` · HV: ${h.hanViet}` : ""}
              </p>
            </Card>
          ))}
        </div>
      )}

      {mode === "custom" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <h2 className="text-base font-semibold">Lưu từ ngoài danh sách HSK</h2>
            <form onSubmit={(e) => void handleAddCustomWord(e)} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium" htmlFor="cust-simp">
                  Chữ Giản thể (bắt buộc)
                </label>
                <input
                  id="cust-simp"
                  required
                  value={newWord.simplified}
                  onChange={(e) => setNewWord({ ...newWord, simplified: e.target.value })}
                  className="font-hanzi mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium" htmlFor="cust-trad">
                    Chữ Phồn thể
                  </label>
                  <input
                    id="cust-trad"
                    value={newWord.traditional}
                    onChange={(e) => setNewWord({ ...newWord, traditional: e.target.value })}
                    className="font-hanzi mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium" htmlFor="cust-py">
                    Pinyin
                  </label>
                  <input
                    id="cust-py"
                    value={newWord.pinyin}
                    onChange={(e) => setNewWord({ ...newWord, pinyin: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium" htmlFor="cust-vi">
                  Nghĩa tiếng Việt (bắt buộc)
                </label>
                <input
                  id="cust-vi"
                  required
                  value={newWord.viMeaning}
                  onChange={(e) => setNewWord({ ...newWord, viMeaning: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium" htmlFor="cust-notes">
                  Ví dụ hoặc ghi chú ngữ cảnh
                </label>
                <textarea
                  id="cust-notes"
                  rows={2}
                  value={newWord.notes}
                  onChange={(e) => setNewWord({ ...newWord, notes: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                />
              </div>
              <Button type="submit">
                <Plus className="h-4 w-4" />
                Lưu vào sổ từ cá nhân
              </Button>
            </form>
          </Card>

          <div className="space-y-2 lg:col-span-7">
            {customWords.length === 0 ? (
              <Card>
                <p className="text-sm text-[var(--text-secondary)]">
                  Chưa có từ cá nhân nào. Em có thể thêm từ chuyên ngành hoặc từ đời sống gặp ngoài giáo trình vào đây.
                </p>
              </Card>
            ) : (
              customWords.map((cw) => (
                <Card key={cw.id} padding="sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-hanzi text-2xl font-medium">
                          {prefs.scriptVariant === "traditional" ? cw.traditional : cw.simplified}
                        </span>
                        <span className="text-sm font-medium text-[var(--brand-jade)]">{cw.pinyin}</span>
                      </div>
                      <p className="mt-1 text-sm">{cw.viMeaning}</p>
                      {cw.notes && <p className="mt-1 text-xs text-[var(--text-muted)]">{cw.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <AudioButton textZh={cw.simplified} label="Nghe" />
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustom(cw.id)}
                        className="cursor-pointer rounded-md p-1.5 text-[var(--accent-seal)] hover:bg-[var(--accent-seal-soft)]"
                        aria-label={`Xóa từ ${cw.simplified}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
