import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, BookOpen, GitBranch, Layers, PenTool, X } from "lucide-react";
import { db } from "@db/hanpathDb";
import {
  loadKnowledgeGraph,
  traceSentencePrerequisites,
  type KnowledgeGraphData,
  type PrerequisiteTrace
} from "@domain/knowledge-graph/knowledgeGraph";
import { AudioButton, Badge, Button, PinyinText } from "@ui/components/Primitives";

export const KnowledgeMapDrawer: React.FC<{
  sentenceZh: string | null;
  onClose: () => void;
}> = ({ sentenceZh, onClose }) => {
  const [graph, setGraph] = useState<KnowledgeGraphData | null>(null);
  const [trace, setTrace] = useState<PrerequisiteTrace | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!sentenceZh) {
      setTrace(null);
      return;
    }
    let active = true;
    setLoading(true);
    void Promise.all([
      graph ? Promise.resolve(graph) : loadKnowledgeGraph(),
      db.fsrsCards.toArray(),
      db.errors.toArray()
    ]).then(([g, cards, errs]) => {
      if (!active) return;
      setGraph(g);
      setTrace(traceSentencePrerequisites(sentenceZh, g, cards, errs));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [sentenceZh, graph]);

  if (!sentenceZh) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 p-0 sm:p-4">
      <div
        role="dialog"
        aria-label="Bản đồ kiến thức và truy ngược tiên quyết"
        className="flex h-full w-full max-w-xl flex-col overflow-hidden rounded-none border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-jade)]">
              <GitBranch className="h-4 w-4 shrink-0" />
              Bản đồ kiến thức & Truy ngược tiên quyết
            </div>
            <p className="font-hanzi mt-1 break-words text-lg font-medium">{sentenceZh}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={onClose} aria-label="Đóng bản đồ kiến thức">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {loading || !trace ? (
            <p className="text-sm text-[var(--text-muted)]">Đang phân tích liên kết từ vựng, chữ Hán, bộ thủ, ngữ pháp và lỗi sai...</p>
          ) : (
            <>
              {trace.openErrors.length > 0 && (
                <div className="space-y-2 rounded-xl border border-amber-400/50 bg-amber-50/70 p-3 dark:bg-amber-950/25">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Lỗi cũ cần lưu ý trong câu này ({trace.openErrors.length})
                  </p>
                  {trace.openErrors.slice(0, 3).map((e) => (
                    <div key={e.id} className="text-xs">
                      <p className="font-medium">{e.correctedAnswer}: {e.explanationVi}</p>
                    </div>
                  ))}
                  <Link to="/errors" onClick={onClose} className="inline-block text-xs font-semibold text-[var(--brand-jade)] hover:underline">
                    Mở Sổ tay lỗi sai để khắc phục
                  </Link>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Thứ tự ưu tiên ôn lại kiến thức gốc
                </h3>
                <div className="mt-2 space-y-2">
                  {trace.weakestPriorityList.slice(0, 6).map((item, idx) => (
                    <Link
                      key={`${item.kind}-${idx}`}
                      to={item.route}
                      onClick={onClose}
                      className="block rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 transition-colors hover:border-[var(--brand-jade)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{item.label}</span>
                        <Badge tone={item.kind === "error" ? "seal" : "jade"}>HSK {item.hskLevel}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{item.detailVi}</p>
                    </Link>
                  ))}
                </div>
              </div>

              {trace.vocabNodes.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <Layers className="h-3.5 w-3.5" />
                    Từ vựng cấu thành ({trace.vocabNodes.length})
                  </h3>
                  <div className="mt-2 space-y-2">
                    {trace.vocabNodes.map((vn) => (
                      <div key={vn.vocab.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-hanzi text-lg font-semibold">{vn.vocab.simplified}</span>
                            <PinyinText pinyin={vn.vocab.pinyinDisplay} />
                            <Badge tone="neutral">HSK {vn.vocab.hskLevel}</Badge>
                            <Badge tone={vn.mastery === "active_mastered" ? "jade" : vn.mastery === "recognized" ? "amber" : "neutral"}>
                              {vn.mastery === "active_mastered"
                                ? "Thành thạo"
                                : vn.mastery === "recognized"
                                ? "Đã nhận diện"
                                : vn.mastery === "exposed"
                                ? "Đã gặp"
                                : "Chưa học"}
                            </Badge>
                          </div>
                          <AudioButton textZh={vn.vocab.simplified} label="Nghe" />
                        </div>
                        <p className="mt-1 text-[var(--text-secondary)]">{vn.vocab.viMeaning}</p>
                        <Link to={vn.route} onClick={onClose} className="mt-1 inline-block font-medium text-[var(--brand-jade)] hover:underline">
                          Mở thẻ từ vựng này
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {trace.hanziNodes.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <PenTool className="h-3.5 w-3.5" />
                    Chữ Hán & Bộ thủ ({trace.hanziNodes.length})
                  </h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {trace.hanziNodes.slice(0, 10).map((hn) => (
                      <Link
                        key={hn.hanzi.char}
                        to={hn.route}
                        onClick={onClose}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs hover:border-[var(--brand-jade)]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-hanzi text-xl font-bold">{hn.hanzi.char}</span>
                          <Badge tone="neutral">Bộ {hn.hanzi.radical} ({hn.hanzi.strokeCount} nét)</Badge>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[var(--text-secondary)]">{hn.hanzi.viMeaning}</p>
                        {hn.sameRadicalChars.length > 0 && (
                          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                            Cùng bộ: {hn.sameRadicalChars.map((c) => c.char).join(" · ")}
                          </p>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {trace.grammarNodes.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <BookOpen className="h-3.5 w-3.5" />
                    Điểm ngữ pháp nhận diện được ({trace.grammarNodes.length})
                  </h3>
                  <div className="mt-2 space-y-2">
                    {trace.grammarNodes.map((gn) => (
                      <Link
                        key={gn.grammar.id}
                        to={gn.route}
                        onClick={onClose}
                        className="block rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs hover:border-[var(--brand-jade)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{gn.grammar.title} ({gn.grammar.pattern})</span>
                          <Badge tone="jade">HSK {gn.grammar.hskLevel}</Badge>
                        </div>
                        <p className="mt-1 text-[var(--text-secondary)]">{gn.grammar.simpleMeaningVi}</p>
                        {gn.prerequisitePoints.length > 0 && (
                          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                            Tiên quyết: {gn.prerequisitePoints.map((p) => p.pattern).join(" -> ")}
                          </p>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {(trace.relatedReadings.length > 0 || trace.relatedConversations.length > 0 || trace.relatedWritings.length > 0) && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <p className="font-semibold">Ngữ cảnh mở rộng liên kết chéo</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {trace.relatedReadings.slice(0, 2).map((r) => (
                      <Link key={r.id} to="/reading" onClick={onClose} className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--brand-jade)]">
                        Bài đọc: {r.titleVi}
                      </Link>
                    ))}
                    {trace.relatedConversations.slice(0, 2).map((c) => (
                      <Link key={c.id} to="/conversations" onClick={onClose} className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--brand-jade)]">
                        Hội thoại: {c.titleVi}
                      </Link>
                    ))}
                    {trace.relatedWritings.slice(0, 2).map((w) => (
                      <Link key={w.id} to="/writing" onClick={onClose} className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--brand-jade)]">
                        Luyện viết: {w.titleVi}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
