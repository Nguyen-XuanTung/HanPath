import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, CheckCircle2, GitBranch } from "lucide-react";
import { db } from "@db/hanpathDb";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type { ErrorCategory, GrammarPoint, HskLevel, VisualGrammar } from "@domain/schemas";
import { KnowledgeMapDrawer } from "@ui/components/KnowledgeMapDrawer";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

export const GrammarAcademyPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [grammarList, setGrammarList] = useState<GrammarPoint[]>([]);
  const [visualDiagrams, setVisualDiagrams] = useState<VisualGrammar[]>([]);
  const [onlyVisual, setOnlyVisual] = useState(false);
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(() => searchParams.get("id") || "gram-1-word-order");
  const [practiceInput, setPracticeInput] = useState("");
  const [practiceFeedback, setPracticeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showSample, setShowSample] = useState(false);
  const [knowledgeSentence, setKnowledgeSentence] = useState<string | null>(null);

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
    () => grammarList.find((g) => g.id === selectedId) ?? filtered[0] ?? null,
    [grammarList, filtered, selectedId]
  );

  const currentDiagram = current ? diagramByGrammarId.get(current.id) ?? null : null;

  useEffect(() => {
    setPracticeInput("");
    setPracticeFeedback(null);
    setShowSample(false);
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
      setPracticeFeedback({
        ok: true,
        msg: "Câu đúng trật tự và quy tắc cơ bản. Em thử làm biến thể đổi chủ ngữ hoặc thời gian bên dưới."
      });
    } else {
      const first = evalRes.diagnostics[0];
      const msg = first
        ? `${first.explanationVi} Gợi ý sửa: ${evalRes.correctedText}`
        : "Câu còn thiếu thành phần hoặc độ dài quá ngắn.";
      setPracticeFeedback({ ok: false, msg });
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
        explanationVi: msg,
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
          className="min-w-[220px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm sm:max-w-xs"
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
                {current.easyExamples[0] && (
                  <Button size="sm" variant="secondary" onClick={() => setKnowledgeSentence(current.easyExamples[0]!.zh)}>
                    <GitBranch className="h-3.5 w-3.5" />
                    Bản đồ kiến thức & tiên quyết
                  </Button>
                )}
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

              {currentDiagram && (
                <div className="space-y-3 rounded-xl border border-[var(--brand-jade)]/30 bg-[var(--bg-canvas)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--brand-jade)]">
                      Sơ đồ minh họa ngữ pháp
                    </span>
                    <Badge tone="jade">{currentDiagram.topicTag}</Badge>
                  </div>
                  <VisualAssetFigure
                    assetId={currentDiagram.assetId}
                    assetPath={currentDiagram.assetPath}
                    altVi={`Sơ đồ minh họa ngữ pháp ${current.title}`}
                    aspectClass="aspect-[16/10]"
                  />
                  <div className="space-y-2 text-xs">
                    <p className="font-semibold">{currentDiagram.visualPromptVi}</p>
                    <p className="text-[var(--text-secondary)]">
                      Biến thể tình huống: {currentDiagram.variationPromptVi}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={practiceInput}
                        onChange={(e) => setPracticeInput(e.target.value)}
                        placeholder="Quan sát hình và tự viết 1 câu tiếng Trung vào đây..."
                        className="font-hanzi flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                      />
                      <Button size="sm" onClick={() => void handleCheckVisualPractice()} disabled={!practiceInput.trim()}>
                        Kiểm tra câu
                      </Button>
                    </div>
                    {practiceFeedback && (
                      <div
                        className={`flex items-start gap-1.5 rounded-lg p-2.5 text-xs ${
                          practiceFeedback.ok
                            ? "bg-[var(--brand-jade-soft)]/50 text-[var(--brand-jade)]"
                            : "bg-[var(--accent-seal-soft)]/50 text-[var(--accent-seal)]"
                        }`}
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{practiceFeedback.msg}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowSample((s) => !s)}
                      className="cursor-pointer text-xs font-medium text-[var(--brand-jade)] underline"
                    >
                      {showSample ? "Ẩn câu mẫu" : "Xem câu mẫu tham khảo"}
                    </button>
                    {showSample && (
                      <div className="rounded-lg bg-[var(--bg-surface)] p-2.5">
                        <p className="font-hanzi text-base">{currentDiagram.sampleAnswerZh}</p>
                        <PinyinText pinyin={currentDiagram.samplePinyin} className="text-xs" />
                      </div>
                    )}
                  </div>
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
      <KnowledgeMapDrawer sentenceZh={knowledgeSentence} onClose={() => setKnowledgeSentence(null)} />
    </div>
  );
};
