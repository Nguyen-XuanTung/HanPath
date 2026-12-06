import React from "react";
import type { SupportPreset } from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";

export const SUPPORT_PRESET_LABELS: Array<{ id: SupportPreset; labelVi: string; hintVi: string }> = [
  { id: "full_bilingual", labelVi: "Song ngữ đầy đủ", hintVi: "Hiện chữ Hán, Pinyin và nghĩa Việt" },
  { id: "hanzi_first", labelVi: "Hanzi trước", hintVi: "Mặc định chữ Hán, bấm câu để mở Pinyin hoặc Việt" },
  { id: "chinese_immersion", labelVi: "Ngữ cảnh tiếng Trung", hintVi: "Chữ Hán kèm giải thích tiếng Trung đơn giản" },
  { id: "listening_first", labelVi: "Nghe trước", hintVi: "Ưu tiên nghe trước rồi mới mở chữ" },
  { id: "independent_practice", labelVi: "Tự luyện độc lập", hintVi: "Ẩn hỗ trợ trước khi trả lời, chữa đủ sau khi nộp" }
];

interface ChineseSupportBarProps {
  showPinyin: boolean;
  showVi: boolean;
  onTogglePinyin: (next: boolean) => void;
  onToggleVi: (next: boolean) => void;
  showSimpleChinese?: boolean;
  onToggleSimpleChinese?: (next: boolean) => void;
  examLock?: boolean;
}

export const ChineseSupportBar: React.FC<ChineseSupportBarProps> = ({
  showPinyin,
  showVi,
  onTogglePinyin,
  onToggleVi,
  showSimpleChinese,
  onToggleSimpleChinese,
  examLock = false
}) => {
  const { prefs, updatePrefs } = useAppState();
  if (examLock) return null;

  const activePreset = prefs.supportPreset ?? "full_bilingual";

  const applyPreset = (preset: SupportPreset) => {
    if (preset === "full_bilingual") {
      onTogglePinyin(true);
      onToggleVi(true);
      void updatePrefs({ supportPreset: preset, showPinyinDefault: true, showViDefault: true });
    } else if (preset === "hanzi_first" || preset === "independent_practice" || preset === "listening_first") {
      onTogglePinyin(false);
      onToggleVi(false);
      void updatePrefs({ supportPreset: preset, showPinyinDefault: false, showViDefault: false });
    } else if (preset === "chinese_immersion") {
      onTogglePinyin(false);
      onToggleVi(false);
      if (onToggleSimpleChinese) onToggleSimpleChinese(true);
      void updatePrefs({ supportPreset: preset, showPinyinDefault: false, showViDefault: false });
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chế độ hỗ trợ tiếng Trung">
        {SUPPORT_PRESET_LABELS.slice(0, 3).map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.hintVi}
            onClick={() => applyPreset(p.id)}
            className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              activePreset === p.id
                ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--brand-jade)]"
            }`}
          >
            {p.labelVi}
          </button>
        ))}
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onTogglePinyin(!showPinyin)}
          className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium ${
            showPinyin
              ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
          }`}
        >
          {showPinyin ? "Đang bật Pinyin" : "Mở Pinyin"}
        </button>

        <button
          type="button"
          onClick={() => onToggleVi(!showVi)}
          className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium ${
            showVi
              ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
          }`}
        >
          {showVi ? "Đang bật Nghĩa Việt" : "Mở Nghĩa Việt"}
        </button>

        {onToggleSimpleChinese && (
          <button
            type="button"
            onClick={() => onToggleSimpleChinese(!showSimpleChinese)}
            className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium ${
              showSimpleChinese
                ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] text-[var(--brand-jade)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
            }`}
          >
            {showSimpleChinese ? "Đang hiện Trung đơn giản" : "Giải thích Trung dễ hơn"}
          </button>
        )}
      </div>
    </div>
  );
};
