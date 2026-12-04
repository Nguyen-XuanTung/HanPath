import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import type { GrammarPoint, HskLevel } from "@domain/schemas";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";

export const GrammarAcademyPage: React.FC = () => {
  const [grammarList, setGrammarList] = useState<GrammarPoint[]>([]);
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>("gram-1-word-order");

  useEffect(() => {
    void fetch("/data/grammar/hsk1-6.json")
      .then((r) => r.json() as Promise<GrammarPoint[]>)
      .then((data) => {
        setGrammarList(data);
        if (data[0]) setSelectedId(data[0].id);
      });
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return grammarList.filter((g) => {
      if (levelFilter > 0 && g.hskLevel !== levelFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.pattern.toLowerCase().includes(q) ||
        g.simpleMeaningVi.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });
  }, [grammarList, levelFilter, query]);

  const current = useMemo(
    () => grammarList.find((g) => g.id === selectedId) ?? filtered[0] ?? null,
    [grammarList, filtered, selectedId]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Học viện ngữ pháp"
        subtitle="Toàn bộ điểm ngữ pháp HSK 1 đến 6 sắp theo kiến thức tiên quyết, giải thích bản chất bằng tiếng Việt tự nhiên."
        actions={
          <Link to="/sentence-builder">
            <Button size="sm">
              Mở Xưởng ghép câu
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        }
      />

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
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo từ khóa (把, 被, 了, 比, bổ ngữ...)"
          className="ml-auto min-w-[220px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm sm:max-w-xs"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1 lg:col-span-5">
          {filtered.slice(0, 150).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedId(g.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                current?.id === g.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone="jade">HSK {g.hskLevel}</Badge>
                <span className="text-[11px] text-[var(--text-muted)]">{g.category}</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">{g.title}</p>
              <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">{g.pattern}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7">
          {current ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="jade">HSK {current.hskLevel}</Badge>
                    <Badge tone="neutral">{current.category}</Badge>
                    {current.subcategory && <Badge tone="neutral">{current.subcategory}</Badge>}
                  </div>
                  <h2 className="mt-2 text-lg font-bold">{current.title}</h2>
                </div>
              </div>

              {current.prerequisites.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-muted)]">Kiến thức tiên quyết:</span>
                  {current.prerequisites.map((preId) => {
                    const pre = grammarList.find((x) => x.id === preId);
                    return (
                      <Button
                        key={preId}
                        size="sm"
                        variant="secondary"
                        onClick={() => setSelectedId(preId)}
                      >
                        <BookOpen className="h-3 w-3" />
                        {pre ? pre.title : preId}
                      </Button>
                    );
                  })}
                </div>
              )}

              <div className="rounded-lg bg-[var(--brand-jade-soft)]/50 p-3.5 text-sm">
                <p className="font-semibold text-[var(--brand-jade)]">Ý nghĩa đơn giản</p>
                <p className="mt-1 text-[var(--text-primary)]">{current.simpleMeaningVi}</p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                <p className="font-semibold">Cấu trúc khung</p>
                <p className="font-hanzi mt-1 text-base font-medium text-[var(--brand-jade)]">
                  {current.structureFormula}
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                  <p className="font-semibold text-[var(--brand-jade)]">Khi nào sử dụng</p>
                  <p className="mt-1 text-[var(--text-secondary)]">{current.whenToUseVi}</p>
                </div>
                <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                  <p className="font-semibold text-[var(--accent-seal)]">Khi nào không sử dụng</p>
                  <p className="mt-1 text-[var(--text-secondary)]">{current.whenNotToUseVi}</p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Ví dụ minh họa</h3>
                {[...current.easyExamples, ...current.advancedExamples].map((ex) => (
                  <div
                    key={ex.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-hanzi text-lg">{ex.zh}</p>
                      <PinyinText pinyin={ex.pinyin} className="text-xs" />
                      <p className="text-xs text-[var(--text-secondary)]">{ex.vi}</p>
                    </div>
                    <AudioButton textZh={ex.zh} label="Nghe" />
                  </div>
                ))}
              </div>

              {current.commonErrors.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[var(--accent-seal)]">
                    Câu sai phổ biến và cách sửa
                  </h3>
                  {current.commonErrors.map((err, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-[var(--accent-seal)]/30 bg-[var(--accent-seal-soft)]/30 p-3 text-xs"
                    >
                      <p className="font-hanzi text-sm line-through">{err.wrongZh}</p>
                      <p className="font-hanzi text-sm font-semibold text-[var(--brand-jade)]">
                        Sửa đúng: {err.correctZh}
                      </p>
                      <p className="mt-1 text-[var(--text-secondary)]">{err.whyWrongVi}</p>
                    </div>
                  ))}
                </div>
              )}

              {current.vietnameseComparisonVi && (
                <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                  <p className="font-semibold">So sánh với tiếng Việt</p>
                  <p className="mt-1 text-[var(--text-secondary)]">{current.vietnameseComparisonVi}</p>
                </div>
              )}

              {current.similarStructureComparison.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">So sánh với cấu trúc tương tự</h3>
                  {current.similarStructureComparison.map((cmp) => (
                    <div key={cmp.targetPattern} className="rounded-lg border border-[var(--border-subtle)] p-3 text-xs space-y-1">
                      <p className="font-semibold">{cmp.targetPattern}</p>
                      <p>{cmp.differenceVi}</p>
                      <p className="font-hanzi text-sm text-[var(--brand-jade)]">
                        Đúng: {cmp.correctExample.zh} ({cmp.correctExample.vi})
                      </p>
                      <p className="font-hanzi text-sm text-[var(--accent-seal)]">
                        Sai: {cmp.wrongSentence} ({cmp.whyWrongVi})
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <p className="border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
                Nguồn: {current.provenance.sourceId} ({current.provenance.verificationStatus})
              </p>
            </Card>
          ) : (
            <Card>Chọn một điểm ngữ pháp bên trái để xem chi tiết.</Card>
          )}
        </div>
      </div>
    </div>
  );
};
