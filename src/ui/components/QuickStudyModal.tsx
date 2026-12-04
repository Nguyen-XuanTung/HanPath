import React from "react";
import { useNavigate } from "react-router-dom";
import { Clock, X, ArrowRight } from "lucide-react";
import { useAppState } from "@ui/context/AppStateContext";
import { Button } from "./Primitives";

export const QuickStudyModal: React.FC = () => {
  const { quickSessionOpen, setQuickSessionOpen, prefs } = useAppState();
  const navigate = useNavigate();

  if (!quickSessionOpen) return null;

  const go = (to: string) => {
    setQuickSessionOpen(false);
    navigate(to);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Phiên học nhanh 5 đến 15 phút"
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--brand-jade)]" />
            <h2 className="text-base font-semibold">Phiên học nhanh 5 đến 15 phút</h2>
          </div>
          <button
            type="button"
            onClick={() => setQuickSessionOpen(false)}
            className="cursor-pointer rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            aria-label="Đóng cửa sổ học nhanh"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Khi quỹ thời gian trong ngày ít, em ưu tiên giữ nhịp nhớ từ đến hạn hoặc xử lý lỗi sai lặp lại trước khi học kiến thức mới.
        </p>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={() => go("/review")}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-left hover:border-[var(--brand-jade)]"
          >
            <div>
              <p className="text-sm font-medium">5 phút: Ôn từ vựng và chữ đến hạn (FSRS)</p>
              <p className="text-xs text-[var(--text-muted)]">Giữ chuỗi ghi nhớ, ưu tiên từ sắp quên</p>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--brand-jade)]" />
          </button>

          <button
            type="button"
            onClick={() => go("/errors")}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-left hover:border-[var(--brand-jade)]"
          >
            <div>
              <p className="text-sm font-medium">10 phút: Sửa lỗi trong Sổ tay lỗi sai</p>
              <p className="text-xs text-[var(--text-muted)]">Làm bài tập biến thể cho các lỗi hay lặp</p>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--brand-jade)]" />
          </button>

          <button
            type="button"
            onClick={() => go(`/hsk/${prefs.currentEstimatedLevel}`)}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-left hover:border-[var(--brand-jade)]"
          >
            <div>
              <p className="text-sm font-medium">
                15 phút: Học tiếp HSK {prefs.currentEstimatedLevel} và đọc 1 đoạn ngắn
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {prefs.includeListening ? "Bao gồm luyện nghe" : "Chế độ bỏ qua luyện nghe hằng ngày"}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--brand-jade)]" />
          </button>
        </div>

        <div className="mt-4 flex justify-end">
          <Button variant="secondary" size="sm" onClick={() => setQuickSessionOpen(false)}>
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
};
