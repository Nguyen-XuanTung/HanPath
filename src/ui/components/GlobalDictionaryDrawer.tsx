import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ExternalLink, Plus, Search, X } from "lucide-react";
import { db } from "@db/hanpathDb";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import type { VocabEntry } from "@domain/schemas";
import { loadAllVocabCached, loadVocabForLevel } from "@infra/data/vocabLoader";
import { useAppState } from "@ui/context/AppStateContext";
import { AudioButton, Badge, PinyinText } from "./Primitives";

export const GlobalDictionaryDrawer: React.FC = () => {
  const { dictOpen, setDictOpen, prefs } = useAppState();
  const [query, setQuery] = useState("");
  const [vocabPool, setVocabPool] = useState<VocabEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!dictOpen || vocabPool.length > 0) return;
    let active = true;
    setLoading(true);
    void loadVocabForLevel(prefs.currentEstimatedLevel).then((levelData) => {
      if (active && levelData.length > 0) {
        setVocabPool(levelData);
        setLoading(false);
      }
      void loadAllVocabCached().then((allData) => {
        if (active && allData.length > 0) {
          setVocabPool(allData);
          setLoading(false);
        } else if (active) {
          setLoading(false);
        }
      });
    });
    return () => {
      active = false;
    };
  }, [dictOpen, prefs.currentEstimatedLevel, vocabPool.length]);

  const handleSaveToFsrs = async (item: VocabEntry) => {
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

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return vocabPool.slice(0, 12);
    return vocabPool
      .filter(
        (v) =>
          v.simplified.includes(q) ||
          v.traditional.includes(q) ||
          v.pinyinPlain.toLowerCase().includes(q) ||
          v.pinyinNumbered.toLowerCase().includes(q) ||
          v.pinyinDisplay.toLowerCase().includes(q) ||
          v.viMeaning.toLowerCase().includes(q) ||
          (v.hanViet && v.hanViet.toLowerCase().includes(q))
      )
      .slice(0, 20);
  }, [query, vocabPool]);

  if (!dictOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Tra cứu từ điển nhanh"
    >
      <div className="pb-safe flex h-full w-full max-w-lg flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-[var(--brand-jade)]" />
            <h2 className="text-sm font-semibold">Tra cứu nhanh (Ctrl+K)</h2>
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

        <div className="border-b border-[var(--border-subtle)] p-3.5 sm:p-4">
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập chữ Hán, pinyin (ni3 hao3 / nihao), nghĩa Việt hoặc Hán Việt..."
            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>{vocabPool.length > 0 ? `${vocabPool.length} mục từ đã nạp` : "Đang nạp từ điển"}</span>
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
          {loading && (
            <p className="text-sm text-[var(--text-secondary)]">Đang nạp danh mục từ vựng HSK...</p>
          )}
          {matches.map((item) => {
            const headword =
              prefs.scriptVariant === "traditional" ? item.traditional : item.simplified;
            const isSaved = Boolean(savedIds[item.id]);
            return (
              <div
                key={item.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-hanzi text-2xl font-medium text-[var(--text-primary)]">
                        {headword}
                      </span>
                      <PinyinText pinyin={item.pinyinDisplay} className="text-sm font-semibold" />
                      <Badge tone="jade">HSK {item.hskLevel}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-[var(--text-primary)]">{item.viMeaning}</p>
                    {item.hanViet && (
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Hán Việt: {item.hanViet}
                        {item.hanVietWarning ? ` (Lưu ý: ${item.hanVietWarning})` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <AudioButton textZh={item.simplified} label="Nghe" />
                    <button
                      type="button"
                      onClick={() => void handleSaveToFsrs(item)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-medium text-[var(--brand-jade)] hover:border-[var(--brand-jade)]"
                    >
                      {isSaved ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      {isSaved ? "Đã lưu" : "Lưu ôn"}
                    </button>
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
