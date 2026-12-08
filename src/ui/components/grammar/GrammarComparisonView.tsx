import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Scale } from "lucide-react";
import {
  GRAMMAR_FUNCTIONAL_GROUPS,
  type GrammarComparisonGroup,
  type HskLevel
} from "@domain/schemas";
import { ChineseSupportBar } from "@ui/components/ChineseSupportBar";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { Badge, Button, Card } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

interface GrammarComparisonViewProps {
  comparisons: GrammarComparisonGroup[];
  initialComparisonId?: string;
  defaultHskLevel: number;
  onOpenGrammarId: (grammarId: string) => void;
}

export const GrammarComparisonView: React.FC<GrammarComparisonViewProps> = ({
  comparisons,
  initialComparisonId,
  defaultHskLevel,
  onOpenGrammarId
}) => {
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [onlyPriority, setOnlyPriority] = useState<boolean>(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(initialComparisonId || "");
  const [showPinyin, setShowPinyin] = useState(true);
  const [showVi, setShowVi] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialComparisonId && comparisons.some((c) => c.id === initialComparisonId)) {
      setSelectedId(initialComparisonId);
      setLevelFilter(0);
    }
  }, [initialComparisonId, comparisons]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return comparisons.filter((c) => {
      if (onlyPriority && !c.isPriorityGroup) return false;
      if (levelFilter > 0 && c.hskLevel !== levelFilter) return false;
      if (groupFilter !== "all" && c.functionalGroup !== groupFilter) return false;
      if (!q) return true;
      return (
        c.titleVi.toLowerCase().includes(q) ||
        c.items.some((it) => it.toLowerCase().includes(q)) ||
        c.differencesVi.toLowerCase().includes(q)
      );
    });
  }, [comparisons, onlyPriority, levelFilter, groupFilter, query]);

  const current = useMemo(() => {
    return (
      filtered.find((c) => c.id === selectedId) ??
      comparisons.find((c) => c.id === selectedId) ??
      filtered[0] ??
      comparisons[0] ??
      null
    );
  }, [filtered, comparisons, selectedId]);

  useEffect(() => {
    setAnswers({});
    setChecked({});
  }, [current?.id]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={levelFilter === 0 ? "primary" : "secondary"}
          onClick={() => setLevelFilter(0)}
        >
          Tất cả ({comparisons.length})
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
        <Button
          size="sm"
          variant={onlyPriority ? "primary" : "secondary"}
          onClick={() => setOnlyPriority((v) => !v)}
        >
          25 nhóm ưu tiên
        </Button>
        <select
          aria-label="Lọc theo nhóm chức năng so sánh"
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">Tất cả nhóm chức năng</option>
          {GRAMMAR_FUNCTIONAL_GROUPS.map((fg) => (
            <option key={fg.id} value={fg.id}>
              {fg.labelVi}
            </option>
          ))}
        </select>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Tìm cặp dễ nhầm (一直 vs 总是, 就 vs 才, 不 vs 没... - cấp gợi ý HSK ${defaultHskLevel})`}
          className="min-w-[210px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.map((cmp) => (
            <button
              key={cmp.id}
              type="button"
              onClick={() => setSelectedId(cmp.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                current?.id === cmp.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/35"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="jade">HSK {cmp.hskLevel}</Badge>
                {cmp.isPriorityGroup && <Badge tone="amber">Ưu tiên</Badge>}
              </div>
              <p className="font-hanzi mt-1.5 text-base font-bold text-[var(--text-primary)]">
                {cmp.items.join("  vs  ")}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{cmp.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="min-w-0 lg:col-span-8">
          {current ? (
            <Card className="space-y-4">
              <div className="border-b border-[var(--border-subtle)] pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="jade">HSK {current.hskLevel}</Badge>
                  <Badge tone="neutral">
                    {GRAMMAR_FUNCTIONAL_GROUPS.find((g) => g.id === current.functionalGroup)?.labelVi}
                  </Badge>
                  {current.isPriorityGroup && <Badge tone="amber">Nhóm trọng tâm</Badge>}
                </div>
                <h2 className="mt-1.5 flex items-center gap-2 text-lg font-bold">
                  <Scale className="h-4 w-4 text-[var(--brand-jade)]" />
                  <span className="font-hanzi">{current.items.join(" / ")}</span>
                </h2>
                <p className="text-sm font-semibold text-[var(--text-secondary)]">
                  {current.titleVi}
                </p>
                {current.relatedGrammarIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {current.relatedGrammarIds.map((gid) => (
                      <Button
                        key={gid}
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenGrammarId(gid)}
                      >
                        Xem bài {gid}
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              <ChineseSupportBar
                showPinyin={showPinyin}
                showVi={showVi}
                onTogglePinyin={setShowPinyin}
                onToggleVi={setShowVi}
              />

              {/* 1-5: 9 phần so sánh thiết kế 1 cột cho điện thoại */}
              <div className="space-y-2.5 text-xs sm:text-sm">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="font-bold text-[var(--brand-jade)]">1. Điểm giống nhau</p>
                  <p className="mt-1 text-[var(--text-primary)]">{current.similarityVi}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="font-bold text-[var(--accent-seal)]">2. Điểm khác nhau cốt lõi</p>
                  <p className="mt-1 text-[var(--text-primary)]">{current.differencesVi}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="font-bold text-[var(--text-primary)]">3. Điều kiện sử dụng từng từ</p>
                  <div className="mt-1.5 space-y-1.5">
                    {current.usageConditionsVi.map((uc) => (
                      <div key={uc.item} className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">
                        <span className="font-hanzi font-bold text-[var(--brand-jade)]">{uc.item}: </span>
                        <span className="text-[var(--text-secondary)]">{uc.conditionVi}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="font-bold text-[var(--text-primary)]">4. Trật tự từ</p>
                  <p className="mt-1 text-[var(--text-secondary)]">{current.wordOrderComparisonVi}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="font-bold text-[var(--text-primary)]">5. Sắc thái và văn nói / văn viết</p>
                  <p className="mt-1 text-[var(--text-secondary)]">{current.nuanceAndRegisterVi}</p>
                </div>
              </div>

              {current.diagramPath && (
                <div className="max-w-md">
                  <VisualAssetFigure
                    assetPath={current.diagramPath}
                    altVi={`Sơ đồ đối chiếu ${current.items.join(" và ")}`}
                    aspectClass="aspect-[16/10]"
                  />
                </div>
              )}

              {/* 6: Ví dụ đối chiếu */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold">6. Ví dụ đối chiếu theo từng ngữ cảnh</h3>
                {current.contrastPairs.map((pair, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                  >
                    <p className="text-xs font-semibold text-[var(--brand-jade)]">
                      Tình huống: {pair.contextVi}
                    </p>
                    <div className="space-y-2">
                      {pair.sentences.map((s, sIdx) => (
                        <ChineseTextBlock
                          key={sIdx}
                          zh={s.zh}
                          pinyin={showPinyin ? s.pinyin : undefined}
                          vi={showVi ? s.vi : undefined}
                          mode={showPinyin && showVi ? "full" : showPinyin ? "hanzi_pinyin" : showVi ? "hanzi_vi" : "hanzi_only"}
                          showAudio
                          size="sm"
                        />
                      ))}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{pair.noteVi}</p>
                  </div>
                ))}
              </div>

              {/* 7-8: Khi nào thay thế được & không thay thế được */}
              <div className="space-y-2 text-xs sm:text-sm">
                <div className="rounded-xl border border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/20 p-3">
                  <p className="font-bold text-[var(--brand-jade)]">7. Trường hợp có thể thay thế cho nhau</p>
                  <p className="mt-1 text-[var(--text-primary)]">{current.interchangeableCasesVi}</p>
                </div>
                <div className="rounded-xl border border-[var(--accent-seal)]/35 bg-[var(--accent-seal-soft)]/20 p-3">
                  <p className="font-bold text-[var(--accent-seal)]">8. Trường hợp không thể thay thế</p>
                  <p className="mt-1 text-[var(--text-primary)]">{current.nonInterchangeableCasesVi}</p>
                </div>
                {current.exceptionsNoteVi && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                    <p className="font-bold text-[var(--text-primary)]">Ngoại lệ và vùng giao thoa</p>
                    <p className="mt-1 text-[var(--text-secondary)]">{current.exceptionsNoteVi}</p>
                  </div>
                )}
              </div>

              {/* 9: Bài luyện phân biệt */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                <h3 className="text-sm font-bold">9. Bài luyện phân biệt ({current.drills.length} câu)</h3>
                {current.drills.map((dr) => {
                  const chosen = answers[dr.id] ?? "";
                  const isSubmitted = checked[dr.id] !== undefined;
                  const isOk = checked[dr.id] === true;
                  return (
                    <div
                      key={dr.id}
                      className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                    >
                      <p className="font-semibold text-[var(--text-primary)]">{dr.promptVi}</p>
                      <ChineseTextBlock
                        zh={dr.sentenceWithBlank}
                        pinyin={showPinyin ? dr.sentencePinyin : undefined}
                        vi={showVi ? dr.sentenceVi : undefined}
                        mode={showPinyin && showVi ? "full" : showPinyin ? "hanzi_pinyin" : showVi ? "hanzi_vi" : "hanzi_only"}
                        showAudio
                        size="sm"
                      />
                      <div className="flex flex-wrap gap-2">
                        {dr.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAnswers((p) => ({ ...p, [dr.id]: opt }))}
                            className={`font-hanzi cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-medium ${
                              chosen === opt
                                ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                                : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      <Button
                        size="sm"
                        disabled={!chosen}
                        onClick={() =>
                          setChecked((p) => ({ ...p, [dr.id]: chosen === dr.answer }))
                        }
                      >
                        Kiểm tra
                      </Button>

                      {isSubmitted && (
                        <CorrectiveFeedbackCard
                          isCorrect={isOk}
                          promptVi={dr.promptVi}
                          stimulusZh={dr.sentenceWithBlank}
                          stimulusPinyin={dr.sentencePinyin}
                          stimulusVi={dr.sentenceVi}
                          userAnswer={chosen}
                          correctAnswer={dr.answer}
                          correctAnswerPinyin={dr.answerPinyin}
                          correctAnswerVi={dr.answerVi}
                          fullSentenceZh={dr.fullSentenceZh}
                          fullSentencePinyin={dr.fullSentencePinyin}
                          fullSentenceVi={dr.fullSentenceVi}
                          optionsMeta={dr.optionsMeta}
                          ruleToRememberVi={dr.ruleToRememberVi}
                          explanationVi={dr.explanationVi}
                          similarExamples={[dr.similarExample]}
                          onRetry={() => {
                            setChecked((p) => {
                              const n = { ...p };
                              delete n[dr.id];
                              return n;
                            });
                            setAnswers((p) => {
                              const n = { ...p };
                              delete n[dr.id];
                              return n;
                            });
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : (
            <Card>Chưa có bài phân biệt khớp bộ lọc hiện tại.</Card>
          )}
        </div>
      </div>
    </div>
  );
};
