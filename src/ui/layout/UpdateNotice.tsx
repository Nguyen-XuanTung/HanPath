import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { onUpdateState, reloadNow, updateState, type UpdateState } from "@infra/pwa/appUpdates";

/** A line at the bottom when a new build has taken over: after the window moved to it, for a few seconds; while it
 *  waits for typed text to be sent or cleared, until dismissed (the move still happens later). */
export function UpdateNotice() {
  const [state, setState] = useState<UpdateState>(updateState);
  useEffect(() => onUpdateState(setState), []);
  useEffect(() => {
    if (state !== "updated") return;
    const timer = window.setTimeout(() => setState("none"), 6000);
    return () => window.clearTimeout(timer);
  }, [state]);
  return (
    <div role="status" className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-3 lg:bottom-4">
      {state !== "none" && (
        <div className="hp-update-notice pointer-events-auto flex max-w-md items-center gap-2 rounded-[var(--radius-s)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-3 pr-1 text-sm text-[var(--text-primary)] shadow-[var(--shadow-paper)]">
          <span>{state === "updated" ? "HanPath vừa cập nhật lên bản mới." : "Có bản mới. HanPath sẽ tải lại khi bạn gửi hoặc xoá phần đang gõ."}</span>
          {state === "waiting" && <button type="button" className="min-h-11 shrink-0 px-2 font-semibold text-[var(--brand-jade)]" onClick={() => reloadNow()}>Tải lại ngay</button>}
          <button type="button" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-[var(--text-secondary)]" aria-label="Đóng thông báo" onClick={() => setState("none")}><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
