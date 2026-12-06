import React, { useMemo, useRef, useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { Button } from "@ui/components/Primitives";

const VALID_YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function isValidYouTubeId(id: string): boolean {
  return VALID_YOUTUBE_ID_RE.test(id.trim());
}

interface YouTubeEmbedPlayerProps {
  videoId: string;
  titleVi: string;
  canonicalUrl: string;
  startSeconds?: number;
}

/**
 * Trình phát YouTube nhúng chính thức (chỉ tải iframe khi người học bấm mở, không autoplay,
 * giữ nguyên branding nền tảng và referrerpolicy chuẩn YouTube API, có nút mở YouTube khi nhúng bị hạn chế).
 */
export const YouTubeEmbedPlayer: React.FC<YouTubeEmbedPlayerProps> = ({
  videoId,
  titleVi,
  canonicalUrl,
  startSeconds = 0
}) => {
  const [activated, setActivated] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const validId = isValidYouTubeId(videoId);
  const safeExternalHref = useMemo(() => {
    try {
      const parsed = new URL(canonicalUrl);
      if (parsed.protocol === "https:" && (parsed.hostname === "www.youtube.com" || parsed.hostname === "youtu.be")) {
        return parsed.toString();
      }
    } catch {
      // Fallback safely using validated ID
    }
    return validId ? `https://www.youtube.com/watch?v=${videoId}` : "https://www.youtube.com";
  }, [canonicalUrl, validId, videoId]);

  const embedSrc = useMemo(() => {
    if (!validId) return "";
    const origin =
      typeof window !== "undefined" && window.location.origin.startsWith("http")
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : "";
    const startPart = startSeconds > 0 ? `&start=${Math.floor(startSeconds)}` : "";
    return `https://www.youtube.com/embed/${videoId}?enablejsapi=1&playsinline=1&rel=0&cc_load_policy=1${startPart}${origin}`;
  }, [validId, videoId, startSeconds]);

  const sendPlaybackRate = (nextRate: number) => {
    setRate(nextRate);
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "setPlaybackRate", args: [nextRate] }),
        "https://www.youtube.com"
      );
    } catch {
      // Bỏ qua nếu trình phát chưa sẵn sàng nhận postMessage
    }
  };

  if (!validId) {
    return (
      <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-sm">
        <p className="font-medium text-[var(--text-primary)]">
          Mã video không hợp lệ để nhúng trực tiếp.
        </p>
        <a
          href={safeExternalHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-jade)] underline"
        >
          Mở trên YouTube
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {!activated ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-5 text-center sm:min-h-[280px]">
          <p className="max-w-lg text-sm font-semibold text-[var(--text-primary)]">{titleVi}</p>
          <p className="max-w-md text-xs text-[var(--text-secondary)]">
            Trình phát YouTube chỉ tải khi bạn chủ động bấm mở để tiết kiệm pin, dữ liệu di động và không tự phát tiếng.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={() => setActivated(true)} className="min-h-[44px]">
              <Play className="h-4 w-4" />
              Mở trình phát YouTube
            </Button>
            <a
              href={safeExternalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-jade)]"
            >
              Mở trực tiếp trên YouTube
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="aspect-video min-h-[210px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black">
            <iframe
              ref={iframeRef}
              title={titleVi}
              src={embedSrc}
              className="h-full w-full border-0"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5" role="group" aria-label="Tốc độ phát video">
              <span className="text-[var(--text-muted)]">Tốc độ:</span>
              {[0.75, 1, 1.25].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => sendPlaybackRate(r)}
                  className={`cursor-pointer rounded border px-2 py-1 font-medium ${
                    rate === r
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
            <a
              href={safeExternalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--brand-jade)] hover:underline"
            >
              Nếu không phát được trong khung, mở trên YouTube
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
