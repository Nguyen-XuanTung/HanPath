import { AdaptiveChapterNotes, AdaptiveShelf, MarketChoice } from "./StoryAdaptiveShelf";
import { bowlSeriesId } from "@infra/data/storyFlagships";
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Sparkles,
  Type
} from "lucide-react";
import { db, type ContentStateRecord } from "@db/hanpathDb";
import { reconcileContentRevision } from "@domain/sync/contentRevisionGuard";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { detectGrammarInText } from "@domain/grammar/grammarContextDetector";
import type {
  GrammarPoint,
  HskLevel,
  ReadingPassage,
  StoryItem,
  StorySentence
} from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { useAppState } from "@ui/context/AppStateContext";
import { ChineseSupportBar } from "@ui/components/ChineseSupportBar";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

import { loadStoryById, loadStoryCatalogue, type StoryCatalogue } from "@infra/data/storyV3";
import { InteractiveReader } from "@ui/components/reader/InteractiveReader";

import storyEditorial from "@infra/data/storyEditorial.json";
import "./story-editorial.css";

const shelfNotes:Record<string,{cast:string[];setting:string}> = {...storyEditorial,[bowlSeriesId]:{cast:["Tiểu Vũ","Tiểu Đông","bà cụ","mèo Tiểu Mễ"],setting:"Khu nhà và chợ rau bên kia phố."}};
const editorialArt:Record<string,{file:string;alt:string}> = {
  [bowlSeriesId]:{file:"blue-bowl",alt:"Mèo trắng ngồi cạnh bát xanh trên chiếu nghỉ trước cửa nhà."},
  "ser-07":{file:"mural",alt:"Ba bạn nhỏ nhìn lên bức tranh tường phai màu trong ngõ, bên quán trà của dì Trương."},
  "ser-30":{file:"booth",alt:"Ba phiên dịch viên ngồi trước micro, tai nghe và bản thảo trong buồng kính của hội trường."}
};
const artUrl=(file:string)=>"/assets/stories/editorial/"+file+".svg";
export const StoryLibraryPage: React.FC = () => {
  const { storyId } = useParams();
  const navigate = useNavigate();
  const { prefs, updatePrefs } = useAppState();

  const [catalogue, setCatalogue] = useState<StoryCatalogue | null>(null);
  const [story, setStory] = useState<StoryItem | null>(null);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [limit, setLimit] = useState(36);
  const [sentenceTools, setSentenceTools] = useState(false);
  const activeStory = story?.id === storyId ? story : null;
  const shortStories = useMemo(() => catalogue?.entries.filter(s => !s.seriesId) ?? [], [catalogue]);
  const serialBundle = useMemo(() => ({seriesBibles: catalogue?.seriesBibles ?? [], chapters: catalogue?.entries.filter(s => s.seriesId) ?? []}), [catalogue]);
  const [grammarIndex, setGrammarIndex] = useState<GrammarPoint[]>([]);
  const [legacyReadings, setLegacyReadings] = useState<ReadingPassage[]>([]);
  const [includeLegacy, setIncludeLegacy] = useState(false);

  const [tab, setTab] = useState<"short" | "serial" | "graded">("short");
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [contentStates, setContentStates] = useState<Map<string, ContentStateRecord>>(new Map());

  // Reader settings
  const [justReadMode, setJustReadMode] = useState(true);
  const [showPinyin, setShowPinyin] = useState(prefs.showPinyinDefault ?? true);
  const [showVi, setShowVi] = useState(prefs.showViDefault ?? false);
  const [showSimpleZh, setShowSimpleZh] = useState(false);
  const [readerScale, setReaderScale] = useState<"sm" | "md" | "lg">("md");
  const [gradedBand, setGradedBand] = useState<"default" | "hsk1_2" | "hsk3_4" | "hsk5_6">("default");
  const [revealedSentencePy, setRevealedSentencePy] = useState<Record<number, boolean>>({});
  const [revealedSentenceVi, setRevealedSentenceVi] = useState<Record<number, boolean>>({});
  const [tappedChunk, setTappedChunk] = useState<{
    zh: string;
    pinyin: string;
    vi: string;
    noteVi?: string;
  } | null>(null);
  const [selectedSentenceGrammar, setSelectedSentenceGrammar] = useState<{
    zh: string;
    grammarId: string;
    hskLevel: HskLevel;
    pattern: string;
    simpleMeaningVi: string;
    structureFormula: string;
  } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [savedChunkMap, setSavedChunkMap] = useState<Record<string, boolean>>({});
  const [statusNotice, setStatusNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoadError("");
    void loadStoryCatalogue().then(m => {
      if(active) setCatalogue(m);
    }).catch(() => {if(active) setLoadError("Chưa tải được thư viện truyện. Hãy kiểm tra kết nối hoặc thử lại.");});
    return () => {active = false;};
  }, [retry]);

  useEffect(() => {
    let active = true;
    setLoadError("");
    if (catalogue && storyId) {
      void loadStoryById(storyId, catalogue).then(found => {
        if (!active) return;
        setStory(found);
        if (!found) setLoadError("Không tìm thấy truyện theo liên kết này.");
      }).catch(() => {if(active) setLoadError("Chưa tải được nội dung truyện. Nếu đang ngoại tuyến, hãy thử lại khi có mạng.");});
    }
    return () => {active = false;};
  }, [catalogue, storyId, retry]);
  useEffect(() => {
    let active = true;
    void db.contentStates.where("contentType").equals("story").toArray().then(rows => {
      if(active) setContentStates(current => new Map([...rows.map(s => [s.key,s] as const), ...current]));
    }).catch(() => { /* Reading remains available without personal storage. */ });
    return () => {active = false;};
  }, []);
  useEffect(() => {
    if(!activeStory) return;
    let active = true;
    void loadGrammarIndex().then(g => { if(active) setGrammarIndex(g); }).catch(() => undefined);
    return () => {active = false;};
  },[activeStory]);
  useEffect(() => {
    if (!includeLegacy || legacyReadings.length > 0) return;
    void fetch("/data/readings.json")
      .then((r) => (r.ok ? (r.json() as Promise<ReadingPassage[]>) : []))
      .then(setLegacyReadings);
  }, [includeLegacy, legacyReadings.length]);

  const activeBible = useMemo(() => {
    if (!activeStory?.seriesId) return null;
    return serialBundle.seriesBibles.find((b) => b.seriesId === activeStory.seriesId) ?? null;
  }, [activeStory, serialBundle.seriesBibles]);

  const seriesChapters = useMemo(() => {
    if (!activeStory?.seriesId) return [];
    return serialBundle.chapters
      .filter((c) => c.seriesId === activeStory.seriesId)
      .sort((a, b) => (a.chapterNumber ?? 0) - (b.chapterNumber ?? 0));
  }, [activeStory?.seriesId, serialBundle.chapters]);

  // Reset transient viewer controls cleanly on story switch & mark state as "reading" (never auto-"read")
  useEffect(() => {
    if (!activeStory) return;
    let active = true;
    setTappedChunk(null);
    setSentenceTools(false);
    setStatusNotice("");
    setQuizAnswers({});
    setRevealedSentencePy({});
    setRevealedSentenceVi({});
    setGradedBand("default");
    setSelectedSentenceGrammar(null);

    const stKey = `story:${activeStory.id}`;
    const storyRev = (activeStory as StoryItem & { contentRevision?: number }).contentRevision ?? 1;
    void db.transaction("rw", db.contentStates, async () => {
      const existing = await db.contentStates.get(stKey);
      const restoredBand=activeStory.gradedEditions?.find(g => g.band===existing?.lastPosition.gradedBand)?.band;
      if (active && restoredBand) {
        setGradedBand(restoredBand);
      }
      const reconciled = reconcileContentRevision({ existing, nextRevision: storyRev });
      const next: ContentStateRecord = existing
        ? {
            ...existing,
            consumptionStatus: reconciled.consumptionStatus,
            practiceStatus: reconciled.practiceStatus,
            seenContentRevision: reconciled.seenContentRevision,
            updatedAt: new Date().toISOString()
          }
        : {
            key: stKey,
            contentType: "story",
            contentId: activeStory.id,
            hskLevel: activeStory.hskLevel,
            consumptionStatus: "reading",
            practiceStatus: "none",
            bookmarked: false,
            wantRevisit: false,
            collection: activeStory.genre,
            seenContentRevision: storyRev,
            lastPosition: { sentenceIndex: 0, chapterNumber: activeStory.chapterNumber },
            updatedAt: new Date().toISOString()
          };
      await db.contentStates.put(next);
      setContentStates((prev) => new Map(prev).set(stKey, next));
    }).catch(() => setStatusNotice("Không thể lưu tiến độ trên thiết bị này. Bạn vẫn có thể đọc."));
    return () => { active = false; };
  }, [activeStory]);

  const activeSentences: StorySentence[] = useMemo(() => {
    if (!activeStory) return [];
    if (gradedBand !== "default" && activeStory.gradedEditions?.length) {
      const match = activeStory.gradedEditions.find((g) => g.band === gradedBand);
      if (match) return match.sentences;
    }
    return activeStory.sentences;
  }, [activeStory, gradedBand]);

  const updateStoryState = async (patch: Partial<ContentStateRecord>) => {
    if (!activeStory) return;
    const key = `story:${activeStory.id}`;
    try {
      const next = await db.transaction("rw", db.contentStates, async () => {
        const existing = await db.contentStates.get(key);
        const row: ContentStateRecord = {
          key, contentType: "story", contentId: activeStory.id, hskLevel: activeStory.hskLevel,
          consumptionStatus: "reading", practiceStatus: "none", bookmarked: false, wantRevisit: false,
          collection: activeStory.genre, seenContentRevision: (activeStory as StoryItem & {contentRevision?:number}).contentRevision ?? 1,
          lastPosition: {sentenceIndex:0, chapterNumber:activeStory.chapterNumber},
          ...existing, ...patch, updatedAt: new Date().toISOString()
        };
        await db.contentStates.put(row);
        return row;
      });
      setContentStates(prev => new Map(prev).set(key, next));
    } catch {
      setStatusNotice("Chưa lưu được thay đổi. Dữ liệu đã lưu trước đó không bị thay thế.");
    }
  };

  const handleSaveKeyChunkToFsrs = async (zh: string, level: HskLevel) => {
    const cleanId = `chunk-story-${encodeURIComponent(zh)}`;
    const cards = seedEntityDimensions({
      entityType: "chunk",
      entityId: cleanId,
      hskLevel: level,
      includeListening: prefs.includeListening,
      includeWriting: false
    });
    for (const c of cards) {
      const ex = await db.fsrsCards.get(c.key);
      if (!ex) await db.fsrsCards.put(c);
    }
    setSavedChunkMap((m) => ({ ...m, [zh]: true }));
    setStatusNotice(`Đã lưu cụm "${zh}" vào hàng đợi ôn tập FSRS.`);
  };

  const readerPassages = useMemo(() => activeSentences.map(s => ({
    id: String(s.index), zh: s.zh, pinyin: s.pinyin, vi: s.vi
  })), [activeSentences]);
  const readerGlossary = useMemo(() => activeStory?.keyChunks.map(c => ({zh:c.zh, vi:c.vi, pinyin:c.pinyin})) ?? [], [activeStory]);

  if (loadError) return <div role="alert" className="space-y-3"><p>{loadError}</p><Button onClick={() => setRetry(n => n+1)}>Thử lại</Button> <Link to="/stories">Về thư viện truyện</Link></div>;
  if (!catalogue || (storyId && !activeStory)) return <p role="status">Đang mở thư viện truyện…</p>;
  // READER VIEW WHEN STORY SELECTED
  if (activeStory) {
    const st = contentStates.get(`story:${activeStory.id}`);
    const chapterIdx = seriesChapters.findIndex((c) => c.id === activeStory.id);
    const prevChapter = chapterIdx > 0 ? seriesChapters[chapterIdx - 1] : null;
    const nextChapter = chapterIdx >= 0 && chapterIdx < seriesChapters.length - 1 ? seriesChapters[chapterIdx + 1] : null;
    const art = activeStory.seriesId ? editorialArt[activeStory.seriesId] : undefined;
    const readerBgClass =
      prefs.readerBgMode === "sepia"
        ? "bg-[#F4ECD8] text-[#2B251B]"
        : prefs.readerBgMode === "dark"
        ? "bg-[#111514] text-[#ECEAE2]"
        : "bg-[var(--bg-surface)] text-[var(--text-primary)]";
    const hanziSize =
      readerScale === "sm" ? "text-lg" : readerScale === "lg" ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl";

    return (
      <div className="story-book space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="secondary" onClick={() => navigate("/stories")}>
            <ChevronLeft className="h-4 w-4" />
            Quay lại Thư viện truyện
          </Button>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant={justReadMode ? "primary" : "secondary"}
              onClick={() => setJustReadMode((v) => !v)}
            >
              <Eye className="h-3.5 w-3.5" />
              {justReadMode ? "Công cụ học thêm" : "Ẩn công cụ học"}
            </Button>
            <Button
              size="sm"
              variant={st?.consumptionStatus === "read" ? "primary" : "secondary"}
              onClick={() =>
                void updateStoryState({
                  consumptionStatus: st?.consumptionStatus === "read" ? "reading" : "read"
                })
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {st?.consumptionStatus === "read" ? "Đã đọc" : "Đánh dấu đã đọc"}
            </Button>
            <Button
              size="sm"
              variant={st?.bookmarked ? "primary" : "secondary"}
              onClick={() => void updateStoryState({ bookmarked: !st?.bookmarked })}
            >
              <Bookmark className="h-3.5 w-3.5" />
              {st?.bookmarked ? "Đã lưu" : "Lưu"}
            </Button>
          </div>
        </div>

        {/* Thanh điều khiển đọc sách & hỗ trợ ngữ cảnh */}
        {!justReadMode && (
          <div className="space-y-2">
            <ChineseSupportBar
              showPinyin={showPinyin}
              showVi={showVi}
              onTogglePinyin={setShowPinyin}
              onToggleVi={setShowVi}
              showSimpleChinese={showSimpleZh}
              onToggleSimpleChinese={setShowSimpleZh}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <Type className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                {(["sm", "md", "lg"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setReaderScale(sz)}
                    className={`cursor-pointer rounded border px-2 py-0.5 ${
                      readerScale === sz ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white" : "border-[var(--border-subtle)]"
                    }`}
                  >
                    {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                  </button>
                ))}
                {(["paper", "sepia", "dark"] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => void updatePrefs({ readerBgMode: bg })}
                    className={`cursor-pointer rounded border px-2 py-0.5 ${
                      (prefs.readerBgMode ?? "paper") === bg ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold text-[var(--brand-jade)]" : "border-[var(--border-subtle)]"
                    }`}
                  >
                    {bg === "paper" ? "Giấy sáng" : bg === "sepia" ? "Dịu mắt" : "Nền tối"}
                  </button>
                ))}
              </div>

              {activeStory.gradedEditions && activeStory.gradedEditions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[var(--text-muted)]">Bản dễ/nâng cao:</span>
                  {(["default", ...activeStory.gradedEditions.map((g) => g.band)] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setGradedBand(b)}
                      className={`cursor-pointer rounded border px-2 py-0.5 font-medium ${
                        gradedBand === b ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white" : "border-[var(--border-subtle)]"
                      }`}
                    >
                      {b === "default" ? "Gốc" : b.replace("_", "-").toUpperCase()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {statusNotice && (
          <div className="rounded-lg border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/30 px-3 py-2 text-xs text-[var(--brand-jade)]">
            {statusNotice}
          </div>
        )}

        {/* Nội dung truyện - bố cục dọc Book-Grade */}
        <article className={`space-y-4 rounded-2xl border border-[var(--border-subtle)] p-4 sm:p-6 ${readerBgClass}`}>
          <div className="space-y-1.5 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="jade">HSK {activeStory.hskLevel}</Badge>

              {activeStory.seriesId && <Badge tone="amber">Chương {activeStory.chapterNumber}</Badge>}
            </div>
            <h1 className="font-hanzi text-2xl font-bold sm:text-3xl">{activeStory.titleZh}</h1>
            {(!justReadMode && showPinyin) && (
              <PinyinText pinyin={activeStory.titlePinyin} className="block text-sm font-semibold" />
            )}
            <p className="text-sm font-semibold opacity-85">{activeStory.titleVi}</p>
            <p className="text-xs opacity-75">{activeStory.introVi}</p>
            <div className="pt-1">
              <AudioButton textZh={activeSentences.map((s) => s.zh).join(" ")} label="Nghe cả đoạn truyện (TTS)" />
            </div>
          </div>

          {activeStory.prevChapterSummary && !justReadMode && (
            <div className="rounded-xl border border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/25 p-3 text-xs">
              <p className="font-semibold text-[var(--brand-jade)]">Tóm tắt chương trước (không lộ tình tiết sau):</p>
              <ChineseTextBlock
                zh={activeStory.prevChapterSummary.zh}
                pinyin={activeStory.prevChapterSummary.pinyin}
                vi={activeStory.prevChapterSummary.vi}
                mode={showPinyin && showVi ? "full" : "hanzi_only"}
                size="sm"
              />
            </div>
          )}

          {art && <figure className="story-frontispiece"><img src={artUrl(art.file)} alt={art.alt} /><figcaption>{art.alt}</figcaption></figure>}
          {activeStory.seriesId===bowlSeriesId && <div className="story-editions" aria-label="Chọn bản đọc">
          <button type="button" aria-pressed={gradedBand==="default"} onClick={()=>{setGradedBand("default");void updateStoryState({lastPosition:{...st?.lastPosition,gradedBand:"default",sentenceIndex:0}});}}>Bản đầy đủ</button>
          <button type="button" aria-pressed={gradedBand==="hsk1_2"} onClick={()=>{setGradedBand("hsk1_2");void updateStoryState({lastPosition:{...st?.lastPosition,gradedBand:"hsk1_2",sentenceIndex:0}});}}>Bản dễ có trợ giúp</button>
        </div>}
        <AdaptiveChapterNotes key={activeStory.id+gradedBand} sentences={activeSentences} />
        {activeBible && <details className="story-contents"><summary>Mục lục · {activeBible.titleVi}</summary>
            <p>{shelfNotes[activeBible.seriesId]?.cast.join(" · ")}</p>
            <ol>{seriesChapters.map(c=><li key={c.id}><Link aria-current={activeStory.id===c.id?"page":undefined} to={"/stories/"+c.id}>{c.titleVi}</Link></li>)}</ol>
          </details>}
          {activeStory.assetPath && !art && (
            <div className="max-w-md">
              <VisualAssetFigure assetPath={activeStory.assetPath} altVi={activeStory.titleVi} aspectClass="aspect-[16/10]" />
            </div>
          )}

          <InteractiveReader sourceId={"story:"+activeStory.id+(gradedBand === "default" ? "" : ":"+gradedBand)}
            sourceTitle={activeStory.titleVi} level={activeStory.hskLevel} passages={readerPassages} glossary={readerGlossary}
            showPinyin={justReadMode ? undefined : showPinyin} showVi={justReadMode ? undefined : showVi} includeListening={prefs.includeListening} />
          {!justReadMode && <Button size="sm" variant="secondary" onClick={() => setSentenceTools(v => !v)} aria-expanded={sentenceTools}>
            {sentenceTools ? "Đóng phần phân tích câu" : "Xem cách nói đơn giản và ngữ pháp từng câu"}
          </Button>}
          {!justReadMode && sentenceTools && <div className="space-y-4 leading-relaxed">
            {activeSentences.map((s) => {
              const sentencePyOpen = showPinyin || Boolean(revealedSentencePy[s.index]);
              const sentenceViOpen = showVi || Boolean(revealedSentenceVi[s.index]);
              const sentenceGrammars =
                !justReadMode && grammarIndex.length > 0
                  ? detectGrammarInText(
                      s.zh,
                      grammarIndex,
                      Math.min(6, activeStory.hskLevel + 1) as HskLevel,
                      3
                    )
                  : [];
              return (
                <div key={s.index} className="space-y-1.5 rounded-xl border border-transparent p-2 hover:border-[var(--border-subtle)]">
                  <p className={`font-hanzi font-medium leading-loose ${hanziSize}`}>{s.zh}</p>

                  {sentencePyOpen && <PinyinText pinyin={s.pinyin} className="block text-xs sm:text-sm font-medium" />}
                  {sentenceViOpen && <p className="text-xs sm:text-sm opacity-85">{s.vi}</p>}
                  {showSimpleZh && s.simpleZh && (
                    <p className="font-hanzi rounded bg-[var(--brand-jade-soft)]/30 px-2.5 py-1 text-xs font-medium text-[var(--brand-jade)]">
                      Cách nói dễ hơn: {s.simpleZh} {s.simplePinyin ? `(${s.simplePinyin})` : ""}
                    </p>
                  )}

                  {!justReadMode && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                      <AudioButton textZh={s.zh} label="Nghe câu" />
                      <button
                        type="button"
                        onClick={() => setRevealedSentencePy((p) => ({ ...p, [s.index]: !p[s.index] }))}
                        className="cursor-pointer rounded border border-[var(--border-subtle)] px-2 py-0.5 hover:border-[var(--brand-jade)]"
                      >
                        {sentencePyOpen ? "Ẩn Py" : "Py câu này"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevealedSentenceVi((p) => ({ ...p, [s.index]: !p[s.index] }))}
                        className="cursor-pointer rounded border border-[var(--border-subtle)] px-2 py-0.5 hover:border-[var(--brand-jade)]"
                      >
                        {sentenceViOpen ? "Ẩn Việt" : "Nghĩa câu"}
                      </button>
                      {s.chunks?.map((ch) => (
                        <button
                          key={ch.zh}
                          type="button"
                          onClick={() => setTappedChunk(ch)}
                          className="font-hanzi cursor-pointer rounded border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/30 px-2 py-0.5 font-semibold text-[var(--brand-jade)]"
                        >
                          {ch.zh}
                        </button>
                      ))}
                      {sentenceGrammars.map((m) => (
                        <button
                          key={`${s.index}-${m.grammarId}`}
                          type="button"
                          onClick={() =>
                            setSelectedSentenceGrammar({
                              zh: s.zh,
                              grammarId: m.grammarId,
                              hskLevel: m.hskLevel,
                              pattern: m.pattern,
                              simpleMeaningVi: m.simpleMeaningVi,
                              structureFormula: m.structureFormula
                            })
                          }
                          className="cursor-pointer rounded border border-[var(--accent-amber)]/50 bg-[var(--bg-surface)] px-2 py-0.5 font-medium text-[var(--text-primary)] hover:border-[var(--brand-jade)]"
                        >
                          Ngữ pháp: <span className="font-hanzi font-semibold">{m.matchedText}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>}

          {activeStory.seriesId && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
              <Button
                size="sm"
                variant="secondary"
                disabled={!prevChapter}
                onClick={() => prevChapter && navigate(`/stories/${prevChapter.id}`)}
              >
                <ChevronLeft className="h-4 w-4" />
                Chương trước
              </Button>
              <span className="text-xs opacity-75">
                {activeBible?.titleVi} ({activeStory.chapterNumber}/{seriesChapters.length})
              </span>
              <Button
                size="sm"
                disabled={!nextChapter}
                onClick={() => nextChapter && navigate(`/stories/${nextChapter.id}`)}
              >
                Chương tiếp theo
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </article>

        {activeStory.id === bowlSeriesId+"-6" && <MarketChoice />}
        {/* Bottom-sheet Giải thích ngữ pháp trong câu (ẩn hoàn toàn ở Just Read mode) */}
        {!justReadMode && selectedSentenceGrammar && (
          <Card className="sticky bottom-16 z-20 space-y-2 border-[var(--brand-jade)] shadow-lg lg:bottom-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--brand-jade)]">Giải thích ngữ pháp trong câu</span>
                <Badge tone="jade">HSK {selectedSentenceGrammar.hskLevel}</Badge>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSentenceGrammar(null)}
                className="cursor-pointer text-xs font-semibold underline"
              >
                Đóng
              </button>
            </div>
            <p className="font-hanzi rounded bg-[var(--bg-canvas)] px-2.5 py-1.5 text-sm">{selectedSentenceGrammar.zh}</p>
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                <span className="font-hanzi text-[var(--brand-jade)]">
                  {selectedSentenceGrammar.pattern}
                </span>{" "}
                - {selectedSentenceGrammar.simpleMeaningVi}
              </p>
              <p className="font-mono-code text-[11px] text-[var(--text-secondary)]">
                Công thức: {selectedSentenceGrammar.structureFormula}
              </p>
            </div>
            <Link
              to={`/grammar?id=${selectedSentenceGrammar.grammarId}`}
              className="inline-flex items-center rounded-md bg-[var(--brand-jade)] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Mở bài chi tiết trong Cẩm nang
            </Link>
          </Card>
        )}

        {/* Bottom-sheet / Card tra nhanh cụm từ không làm mất vị trí đọc */}
        {!justReadMode && tappedChunk && (
          <Card className="sticky bottom-16 z-20 space-y-2 border-[var(--brand-jade)] shadow-lg lg:bottom-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--brand-jade)]">Giải thích cụm từ ngữ cảnh</span>
              <button
                type="button"
                onClick={() => setTappedChunk(null)}
                className="cursor-pointer text-xs font-semibold underline"
              >
                Đóng
              </button>
            </div>
            <ChineseTextBlock
              zh={tappedChunk.zh}
              pinyin={tappedChunk.pinyin}
              vi={tappedChunk.vi}
              showAudio
              size="sm"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleSaveKeyChunkToFsrs(tappedChunk.zh, activeStory.hskLevel)}
            >
              {savedChunkMap[tappedChunk.zh] ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {savedChunkMap[tappedChunk.zh] ? "Đã lưu vào FSRS" : "Lưu cụm vào FSRS"}
            </Button>
          </Card>
        )}

        {/* Cụm từ đáng chú ý, Ngữ pháp xuất hiện & Đọc hiểu / Kể lại TÙY CHỌN */}
        {!justReadMode && (
          <Card className="space-y-3">
            {grammarIndex.length > 0 && (() => {
              const storyMatches = detectGrammarInText(
                activeSentences.map((s) => s.zh).join(" "),
                grammarIndex,
                Math.min(6, activeStory.hskLevel + 1) as HskLevel,
                8
              );
              if (storyMatches.length === 0) return null;
              return (
                <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <summary className="cursor-pointer font-bold text-[var(--brand-jade)]">
                    Ngữ pháp xuất hiện trong truyện ({storyMatches.length} cấu trúc)
                  </summary>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {storyMatches.map((m) => (
                      <Link
                        key={m.grammarId}
                        to={`/grammar?id=${m.grammarId}`}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 hover:border-[var(--brand-jade)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-hanzi font-bold text-[var(--text-primary)]">
                            {m.pattern}
                          </span>
                          <Badge tone="neutral">HSK {m.hskLevel}</Badge>
                        </div>
                        <p className="mt-0.5 text-[var(--text-secondary)]">{m.simpleMeaningVi}</p>
                      </Link>
                    ))}
                  </div>
                </details>
              );
            })()}
            <h2 className="text-sm font-bold">Cụm từ quan trọng & Luyện thêm (tùy chọn)</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {activeStory.keyChunks.map((kc) => (
                <div key={kc.zh} className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <ChineseTextBlock zh={kc.zh} pinyin={kc.pinyin} vi={kc.vi} showAudio size="sm" />
                  <p className="text-[var(--text-secondary)]">{kc.explanationVi}</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleSaveKeyChunkToFsrs(kc.zh, activeStory.hskLevel)}
                  >
                    {savedChunkMap[kc.zh] ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    Lưu cụm vào FSRS
                  </Button>
                </div>
              ))}
            </div>

            {activeStory.optionalQuestions.map((q) => {
              const chosen = quizAnswers[q.id];
              const answered = chosen !== undefined;
              return (
                <div key={q.id} className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <p className="font-semibold">{q.promptVi}</p>
                  <div className="space-y-1.5">
                    {q.options.map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setQuizAnswers((p) => ({ ...p, [q.id]: idx }))}
                        className={`block w-full cursor-pointer rounded-lg border px-3 py-2 text-left ${
                          chosen === idx
                            ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/35 font-semibold"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {answered && (
                    <CorrectiveFeedbackCard
                      isCorrect={chosen === q.correctIndex}
                      promptVi={q.promptVi}
                      userAnswer={q.options[chosen] ?? ""}
                      correctAnswer={q.options[q.correctIndex] ?? ""}
                      explanationVi={q.explanationVi}
                      evidenceQuote={{
                        zh: q.evidenceQuoteZh,
                        pinyin: q.evidenceQuotePinyin ?? "",
                        vi: q.evidenceQuoteVi ?? ""
                      }}
                      onRetry={() =>
                        setQuizAnswers((p) => {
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
          </Card>
        )}
      </div>
    );
  }

  // LIBRARY BROWSER VIEW
  const visibleShort = shortStories.filter((s) => {
    if (tab === "graded" && !s.graded) return false;
    if (levelFilter > 0 && s.hskLevel !== levelFilter) return false;
    if (genreFilter !== "all" && s.genre !== genreFilter) return false;
    return true;
  });

  const visibleSerials = serialBundle.seriesBibles.filter(
    (b) => levelFilter === 0 || b.primaryHskLevel === levelFilter
  );

  const resume = Array.from(contentStates.values()).filter(row=>row.consumptionStatus==="reading" && catalogue.entries.some(e=>e.id===row.contentId)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
  const last = resume && catalogue.entries.find(e=>e.id===resume.contentId);
  const chapterStart=(chapterIds:string[])=> {
    const inProgress=chapterIds.map(id=>contentStates.get("story:"+id)).filter((r):r is ContentStateRecord=>Boolean(r && r.consumptionStatus==="reading")).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
    return inProgress?.contentId ?? chapterIds.find(id=>contentStates.get("story:"+id)?.consumptionStatus!=="read") ?? chapterIds[0];
  };
  return (
    <div className="story-library space-y-5">
      <header className="story-library-head"><small>HANPATH / TỦ SÁCH</small><h1>Thư viện truyện tiếng Trung</h1><p>Chọn một câu chuyện để theo cùng nhân vật qua từng chương.</p>
      {last && <Link className="story-resume" to={"/stories/"+last.id}>Đọc tiếp: {last.titleVi} <span aria-hidden="true">→</span></Link>}</header>
      <AdaptiveShelf catalogue={catalogue} chapterStart={chapterStart} />
      <section aria-label="Tủ sách chọn lọc" className="story-picks">{["ser-07","ser-30"].map(id=>{
        const book=serialBundle.seriesBibles.find(b=>b.seriesId===id); if(!book)return null;
        return <Link className="story-pick" key={id} to={"/stories/"+chapterStart(book.chapterIds)}><img src={artUrl(editorialArt[id]!.file)} alt={editorialArt[id]!.alt}/>
        <div><small>HSK {book.primaryHskLevel} · {book.totalChapters} chương</small><h2 lang="zh-Hans">{book.titleZh}</h2><h3>{book.titleVi}</h3><p>{book.premiseVi}</p><strong>Mở sách →</strong></div></Link>;
      })}</section>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="min-h-11" variant={tab === "short" ? "primary" : "secondary"} onClick={() => setTab("short")}>
          <BookOpen className="h-3.5 w-3.5" /> Truyện ngắn ({shortStories.length})
        </Button>
        <Button size="sm" className="min-h-11" variant={tab === "serial" ? "primary" : "secondary"} onClick={() => setTab("serial")}>
          Truyện nhiều chương ({serialBundle.seriesBibles.length})
        </Button>
        <Button size="sm" className="min-h-11" variant={tab === "graded" ? "primary" : "secondary"} onClick={() => setTab("graded")}>
          <Sparkles className="h-3.5 w-3.5" /> Truyện đa cấp độ ({shortStories.filter(s => s.graded).length})
        </Button>

        <Button
          size="sm"
          variant={includeLegacy ? "primary" : "secondary"}
          onClick={() => setIncludeLegacy((v) => !v)}
          className="ml-auto min-h-11"
        >
          {includeLegacy ? "Ẩn kho Đọc hiểu HSK cũ" : "Hiện thêm 432 bài Đọc hiểu HSK"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {[0, 1, 2, 3, 4, 5, 6].map((lv) => (
          <Button
            key={lv} className="min-h-11"
            size="sm"
            variant={levelFilter === lv ? "primary" : "secondary"}
            onClick={() => setLevelFilter(lv)}
          >
            {lv === 0 ? "Mọi cấp" : `HSK ${lv}`}
          </Button>
        ))}
        {tab !== "serial" && (
          <select
            aria-label="Lọc thể loại truyện"
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            className="min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
          >
            <option value="all">Tất cả thể loại</option>
            {Array.from(new Set(shortStories.map((s) => s.genre))).map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}
      </div>

      {tab === "serial" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleSerials.map((sb) => (
            <Card key={sb.seriesId} className="story-shelf-book space-y-2">
              <div className="story-jacket" aria-hidden="true">{editorialArt[sb.seriesId]
                ? <img loading="lazy" src={artUrl(editorialArt[sb.seriesId]!.file)} alt=""/>
                : <><span>HANPATH · TỦ SÁCH</span><b lang="zh-Hans">{sb.titleZh}</b><small>卷 {String(serialBundle.seriesBibles.indexOf(sb)+1).padStart(2,"0")}</small></>}</div>
              <div className="flex items-center justify-between">
                <Badge tone="jade">HSK {sb.primaryHskLevel}</Badge>
                <Badge tone="amber">{sb.totalChapters} chương</Badge>
              </div>
              <h2 className="font-hanzi text-xl font-bold">{sb.titleZh}</h2>
              <PinyinText pinyin={sb.titlePinyin} className="block text-xs font-semibold" />
              <p className="text-sm font-semibold text-[var(--brand-jade)]">{sb.titleVi}</p>
              <p className="text-xs text-[var(--text-secondary)]">{sb.premiseVi}</p>
              <p className="text-xs">{shelfNotes[sb.seriesId]?.cast.join(" · ")}</p>
              <details className="story-contents"><summary>Mục lục và bối cảnh</summary><p>{shelfNotes[sb.seriesId]?.setting}</p><ol>{sb.chapterIds.map((id,i)=><li key={id}><Link to={"/stories/"+id}>{catalogue.entries.find(e=>e.id===id)?.titleVi ?? "Chương "+(i+1)}</Link></li>)}</ol></details>
              <small>{sb.chapterIds.filter(id=>contentStates.get("story:"+id)?.consumptionStatus==="read").length}/{sb.totalChapters} chương đã đọc</small>
              <Button size="sm" className="min-h-11" onClick={() => navigate(`/stories/${chapterStart(sb.chapterIds)}`)}>
                {sb.chapterIds.some(id=>contentStates.has("story:"+id)) ? "Tiếp tục đọc" : "Bắt đầu đọc"}
              </Button>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleShort.slice(0, limit).map((st) => {
            const state = contentStates.get(`story:${st.id}`);
            return (
              <Card key={st.id} className="flex flex-col justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <Badge tone="jade">HSK {st.hskLevel}</Badge>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {state?.consumptionStatus === "read"
                        ? "Đã đọc"
                        : state?.consumptionStatus === "reading"
                        ? "Đang đọc"
                        : "Chưa đọc"}
                    </span>
                  </div>
                  <h2 className="font-hanzi text-lg font-bold">{st.titleZh}</h2>
                  <p className="text-sm font-semibold text-[var(--brand-jade)]">{st.titleVi}</p>{st.id==="story-0173" && <p className="text-xs">Có thêm từ về lập trình và nộp bài.</p>}
                </div>
                <Button size="sm" className="min-h-11" variant="secondary" onClick={() => navigate(`/stories/${st.id}`)}>
                  Đọc truyện
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {tab !== "serial" && visibleShort.length > limit && <Button className="min-h-11" variant="secondary" onClick={() => setLimit(n => n+36)}>Xem thêm truyện</Button>}

      {includeLegacy && legacyReadings.length > 0 && (
        <Card className="space-y-2 text-xs">
          <p className="font-bold">Kho bài đọc HSK hiện có (Reading Studio cũ - {legacyReadings.length} bài)</p>
          <p className="text-[var(--text-secondary)]">
            Để làm bài đọc hiểu theo định dạng HSK, mở trực tiếp{" "}
            <button type="button" onClick={() => navigate("/reading")} className="min-h-11 cursor-pointer font-semibold text-[var(--brand-jade)] underline">
              Phòng luyện đọc hiểu HSK (/reading)
            </button>
            .
          </p>
        </Card>
      )}
    </div>
  );
};
