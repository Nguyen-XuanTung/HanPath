import React, { useEffect, useState } from "react";
import { annotateChineseText, containsCjk } from "@domain/pinyin/chineseAnnotator";
import type { ChineseDisplayMode } from "@domain/schemas";
import { getCachedAnnotationLexicon, loadAnnotationLexicon } from "@infra/data/annotationLexicon";
import { AudioButton, PinyinText } from "@ui/components/Primitives";

export interface ChineseTextBlockProps {
  zh: string;
  pinyin?: string | null;
  vi?: string | null;
  sandhiNotesVi?: string[];
  mode?: ChineseDisplayMode;
  allowModeToggle?: boolean;
  examLock?: boolean;
  showAudio?: boolean;
  audioRate?: number;
  size?: "sm" | "md" | "lg";
  label?: string;
  tone?: "neutral" | "jade" | "seal";
  className?: string;
  autoAnnotateFallback?: boolean;
}

const MODE_OPTIONS: Array<{ id: ChineseDisplayMode; label: string }> = [
  { id: "full", label: "Hán+Py+Việt" },
  { id: "hanzi_pinyin", label: "Hán+Py" },
  { id: "hanzi_vi", label: "Hán+Việt" },
  { id: "hanzi_only", label: "Chỉ Hán" }
];

export const ChineseTextBlock: React.FC<ChineseTextBlockProps> = ({
  zh,
  pinyin,
  vi,
  sandhiNotesVi,
  mode = "full",
  allowModeToggle = false,
  examLock = false,
  showAudio = false,
  audioRate = 0.9,
  size = "md",
  label,
  tone = "neutral",
  className = "",
  autoAnnotateFallback = true
}) => {
  const [localMode, setLocalMode] = useState<ChineseDisplayMode>(mode);
  const [lexiconReady, setLexiconReady] = useState<boolean>(() => Boolean(getCachedAnnotationLexicon()));

  useEffect(() => {
    setLocalMode(mode);
  }, [mode]);

  const hasCjk = containsCjk(zh);

  useEffect(() => {
    if (!examLock && autoAnnotateFallback && hasCjk && (!pinyin || !vi) && !lexiconReady) {
      void loadAnnotationLexicon().then(() => setLexiconReady(true));
    }
  }, [examLock, autoAnnotateFallback, hasCjk, pinyin, vi, lexiconReady]);

  const effectiveMode: ChineseDisplayMode = examLock ? "hanzi_only" : localMode;
  const showPinyin = !examLock && (effectiveMode === "full" || effectiveMode === "hanzi_pinyin");
  const showVi = !examLock && (effectiveMode === "full" || effectiveMode === "hanzi_vi");

  const fallback =
    !examLock && autoAnnotateFallback && hasCjk && (!pinyin || !vi)
      ? annotateChineseText(zh, getCachedAnnotationLexicon())
      : null;

  const resolvedPinyin = pinyin?.trim() || fallback?.pinyin || "";
  const resolvedVi = vi?.trim() || fallback?.glossVi || "";
  const resolvedSandhi = sandhiNotesVi?.length ? sandhiNotesVi : fallback?.sandhiNotesVi ?? [];

  const zhSizeClass =
    size === "sm" ? "text-base sm:text-lg" : size === "lg" ? "text-2xl sm:text-3xl" : "text-lg sm:text-xl";

  const toneBorder =
    tone === "jade"
      ? "border-[var(--brand-jade)]/35 bg-[var(--brand-jade-soft)]/25"
      : tone === "seal"
      ? "border-[var(--accent-seal)]/35 bg-[var(--accent-seal-soft)]/25"
      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]";

  return (
    <div className={`min-w-0 rounded-xl border p-3 ${toneBorder} ${className}`}>
      {(label || (allowModeToggle && !examLock) || showAudio) && (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          {label ? (
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">{label}</span>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {allowModeToggle && !examLock && (
              <div className="flex flex-wrap gap-1" role="group" aria-label="Chế độ hiển thị tiếng Trung">
                {MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLocalMode(opt.id)}
                    className={`cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                      effectiveMode === opt.id
                        ? "bg-[var(--brand-jade)] text-white"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            {showAudio && hasCjk && <AudioButton textZh={zh} rate={audioRate} label="Nghe" />}
          </div>
        </div>
      )}

      <div className="min-w-0 space-y-1">
        <p className={`font-hanzi break-words font-semibold leading-snug text-[var(--text-primary)] ${zhSizeClass}`}>
          {zh}
        </p>

        {showPinyin && resolvedPinyin && (
          <PinyinText pinyin={resolvedPinyin} className="block break-words text-xs sm:text-sm font-medium leading-relaxed" />
        )}

        {showVi && resolvedVi && (
          <p className="break-words text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
            {resolvedVi}
          </p>
        )}

        {showVi && !resolvedVi && fallback?.honestyNoteVi && (
          <p className="break-words text-xs italic text-[var(--text-muted)]">
            {fallback.honestyNoteVi}
          </p>
        )}

        {showPinyin && resolvedSandhi.length > 0 && (
          <p className="break-words pt-0.5 text-[11px] text-[var(--text-muted)]">
            Lưu ý biến điệu: {resolvedSandhi.join(" ")}
          </p>
        )}
      </div>
    </div>
  );
};
