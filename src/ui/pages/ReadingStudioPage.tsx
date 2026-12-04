import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookOpen,
  GitBranch,
  Highlighter,
  Maximize2,
  Minimize2,
  Plus,
  Scissors,
  StickyNote
} from "lucide-react";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { isCjk } from "@domain/segmentation/segmenter";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type { FSRSCardState, HskLevel, ReadingPassage, VocabEntry } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

const GENRE_LABELS_VI: Record<string, string> = {
  dialogue: "Hội thoại",
  short_story: "Truyện ngắn",
  chat_message: "Tin nhắn",
  letter: "Thư tay",
  notice: "Thông báo",
  email: "Email",
  diary: "Nhật ký",
  introduction: "Bài giới thiệu",
  manual: "Hướng dẫn",
  news_article: "Bài báo",
  argumentative_essay: "Bài nghị luận",
  popular_science: "Khoa học phổ thông",
  culture: "Văn hóa",
  multi_chapter_story: "Truyện nhiều chương"
};

export const ReadingStudioPage: React.FC = () => {
  const { prefs } = useAppState();
  const [readings, setReadings] = useState<ReadingPassage[]>([]);
  const [vocabBySimp, setVocabBySimp] = useState<Map<string, VocabEntry>>(new Map());
  const [fsrsCards, setFsrsCards] = useState<FSRSCardState[]>([]);
  const [levelFilter, setLevelFilter] = useState<number>(prefs.currentEstimatedLevel);
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [seriesFilter, setSeriesFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string>("");
  const [retellDraft, setRetellDraft] = useState<string>("");
  const [retellFeedback, setRetellFeedback] = useState<string | null>(null);
  const [discussDraft, setDiscussDraft] = useState<string>("");
  const [discussFeedback, setDiscussFeedback] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState<boolean>(true);
  const [showTranslation, setShowTranslation] = useState<boolean>(false);
  const [revealedSentPinyin, setRevealedSentPinyin] = useState<Record<number, boolean>>({});
  const [revealedSentVi, setRevealedSentVi] = useState<Record<number, boolean>>({});
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const [tappedToken, setTappedToken] = useState<{
    token: string;
    vocab: VocabEntry | null;
    sentenceIndex: number;
    tokenIndex: number;
  } | null>(null);
  const [customSegments, setCustomSegments] = useState<Record<number, string[]>>({});
  const [highlights, setHighlights] = useState<number[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [evidenceSentence, setEvidenceSentence] = useState<number | null>(null);
  const [noteText, setNoteText] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(1);
  const timerStartRef = useRef<number>(Date.now());

  useEffect(() => {
    void Promise.all([
      fetch("/data/readings.json").then((r) => r.json() as Promise<ReadingPassage[]>),
      fetch("/data/vocab/hsk-all.json").then((r) => r.json() as Promise<VocabEntry[]>),
      db.fsrsCards.where("entityType").equals("vocab").toArray()
    ]).then(([rds, vocs, cards]) => {
      setReadings(rds);
      const map = new Map<string, VocabEntry>();
      for (const v of vocs) {
        if (!map.has(v.simplified)) map.set(v.simplified, v);
      }
      setVocabBySimp(map);
      setFsrsCards(cards);
      if (rds[0]) setSelectedId(rds[0].id);
    });
  }, []);

  const seriesList = useMemo(() => {
    const map = new Map<string, { seriesId: string; hskLevel: number; label: string }>();
    for (const r of readings) {
      if (r.seriesId && !map.has(r.seriesId)) {
        map.set(r.seriesId, {
          seriesId: r.seriesId,
          hskLevel: r.hskLevel,
          label: r.titleVi.split(" - Chương")[0] ?? r.seriesId
        });
      }
    }
    return Array.from(map.values());
  }, [readings]);

  const filteredReadings = useMemo(
    () =>
      readings.filter((r) => {
        if (levelFilter > 0 && r.hskLevel !== levelFilter) return false;
        if (genreFilter !== "all" && r.genre !== genreFilter) return false;
        if (seriesFilter !== "all" && r.seriesId !== seriesFilter) return false;
        return true;
      }),
    [readings, levelFilter, genreFilter, seriesFilter]
  );

  const current = useMemo(
    () => filteredReadings.find((r) => r.id === selectedId) ?? filteredReadings[0] ?? null,
    [filteredReadings, selectedId]
  );

  const currentSeriesChapters = useMemo(() => {
    if (!current?.seriesId) return [];
    return readings
      .filter((r) => r.seriesId === current.seriesId)
      .sort((a, b) => (a.chapterNumber ?? 0) - (b.chapterNumber ?? 0));
  }, [readings, current?.seriesId]);

  useEffect(() => {
    if (!current) return;
    timerStartRef.current = Date.now();
    setElapsedSec(1);
    setTappedToken(null);
    setEvidenceSentence(null);
    setQuizAnswers({});
    setRevealedSentPinyin({});
    setRevealedSentVi({});
    setRetellDraft("");
    setRetellFeedback(null);
    setDiscussDraft("");
    setDiscussFeedback(null);

    void db.readingHistory.get(current.id).then((hist) => {
      setCustomSegments(hist?.customSegments ?? {});
      setHighlights(hist?.highlights.map((h) => h.sentenceIndex) ?? []);
    });

    const interval = window.setInterval(() => {
      setElapsedSec(Math.max(1, Math.floor((Date.now() - timerStartRef.current) / 1000)));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [current]);

  const vocabStats = useMemo(() => {
    if (!current) return { knownPct: 0, outOfLevelPct: 0, totalWords: 0 };
    const knownEntityIds = new Set(fsrsCards.filter((c) => c.reps >= 1).map((c) => c.entityId));
    let total = 0;
    let known = 0;
    let outOfLevel = 0;
    for (const s of current.sentences) {
      const segs = customSegments[s.index] ?? s.segments;
      for (const tok of segs) {
        if (!Array.from(tok).some((c) => isCjk(c))) continue;
        total++;
        const v = vocabBySimp.get(tok);
        if (v) {
          if (knownEntityIds.has(v.id) || v.hskLevel < prefs.currentEstimatedLevel) {
            known++;
          }
          if (v.hskLevel > current.hskLevel) {
            outOfLevel++;
          }
        } else {
          outOfLevel++;
        }
      }
    }
    return {
      knownPct: total > 0 ? Math.round((known / total) * 100) : 0,
      outOfLevelPct: total > 0 ? Math.round((outOfLevel / total) * 100) : 0,
      totalWords: total
    };
  }, [current, customSegments, fsrsCards, vocabBySimp, prefs.currentEstimatedLevel]);

  const cpm = current ? Math.round((current.charCount / Math.max(1, elapsedSec)) * 60) : 0;

  const saveWordToFSRS = async (v: VocabEntry) => {
    const now = new Date().toISOString();
    const cards = seedEntityDimensions({
      entityType: "vocab",
      entityId: v.id,
      hskLevel: v.hskLevel,
      includeListening: prefs.includeListening,
      includeWriting: v.hskLevel >= 2,
      nowIso: now
    });
    for (const card of cards) {
      const exists = await db.fsrsCards.get(card.key);
      if (!exists) await db.fsrsCards.put(card);
    }
    setStatusMsg(`Đã lưu "${v.simplified}" vào sổ từ và hàng đợi ôn FSRS 8 chiều.`);
  };

  const toggleHighlightSentence = async (sentIdx: number) => {
    if (!current) return;
    const next = highlights.includes(sentIdx)
      ? highlights.filter((i) => i !== sentIdx)
      : [...highlights, sentIdx];
    setHighlights(next);
    await db.readingHistory.put({
      passageId: current.id,
      hskLevel: current.hskLevel,
      completed: false,
      cpm,
      quizScore: 0,
      quizTotal: current.questions.length,
      highlights: next.map((idx) => ({
        sentenceIndex: idx,
        text: current.sentences[idx]?.zh ?? ""
      })),
      customSegments,
      lastReadAt: new Date().toISOString()
    });
  };

  const handleSplitTappedToken = async () => {
    if (!current || !tappedToken) return;
    const chars = Array.from(tappedToken.token);
    if (chars.length < 2) return;
    const s = current.sentences[tappedToken.sentenceIndex];
    if (!s) return;
    const segs = [...(customSegments[s.index] ?? s.segments)];
    segs.splice(tappedToken.tokenIndex, 1, ...chars);
    const nextCustom = { ...customSegments, [s.index]: segs };
    setCustomSegments(nextCustom);
    setTappedToken(null);
    await db.readingHistory.put({
      passageId: current.id,
      hskLevel: current.hskLevel,
      completed: false,
      cpm,
      quizScore: 0,
      quizTotal: current.questions.length,
      highlights: highlights.map((idx) => ({
        sentenceIndex: idx,
        text: current.sentences[idx]?.zh ?? ""
      })),
      customSegments: nextCustom,
      lastReadAt: new Date().toISOString()
    });
    setStatusMsg(`Đã tách từ "${tappedToken.token}" thành từng chữ theo chỉnh sửa của bạn.`);
  };

  const handleBookmarkReading = async () => {
    if (!current) return;
    await db.bookmarks.put({
      id: `bm-read-${current.id}`,
      entityType: "reading",
      entityId: current.id,
      label: `${current.titleZh} (${current.titleVi})`,
      collection: `HSK ${current.hskLevel}`,
      createdAt: new Date().toISOString()
    });
    setStatusMsg("Đã đánh dấu bài đọc.");
  };

  const handleSaveNote = async () => {
    if (!current || !noteText.trim()) return;
    await db.notes.put({
      id: `note-read-${current.id}`,
      entityType: "reading",
      entityId: current.id,
      title: `Ghi chú bài đọc: ${current.titleVi}`,
      content: noteText.trim(),
      tags: [`HSK ${current.hskLevel}`, current.genre],
      updatedAt: new Date().toISOString()
    });
    setStatusMsg("Đã lưu ghi chú bài đọc.");
  };

  const handleAnswerQuiz = async (qId: string, optIdx: number, correctIdx: number, sentIdx: number) => {
    setQuizAnswers((prev) => ({ ...prev, [qId]: optIdx }));
    setEvidenceSentence(sentIdx);
    if (!current) return;
    if (optIdx !== correctIdx) {
      const q = current.questions.find((x) => x.id === qId);
      const evSent = q ? current.sentences[q.evidenceSentenceIndex] : undefined;
      const now = new Date().toISOString();
      await db.errors.put({
        id: `err-read-${qId}`,
        module: "reading",
        category: "reading_misinterpretation",
        hskLevel: current.hskLevel,
        originalInput: q?.options[optIdx] ?? "",
        originalPinyin: q?.optionsMeta?.[optIdx]?.pinyin,
        originalVi: q?.optionsMeta?.[optIdx]?.vi,
        correctedAnswer: q?.options[correctIdx] ?? "",
        correctedPinyin: q?.optionsMeta?.[correctIdx]?.pinyin,
        correctedVi: q?.optionsMeta?.[correctIdx]?.vi,
        sourceSentenceZh: q?.evidenceQuoteZh ?? evSent?.zh,
        sourceSentencePinyin: q?.evidenceQuotePinyin ?? evSent?.pinyin,
        sourceSentenceVi: q?.evidenceQuoteVi ?? evSent?.vi,
        questionId: qId,
        explanationVi: `${q?.explanationVi ?? ""} Bằng chứng: ${q?.evidenceQuoteZh ?? ""}`,
        relatedKnowledgeId: current.id,
        relatedKnowledgeLabel: current.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-canvas)] p-6" : "space-y-6"}>
      <PageHeader
        title="Xưởng đọc hiểu"
        subtitle="Bài đọc phân cấp HSK 1 đến 6 đủ 14 thể loại. Bấm vào từng từ để tra nghĩa theo ngữ cảnh, tách từ linh hoạt và xem bằng chứng cho mọi câu hỏi."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setShowPinyin((v) => !v)}>
              {showPinyin ? "Ẩn Pinyin" : "Hiện Pinyin"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setShowTranslation((v) => !v)}>
              {showTranslation ? "Ẩn bản dịch" : "Hiện bản dịch"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setFullscreen((f) => !f)}>
              {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
            </Button>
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

      {!fullscreen && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={levelFilter === 0 ? "primary" : "secondary"}
            onClick={() => setLevelFilter(0)}
          >
            Tất cả cấp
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
          <select
            aria-label="Lọc theo thể loại bài đọc"
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            className="ml-auto max-w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
          >
            <option value="all">Tất cả 14 thể loại</option>
            {Object.entries(GENRE_LABELS_VI).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {!fullscreen && (
          <div className="min-w-0 max-h-[600px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
            {filteredReadings.slice(0, 80).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                  current?.id === r.id
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="jade">HSK {r.hskLevel}</Badge>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {GENRE_LABELS_VI[r.genre] ?? r.genre}
                  </span>
                </div>
                <p className="font-hanzi mt-1 text-base font-bold">{r.titleZh}</p>
                <p className="text-xs text-[var(--text-secondary)]">{r.titleVi}</p>
              </button>
            ))}
          </div>
        )}

        <div className={fullscreen ? "mx-auto w-full min-w-0 max-w-4xl lg:col-span-12" : "min-w-0 space-y-4 lg:col-span-8"}>
          {seriesList.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">Truyện nhiều chương (12 bộ):</span>
              <select
                aria-label="Chọn series truyện nhiều chương"
                value={seriesFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setSeriesFilter(val);
                  if (val !== "all") {
                    setGenreFilter("all");
                    setLevelFilter(0);
                    const firstChap = readings.find((r) => r.seriesId === val);
                    if (firstChap) setSelectedId(firstChap.id);
                  }
                }}
                className="w-full max-w-full sm:w-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
              >
                <option value="all">Xem tất cả bài đọc & truyện ({readings.length})</option>
                {seriesList.map((sr) => (
                  <option key={sr.seriesId} value={sr.seriesId}>
                    HSK {sr.hskLevel} - {sr.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {current ? (
            <>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="jade">HSK {current.hskLevel}</Badge>
                      <Badge tone="neutral">{GENRE_LABELS_VI[current.genre] ?? current.genre}</Badge>
                      <Badge tone="neutral">{current.charCount} chữ</Badge>
                      <Badge tone="amber">Tốc độ: {cpm} chữ/phút</Badge>
                      <Badge tone="neutral">Đã biết: {vocabStats.knownPct}%</Badge>
                      <Badge tone="neutral">Ngoài cấp: {vocabStats.outOfLevelPct}%</Badge>
                    </div>
                    <h2 className="font-hanzi mt-2 text-2xl font-bold">{current.titleZh}</h2>
                    {showPinyin && <PinyinText pinyin={current.titlePinyin} className="text-xs" />}
                    <p className="text-sm text-[var(--text-secondary)]">{current.titleVi}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <AudioButton
                      textZh={current.sentences.map((s) => s.zh).join(" ")}
                      label="Nghe cả bài"
                    />
                    <Button size="sm" variant="secondary" onClick={() => void handleBookmarkReading()}>
                      <Bookmark className="h-3.5 w-3.5" />
                      Đánh dấu
                    </Button>
                  </div>
                </div>

                {currentSeriesChapters.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[var(--bg-canvas)] p-2.5 text-xs">
                    <span className="mr-1 font-semibold text-[var(--text-secondary)]">Các chương:</span>
                    {currentSeriesChapters.map((ch) => (
                      <Button
                        key={ch.id}
                        size="sm"
                        variant={ch.id === current.id ? "primary" : "secondary"}
                        onClick={() => setSelectedId(ch.id)}
                      >
                        Ch.{ch.chapterNumber}
                      </Button>
                    ))}
                  </div>
                )}

                {current.assetPath && (
                  <VisualAssetFigure
                    assetId={current.assetId}
                    assetPath={current.assetPath}
                    altVi={current.titleVi}
                    aspectClass="aspect-[16/10] max-w-md"
                  />
                )}

                {/* Văn bản phân đoạn tương tác */}
                <div className="space-y-4">
                  {current.sentences.map((s) => {
                    const segs = customSegments[s.index] ?? s.segments;
                    const isHighlighted = highlights.includes(s.index);
                    const isEvidence = evidenceSentence === s.index;
                    return (
                      <div
                        key={s.index}
                        className={`rounded-lg border p-3 transition-colors ${
                          isEvidence
                            ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50"
                            : isHighlighted
                            ? "border-amber-400 bg-amber-50/70 dark:bg-amber-950/30"
                            : "border-transparent bg-[var(--bg-canvas)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline gap-1">
                          {segs.map((tok, tIdx) => {
                            const clickable = Array.from(tok).some((c) => isCjk(c));
                            if (!clickable) {
                              return (
                                <span key={`${s.index}-${tIdx}`} className="font-hanzi text-xl">
                                  {tok}
                                </span>
                              );
                            }
                            const v = vocabBySimp.get(tok) ?? null;
                            return (
                              <button
                                key={`${s.index}-${tIdx}`}
                                type="button"
                                onClick={() =>
                                  setTappedToken({
                                    token: tok,
                                    vocab: v,
                                    sentenceIndex: s.index,
                                    tokenIndex: tIdx
                                  })
                                }
                                className="font-hanzi cursor-pointer rounded px-1 py-0.5 text-xl transition-colors hover:bg-[var(--brand-jade-soft)] hover:text-[var(--brand-jade)]"
                              >
                                {tok}
                              </button>
                            );
                          })}
                        </div>

                        {(showPinyin || revealedSentPinyin[s.index]) && (
                          <PinyinText pinyin={s.pinyin} className="mt-1 block text-xs" />
                        )}

                        {(showTranslation || revealedSentVi[s.index]) && (
                          <p className="mt-1 text-sm text-[var(--text-secondary)]">{s.vi}</p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <AudioButton textZh={s.zh} label="Nghe câu" />
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedSentPinyin((p) => ({ ...p, [s.index]: !p[s.index] }))
                            }
                            className="cursor-pointer text-xs text-[var(--brand-jade)] hover:underline"
                          >
                            {revealedSentPinyin[s.index] ? "Ẩn Pinyin câu" : "Xem Pinyin câu"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedSentVi((p) => ({ ...p, [s.index]: !p[s.index] }))
                            }
                            className="cursor-pointer text-xs text-[var(--brand-jade)] hover:underline"
                          >
                            {revealedSentVi[s.index] ? "Ẩn dịch câu" : "Xem dịch câu này"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleHighlightSentence(s.index)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <Highlighter className="h-3 w-3" />
                            {isHighlighted ? "Bỏ đánh dấu câu" : "Đánh dấu câu"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setKnowledgeSentence(s.zh)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--brand-jade)] hover:underline"
                          >
                            <GitBranch className="h-3 w-3" />
                            Truy ngược tiên quyết
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Popover tra từ tại chỗ */}
                {tappedToken && (
                  <div className="rounded-xl border-2 border-[var(--brand-jade)] bg-[var(--bg-surface)] p-4 shadow-md">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-hanzi text-3xl font-bold">{tappedToken.token}</span>
                          {tappedToken.vocab && (
                            <>
                              <PinyinText
                                pinyin={tappedToken.vocab.pinyinDisplay}
                                className="text-sm font-semibold"
                              />
                              <Badge tone="jade">HSK {tappedToken.vocab.hskLevel}</Badge>
                              <Badge tone="neutral">{tappedToken.vocab.posVi}</Badge>
                            </>
                          )}
                        </div>
                        <p className="mt-1 text-sm">
                          {tappedToken.vocab
                            ? tappedToken.vocab.viMeaning
                            : "Từ ghép hoặc tên riêng ngoài danh sách HSK 1 đến 6."}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <AudioButton textZh={tappedToken.token} label="Nghe từ" />
                        {tappedToken.vocab && (
                          <Button
                            size="sm"
                            onClick={() => void saveWordToFSRS(tappedToken.vocab!)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Lưu vào sổ từ
                          </Button>
                        )}
                        {Array.from(tappedToken.token).length >= 2 && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleSplitTappedToken()}
                          >
                            <Scissors className="h-3.5 w-3.5" />
                            Sửa tách từ
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </Card>

              {/* Câu hỏi đọc hiểu kèm bằng chứng */}
              <Card className="space-y-4">
                <h3 className="flex items-center gap-2 text-base font-bold">
                  <BookOpen className="h-4 w-4 text-[var(--brand-jade)]" />
                  Luyện đọc hiểu (chỉ rõ câu bằng chứng)
                </h3>
                {current.questions.map((q) => {
                  const picked = quizAnswers[q.id];
                  const answered = picked !== undefined;
                  const ok = picked === q.correctIndex;
                  return (
                    <div key={q.id} className="space-y-2 rounded-lg bg-[var(--bg-canvas)] p-3.5">
                      <p className="text-sm font-semibold">{q.promptVi}</p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, oIdx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              void handleAnswerQuiz(q.id, oIdx, q.correctIndex, q.evidenceSentenceIndex)
                            }
                            className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-xs ${
                              answered && oIdx === q.correctIndex
                                ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                                : answered && picked === oIdx
                                ? "border-[var(--accent-seal)] bg-[var(--accent-seal-soft)]"
                                : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {answered && (() => {
                        const evSent = current.sentences[q.evidenceSentenceIndex];
                        const evZh = q.evidenceQuoteZh || evSent?.zh || "";
                        const evPy = q.evidenceQuotePinyin || evSent?.pinyin || "";
                        const evVi = q.evidenceQuoteVi || evSent?.vi || "";
                        return (
                          <CorrectiveFeedbackCard
                            isCorrect={ok}
                            promptVi={q.promptVi}
                            userAnswer={q.options[picked] ?? ""}
                            correctAnswer={q.options[q.correctIndex] ?? ""}
                            optionsMeta={q.optionsMeta}
                            explanationVi={q.explanationVi}
                            evidenceQuote={evZh ? { zh: evZh, pinyin: evPy, vi: evVi } : undefined}
                            onOpenKnowledgeMap={evZh ? (zh) => setKnowledgeSentence(zh) : undefined}
                            onRetry={() => {
                              setQuizAnswers((prev) => {
                                const next = { ...prev };
                                delete next[q.id];
                                return next;
                              });
                            }}
                          />
                        );
                      })()}
                    </div>
                  );
                })}
              </Card>

              {/* Phân tích câu khó và luyện kể lại / thảo luận */}
              {(current.difficultSentencesVi.length > 0 || current.retellPromptVi || current.discussionPromptVi) && (
                <Card className="space-y-4">
                  {current.difficultSentencesVi.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold text-[var(--brand-jade)]">
                        Phân tích câu khó và điểm ngữ pháp trong bài
                      </h3>
                      {current.difficultSentencesVi.map((ds) => {
                        const sentObj = current.sentences[ds.sentenceIndex];
                        return (
                          <div
                            key={`${ds.sentenceIndex}-${ds.noteVi}`}
                            className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                          >
                            {sentObj && (
                              <ChineseTextBlock
                                label={`Câu ${ds.sentenceIndex + 1}`}
                                zh={sentObj.zh}
                                pinyin={sentObj.pinyin}
                                vi={sentObj.vi}
                                mode="full"
                                showAudio
                                size="sm"
                              />
                            )}
                            <p className="text-[var(--text-secondary)]">{ds.noteVi}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {current.retellPromptVi && (
                    <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                      <p className="text-xs font-semibold">Kể lại nội dung bằng tiếng Trung: {current.retellPromptVi}</p>
                      <textarea
                        rows={2}
                        value={retellDraft}
                        onChange={(e) => setRetellDraft(e.target.value)}
                        placeholder="Viết tóm tắt bằng tiếng Trung..."
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2 font-hanzi text-sm"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!retellDraft.trim()}
                        onClick={() => {
                          const res = evaluateChineseWriting(retellDraft, {
                            hskLevel: current.hskLevel,
                            targetWords: [],
                            minChars: 10,
                            taskType: "summary"
                          });
                          setRetellFeedback(
                            res.diagnostics[0]
                              ? `${res.diagnostics[0].explanationVi} Gợi ý chỉnh: ${res.correctedText}`
                              : `Tóm tắt mạch lạc (${res.charCount} chữ Hán).`
                          );
                        }}
                      >
                        Kiểm tra phần kể lại
                      </Button>
                      {retellFeedback && <p className="text-xs text-[var(--brand-jade)]">{retellFeedback}</p>}
                    </div>
                  )}

                  {current.discussionPromptVi && (
                    <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                      <p className="text-xs font-semibold">Câu hỏi mở rộng / Thảo luận: {current.discussionPromptVi}</p>
                      <textarea
                        rows={2}
                        value={discussDraft}
                        onChange={(e) => setDiscussDraft(e.target.value)}
                        placeholder="Viết suy nghĩ của em bằng tiếng Trung..."
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2 font-hanzi text-sm"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!discussDraft.trim()}
                        onClick={() => {
                          const res = evaluateChineseWriting(discussDraft, {
                            hskLevel: current.hskLevel,
                            targetWords: [],
                            minChars: 12,
                            taskType: "opinion_essay"
                          });
                          setDiscussFeedback(
                            res.diagnostics[0]
                              ? `${res.diagnostics[0].explanationVi} Gợi ý chỉnh: ${res.correctedText}`
                              : `Trình bày rõ ràng (${res.charCount} chữ Hán).`
                          );
                        }}
                      >
                        Kiểm tra ý kiến thảo luận
                      </Button>
                      {discussFeedback && <p className="text-xs text-[var(--brand-jade)]">{discussFeedback}</p>}
                    </div>
                  )}
                </Card>
              )}

              {/* Ghi chú gắn bài đọc */}
              <Card className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <StickyNote className="h-4 w-4 text-[var(--brand-jade)]" />
                  Ghi chú cho bài đọc này
                </h3>
                <textarea
                  rows={2}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Ghi lại cấu trúc hay hoặc từ vựng cần nhớ..."
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 text-sm"
                />
                <Button size="sm" variant="secondary" onClick={() => void handleSaveNote()}>
                  Lưu ghi chú
                </Button>
              </Card>
            </>
          ) : (
            <Card>Chọn một bài đọc bên trái để bắt đầu.</Card>
          )}
        </div>
      </div>
      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
    </div>
  );
};
