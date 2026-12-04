import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Clock, X } from "lucide-react";
import { useAppState } from "@ui/context/AppStateContext";
import { Button } from "./Primitives";

const SESSION_LENGTHS = [
  { mins: 5, title: "5 phút: Ôn nhanh và 2 từ mới", desc: "Giữ nhịp mỗi ngày khi bận" },
  { mins: 10, title: "10 phút: Ôn cũ, từ mới và ngữ pháp", desc: "Tập trung trọng tâm cốt lõi" },
  { mins: 15, title: "15 phút: Phiên ngắn kèm viết chữ Hán", desc: "Phù hợp giờ nghỉ hoặc đi đường" },
  { mins: 30, title: "30 phút: Đầy đủ 9 bước Daily Chinese", desc: "Từ vựng, đọc, viết, nói và kiểm tra" },
  { mins: 60, title: "60 phút: Phiên học sâu hằng ngày", desc: "Tăng cường lượng ôn và luyện câu" },
  { mins: 90, title: "90 phút: Phiên chuyên sâu tổng hợp", desc: "Ôn tập mở rộng và đọc viết dài" }
];

export const QuickStudyModal: React.FC = () => {
  const { quickSessionOpen, setQuickSessionOpen } = useAppState();
  const navigate = useNavigate();

  if (!quickSessionOpen) return null;

  const go = (to: string) => {
    setQuickSessionOpen(false);
    navigate(to);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Phiên học nhanh 5 đến 15 phút"
    >
      <div className="pb-safe flex max-h-[90dvh] w-full max-w-md flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xl sm:p-5">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--brand-jade)]" />
            <h2 className="text-base font-semibold">Chọn thời lượng phiên học ngay</h2>
          </div>
          <button
            type="button"
            onClick={() => setQuickSessionOpen(false)}
            className="min-h-[36px] cursor-pointer rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            aria-label="Đóng cửa sổ học nhanh"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-0.5">
          {SESSION_LENGTHS.map((item) => (
            <button
              key={item.mins}
              type="button"
              onClick={() => go(`/study-plan?mode=daily&mins=${item.mins}`)}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left hover:border-[var(--brand-jade)]"
            >
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-[var(--text-muted)]">{item.desc}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
            </button>
          ))}

          <button
            type="button"
            onClick={() => go("/review")}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/30 px-3.5 py-2.5 text-left"
          >
            <div>
              <p className="text-sm font-medium">Chỉ ôn thẻ FSRS đến hạn</p>
              <p className="text-xs text-[var(--text-muted)]">Xử lý các từ và chữ sắp quên</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
          </button>
        </div>

        <div className="mt-3 flex justify-end border-t border-[var(--border-subtle)] pt-3">
          <Button variant="secondary" size="sm" onClick={() => setQuickSessionOpen(false)}>
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
};
