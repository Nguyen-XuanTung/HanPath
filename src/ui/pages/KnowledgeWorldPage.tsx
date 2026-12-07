import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, CheckCircle2, Globe, HelpCircle, Plus, Sparkles } from "lucide-react";
import { db, type ContentStateRecord } from "@db/hanpathDb";
import { reconcileContentRevision } from "@domain/sync/contentRevisionGuard";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import type { HskLevel, KnowledgeArticle } from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { ChineseSupportBar } from "@ui/components/ChineseSupportBar";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

interface KnowledgeWorldPageProps {
  defaultCollection: "world" | "what_if";
}

export const KnowledgeWorldPage: React.FC<KnowledgeWorldPageProps> = ({ defaultCollection }) => {
  const [searchParams] = useSearchParams();
  const { prefs } = useAppState();
  const [collection, setCollection] = useState<"world" | "what_if" | "culture_discovery">(defaultCollection);
  const [worldItems, setWorldItems] = useState<KnowledgeArticle[]>([]);
  const [whatIfItems, setWhatIfItems] = useState<KnowledgeArticle[]>([]);
  const [cultureItems, setCultureItems] = useState<KnowledgeArticle[]>([]);
  const [selectedId, setSelectedId] = useState<string>(searchParams.get("id") ?? "");
  const [levelFilter, setLevelFilter] = useState<number>(0);

  const [showPinyin, setShowPinyin] = useState(prefs.showPinyinDefault ?? true);
  const [showVi, setShowVi] = useState(prefs.showViDefault ?? true);
  const [showSimpleZh, setShowSimpleZh] = useState(false);
  const [savedChunks, setSavedChunks] = useState<Record<string, boolean>>({});
  const [states, setStates] = useState<Map<string, ContentStateRecord>>(new Map());

  useEffect(() => {
    setCollection(defaultCollection);
  }, [defaultCollection]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/data/discovery/world-articles.json").then((r) => (r.ok ? (r.json() as Promise<KnowledgeArticle[]>) : [])),
      fetch("/data/discovery/what-if.json").then((r) => (r.ok ? (r.json() as Promise<KnowledgeArticle[]>) : [])),
      fetch("/data/discovery/culture-discovery.json").then((r) => (r.ok ? (r.json() as Promise<KnowledgeArticle[]>) : [])),
      db.contentStates.toArray()
    ]).then(([wd, wi, cu, stRows]) => {
      if (!active) return;
      setWorldItems(wd);
      setWhatIfItems(wi);
      setCultureItems(cu);
      setStates(new Map(stRows.map((s) => [s.key, s])));
    });
    return () => {
      active = false;
    };
  }, []);

  const pool = useMemo(() => {
    const base =
      collection === "world" ? worldItems : collection === "what_if" ? whatIfItems : cultureItems;
    return levelFilter > 0 ? base.filter((x) => x.hskLevel === levelFilter) : base;
  }, [collection, worldItems, whatIfItems, cultureItems, levelFilter]);

  const current = useMemo(
    () => pool.find((x) => x.id === selectedId) ?? pool[0] ?? null,
    [pool, selectedId]
  );

  const toggleRead = async (art: KnowledgeArticle) => {
    const rawRev = (art as KnowledgeArticle & { contentRevision?: number }).contentRevision ?? 1;
    const key = `${art.collection === "what_if" ? "what_if" : art.collection === "world" ? "world" : "culture"}:${art.id}`;
    const prev = states.get(key);
    const reconciled = reconcileContentRevision({ existing: prev, nextRevision: rawRev });
    const next: ContentStateRecord = {
      key,
      contentType: art.collection === "what_if" ? "what_if" : art.collection === "world" ? "world" : "culture",
      contentId: art.id,
      hskLevel: art.hskLevel,
      consumptionStatus: reconciled.consumptionStatus === "read" ? "reading" : "read",
      practiceStatus: "none",
      bookmarked: prev?.bookmarked ?? false,
      wantRevisit: prev?.wantRevisit ?? false,
      collection: art.domainTag,
      seenContentRevision: rawRev,
      lastPosition: {},
      updatedAt: new Date().toISOString()
    };
    await db.contentStates.put(next);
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Học tiếng Trung qua Khoa học, What If? & Văn hóa"
        subtitle="Giải thích chủ đề thú vị bằng tiếng Trung rõ ràng cho cấp độ sơ trung cấp (ưu tiên HSK 2-3), kiểm chứng logic khoa học và không bắt làm bài kiểm tra sau mỗi bài."
        actions={
          <Link to="/culture">
            <Button size="sm" variant="secondary">
              Mở 211 bài ảnh thật Culture Explorer
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={collection === "world" ? "primary" : "secondary"}
          onClick={() => {
            setCollection("world");
            setSelectedId("");
          }}
        >
          <Globe className="h-3.5 w-3.5" /> Discover the World ({worldItems.length})
        </Button>
        <Button
          size="sm"
          variant={collection === "what_if" ? "primary" : "secondary"}
          onClick={() => {
            setCollection("what_if");
            setSelectedId("");
          }}
        >
          <HelpCircle className="h-3.5 w-3.5" /> What If? 如果……会怎么样 ({whatIfItems.length})
        </Button>
        <Button
          size="sm"
          variant={collection === "culture_discovery" ? "primary" : "secondary"}
          onClick={() => {
            setCollection("culture_discovery");
            setSelectedId("");
          }}
        >
          <Sparkles className="h-3.5 w-3.5" /> Culture Discovery ({cultureItems.length})
        </Button>
      </div>

      <ChineseSupportBar
        showPinyin={showPinyin}
        showVi={showVi}
        onTogglePinyin={setShowPinyin}
        onToggleVi={setShowVi}
        showSimpleChinese={showSimpleZh}
        onToggleSimpleChinese={setShowSimpleZh}
      />

      <div className="flex flex-wrap gap-1.5">
        {[0, 2, 3, 4, 5].map((lv) => (
          <Button
            key={lv}
            size="sm"
            variant={levelFilter === lv ? "primary" : "secondary"}
            onClick={() => setLevelFilter(lv)}
          >
            {lv === 0 ? "Mọi cấp" : `HSK ${lv}`}
          </Button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {pool.slice(0, 60).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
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

        <div className="space-y-4 lg:col-span-8">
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
                  <Button size="sm" variant="secondary" onClick={() => void toggleRead(current)}>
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
                  <VisualAssetFigure assetPath={current.assetPath} altVi={current.titleVi} aspectClass="aspect-[16/10]" />
                </div>
              )}

              <div className="space-y-3">
                {current.coreSentences.map((s) => (
                  <ChineseTextBlock
                    key={s.index}
                    zh={s.zh}
                    pinyin={s.pinyin}
                    vi={s.vi}
                    mode={
                      showPinyin && showVi
                        ? "full"
                        : showPinyin
                        ? "hanzi_pinyin"
                        : showVi
                        ? "hanzi_vi"
                        : "hanzi_only"
                    }
                    showAudio
                    size="md"
                  />
                ))}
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
