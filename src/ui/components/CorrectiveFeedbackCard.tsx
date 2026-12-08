import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, ChevronDown, GitBranch, RotateCcw } from "lucide-react";
import type { AnnotatedOption, AnnotatedSentence } from "@domain/schemas";
import { annotateChineseText, containsCjk } from "@domain/pinyin/chineseAnnotator";
import { getCachedAnnotationLexicon, loadAnnotationLexicon } from "@infra/data/annotationLexicon";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { Badge, Button } from "@ui/components/Primitives";

export interface CorrectiveLinkItem {
  labelVi: string;
  to: string;
}

export interface CorrectiveFeedbackCardProps {
  isCorrect: boolean;
  categoryLabelVi?: string;
  promptVi?: string;
  stimulusZh?: string;
  stimulusPinyin?: string;
  stimulusVi?: string;
  userAnswer?: string;
  userAnswerPinyin?: string;
  userAnswerVi?: string;
  correctAnswer?: string;
  correctAnswerPinyin?: string;
  correctAnswerVi?: string;
  fullSentenceZh?: string;
  fullSentencePinyin?: string;
  fullSentenceVi?: string;
  explanationVi: string;
  ruleToRememberVi?: string;
  contextValidityNoteVi?: string;
  evidenceQuote?: AnnotatedSentence;
  optionsMeta?: AnnotatedOption[];
  similarExamples?: AnnotatedSentence[];
  onRetry?: () => void;
  retryLabelVi?: string;
  onOpenKnowledgeMap?: (sentenceZh: string) => void;
  links?: CorrectiveLinkItem[];
  className?: string;
}

function normalizeCmp(s: string): string {
  return s.trim().replace(/\s+/g, "").toLowerCase();
}

export const CorrectiveFeedbackCard: React.FC<CorrectiveFeedbackCardProps> = ({
  isCorrect,
  categoryLabelVi,
  promptVi,
  stimulusZh,
  stimulusPinyin,
  stimulusVi,
  userAnswer,
  userAnswerPinyin,
  userAnswerVi,
  correctAnswer,
  correctAnswerPinyin,
  correctAnswerVi,
  fullSentenceZh,
  fullSentencePinyin,
  fullSentenceVi,
  explanationVi,
  ruleToRememberVi,
  contextValidityNoteVi,
  evidenceQuote,
  optionsMeta,
  similarExamples,
  onRetry,
  retryLabelVi = "Luyện lại câu này",
  onOpenKnowledgeMap,
  links,
  className = ""
}) => {
  const [lexReady, setLexReady] = useState<boolean>(() => Boolean(getCachedAnnotationLexicon()));

  useEffect(() => {
    if (!lexReady) {
      void loadAnnotationLexicon().then(() => setLexReady(true));
    }
  }, [lexReady]);

  const lexicon = getCachedAnnotationLexicon();
  const cleanUser = (userAnswer ?? "").trim();
  const matchedUserMeta = optionsMeta?.find(
    (o) => normalizeCmp(o.text) === normalizeCmp(cleanUser)
  );
  const matchedCorrectMeta = correctAnswer
    ? optionsMeta?.find((o) => normalizeCmp(o.text) === normalizeCmp(correctAnswer))
    : undefined;

  const userHasCjk = containsCjk(cleanUser);
  const userAuto =
    userHasCjk && (!userAnswerPinyin || !userAnswerVi)
      ? annotateChineseText(cleanUser, lexicon)
      : null;

  const resolvedUserPy = userAnswerPinyin || matchedUserMeta?.pinyin || userAuto?.pinyin || "";
  const resolvedUserVi = userAnswerVi || matchedUserMeta?.vi || userAuto?.glossVi || "";

  const correctHasCjk = Boolean(correctAnswer && containsCjk(correctAnswer));
  const correctAuto =
    correctAnswer && correctHasCjk && (!correctAnswerPinyin || !correctAnswerVi)
      ? annotateChineseText(correctAnswer, lexicon)
      : null;

  const resolvedCorrectPy =
    correctAnswerPinyin || matchedCorrectMeta?.pinyin || correctAuto?.pinyin || "";
  const resolvedCorrectVi =
    correctAnswerVi || matchedCorrectMeta?.vi || correctAuto?.glossVi || "";

  const userWhyWrong = !isCorrect ? matchedUserMeta?.whyWrongVi : undefined;
  const hasDeeperDetails = Boolean(
    (optionsMeta && optionsMeta.length > 0) || evidenceQuote
  );

  return (
    <div
      className={`min-w-0 space-y-3 rounded-xl border p-3.5 text-xs sm:text-sm ${
        isCorrect
          ? "border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/25"
          : "border-[var(--accent-seal)]/45 bg-[var(--accent-seal-soft)]/20"
      } ${className}`}
    >
      {/* Tiêu đề trạng thái */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold">
          {isCorrect ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-[var(--accent-seal)]" />
          )}
          <span className={isCorrect ? "text-[var(--brand-jade)]" : "text-[var(--accent-seal)]"}>
            {isCorrect ? "Chính xác" : "Chưa đúng, xem phần chữa chi tiết"}
          </span>
        </div>
        {categoryLabelVi && <Badge tone={isCorrect ? "jade" : "seal"}>{categoryLabelVi}</Badge>}
      </div>

      {/* A. Đề bài / Câu gốc */}
      {(promptVi || stimulusZh) && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            A. Câu gốc / Đề bài
          </div>
          {promptVi && <p className="text-xs font-medium text-[var(--text-primary)]">{promptVi}</p>}
          {stimulusZh && (
            <ChineseTextBlock
              zh={stimulusZh}
              pinyin={stimulusPinyin}
              vi={stimulusVi}
              mode="full"
              allowModeToggle
              showAudio
              size="sm"
            />
          )}
        </div>
      )}

      {/* B. Câu trả lời của người học (khi làm sai hoặc cần đối chiếu) */}
      {!isCorrect && (
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            B. Phương án bạn đã chọn / viết
          </div>
          {!cleanUser || cleanUser === "(bỏ trống)" || cleanUser === "(Bỏ trống)" ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-muted)]">
              Chưa chọn hoặc bỏ trống câu trả lời.
            </div>
          ) : userHasCjk ? (
            <ChineseTextBlock
              zh={cleanUser}
              pinyin={resolvedUserPy}
              vi={
                resolvedUserVi ||
                matchedUserMeta?.whyWrongVi ||
                userAuto?.honestyNoteVi ||
                "Câu trả lời chưa khớp mẫu chuẩn."
              }
              mode="full"
              tone="seal"
              size="sm"
              autoAnnotateFallback={false}
            />
          ) : (
            <div className="rounded-lg border border-[var(--accent-seal)]/35 bg-[var(--accent-seal-soft)]/25 px-3 py-2 text-xs text-[var(--text-primary)]">
              <p className="font-semibold">{cleanUser}</p>
              {userWhyWrong && (
                <p className="mt-0.5 text-[var(--text-secondary)]">{userWhyWrong}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* C. Đáp án đúng & Câu hoàn chỉnh */}
      {(correctAnswer || fullSentenceZh) && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            C. Đáp án đúng và câu hoàn chỉnh
          </div>
          {correctAnswer && (
            correctHasCjk ? (
              <ChineseTextBlock
                label="Đáp án đúng"
                zh={correctAnswer}
                pinyin={resolvedCorrectPy}
                vi={resolvedCorrectVi}
                mode="full"
                tone="jade"
                showAudio
                size="sm"
              />
            ) : (
              <div className="rounded-lg border border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/30 px-3 py-2 text-xs font-semibold text-[var(--brand-jade)]">
                Đáp án đúng: {correctAnswer}
              </div>
            )
          )}
          {fullSentenceZh && fullSentenceZh !== correctAnswer && (
            <ChineseTextBlock
              label="Câu hoàn chỉnh sau khi điền / sửa"
              zh={fullSentenceZh}
              pinyin={fullSentencePinyin}
              vi={fullSentenceVi}
              mode="full"
              allowModeToggle
              tone="jade"
              showAudio
              size="sm"
            />
          )}
        </div>
      )}

      {/* D. Giải thích bản chất & Dẫn chứng */}
      <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          D. Giải thích quy tắc
        </div>
        {userWhyWrong && (
          <p className="font-medium text-[var(--accent-seal)]">
            Vì sao phương án đã chọn chưa đúng: {userWhyWrong}
          </p>
        )}
        <p className="leading-relaxed text-[var(--text-primary)]">{explanationVi}</p>
        {ruleToRememberVi && (
          <p className="rounded-md bg-[var(--brand-jade-soft)]/35 px-2.5 py-1.5 text-xs font-medium text-[var(--brand-jade)]">
            Quy tắc cần nhớ: {ruleToRememberVi}
          </p>
        )}
        {contextValidityNoteVi && (
          <p className="text-[11px] text-[var(--text-secondary)]">
            Lưu ý ngữ cảnh hợp lệ khác: {contextValidityNoteVi}
          </p>
        )}

        {hasDeeperDetails && (
          <details className="pt-1">
            <summary className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[var(--brand-jade)] hover:underline">
              <ChevronDown className="h-3.5 w-3.5" />
              Giải thích thêm & phân tích các lựa chọn
            </summary>
            <div className="mt-2 space-y-2 border-t border-[var(--border-subtle)] pt-2">
              {evidenceQuote && (
                <ChineseTextBlock
                  label="Câu dẫn chứng trong bài"
                  zh={evidenceQuote.zh}
                  pinyin={evidenceQuote.pinyin}
                  vi={evidenceQuote.vi}
                  mode="full"
                  showAudio
                  size="sm"
                />
              )}
              {optionsMeta && optionsMeta.length > 0 && (
                <div className="space-y-1.5">
                  {optionsMeta.map((opt) => (
                    <div
                      key={opt.text}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2"
                    >
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-hanzi text-sm font-semibold">{opt.text}</span>
                        {opt.pinyin && (
                          <span className="text-xs font-medium text-[var(--brand-jade)]">
                            {opt.pinyin}
                          </span>
                        )}
                        {opt.vi && (
                          <span className="text-xs text-[var(--text-secondary)]">
                            ({opt.vi})
                          </span>
                        )}
                      </div>
                      {opt.whyWrongVi && (
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {opt.whyWrongVi}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>
        )}
      </div>

      {/* E. 1-2 Ví dụ tương tự */}
      {similarExamples && similarExamples.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            E. Ví dụ tương tự để ghi nhớ
          </div>
          <div className="space-y-2">
            {similarExamples.slice(0, 2).map((ex, i) => (
              <ChineseTextBlock
                key={`${ex.zh}-${i}`}
                zh={ex.zh}
                pinyin={ex.pinyin}
                vi={ex.vi}
                mode="full"
                showAudio
                size="sm"
              />
            ))}
          </div>
        </div>
      )}

      {/* F. Luyện lại ngay & Liên kết ôn tập */}
      {(onRetry || onOpenKnowledgeMap || (links && links.length > 0)) && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {onRetry && (
            <Button size="sm" variant="secondary" onClick={onRetry}>
              <RotateCcw className="h-3.5 w-3.5" />
              {retryLabelVi}
            </Button>
          )}
          {onOpenKnowledgeMap && (fullSentenceZh || stimulusZh) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onOpenKnowledgeMap(fullSentenceZh || stimulusZh || "")}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Truy ngược tiên quyết
            </Button>
          )}
          {links?.map((lk) => (
            <Link
              key={`${lk.to}-${lk.labelVi}`}
              to={lk.to}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--brand-jade)] hover:bg-[var(--bg-subtle)]"
            >
              {lk.labelVi}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
