import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookMarked, BookOpen, GitBranch } from "lucide-react";
import { db } from "@db/hanpathDb";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type { ErrorCategory, GrammarPoint, HskLevel, VisualGrammar } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";
import { useAppState } from "@ui/context/AppStateContext";

export const GrammarAcademyPage: React.FC = () => {
  const { prefs } = useAppState();
  const [searchParams] = useSearchParams();
  const [grammarList, setGrammarList] = useState<GrammarPoint[]>([]);
  const [visualDiagrams, setVisualDiagrams] = useState<VisualGrammar[]>([]);
  const [onlyVisual, setOnlyVisual] = useState(false);
  const [levelFilter, setLevelFilter] = useState<number>(prefs.currentEstimatedLevel);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(() => searchParams.get("id") || "");
  const [practiceInput, setPracticeInput] = useState("");
  const [practiceFeedback, setPracticeFeedback] = useState<{
    ok: boolean;
    msg: string;
    correctedText?: string;
    similarExample?: { zh: string; pinyin: string; vi: string };
  } | null>(null);
  const [showSample, setShowSample] = useState(false);
  const [exampleOffset, setExampleOffset] = useState(0);
  const [showMoreTheory, setShowMoreTheory] = useState(false);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetch("/data/grammar/hsk1-6.json").then((r) => r.json() as Promise<GrammarPoint[]>),
      fetch("/data/visual/grammar-diagrams.json")
        .then((r) => (r.ok ? (r.json() as Promise<VisualGrammar[]>) : []))
        .catch(() => [] as VisualGrammar[])
    ]).then(([data, diags]) => {
      setGrammarList(data);
      setVisualDiagrams(diags);
      const urlId = searchParams.get("id");
      if (urlId && data.some((d) => d.id === urlId)) {
        setSelectedId(urlId);
      } else if (data[0]) {
        setSelectedId(data[0].id);
      }
    });
  }, [searchParams]);

  const diagramByGrammarId = useMemo(
    () => new Map(visualDiagrams.map((d) => [d.grammarId, d])),
    [visualDiagrams]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return grammarList.filter((g) => {
      if (onlyVisual && !diagramByGrammarId.has(g.id)) return false;
      if (levelFilter > 0 && g.hskLevel !== levelFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.pattern.toLowerCase().includes(q) ||
        g.simpleMeaningVi.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });
  }, [grammarList, onlyVisual, diagramByGrammarId, levelFilter, query]);

  const current = useMemo(
    () => filtered.find((g) => g.id === selectedId) ?? filtered[0] ?? grammarList[0] ?? null,
    [filtered, grammarList, selectedId]
  );

  const currentDiagram = current ? diagramByGrammarId.get(current.id) ?? null : null;

  useEffect(() => {
    setPracticeInput("");
    setPracticeFeedback(null);
    setShowSample(false);
    setExampleOffset(0);
    setShowMoreTheory(false);
  }, [current?.id]);

  const handleCheckVisualPractice = async () => {
    if (!current || !practiceInput.trim()) return;
    const evalRes = evaluateChineseWriting(practiceInput.trim(), {
      hskLevel: current.hskLevel,
      targetWords: currentDiagram?.targetWords ?? [],
      minChars: 4,
      taskType: "make_sentence"
    });
    if (evalRes.isCleanPass) {
      const sampleEx = current.easyExamples[0];
      setPracticeFeedback({
        ok: true,
        msg: "Câu đúng trật tự và quy tắc cơ bản. Em thử làm biến thể đổi chủ ngữ hoặc thời gian bên dưới.",
        correctedText: practiceInput.trim(),
        similarExample: sampleEx
          ? { zh: sampleEx.zh, pinyin: sampleEx.pinyin, vi: sampleEx.vi }
          : undefined
      });
    } else {
      const first = evalRes.diagnostics[0];
      const msg = first
        ? first.explanationVi
        : "Câu còn thiếu thành phần hoặc độ dài quá ngắn.";
      const sampleEx = current.easyExamples[0];
      setPracticeFeedback({
        ok: false,
        msg,
        correctedText: evalRes.correctedText,
        similarExample:
          first && first.similarExamplePinyin && first.similarExampleVi
            ? { zh: first.similarExample, pinyin: first.similarExamplePinyin, vi: first.similarExampleVi }
            : sampleEx
            ? { zh: sampleEx.zh, pinyin: sampleEx.pinyin, vi: sampleEx.vi }
            : undefined
      });
      const now = new Date().toISOString();
      const mappedCategory: ErrorCategory =
        !first || first.category === "missing_content" || first.category === "cohesion"
          ? "grammar_rule"
          : first.category;
      await db.errors.put({
        id: `err-gram-${current.id}`,
        module: "grammar",
        category: mappedCategory,
        hskLevel: current.hskLevel,
        originalInput: practiceInput.trim(),
        correctedAnswer: evalRes.correctedText,
        correctedPinyin: first?.minimalFixPinyin,
        sourceSentenceZh: sampleEx?.zh,
        sourceSentencePinyin: sampleEx?.pinyin,
        sourceSentenceVi: sampleEx?.vi,
        explanationVi: `${msg} Gợi ý sửa: ${evalRes.correctedText}`,
        relatedKnowledgeId: current.id,
        relatedKnowledgeLabel: current.title,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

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
        <label className="ml-auto flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs">
          <input
            type="checkbox"
            checked={onlyVisual}
            onChange={(e) => setOnlyVisual(e.target.checked)}
          />
          <span>Có sơ đồ trực quan ({visualDiagrams.length})</span>
        </label>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo từ khóa (把, 被, 了, 比, bổ ngữ...)"
          className="min-w-0 w-full flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm sm:min-w-[220px] sm:max-w-xs"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 max-h-[640px] space-y-2 overflow-y-auto pr-1 lg:col-span-5">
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

        <div className="min-w-0 lg:col-span-7">
          {current ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="jade">HSK {current.hskLevel}</Badge>
                    <Badge tone="neutral">{current.category}</Badge>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold">{current.title}</h2>
                </div>
                {current.easyExamples[0] && (
                  <Button size="sm" variant="secondary" onClick={() => setKnowledgeSentence(current.easyExamples[0]!.zh)}>
                    <GitBranch className="h-3.5 w-3.5" />
                    Truy ngược tiên quyết
                  </Button>
                )}
              </div>

              {/* 1. Câu ví dụ thực tế đi trước + giải thích ngắn */}
              {(() => {
                const allExamples = [...current.easyExamples, ...current.advancedExamples];
                const activeEx = allExamples[exampleOffset % Math.max(1, allExamples.length)] ?? null;
                return activeEx ? (
                  <div className="space-y-2 rounded-xl border border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/30 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-hanzi text-xl font-bold text-[var(--text-primary)]">{activeEx.zh}</p>
                        <PinyinText pinyin={activeEx.pinyin} className="mt-0.5 block text-xs font-semibold" />
                        <p className="mt-1 text-sm text-[var(--text-primary)]">{activeEx.vi}</p>
                      </div>
                      <AudioButton textZh={activeEx.zh} label="Nghe" />
                    </div>
                    <p className="border-t border-[var(--brand-jade)]/20 pt-2 text-xs text-[var(--text-secondary)]">
                      <strong>Cách hiểu ngắn:</strong> {current.simpleMeaningVi}
                    </p>
                    <p className="font-hanzi text-sm font-medium text-[var(--brand-jade)]">
                      Khung câu: {current.structureFormula}
                    </p>
                    {allExamples.length > 1 && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setExampleOffset((i) => i + 1)}
                      >
                        Xem ví dụ khác ({(exampleOffset % allExamples.length) + 1}/{allExamples.length})
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg bg-[var(--brand-jade-soft)]/40 p-3.5 text-sm">
                    <p className="font-semibold text-[var(--brand-jade)]">{current.structureFormula}</p>
                    <p className="mt-1 text-xs text-[var(--text-primary)]">{current.simpleMeaningVi}</p>
                  </div>
                );
              })()}

              {/* 2. Tự đặt câu tương tự ngay (cho mọi điểm ngữ pháp) */}
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                <p className="font-semibold text-[var(--text-primary)]">
                  Đặt một câu tương tự theo tình huống này
                </p>
                {currentDiagram && (
                  <p className="text-[var(--text-secondary)]">{currentDiagram.visualPromptVi}</p>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={practiceInput}
                    onChange={(e) => setPracticeInput(e.target.value)}
                    placeholder="Viết 1 câu tiếng Trung áp dụng mẫu câu trên..."
                    className="font-hanzi min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => void handleCheckVisualPractice()}
                      disabled={!practiceInput.trim()}
                    >
                      Kiểm tra câu
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setPracticeInput("");
                        setPracticeFeedback(null);
                      }}
                    >
                      Luyện lại
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setPlaybookOpen(true)}>
                      <BookMarked className="h-3.5 w-3.5" />
                      Mở Playbook
                    </Button>
                  </div>
                </div>
                {practiceFeedback && (
                  <CorrectiveFeedbackCard
                    isCorrect={practiceFeedback.ok}
                    userAnswer={practiceInput.trim()}
                    correctAnswer={
                      !practiceFeedback.ok &&
                      practiceFeedback.correctedText &&
                      practiceFeedback.correctedText !== practiceInput.trim()
                        ? practiceFeedback.correctedText
                        : undefined
                    }
                    correctAnswerVi={
                      !practiceFeedback.ok &&
                      practiceFeedback.correctedText &&
                      practiceFeedback.correctedText !== practiceInput.trim()
                        ? "Câu đã chỉnh theo quy tắc ngữ pháp tiếng Trung."
                        : undefined
                    }
                    explanationVi={practiceFeedback.msg}
                    similarExamples={
                      practiceFeedback.similarExample ? [practiceFeedback.similarExample] : undefined
                    }
                    onOpenKnowledgeMap={(zh) => setKnowledgeSentence(zh)}
                    onRetry={() => {
                      setPracticeInput("");
                      setPracticeFeedback(null);
                    }}
                  />
                )}
              </div>

              {currentDiagram && (
                <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--brand-jade)]">
                      Sơ đồ minh họa ngữ pháp
                    </span>
                    <Badge tone="jade">{currentDiagram.topicTag}</Badge>
                  </div>
                  <div className="max-w-md">
                    <VisualAssetFigure
                      assetId={currentDiagram.assetId}
                      assetPath={currentDiagram.assetPath}
                      altVi={`Sơ đồ minh họa ngữ pháp ${current.title}`}
                      aspectClass="aspect-[16/10]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSample((s) => !s)}
                    className="cursor-pointer text-xs font-medium text-[var(--brand-jade)] underline"
                  >
                    {showSample ? "Ẩn câu mẫu" : "Xem câu mẫu tham khảo"}
                  </button>
                  {showSample && (
                    <ChineseTextBlock
                      zh={currentDiagram.sampleAnswerZh}
                      pinyin={currentDiagram.samplePinyin}
                      vi={currentDiagram.sampleAnswerVi}
                      mode="full"
                      showAudio
                      size="sm"
                    />
                  )}
                </div>
              )}

              {/* 3. Nút Giải thích thêm thu gọn mặc định */}
              <div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowMoreTheory((v) => !v)}
                >
                  {showMoreTheory ? "Thu gọn giải thích thêm" : "Giải thích thêm (so sánh, bẫy lỗi, khi không dùng)"}
                </Button>

                {showMoreTheory && (
                  <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3">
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
                              onClick={() => {
                                setLevelFilter(0);
                                setSelectedId(preId);
                              }}
                            >
                              <BookOpen className="h-3 w-3" />
                              {pre ? pre.title : preId}
                            </Button>
                          );
                        })}
                      </div>
                    )}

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

                    {current.commonErrors.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold text-[var(--accent-seal)]">
                          Câu sai phổ biến và cách sửa
                        </h3>
                        {current.commonErrors.map((err, i) => (
                          <div
                            key={i}
                            className="space-y-2 rounded-lg border border-[var(--accent-seal)]/30 bg-[var(--accent-seal-soft)]/25 p-3 text-xs"
                          >
                            <ChineseTextBlock
                              label="Câu dễ viết sai"
                              zh={err.wrongZh}
                              pinyin={err.wrongPinyin}
                              vi={err.wrongVi}
                              mode="full"
                              tone="seal"
                              size="sm"
                            />
                            <ChineseTextBlock
                              label="Sửa chuẩn"
                              zh={err.correctZh}
                              pinyin={err.correctPinyin}
                              vi={err.correctVi}
                              mode="full"
                              tone="jade"
                              showAudio
                              size="sm"
                            />
                            <p className="text-[var(--text-secondary)]">{err.whyWrongVi}</p>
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
                          <div key={cmp.targetPattern} className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3 text-xs">
                            <p className="font-semibold">{cmp.targetPattern}</p>
                            <p>{cmp.differenceVi}</p>
                            <ChineseTextBlock
                              label="Cách dùng đúng"
                              zh={cmp.correctExample.zh}
                              pinyin={cmp.correctPinyin ?? cmp.correctExample.pinyin}
                              vi={cmp.correctVi ?? cmp.correctExample.vi}
                              mode="full"
                              tone="jade"
                              showAudio
                              size="sm"
                            />
                            <ChineseTextBlock
                              label="Tránh câu sai"
                              zh={cmp.wrongSentence}
                              pinyin={cmp.wrongPinyin}
                              vi={cmp.whyWrongVi}
                              mode="full"
                              tone="seal"
                              size="sm"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] text-[var(--text-muted)]">
                      Nguồn: {current.provenance.sourceId} ({current.provenance.verificationStatus})
                    </p>
                  </div>
                )}
              </div>
            </Card>
          ) : (
            <Card>Chọn một điểm ngữ pháp bên trái để xem chi tiết.</Card>
          )}
        </div>
      </div>
      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
      <PlaybookQuickDrawer
        open={playbookOpen}
        onClose={() => setPlaybookOpen(false)}
        examLock={false}
        initialFocus="sentence"
        onInsertChinese={(zh) => setPracticeInput((prev) => (prev ? `${prev} ${zh}` : zh))}
      />
    </div>
  );
};
