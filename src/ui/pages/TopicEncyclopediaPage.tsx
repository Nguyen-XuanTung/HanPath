import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass } from "lucide-react";
import type { TopicEntry } from "@domain/schemas";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

export const TopicEncyclopediaPage: React.FC = () => {
  const [topics, setTopics] = useState<TopicEntry[]>([]);
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    void fetch("/data/topics.json")
      .then((r) => r.json() as Promise<TopicEntry[]>)
      .then((data) => {
        setTopics(data);
        if (data[0]) setSelectedId(data[0].id);
      });
  }, []);

  const domains = useMemo(
    () => Array.from(new Set(topics.map((t) => t.domain))),
    [topics]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return topics.filter((t) => {
      if (domainFilter !== "all" && t.domain !== domainFilter) return false;
      if (!q) return true;
      return (
        t.titleVi.toLowerCase().includes(q) ||
        t.titleZh.includes(q) ||
        t.domain.toLowerCase().includes(q) ||
        t.subtopics.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [topics, domainFilter, query]);

  const current = useMemo(
    () => topics.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [topics, filtered, selectedId]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bách khoa chủ đề"
        subtitle={`Bao phủ ${domains.length} lĩnh vực đời sống và chuyên sâu qua ${topics.length} chủ đề. Mỗi chủ đề được học lặp lại từ HSK 2 lên HSK 4 và HSK 6 với chiều sâu khác nhau.`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Lọc theo lĩnh vực"
          value={domainFilter}
          onChange={(e) => setDomainFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm"
        >
          <option value="all">Tất cả {domains.length} lĩnh vực</option>
          {domains.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm chủ đề (ẩm thực, trí tuệ nhân tạo, sức khỏe...)"
          className="min-w-[220px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm sm:max-w-sm"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1 lg:col-span-5">
          {filtered.slice(0, 120).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                current?.id === t.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <Badge tone="jade">{t.domain}</Badge>
                <span className="font-hanzi text-xs text-[var(--text-muted)]">{t.titleZh}</span>
              </div>
              <p className="mt-1 text-sm font-semibold">{t.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7">
          {current ? (
            <Card className="space-y-4">
              <div className="border-b border-[var(--border-subtle)] pb-3">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[var(--brand-jade)]" />
                  <Badge tone="jade">{current.domain}</Badge>
                </div>
                <h2 className="mt-2 text-lg font-bold">
                  {current.titleVi} <span className="font-hanzi font-normal">({current.titleZh})</span>
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Nhánh nội dung: {current.subtopics.join(" · ")}
                </p>
              </div>

              <div className="space-y-4">
                {current.levels.map((lv) => (
                  <div
                    key={lv.hskLevel}
                    className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <Badge tone="jade">Tầng HSK {lv.hskLevel}</Badge>
                      <span className="text-xs text-[var(--text-muted)]">
                        Trọng tâm ngữ pháp: {lv.grammarIds.join(", ")}
                      </span>
                    </div>
                    <p className="text-sm font-medium">{lv.backgroundVi}</p>
                    {lv.conversationalSentences.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-col justify-between gap-2 rounded-lg bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-hanzi text-lg">{s.zh}</p>
                          <p className="text-xs text-[var(--text-secondary)]">{s.vi}</p>
                        </div>
                        <AudioButton textZh={s.zh} label="Nghe" />
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link to={`/hsk/${lv.hskLevel}`}>
                        <Button size="sm" variant="secondary">
                          Bài học HSK {lv.hskLevel} <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                      <Link to="/reading">
                        <Button size="sm" variant="secondary">Bài đọc liên quan</Button>
                      </Link>
                      <Link to="/writing">
                        <Button size="sm" variant="secondary">Luyện viết chủ đề</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : (
            <Card>Chọn một chủ đề bên trái để xem chi tiết.</Card>
          )}
        </div>
      </div>
    </div>
  );
};
