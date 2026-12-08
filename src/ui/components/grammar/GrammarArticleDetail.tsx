import React, { useEffect, useMemo, useState } from "react";
import {
  BookMarked,
  Bookmark,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Layers,
  Sparkles
} from "lucide-react";
import { db, type GrammarProgressRecord } from "@db/hanpathDb";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { createDefaultGrammarProgress } from "@domain/grammar/grammarPracticeEngine";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type {
  ErrorCategory,
  GrammarComparisonGroup,
  GrammarExercise,
  GrammarHandbookDetail,
  ThinkInChineseScene,
  VisualGrammar
} from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { ChineseSupportBar } from "@ui/components/ChineseSupportBar";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

interface GrammarArticleDetailProps {
  article: GrammarHandbookDetail;
  diagram: VisualGrammar | null;
  linkedComparisons: GrammarComparisonGroup[];
  linkedExercises: GrammarExercise[];
  linkedThinkScenes: ThinkInChineseScene[];
  progress: GrammarProgressRecord | null;
  onProgressChange: (next: GrammarProgressRecord) => void;
  onOpenGrammarId: (id: string) => void;
  onOpenComparison: (cmpId: string) => void;
  onStartPracticeForPoint: (grammarId: string) => void;
  onOpenKnowledgeMap: (sentenceZh: string) => void;
}

const STATUS_LABELS: Array<{
  id: GrammarProgressRecord["status"];
  labelVi: string;
}> = [
  { id: "unseen", labelVi: "Chưa học" },
  { id: "studying", labelVi: "Đang học" },
  { id: "understood", labelVi: "Đã hiểu" },
  { id: "practiced", labelVi: "Đã luyện" },
  { id: "needs_review", labelVi: "Cần ôn lại" }
];

const COMPETENCY_LABELS: Array<{
  key: keyof GrammarProgressRecord["competencies"];
  labelVi: string;
}> = [
  { key: "recognized", labelVi: "Nhận diện được cấu trúc" },
  { key: "understoodMeaning", labelVi: "Hiểu ý nghĩa" },
  { key: "choseUsageCorrectly", labelVi: "Chọn đúng cách dùng" },
  { key: "builtOwnSentence", labelVi: "Tự đặt được câu" },
  { key: "distinguishedSimilar", labelVi: "Phân biệt cấu trúc gần nghĩa" },
  { key: "usedInDialogue", labelVi: "Dùng được trong hội thoại" }
];

function renderHighlightedChinese(zh: string, tokens: string[]): React.ReactNode {
  const cleanTokens = tokens.filter((t) => t && zh.includes(t));
  if (cleanTokens.length === 0) return zh;
  const escaped = cleanTokens
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "g");
  const parts = zh.split(re);
  return parts.map((part, idx) =>
    cleanTokens.includes(part) ? (
      <mark
        key={`${part}-${idx}`}
        className="rounded bg-[var(--brand-jade-soft)] px-1 font-bold text-[var(--brand-jade)]"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={`${part}-${idx}`}>{part}</React.Fragment>
    )
  );
}

export const GrammarArticleDetail: React.FC<GrammarArticleDetailProps> = ({
  article,
  diagram,
  linkedComparisons,
  linkedExercises,
  linkedThinkScenes,
  progress,
  onProgressChange,
  onOpenGrammarId,
  onOpenComparison,
  onStartPracticeForPoint,
  onOpenKnowledgeMap
}) => {
  const { prefs } = useAppState();
  const [readMode, setReadMode] = useState<"quick" | "full">("quick");
  const [showPinyin, setShowPinyin] = useState(prefs.showPinyinDefault ?? true);
  const [showVi, setShowVi] = useState(prefs.showViDefault ?? true);
  const [showExtendedUsages, setShowExtendedUsages] = useState(false);
  const [formFilter, setFormFilter] = useState<string>("all");
  const [slotValues, setSlotValues] = useState<Record<string, string>>({});
  const [customSentence, setCustomSentence] = useState("");
  const [quickPracticeInput, setQuickPracticeInput] = useState("");
  const [quickPracticeFeedback, setQuickPracticeFeedback] = useState<{
    ok: boolean;
    msg: string;
    correctedText?: string;
    similarExample?: { zh: string; pinyin: string; vi: string };
  } | null>(null);
  const [memoryNote, setMemoryNote] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [fsrsAdded, setFsrsAdded] = useState(false);

  useEffect(() => {
    setFormFilter("all");
    setSlotValues({});
    setCustomSentence("");
    setQuickPracticeInput("");
    setQuickPracticeFeedback(null);
    setMemoryNote("");
    setSavedNotice("");
    setShowExtendedUsages(false);
    setFsrsAdded(false);
  }, [article.id]);

  const handleCheckQuickSentence = async () => {
    const val = quickPracticeInput.trim();
    if (!val) return;
    const targetTokens = diagram?.targetWords ?? [];
    const evalRes = evaluateChineseWriting(val, {
      hskLevel: article.hskLevel,
      targetWords: targetTokens,
      minChars: 4,
      taskType: "make_sentence"
    });
    const ex0 = article.usages[0]?.examples[0];
    if (evalRes.isCleanPass) {
      setQuickPracticeFeedback({
        ok: true,
        msg: "Câu đúng trật tự và quy tắc cơ bản. Em thử làm biến thể đổi chủ ngữ hoặc thời gian bên dưới.",
        correctedText: val,
        similarExample: ex0 ? { zh: ex0.zh, pinyin: ex0.pinyin, vi: ex0.vi } : undefined
      });
    } else {
      const first = evalRes.diagnostics[0];
      const msg = first
        ? first.explanationVi
        : "Câu còn thiếu thành phần hoặc độ dài quá ngắn.";
      setQuickPracticeFeedback({
        ok: false,
        msg,
        correctedText: evalRes.correctedText,
        similarExample:
          first && first.similarExamplePinyin && first.similarExampleVi
            ? { zh: first.similarExample, pinyin: first.similarExamplePinyin, vi: first.similarExampleVi }
            : ex0
            ? { zh: ex0.zh, pinyin: ex0.pinyin, vi: ex0.vi }
            : undefined
      });
      const now = new Date().toISOString();
      const mappedCategory: ErrorCategory =
        !first || first.category === "missing_content" || first.category === "cohesion"
          ? "grammar_rule"
          : first.category;
      await db.errors.put({
        id: `err-gram-${article.id}`,
        module: "grammar",
        category: mappedCategory,
        hskLevel: article.hskLevel,
        originalInput: val,
        correctedAnswer: evalRes.correctedText,
        correctedPinyin: first?.minimalFixPinyin,
        sourceSentenceZh: ex0?.zh,
        sourceSentencePinyin: ex0?.pinyin,
        sourceSentenceVi: ex0?.vi,
        explanationVi: `${msg} Gợi ý sửa: ${evalRes.correctedText}`,
        relatedKnowledgeId: article.id,
        relatedKnowledgeLabel: article.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const userLevel = prefs.currentEstimatedLevel;
  const coreUsages = useMemo(
    () => article.usages.filter((u) => u.hskLevel <= Math.max(userLevel, article.introLevel)),
    [article.usages, userLevel, article.introLevel]
  );
  const extendedUsages = useMemo(
    () => article.usages.filter((u) => u.hskLevel > Math.max(userLevel, article.introLevel)),
    [article.usages, userLevel, article.introLevel]
  );

  const visibleUsages = useMemo(() => {
    const base = coreUsages.length > 0 ? coreUsages : article.usages.slice(0, 1);
    if (readMode === "quick" && !showExtendedUsages) return base.slice(0, 3);
    if (showExtendedUsages || readMode === "full") return article.usages;
    return base;
  }, [article.usages, coreUsages, readMode, showExtendedUsages]);

  const currentProgress: GrammarProgressRecord =
    progress ?? createDefaultGrammarProgress(article.id, article.hskLevel);

  const persistProgress = async (patch: Partial<GrammarProgressRecord>) => {
    const now = new Date().toISOString();
    const next: GrammarProgressRecord = {
      ...currentProgress,
      ...patch,
      lastVisitedAt: now,
      updatedAt: now
    };
    await db.grammarProgress.put(next);
    onProgressChange(next);
  };

  const handleSaveToPlaybook = async () => {
    const frame = article.selfApplyFrames[0];
    const now = new Date().toISOString();
    const chosenZh =
      customSentence.trim() ||
      (frame
        ? frame.slots.reduce((acc, s) => {
            const val = slotValues[s.slotKey] || s.suggestions[0]?.zh || "...";
            return acc
              .replaceAll(`{${s.slotKey}}`, val)
              .replaceAll(`[${s.slotKey}]`, val);
          }, frame.frameZh)
        : article.usages[0]?.examples[0]?.zh || article.hanziHeadword);
    const chosenPy = frame?.framePinyin || article.usages[0]?.examples[0]?.pinyin || article.pinyin;
    const chosenVi = frame?.frameVi || article.usages[0]?.examples[0]?.vi || article.quickUnderstandingVi;

    await db.userTemplates.put({
      id: `utpl-gram-${article.id}-${Date.now()}`,
      sourceTemplateId: article.id,
      category: "grammar",
      hskLevel: article.hskLevel,
      titleVi: `${article.hanziHeadword}: ${article.titleVi}`,
      zh: chosenZh,
      pinyin: chosenPy,
      vi: chosenVi,
      notes: memoryNote.trim() || article.quickMemoryVi.join(" "),
      customSlots: Object.entries(slotValues).map(([slotKey, filledZh]) => ({
        slotKey,
        filledZh
      })),
      familiarWords: [],
      isFavorite: true,
      isFallback: false,
      archived: false,
      previousVersions: [],
      createdAt: now,
      updatedAt: now
    });
    await persistProgress({ saved: true });
    setSavedNotice("Đã lưu vào Bộ khung của tôi (My Chinese Playbook) và đánh dấu Đã lưu.");
  };

  const handleAddToFsrs = async () => {
    const now = new Date().toISOString();
    const cards = seedEntityDimensions({
      entityType: "grammar",
      entityId: article.id,
      hskLevel: article.hskLevel,
      includeListening: prefs.includeListening,
      includeWriting: article.hskLevel >= 2,
      nowIso: now
    });
    for (const c of cards) {
      const ex = await db.fsrsCards.get(c.key);
      if (!ex) await db.fsrsCards.put(c);
    }
    setFsrsAdded(true);
    setSavedNotice("Đã thêm điểm ngữ pháp này vào lịch ôn tập FSRS.");
  };

  return (
    <Card className="space-y-5">
      {/* Phần 1: Tên ngữ pháp & Metadata HSK */}
      <div className="space-y-2.5 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="jade">HSK {article.hskLevel}</Badge>
            <Badge tone="neutral">{article.functionalGroupLabelVi}</Badge>
            <Badge tone="amber">
              {article.syllabusStandard === "hsk-3.0-2025-11"
                ? "Chuẩn HSK 3.0 (11/2025)"
                : "HanPath tổng hợp theo HSK 3.0"}
            </Badge>
            {article.legacyHsk2Level !== null && (
              <Badge tone="neutral">HSK 2.0 cũ: cấp {article.legacyHsk2Level}</Badge>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setReadMode("quick")}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                readMode === "quick"
                  ? "bg-[var(--brand-jade)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Học nhanh
            </button>
            <button
              type="button"
              onClick={() => setReadMode("full")}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                readMode === "full"
                  ? "bg-[var(--brand-jade)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Đầy đủ
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="font-hanzi text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
                {article.hanziHeadword}
              </h2>
              {showPinyin && article.pinyin && (
                <PinyinText pinyin={article.pinyin} className="text-sm font-semibold" />
              )}
            </div>
            <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">
              {article.titleVi}
            </p>
          </div>
          {article.usages[0]?.examples[0]?.zh && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpenKnowledgeMap(article.usages[0]!.examples[0]!.zh)}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Truy ngược tiên quyết
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)]">
          <span>Giới thiệu: HSK {article.introLevel}</span>
          {article.extendedLevels.length > 0 && (
            <span>Mở rộng: HSK {article.extendedLevels.join(", ")}</span>
          )}
          {article.syllabusNoteVi && <span>{article.syllabusNoteVi}</span>}
        </div>
      </div>

      {/* Thanh bật tắt Pinyin và nghĩa Việt độc lập */}
      <ChineseSupportBar
        showPinyin={showPinyin}
        showVi={showVi}
        onTogglePinyin={setShowPinyin}
        onToggleVi={setShowVi}
      />

      {/* Phần 2: Hiểu nhanh */}
      <div className="rounded-xl border border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/25 p-3.5">
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--brand-jade)]">
          Hiểu nhanh
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">
          {article.quickUnderstandingVi}
        </p>
      </div>

      {/* Phần 10 (rút gọn ở đầu khi Học nhanh): Ghi nhớ nhanh */}
      {article.quickMemoryVi.length > 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Ghi nhớ nhanh
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs sm:text-sm text-[var(--text-primary)]">
            {article.quickMemoryVi.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Phần 3, 4, 5: Các cách dùng + Công thức + Ví dụ */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Các cách dùng, công thức và ví dụ ({article.usages.length} cách dùng)
          </h3>
          {readMode === "full" && (
            <div className="flex flex-wrap gap-1 text-[11px]">
              {(
                [
                  ["all", "Tất cả"],
                  ["affirmative", "Khẳng định"],
                  ["negative", "Phủ định"],
                  ["interrogative", "Nghi vấn"],
                  ["dialogue", "Hội thoại"]
                ] as const
              ).map(([fKey, fLabel]) => (
                <button
                  key={fKey}
                  type="button"
                  onClick={() => setFormFilter(fKey)}
                  className={`cursor-pointer rounded-md border px-2 py-0.5 font-medium ${
                    formFilter === fKey
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  {fLabel}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleUsages.map((usage) => {
          const filteredExamples =
            formFilter === "all"
              ? usage.examples
              : usage.examples.filter((ex) => ex.sentenceForm === formFilter);
          const examplesToShow =
            readMode === "quick"
              ? (filteredExamples.length > 0 ? filteredExamples : usage.examples).slice(0, 2)
              : filteredExamples.length > 0
              ? filteredExamples
              : usage.examples;

          return (
            <div
              key={usage.id}
              className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[var(--brand-jade)]">
                  Cách dùng {usage.usageNumber}: {usage.titleVi}
                </p>
                <Badge tone="neutral">HSK {usage.hskLevel}</Badge>
              </div>

              <div className="space-y-1 text-xs sm:text-sm text-[var(--text-primary)]">
                <p>
                  <strong>Ý nghĩa:</strong> {usage.meaningVi}
                </p>
                <p className="text-[var(--text-secondary)]">
                  <strong>Tình huống dùng:</strong> {usage.situationVi}
                </p>
                {readMode === "full" && (
                  <p className="text-[var(--text-secondary)]">
                    <strong>Điều kiện sử dụng:</strong> {usage.conditionsVi}
                  </p>
                )}
              </div>

              {/* Công thức trực quan phân biệt cố định / bắt buộc / tùy chọn */}
              <div className="space-y-1.5 rounded-lg border border-[var(--brand-jade)]/30 bg-[var(--bg-surface)] p-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Công thức ({usage.formula.labelVi})
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {usage.formula.parts.map((part, pIdx) => (
                    <span
                      key={`${part.text}-${pIdx}`}
                      className={`font-hanzi rounded-md px-2 py-0.5 text-xs sm:text-sm font-semibold ${
                        part.role === "fixed"
                          ? "bg-[var(--brand-jade)] text-white"
                          : part.role === "required"
                          ? "border border-[var(--brand-jade)]/50 bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                          : "border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                      }`}
                      title={
                        part.role === "fixed"
                          ? "Thành phần cố định"
                          : part.role === "required"
                          ? "Thành phần bắt buộc"
                          : "Thành phần tùy chọn"
                      }
                    >
                      {part.text}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Chú thích: nền xanh đậm = cố định, viền xanh = bắt buộc, nét đứt = tùy chọn.{" "}
                  {usage.formula.conditionNoteVi}
                </p>
              </div>

              {usage.specialNoteVi && readMode === "full" && (
                <p className="rounded-lg bg-[var(--accent-seal-soft)]/30 px-2.5 py-1.5 text-xs text-[var(--text-primary)]">
                  <strong>Lưu ý riêng:</strong> {usage.specialNoteVi}
                </p>
              )}

              {/* Ví dụ một cột rõ ràng cho điện thoại */}
              <div className="space-y-2">
                {examplesToShow.map((ex) => (
                  <div
                    key={ex.id}
                    className="space-y-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-hanzi text-lg sm:text-xl font-medium leading-relaxed text-[var(--text-primary)]">
                        {renderHighlightedChinese(ex.zh, ex.highlightTokens)}
                      </p>
                      <AudioButton textZh={ex.zh} label="TTS" />
                    </div>
                    {showPinyin && (
                      <PinyinText pinyin={ex.pinyin} className="block text-xs sm:text-sm font-medium" />
                    )}
                    {showVi && (
                      <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{ex.vi}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] text-[var(--text-muted)]">
                      <span>{ex.register === "spoken" ? "Văn nói" : ex.register === "written" ? "Văn viết" : "Thông dụng"}</span>
                      {ex.contextVi && <span>| {ex.contextVi}</span>}
                      {ex.vocabNotes.length > 0 && (
                        <span>
                          | Từ ngoài cấp:{" "}
                          {ex.vocabNotes.map((vn) => `${vn.word} (${vn.pinyin}: ${vn.vi})`).join("; ")}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {extendedUsages.length > 0 && !showExtendedUsages && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setShowExtendedUsages(true)}
          >
            <ChevronDown className="h-3.5 w-3.5" />
            Mở rộng thêm {extendedUsages.length} cách dùng nâng cao (HSK{" "}
            {extendedUsages.map((u) => u.hskLevel).join(", ")})
          </Button>
        )}
      </div>

      {/* Sơ đồ trực quan & Think in Chinese */}
      {(diagram || linkedThinkScenes.length > 0) && (
        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--brand-jade)]">
            <Layers className="h-4 w-4" />
            Minh họa trực quan và ngữ cảnh thực tế
          </h3>
          {diagram && (
            <div className="space-y-2">
              <div className="max-w-md">
                <VisualAssetFigure
                  assetId={diagram.assetId}
                  assetPath={diagram.assetPath}
                  altVi={`Sơ đồ ngữ pháp ${article.hanziHeadword}`}
                  aspectClass="aspect-[16/10]"
                />
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{diagram.explanationVi}</p>
            </div>
          )}
          {readMode === "full" && linkedThinkScenes.length > 0 && (
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Liên kết Think in Chinese (hiểu theo tình huống diễn ra):
              </p>
              {linkedThinkScenes.slice(0, 2).map((sc) => (
                <div key={sc.id} className="space-y-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs">
                  <p className="font-medium text-[var(--text-muted)]">{sc.contextVi}</p>
                  <ChineseTextBlock
                    zh={sc.original.zh}
                    pinyin={showPinyin ? sc.original.pinyin : undefined}
                    vi={showVi ? sc.original.vi : undefined}
                    mode={showPinyin && showVi ? "full" : showPinyin ? "hanzi_pinyin" : showVi ? "hanzi_vi" : "hanzi_only"}
                    showAudio
                    size="sm"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Kiểm tra câu nhanh ngay trong bài + mở rộng đầy đủ 10 phần */}
      <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
        <p className="font-semibold text-[var(--text-primary)]">
          Đặt một câu tương tự theo tình huống này
        </p>
        {diagram && <p className="text-[var(--text-secondary)]">{diagram.visualPromptVi}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={quickPracticeInput}
            onChange={(e) => setQuickPracticeInput(e.target.value)}
            placeholder="Viết 1 câu tiếng Trung áp dụng mẫu câu trên..."
            className="font-hanzi min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => void handleCheckQuickSentence()}
              disabled={!quickPracticeInput.trim()}
            >
              Kiểm tra câu
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setReadMode((m) => (m === "quick" ? "full" : "quick"))}
            >
              {readMode === "quick" ? "Giải thích thêm (10 phần)" : "Thu gọn lý thuyết"}
            </Button>
          </div>
        </div>
        {quickPracticeFeedback && (
          <CorrectiveFeedbackCard
            isCorrect={quickPracticeFeedback.ok}
            userAnswer={quickPracticeInput.trim()}
            correctAnswer={
              !quickPracticeFeedback.ok &&
              quickPracticeFeedback.correctedText &&
              quickPracticeFeedback.correctedText !== quickPracticeInput.trim()
                ? quickPracticeFeedback.correctedText
                : undefined
            }
            correctAnswerVi={
              !quickPracticeFeedback.ok &&
              quickPracticeFeedback.correctedText &&
              quickPracticeFeedback.correctedText !== quickPracticeInput.trim()
                ? "Câu đã chỉnh theo quy tắc ngữ pháp tiếng Trung."
                : undefined
            }
            explanationVi={quickPracticeFeedback.msg}
            similarExamples={
              quickPracticeFeedback.similarExample ? [quickPracticeFeedback.similarExample] : undefined
            }
            onOpenKnowledgeMap={onOpenKnowledgeMap}
            onRetry={() => {
              setQuickPracticeInput("");
              setQuickPracticeFeedback(null);
            }}
          />
        )}
      </div>

      {/* Chế độ Đầy đủ: Lưu ý, Lỗi thường gặp, Phân biệt, Hội thoại */}
      {readMode === "full" && (
        <div className="space-y-4">
          {/* Phần 6: Lưu ý & Ngoại lệ & Bẫy người Việt */}
          <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs sm:text-sm">
            <h3 className="text-sm font-bold">Lưu ý sử dụng và lỗi người Việt dễ mắc</h3>
            {article.notes.commonCasesVi.length > 0 && (
              <div>
                <p className="font-semibold text-[var(--brand-jade)]">Khi nào sử dụng (Trường hợp thường dùng)</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
                  {article.notes.commonCasesVi.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            {article.notes.inappropriateCasesVi.length > 0 && (
              <div>
                <p className="font-semibold text-[var(--accent-seal)]">Khi nào không sử dụng (Trường hợp cần tránh)</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
                  {article.notes.inappropriateCasesVi.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            {article.notes.nuanceAndRegisterVi && (
              <p className="text-[var(--text-secondary)]">
                <strong>Sắc thái và văn nói / văn viết:</strong> {article.notes.nuanceAndRegisterVi}
              </p>
            )}
            {article.notes.importantExceptionsVi.length > 0 && (
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Ngoại lệ quan trọng:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
                  {article.notes.importantExceptionsVi.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            {article.notes.vietnameseTrapsVi.length > 0 && (
              <div>
                <p className="font-semibold text-[var(--accent-seal)]">Bẫy dịch từ tiếng Việt:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
                  {article.notes.vietnameseTrapsVi.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Lỗi sai đối chiếu */}
          {article.commonErrors.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--accent-seal)]">
                Câu dễ sai và cách sửa chuẩn
              </h3>
              {article.commonErrors.map((err, i) => (
                <div
                  key={i}
                  className="space-y-2 rounded-xl border border-[var(--accent-seal)]/30 bg-[var(--accent-seal-soft)]/20 p-3 text-xs"
                >
                  <ChineseTextBlock
                    label="Câu sai thường gặp"
                    zh={err.wrongZh}
                    pinyin={showPinyin ? err.wrongPinyin : undefined}
                    vi={showVi ? err.wrongVi : undefined}
                    mode={showPinyin && showVi ? "full" : "hanzi_only"}
                    tone="seal"
                    size="sm"
                    autoAnnotateFallback={false}
                  />
                  <ChineseTextBlock
                    label="Câu đúng chuẩn"
                    zh={err.correctZh}
                    pinyin={showPinyin ? err.correctPinyin : undefined}
                    vi={showVi ? err.correctVi : undefined}
                    mode={showPinyin && showVi ? "full" : "hanzi_only"}
                    tone="jade"
                    showAudio
                    size="sm"
                  />
                  <p className="text-xs text-[var(--text-primary)]">{err.whyWrongVi}</p>
                </div>
              ))}
            </div>
          )}

          {/* Phần 7: Phân biệt với cấu trúc gần nghĩa */}
          {(article.comparisons.length > 0 || linkedComparisons.length > 0) && (
            <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <h3 className="text-sm font-bold">Phân biệt cấu trúc gần nghĩa</h3>
              {linkedComparisons.map((cmp) => (
                <div
                  key={cmp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--brand-jade)]/35 bg-[var(--bg-surface)] p-2.5"
                >
                  <div>
                    <p className="font-semibold text-[var(--brand-jade)]">
                      {cmp.items.join(" vs ")} - {cmp.titleVi}
                    </p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{cmp.differencesVi}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => onOpenComparison(cmp.id)}>
                    Mở bài phân biệt
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              {article.comparisons.map((cmp) => (
                <div key={cmp.targetPattern} className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <p className="font-semibold">{cmp.targetPattern}</p>
                  <p className="text-[var(--text-secondary)]">{cmp.differenceVi}</p>
                  <ChineseTextBlock
                    label="Cách dùng đúng"
                    zh={cmp.correctExample.zh}
                    pinyin={showPinyin ? cmp.correctExample.pinyin : undefined}
                    vi={showVi ? cmp.correctExample.vi : undefined}
                    tone="jade"
                    showAudio
                    size="sm"
                  />
                  <ChineseTextBlock
                    label="Tránh nhầm lẫn"
                    zh={cmp.wrongSentence}
                    pinyin={showPinyin ? cmp.wrongPinyin : undefined}
                    vi={cmp.whyWrongVi}
                    tone="seal"
                    size="sm"
                    autoAnnotateFallback={false}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Hội thoại ứng dụng */}
          {article.dialogues.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
              <h3 className="text-sm font-bold">Hội thoại ứng dụng</h3>
              {article.dialogues.map((dlg) => (
                <div key={dlg.id} className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--brand-jade)]">
                    {dlg.titleVi} ({dlg.contextVi})
                  </p>
                  <div className="space-y-1.5">
                    {dlg.lines.map((ln, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-bold text-[var(--brand-jade)]">{ln.speaker}: </span>
                            <span className="font-hanzi text-base">
                              {renderHighlightedChinese(ln.zh, ln.highlightTokens)}
                            </span>
                          </div>
                          <AudioButton textZh={ln.zh} label="Nghe" />
                        </div>
                        {showPinyin && (
                          <PinyinText pinyin={ln.pinyin} className="mt-0.5 block text-xs" />
                        )}
                        {showVi && (
                          <p className="mt-0.5 text-[var(--text-secondary)]">{ln.vi}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Phần 8: Tự áp dụng & Lưu vào My Chinese Playbook */}
      <div className="space-y-3 rounded-xl border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/15 p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--brand-jade)]">
            <BookMarked className="h-4 w-4" />
            Tự áp dụng và Lưu vào bộ khung cá nhân
          </h3>
          <Button size="sm" onClick={() => void handleSaveToPlaybook()}>
            <Sparkles className="h-3.5 w-3.5" />
            Lưu vào bộ khung của tôi
          </Button>
        </div>

        {article.selfApplyFrames[0] && (
          <div className="space-y-2">
            <p className="font-semibold text-[var(--text-primary)]">
              {article.selfApplyFrames[0].titleVi} ({article.selfApplyFrames[0].patternZh})
            </p>
            <p className="font-hanzi rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-base font-medium">
              {article.selfApplyFrames[0].frameZh}
            </p>
            {article.selfApplyFrames[0].slots.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {article.selfApplyFrames[0].slots.map((slot) => (
                  <div key={slot.slotKey} className="space-y-1">
                    <label className="font-medium text-[var(--text-secondary)]">
                      {slot.labelVi}:
                    </label>
                    <select
                      value={slotValues[slot.slotKey] ?? slot.suggestions[0]?.zh ?? ""}
                      onChange={(e) =>
                        setSlotValues((prev) => ({ ...prev, [slot.slotKey]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                    >
                      {slot.suggestions.map((sug) => (
                        <option key={sug.zh} value={sug.zh}>
                          {sug.zh} ({sug.pinyin} - {sug.vi})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={customSentence}
            onChange={(e) => setCustomSentence(e.target.value)}
            placeholder="Ví dụ của riêng bạn (để trống nếu dùng khung mẫu)..."
            className="font-hanzi rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={memoryNote}
            onChange={(e) => setMemoryNote(e.target.value)}
            placeholder="Ghi chú cách nhớ cá nhân..."
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Phần 9 & Theo dõi tiến độ + FSRS */}
      <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--text-primary)]">
            Theo dõi tiến độ & Luyện tập ({linkedExercises.length} bài luyện)
          </span>
          <div className="flex flex-wrap gap-2">
            {linkedExercises.length > 0 && (
              <Button size="sm" onClick={() => onStartPracticeForPoint(article.id)}>
                Làm {linkedExercises.length} bài luyện ngay
              </Button>
            )}
            <Button
              size="sm"
              variant={currentProgress.saved ? "primary" : "secondary"}
              onClick={() => void persistProgress({ saved: !currentProgress.saved })}
            >
              <Bookmark className="h-3.5 w-3.5" />
              {currentProgress.saved ? "Đã lưu" : "Lưu bài này"}
            </Button>
            <Button
              size="sm"
              variant={fsrsAdded ? "primary" : "secondary"}
              onClick={() => void handleAddToFsrs()}
            >
              <Brain className="h-3.5 w-3.5" />
              {fsrsAdded ? "Đã đưa vào FSRS" : "Ôn định kỳ FSRS"}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trạng thái học ngữ pháp">
          {STATUS_LABELS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() =>
                void persistProgress({ status: st.id, manualOverrideStatus: true })
              }
              className={`cursor-pointer rounded-lg border px-2.5 py-1 font-medium ${
                currentProgress.status === st.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {st.labelVi}
            </button>
          ))}
        </div>

        <div className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3">
          {COMPETENCY_LABELS.map((comp) => {
            const done = currentProgress.competencies[comp.key];
            return (
              <label
                key={comp.key}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={(e) =>
                    void persistProgress({
                      competencies: {
                        ...currentProgress.competencies,
                        [comp.key]: e.target.checked
                      }
                    })
                  }
                />
                <span className={done ? "font-semibold text-[var(--brand-jade)]" : "text-[var(--text-secondary)]"}>
                  {done && <Check className="mr-1 inline h-3 w-3" />}
                  {comp.labelVi}
                </span>
              </label>
            );
          })}
        </div>

        {article.prerequisites.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="font-semibold text-[var(--text-muted)]">Kiến thức tiên quyết:</span>
            {article.prerequisites.map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => onOpenGrammarId(pid)}
                className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-medium text-[var(--brand-jade)] hover:border-[var(--brand-jade)]"
              >
                {pid}
              </button>
            ))}
          </div>
        )}

        {savedNotice && (
          <div className="flex items-center gap-1.5 rounded-lg bg-[var(--brand-jade-soft)]/50 px-3 py-2 text-xs font-medium text-[var(--brand-jade)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <p className="text-[11px] text-[var(--text-muted)]">
          Nguồn: {article.provenance.sourceId} ({article.provenance.verificationStatus})
          {article.provenance.notes ? ` - ${article.provenance.notes}` : ""}
        </p>
      </div>
    </Card>
  );
};
