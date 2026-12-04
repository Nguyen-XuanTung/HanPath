import React, { useEffect, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { Play, RotateCcw } from "lucide-react";
import type { HskLevel, StrokeCharData } from "@domain/schemas";
import { Badge, Button } from "./Primitives";

export type HanziPadMode = "animation" | "trace" | "faded" | "step" | "blind";

const strokeCache = new Map<HskLevel, Record<string, StrokeCharData>>();

async function loadStrokeDataOffline(char: string, levelHint: HskLevel): Promise<StrokeCharData | null> {
  const levelsToCheck: HskLevel[] = [
    levelHint,
    ...([1, 2, 3, 4, 5, 6] as HskLevel[]).filter((l) => l !== levelHint)
  ];
  for (const lv of levelsToCheck) {
    let map = strokeCache.get(lv);
    if (!map) {
      try {
        const res = await fetch(`/data/strokes/hsk${lv}.json`);
        if (res.ok) {
          map = (await res.json()) as Record<string, StrokeCharData>;
          strokeCache.set(lv, map);
        }
      } catch {
        continue;
      }
    }
    if (map && map[char]) {
      return map[char];
    }
  }
  return null;
}

export const HanziStrokePad: React.FC<{
  char: string;
  levelHint: HskLevel;
  mode: HanziPadMode;
  onPracticeComplete?: (result: {
    char: string;
    mode: HanziPadMode;
    mistakes: number;
    strokeCount: number;
  }) => void;
}> = ({ char, levelHint, mode, onPracticeComplete }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriter | null>(null);
  const [feedback, setFeedback] = useState("Di chuột hoặc chạm tay theo đúng thứ tự nét.");
  const [mistakeCount, setMistakeCount] = useState(0);
  const [strokeProgress, setStrokeProgress] = useState({ done: 0, total: 0 });
  const [loadError, setLoadError] = useState(false);

  const callbackRef = useRef(onPracticeComplete);
  callbackRef.current = onPracticeComplete;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    el.innerHTML = "";
    setMistakeCount(0);
    setLoadError(false);
    setFeedback(
      mode === "animation"
        ? "Đang hiển thị mẫu thứ tự nét chuẩn."
        : mode === "blind"
        ? "Chế độ tự nhớ: viết không có khung nét gợi ý."
        : "Viết theo thứ tự nét trên ô chữ điền."
    );

    const writer = HanziWriter.create(el, char, {
      width: 240,
      height: 240,
      padding: 16,
      showCharacter: mode === "animation",
      showOutline: mode !== "blind",
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250,
      strokeColor: "#181C1A",
      radicalColor: "#1B5E53",
      outlineColor: mode === "faded" ? "rgba(110, 115, 110, 0.2)" : "#C4BEB0",
      drawingColor: "#1B5E53",
      highlightColor: "#B63A2E",
      drawingWidth: 14,
      showHintAfterMisses: mode === "blind" ? false : mode === "step" ? 1 : 2,
      highlightOnComplete: true,
      charDataLoader: (ch, onComplete) => {
        void loadStrokeDataOffline(ch, levelHint).then((data) => {
          if (cancelled) return;
          if (!data) {
            setLoadError(true);
            return;
          }
          setStrokeProgress({ done: 0, total: data.strokes.length });
          onComplete(data);
        });
      }
    });

    writerRef.current = writer;

    if (mode === "animation") {
      void writer.animateCharacter();
    } else {
      void writer.quiz({
        onMistake: (strokeData) => {
          if (cancelled) return;
          setMistakeCount((m) => m + 1);
          setFeedback(
            `Sai hướng hoặc sai thứ tự ở nét số ${strokeData.strokeNum + 1}. Hãy thử lại nét này.`
          );
        },
        onCorrectStroke: (strokeData) => {
          if (cancelled) return;
          const total = strokeData.strokesRemaining + strokeData.strokeNum + 1;
          setStrokeProgress({ done: strokeData.strokeNum + 1, total });
          setFeedback(
            strokeData.strokesRemaining > 0
              ? `Đúng nét ${strokeData.strokeNum + 1}. Còn ${strokeData.strokesRemaining} nét.`
              : "Hoàn thành các nét của chữ."
          );
        },
        onComplete: (summary) => {
          if (cancelled) return;
          setFeedback(
            `Đã viết xong chữ "${summary.character}" với ${summary.totalMistakes} lần nhầm nét.`
          );
          callbackRef.current?.({
            char: summary.character,
            mode,
            mistakes: summary.totalMistakes,
            strokeCount: strokeProgress.total || 1
          });
        }
      });
    }

    return () => {
      cancelled = true;
      writerRef.current = null;
      el.innerHTML = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char, levelHint, mode]);

  const handleReplay = () => {
    const w = writerRef.current;
    if (!w) return;
    if (mode === "animation") {
      void w.animateCharacter();
    } else {
      setMistakeCount(0);
      setStrokeProgress((p) => ({ ...p, done: 0 }));
      setFeedback("Đã làm mới bảng viết. Mời em viết lại từ nét 1.");
      void w.cancelQuiz();
      void w.quiz({
        onMistake: (sd) => {
          setMistakeCount((m) => m + 1);
          setFeedback(`Sai thứ tự hoặc hướng ở nét số ${sd.strokeNum + 1}.`);
        },
        onCorrectStroke: (sd) => {
          const total = sd.strokesRemaining + sd.strokeNum + 1;
          setStrokeProgress({ done: sd.strokeNum + 1, total });
        },
        onComplete: (summary) => {
          setFeedback(
            `Đã viết xong chữ "${summary.character}" với ${summary.totalMistakes} lần nhầm nét.`
          );
          callbackRef.current?.({
            char: summary.character,
            mode,
            mistakes: summary.totalMistakes,
            strokeCount: strokeProgress.total || 1
          });
        }
      });
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center rounded-xl p-2">
        <div
          ref={containerRef}
          className="tianzige-grid h-[240px] w-[240px] touch-none rounded-lg"
          aria-label={`Ô chữ điền luyện viết chữ ${char}`}
        />
      </div>

      {loadError ? (
        <p className="text-xs text-[var(--accent-seal)]">
          Chưa tìm thấy dữ liệu nét offline cho chữ "{char}".
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <Badge tone="neutral">
            Nét: {strokeProgress.done}/{strokeProgress.total || "?"}
          </Badge>
          <Badge tone={mistakeCount > 0 ? "seal" : "jade"}>Nhầm nét: {mistakeCount}</Badge>
        </div>
      )}

      <p className="min-h-[2rem] text-center text-xs text-[var(--text-secondary)]">{feedback}</p>

      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={handleReplay}>
          {mode === "animation" ? (
            <>
              <Play className="h-3.5 w-3.5" /> Xem lại nét
            </>
          ) : (
            <>
              <RotateCcw className="h-3.5 w-3.5" /> Viết lại từ đầu
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
