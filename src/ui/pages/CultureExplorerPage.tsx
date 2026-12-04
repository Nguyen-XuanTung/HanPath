import React, { useEffect, useMemo, useState } from "react";
import { Globe, MapPin, Search } from "lucide-react";
import type { CultureExplorerItem, HskLevel } from "@domain/schemas";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

const DOMAIN_LABELS: Record<CultureExplorerItem["domain"], string> = {
  cuisine: "Ẩm thực",
  festivals: "Lễ hội",
  daily_life: "Đời sống thường nhật",
  school: "Học đường",
  transport: "Giao thông",
  architecture: "Kiến trúc",
  geography: "Địa lý - Thắng cảnh",
  history: "Lịch sử",
  art: "Nghệ thuật",
  literature: "Văn học",
  customs: "Phong tục",
  technology: "Công nghệ",
  cities: "Đô thị",
  rural: "Nông thôn"
};

export const CultureExplorerPage: React.FC = () => {
  const [items, setItems] = useState<CultureExplorerItem[]>([]);
  const [domainFilter, setDomainFilter] = useState<"all" | CultureExplorerItem["domain"]>("all");
  const [levelFilter, setLevelFilter] = useState<HskLevel | 0>(0);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [showPinyin, setShowPinyin] = useState(true);
  const [showTrans, setShowTrans] = useState(true);
  const [pickedOpt, setPickedOpt] = useState<Record<string, number>>({});

  useEffect(() => {
    fetch("/data/visual/culture.json")
      .then((r) => r.json() as Promise<CultureExplorerItem[]>)
      .then((rows) => {
        setItems(rows);
        if (rows[0]) setSelectedId(rows[0].id);
      })
      .catch(() => setItems([]));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (domainFilter !== "all" && item.domain !== domainFilter) return false;
      if (levelFilter !== 0 && item.hskLevel !== levelFilter) return false;
      if (
        q &&
        !item.titleVi.toLowerCase().includes(q) &&
        !item.titleZh.toLowerCase().includes(q) &&
        !item.locationOrEraVi.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, domainFilter, levelFilter, query]);

  const current = useMemo(
    () => filtered.find((x) => x.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  useEffect(() => {
    setPickedOpt({});
  }, [current?.id]);

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      <PageHeader
        title="Khám phá văn hóa Trung Quốc qua ảnh tư liệu"
        subtitle={`${items.length} chủ đề văn hóa, địa lý, ẩm thực, lễ hội và đời sống kèm ảnh thật được kiểm chứng nguồn cấp phép mở từ Wikimedia Commons và Openverse.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={showPinyin ? "primary" : "secondary"} onClick={() => setShowPinyin((v) => !v)}>
              {showPinyin ? "Ẩn Pinyin" : "Hiện Pinyin"}
            </Button>
            <Button size="sm" variant={showTrans ? "primary" : "secondary"} onClick={() => setShowTrans((v) => !v)}>
              {showTrans ? "Ẩn bản dịch" : "Hiện bản dịch"}
            </Button>
          </div>
        }
      />

      <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full min-w-0 flex-1 sm:w-auto sm:min-w-[220px]">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên địa danh, món ăn, lễ hội..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-9 text-sm"
            />
          </div>
          <Button size="sm" variant={levelFilter === 0 ? "primary" : "secondary"} onClick={() => setLevelFilter(0)}>
            Tất cả HSK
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
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={domainFilter === "all" ? "primary" : "secondary"}
            onClick={() => setDomainFilter("all")}
          >
            Tất cả 14 lĩnh vực ({items.length})
          </Button>
          {(Object.keys(DOMAIN_LABELS) as CultureExplorerItem["domain"][]).map((dom) => {
            const count = items.filter((i) => i.domain === dom).length;
            return (
              <Button
                key={dom}
                size="sm"
                variant={domainFilter === dom ? "primary" : "secondary"}
                onClick={() => setDomainFilter(dom)}
              >
                {DOMAIN_LABELS[dom]} ({count})
              </Button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="max-h-[640px] min-w-0 space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.slice(0, 90).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                current?.id === item.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone="jade">{DOMAIN_LABELS[item.domain]}</Badge>
                <Badge tone="neutral">HSK {item.hskLevel}</Badge>
              </div>
              <p className="font-hanzi mt-1 text-base font-bold">{item.titleZh}</p>
              <p className="text-xs text-[var(--text-secondary)]">{item.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-8">
          {current ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="jade">{DOMAIN_LABELS[current.domain]}</Badge>
                    <Badge tone="amber">HSK {current.hskLevel}</Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      <MapPin className="h-3.5 w-3.5" />
                      {current.locationOrEraVi}
                    </span>
                  </div>
                  <h2 className="font-hanzi mt-2 text-2xl font-bold">{current.titleZh}</h2>
                  {showPinyin && <PinyinText pinyin={current.titlePinyin} className="text-xs" />}
                  <p className="text-sm font-medium text-[var(--text-secondary)]">{current.titleVi}</p>
                </div>
                <Globe className="h-5 w-5 text-[var(--brand-jade)]" />
              </div>

              <VisualAssetFigure
                assetId={current.assetId}
                assetPath={current.assetPath}
                altVi={current.titleVi}
                captionVi={current.summaryVi}
                showAttribution
                aspectClass="aspect-[16/10] max-w-2xl"
              />

              <div className="rounded-xl bg-[var(--bg-canvas)] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--brand-jade)]">Đoạn đọc văn hóa song ngữ</span>
                  <AudioButton textZh={current.chineseText} label="Nghe đoạn đọc" />
                </div>
                <p className="font-hanzi text-lg leading-relaxed">{current.chineseText}</p>
                {showPinyin && <PinyinText pinyin={current.chinesePinyin} className="block text-xs" />}
                {showTrans && <p className="text-sm text-[var(--text-secondary)]">{current.chineseTranslationVi}</p>}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">Từ vựng văn hóa cốt lõi:</p>
                <div className="flex flex-wrap gap-2">
                  {current.keyVocab.map((kv) => (
                    <div
                      key={kv.word}
                      className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                    >
                      <span className="font-hanzi text-sm font-bold">{kv.word}</span>
                      {showPinyin && <PinyinText pinyin={kv.pinyin} />}
                      <span className="text-[var(--text-secondary)]">({kv.vi})</span>
                      <AudioButton textZh={kv.word} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                {current.questions.map((q) => {
                  const picked = pickedOpt[q.id];
                  const answered = picked !== undefined;
                  return (
                    <div key={q.id} className="space-y-2 rounded-lg bg-[var(--bg-canvas)] p-3">
                      <p className="text-sm font-semibold">{q.promptVi}</p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, idx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setPickedOpt((p) => ({ ...p, [q.id]: idx }))}
                            className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-xs ${
                              answered && idx === q.correctIndex
                                ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                                : answered && picked === idx
                                  ? "border-[var(--accent-seal)] bg-[var(--accent-seal-soft)]"
                                  : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {answered && (
                        <CorrectiveFeedbackCard
                          isCorrect={picked === q.correctIndex}
                          promptVi={q.promptVi}
                          userAnswer={q.options[picked] ?? ""}
                          correctAnswer={q.options[q.correctIndex] ?? ""}
                          optionsMeta={q.optionsMeta}
                          explanationVi={q.explanationVi}
                          evidenceQuote={{
                            zh: q.evidenceQuoteZh ?? current.chineseText,
                            pinyin: q.evidenceQuotePinyin ?? current.chinesePinyin,
                            vi: q.evidenceQuoteVi ?? current.chineseTranslationVi
                          }}
                          onRetry={() =>
                            setPickedOpt((p) => {
                              const next = { ...p };
                              delete next[q.id];
                              return next;
                            })
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : (
            <Card>Không tìm thấy chủ đề văn hóa phù hợp.</Card>
          )}
        </div>
      </div>
    </div>
  );
};
