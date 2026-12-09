import React, { useEffect, useMemo, useState } from "react";
import { WhatIfBook } from "./WhatIfBook";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, CheckCircle2, Globe, HelpCircle, Plus, Sparkles } from "lucide-react";
import { db, type ContentStateRecord } from "@db/hanpathDb";
import { reconcileContentRevision } from "@domain/sync/contentRevisionGuard";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import type { HskLevel, KnowledgeArticle } from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { ChineseSupportBar } from "@ui/components/ChineseSupportBar";
import { InteractiveReader } from "@ui/components/reader/InteractiveReader";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

interface KnowledgeWorldPageProps {
  defaultCollection: "world" | "what_if";
}

const collectionUrls = {
  world: "/data/discovery/world-articles.json",
  what_if: "/data/discovery/what-if.json",
  culture_discovery: "/data/discovery/culture-discovery.json"
} as const;

type Collection = keyof typeof collectionUrls;
type CollectionResult =
  | { collection: Collection; articles: KnowledgeArticle[] }
  | { collection: Collection; error: true };

const diagramDescriptions: Record<string, string> = {
  "whatif-001": "Ở nửa khoảng cách, cùng một mét vuông vuông góc với tia sáng nhận công suất gấp bốn.",
  "whatif-002": "Ong mang phấn từ nhị của hoa này tới đầu nhụy của hoa khác. Một số cây lại nhờ gió.",
  "whatif-003": "Tổn thương vẫn xảy ra ngay cả khi người bị thương không cảm thấy đau.",
  "whatif-004": "Nếu mặt đất dừng tức thì, vật chưa bị hãm vẫn chuyển động theo hướng cũ.",
  "whatif-005": "Nếu phần thể tích oxy tăng từ khoảng 21% lên 42%, oxy vẫn không chiếm một nửa hỗn hợp.",
  "whatif-006": "Băng nổi đã chiếm chỗ trong nước. Băng trên đất liền tan và chảy ra biển bổ sung nước cho biển.",
  "whatif-007": "Một người có thể nghĩ “Mệt quá” nhưng nói “Để mai nhé”. Nghe ý nghĩ là giả định của truyện.",
  "whatif-008": "Từ trường làm lệch đường đi của nhiều hạt mang điện. Khí quyển là một lớp bảo vệ khác.",
  "whatif-009": "Khi độ nghiêng bằng 0°, góc chiếu theo mùa không còn dao động do trục nghiêng.",
  "whatif-010": "Một vật trên Mặt Trăng có trọng lượng khoảng một phần sáu trên Trái Đất. Khối lượng không đổi."
};

export function toggleKnowledgeRead(art: Pick<KnowledgeArticle, "id" | "collection" | "hskLevel" | "domainTag"> & {contentRevision?:number}, database = db) {
  return database.transaction("rw", database.contentStates, async () => {
    const rawRev = (art as KnowledgeArticle & { contentRevision?: number }).contentRevision ?? 1;
    const key = `${art.collection === "what_if" ? "what_if" : art.collection === "world" ? "world" : "culture"}:${art.id}`;
    const prev = await database.contentStates.get(key);
    const reconciled = reconcileContentRevision({ existing: prev, nextRevision: rawRev });
    const next: ContentStateRecord = {
      key,
      contentType: art.collection === "what_if" ? "what_if" : art.collection === "world" ? "world" : "culture",
      contentId: art.id,
      hskLevel: art.hskLevel,
      consumptionStatus: reconciled.consumptionStatus === "read" ? "reading" : "read",
      practiceStatus: prev?.practiceStatus ?? "none",
      bookmarked: prev?.bookmarked ?? false,
      wantRevisit: prev?.wantRevisit ?? false,
      collection: art.domainTag,
      seenContentRevision: rawRev,
      lastPosition: prev?.lastPosition ?? {},
      updatedAt: new Date().toISOString()
    };
    await database.contentStates.put(next);
    return next;
  });
}

export const KnowledgeWorldPage: React.FC<KnowledgeWorldPageProps> = ({ defaultCollection }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { prefs } = useAppState();
  const collection: Collection =
    defaultCollection === "world" && searchParams.get("collection") === "culture"
      ? "culture_discovery"
      : defaultCollection;
  const selectedId = searchParams.get("id");
  const levelParam = searchParams.get("level") ?? "";
  const levelFilter = /^[1-6]$/.test(levelParam) ? Number(levelParam) : 0;
  const [result, setResult] = useState<CollectionResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [progressUnavailable, setProgressUnavailable] = useState(false);

  function selectArticle(id: string | null) {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (id) next.set("id", id);
      else next.delete("id");
      return next;
    }, { preventScrollReset: true });
  }

  function filterLevel(level: number) {
    if (level === levelFilter) return;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete("id");
      if (level) next.set("level", String(level));
      else next.delete("level");
      return next;
    }, { preventScrollReset: true });
  }

  function selectCollection(next: Collection) {
    if (next !== collection) {
      navigate(next === "what_if" ? "/what-if" : next === "world" ? "/world" : "/world?collection=culture");
    }
  }

  const [showPinyin, setShowPinyin] = useState(prefs.showPinyinDefault ?? true);
  const [showVi, setShowVi] = useState(prefs.showViDefault ?? true);
  const [showSimpleZh, setShowSimpleZh] = useState(false);
  const [savedChunks, setSavedChunks] = useState<Record<string, boolean>>({});
  const [states, setStates] = useState<Map<string, ContentStateRecord>>(new Map());

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(collectionUrls[collection], { signal: controller.signal });
        if (!response.ok) throw new Error("Article data unavailable");
        const articles: unknown = await response.json();
        if (!Array.isArray(articles)) throw new Error("Invalid article collection");
        if (!controller.signal.aborted) setResult({ collection, articles: articles as KnowledgeArticle[] });
      } catch {
        if (!controller.signal.aborted) setResult({ collection, error: true });
      }
    })();
    return () => controller.abort();
  }, [collection, attempt]);

  useEffect(() => {
    let active = true;
    void db.contentStates.toArray().then((rows) => {
      if (active) setStates(new Map(rows.map((row) => [row.key, row])));
    }).catch(() => {
      if (active) setProgressUnavailable(true);
    });
    return () => { active = false; };
  }, []);

  const activeResult = result?.collection === collection ? result : null;
  const pool = useMemo(() => {
    if (!activeResult || !("articles" in activeResult)) return [];
    return levelFilter ? activeResult.articles.filter((x) => x.hskLevel === levelFilter) : activeResult.articles;
  }, [activeResult, levelFilter]);
  const current = selectedId ? pool.find((x) => x.id === selectedId) : pool[0];

  const toggleRead = async (art: KnowledgeArticle) => {
    const next = await toggleKnowledgeRead(art);
    const key = next.key;
    setStates((m) => new Map(m).set(key, next));
  };

  const saveChunkToFsrs = async (zh: string, level: HskLevel) => {
    const cards = seedEntityDimensions({
      entityType: "chunk",
      entityId: `chunk-know-${encodeURIComponent(zh)}`,
      hskLevel: level,
      includeListening: prefs.includeListening,
      includeWriting: false
    });
    for (const c of cards) {
      const ex = await db.fsrsCards.get(c.key);
      if (!ex) await db.fsrsCards.put(c);
    }
    setSavedChunks((p) => ({ ...p, [zh]: true }));
  };

  const editorial = defaultCollection === "what_if";
  if (editorial) return <WhatIfBook pool={pool} current={current} selectedId={selectedId} level={levelFilter} states={states}
    captions={diagramDescriptions} savedChunks={savedChunks} loading={!activeResult} failed={Boolean(activeResult && "error" in activeResult)}
    progressUnavailable={progressUnavailable} includeListening={prefs.includeListening} select={selectArticle} filter={filterLevel}
    retry={()=>{setResult(null);setAttempt((n)=>n+1);}} toggleRead={toggleRead} saveChunk={saveChunkToFsrs}/>;

  return (
    <div className="space-y-5">
      <PageHeader
        title={collection === "what_if" ? "Nếu như…" : collection === "world" ? "Khám phá thế giới" : "Khám phá văn hóa"}
        subtitle="Đọc bằng tiếng Trung, nghe từng câu và lưu cụm từ."
        actions={
          <Link to="/culture">
            <Button size="sm" variant="secondary">
              Xem văn hóa qua ảnh
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={collection === "world" ? "primary" : "secondary"}
          onClick={() => selectCollection("world")}
        >
          <Globe className="h-3.5 w-3.5" /> Thế giới
        </Button>
        <Button
          size="sm"
          variant={collection === "what_if" ? "primary" : "secondary"}
          onClick={() => selectCollection("what_if")}
        >
          <HelpCircle className="h-3.5 w-3.5" /> Nếu như…
        </Button>
        <Button
          size="sm"
          variant={collection === "culture_discovery" ? "primary" : "secondary"}
          onClick={() => selectCollection("culture_discovery")}
        >
          <Sparkles className="h-3.5 w-3.5" /> Văn hóa
        </Button>
      </div>

      <details className="rounded-xl border border-[var(--border-subtle)] px-3 py-2">
        <summary className="cursor-pointer text-sm font-semibold">Tùy chọn hiển thị</summary>
        <ChineseSupportBar
        showPinyin={showPinyin}
        showVi={showVi}
        onTogglePinyin={setShowPinyin}
        onToggleVi={setShowVi}
        showSimpleChinese={showSimpleZh}
        onToggleSimpleChinese={setShowSimpleZh}
        />
      </details>

      <button type="button" className="text-sm font-semibold underline lg:hidden" onClick={() => document.getElementById("knowledge-index")?.focus()}>Chọn bài khác hoặc lọc HSK ↓</button>
      <div className="grid gap-5 lg:grid-cols-12">
        <aside id="knowledge-index" tabIndex={-1} className="order-2 min-w-0 space-y-2 lg:order-1 lg:col-span-4">
          <h2 className="text-base font-semibold">Chọn bài đọc</h2>
          <div className="flex flex-wrap gap-1.5">
        {[0, 1, 2, 3, 4, 5, 6].map((lv) => (
          <Button
            key={lv}
            size="sm"
            variant={levelFilter === lv ? "primary" : "secondary"}
            onClick={() => filterLevel(lv)}
          >
            {lv === 0 ? "Mọi cấp" : `HSK ${lv}`}
          </Button>
        ))}
      </div>
          <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
          {pool.map((item) => (
            <button
              key={item.id}
              type="button"
              data-article-id={item.id}
              aria-current={current?.id === item.id ? "true" : undefined}
              onClick={() => { if (selectedId !== item.id) selectArticle(item.id); if (window.matchMedia("(max-width: 1023px)").matches) document.getElementById("knowledge-reading")?.focus(); }}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                current?.id === item.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/35"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <Badge tone="jade">{item.domainLabelVi}</Badge>
                <span className="text-[11px] text-[var(--text-muted)]">HSK {item.hskLevel}</span>
              </div>
              <p className="font-hanzi mt-1 text-sm font-bold">{item.titleZh}</p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{item.titleVi}</p>
            </button>
          ))}
        </div>

        </aside>
        <div id="knowledge-reading" tabIndex={-1} className="order-1 min-w-0 space-y-4 lg:order-2 lg:col-span-8">
          {!activeResult && <p role="status">Đang tải bài đọc…</p>}
          {activeResult && "error" in activeResult && (
            <div role="alert">
              <p>Chưa tải được bài đọc. Hãy kiểm tra kết nối hoặc thử lại.</p>
              <Button size="sm" variant="secondary" onClick={() => { setResult(null); setAttempt((n) => n + 1); }}>
                Thử lại
              </Button>
            </div>
          )}
          {activeResult && "articles" in activeResult && !current && (
            <div role="status">
              <p>{selectedId ? "Không tìm thấy bài đọc này." : "Chưa có bài ở cấp độ này."}</p>
              {selectedId && <Button size="sm" variant="secondary" onClick={() => selectArticle(null)}>Về danh sách bài</Button>}
            </div>
          )}
          {progressUnavailable && <p role="status">Bạn vẫn có thể đọc, nhưng hiện không thể lưu tiến độ trên thiết bị này.</p>}
          {current && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="jade">HSK {current.hskLevel}</Badge>
                    <Badge tone="neutral">{current.domainLabelVi}</Badge>
                  </div>
                  <h2 className="font-hanzi mt-1.5 text-2xl font-bold">{current.titleZh}</h2>
                  {showPinyin && (
                    <PinyinText pinyin={current.titlePinyin} className="mt-0.5 block text-sm font-semibold" />
                  )}
                  {showVi && (
                    <p className="mt-0.5 text-sm font-semibold text-[var(--brand-jade)]">{current.titleVi}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <AudioButton
                    textZh={current.coreSentences.map((s) => s.zh).join(" ")}
                    label="Nghe cả bài"
                  />
                  <Button size="sm" variant="secondary" disabled={progressUnavailable} onClick={() => void toggleRead(current)}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {states.get(
                      `${current.collection === "what_if" ? "what_if" : current.collection === "world" ? "world" : "culture"}:${current.id}`
                    )?.consumptionStatus === "read"
                      ? "Đã đọc"
                      : "Đánh dấu đã đọc"}
                  </Button>
                </div>
              </div>

              {current.assetPath && (
                <div className="max-w-md">
                  <VisualAssetFigure key={current.assetPath} assetPath={current.assetPath} altVi={diagramDescriptions[current.id] ?? current.titleVi} captionVi={diagramDescriptions[current.id]} aspectClass={diagramDescriptions[current.id] ? "aspect-[21/8]" : "aspect-[16/10]"} />
                </div>
              )}

              <div className="space-y-3">
                <InteractiveReader
                  sourceId={collection + ":" + current.id}
                  sourceTitle={current.titleVi}
                  level={current.hskLevel}
                  passages={current.coreSentences.map((line) => ({ id:String(line.index), zh:line.zh, pinyin:line.pinyin, vi:line.vi }))}
                  glossary={current.keyChunks}
                  showPinyin={showPinyin}
                  showVi={showVi}
                  includeListening={prefs.includeListening}
                />
                {showSimpleZh && current.coreSentences[0]?.simpleZh && (
                  <p className="font-hanzi rounded-lg bg-[var(--brand-jade-soft)]/30 px-3 py-2 text-xs font-medium text-[var(--brand-jade)]">
                    Diễn đạt ngắn hơn: {current.coreSentences[0].simpleZh} ({current.coreSentences[0].simplePinyin})
                  </p>
                )}
              </div>

              <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-[var(--brand-jade)]">
                  Phân tích khoa học / bối cảnh xác thực & nguồn
                </summary>
                <p className="mt-2 leading-relaxed text-[var(--text-primary)]">
                  {current.deeperScienceOrContextVi}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">Nguồn tham khảo: {current.sourceLabel}</p>
              </details>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <p className="text-xs font-semibold">Cụm từ đáng nhớ theo ngữ cảnh:</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {current.keyChunks.map((kc) => (
                    <div
                      key={kc.zh}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-hanzi text-base font-bold">{kc.zh}</p>
                        <p className="text-[var(--brand-jade)]">{kc.pinyin}</p>
                        <p className="text-[var(--text-secondary)]">{kc.vi}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={progressUnavailable}
                        onClick={() => void saveChunkToFsrs(kc.zh, current.hskLevel)}
                      >
                        {savedChunks[kc.zh] ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        FSRS
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <ChineseTextBlock
                label="Gợi ý tự kể lại / thảo luận"
                zh={current.discussionPrompt.zh}
                pinyin={current.discussionPrompt.pinyin}
                vi={current.discussionPrompt.vi}
                tone="jade"
                showAudio
                size="sm"
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
