import { useEffect, useRef, useState } from "react";
import { episodeHref, type CinemaEpisode } from "@domain/cinema/catalog";

export interface Playback {
  isPlaying: () => boolean;
  seek: (seconds: number) => void;
  pause: () => void;
  play: () => void;
}
interface YouTubePlayer {
  destroy(): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  seekTo(seconds: number, allowAhead: boolean): void;
  pauseVideo(): void;
  playVideo(): void;
}
type Yt = { Player: new (element: HTMLElement, config: {
  videoId: string; width: string; height: string;
  playerVars: Record<string, string | number>;
  events: {
    onReady: (evt: { target: YouTubePlayer }) => void;
    onStateChange: (evt: { data: number; target: YouTubePlayer }) => void;
    onError: (evt: { data: number }) => void;
  };
}) => YouTubePlayer };
type YtWindow = Window & { YT?: Yt; onYouTubeIframeAPIReady?: () => void };
let pending: Promise<Yt> | undefined;

function loadPlayer(): Promise<Yt> {
  const host = window as YtWindow;
  if (host.YT?.Player) return Promise.resolve(host.YT);
  if (pending) return pending;
  const result = new Promise<Yt>((resolve, reject) => {
    const prev = host.onYouTubeIframeAPIReady;
    const tag = document.createElement("script");
    const done = () => {
      if (host.onYouTubeIframeAPIReady === callback) host.onYouTubeIframeAPIReady = prev;
      clearTimeout(timeout);
      tag.onerror = null;
    };
    const callback = () => {
      done();
      if (host.YT?.Player) resolve(host.YT); else reject(new Error("Không khởi tạo được trình phát YouTube."));
      prev?.();
    };
    const fail = () => {
      done();
      tag.remove();
      reject(new Error("Trình phát chưa tải được. Hãy kiểm tra kết nối hoặc mở tại nguồn."));
    };
    const timeout = window.setTimeout(fail, 15000);
    host.onYouTubeIframeAPIReady = callback;
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true; tag.onerror = fail;
    document.head.appendChild(tag);
  });
  pending = result.catch(error => { pending = undefined; throw error; });
  return pending;
}
interface Props {
  episode: CinemaEpisode; resume: number;
  onControls: (controls: Playback | null) => void;
  onTime: (seconds: number, flush: boolean) => void;
}
export function OfficialPlayer({ episode, resume, onControls, onTime }: Props) {
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState("");
  const holder = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onControls, onTime });
  useEffect(() => { callbacks.current = { onControls, onTime }; }, [onControls, onTime]);
  useEffect(() => {
    if (!allowed || !holder.current) return;
    let mounted = true, player: YouTubePlayer | undefined, playing = false, hasPlayed = false;
    const shell = holder.current;
    const mount = document.createElement("div");
    shell.replaceChildren(mount);
    const publish = (flush: boolean) => {
      if (!hasPlayed || !player) return;
      const seconds = player.getCurrentTime();
      if (Number.isFinite(seconds)) callbacks.current.onTime(seconds, flush);
    };
    const timer = window.setInterval(() => { if (playing) publish(false); }, 500);
    void loadPlayer().then(api => {
      if (!mounted) return;
      player = new api.Player(mount, { videoId: episode.videoId, width: "100%", height: "100%",
        playerVars: { origin: window.location.origin, playsinline: 1, start: Math.max(0, Math.floor(resume)), controls: 1 },
        events: {
          onReady: ({ target }) => {
            if (mounted) callbacks.current.onControls({
              isPlaying: () => target.getPlayerState() === 1, seek: seconds => target.seekTo(seconds, true), pause: () => target.pauseVideo(), play: () => target.playVideo()
            });
          },
          onStateChange: ({ data }) => {
            if (!mounted) return;
            playing = data === 1;
            if (playing) hasPlayed = true;
            if (playing || data === 0 || data === 2) publish(!playing);
          },
          onError: ({ data }) => {
            if (!mounted) return;
            playing = false; callbacks.current.onControls(null);
            setError(data === 101 || data === 150 ? "Nhà phát hành không cho phát tập này trong HanPath." :
              data === 153 ? "YouTube không nhận được thông tin trang nhúng." :
              data === 100 ? "Video không còn công khai." : "YouTube không phát được tập này với thiết bị hoặc kết nối hiện tại.");
          }
        }
      });
    }).catch((reason: unknown) => { if (mounted) setError(reason instanceof Error ? reason.message : "Không tải được trình phát."); });
    return () => {
      mounted = false; clearInterval(timer); publish(true);
      callbacks.current.onControls(null); player?.destroy(); shell.replaceChildren();
    };
  }, [allowed, episode.videoId, resume]);
  return <section className="space-y-3" aria-label="Trình phát YouTube">
    {allowed ? <div ref={holder} className="aspect-video w-full bg-black" /> :
      <div className="space-y-3 border-y border-[var(--border-subtle)] py-5">
        <p>YouTube chỉ nhận kết nối khi bạn mở trình phát. Video không được tải về HanPath.</p>
        <button type="button" className="min-h-11 rounded border px-4" onClick={() => setAllowed(true)}>Mở trình phát YouTube</button>
      </div>}
    {error && <p role="status">{error}</p>}
    <a href={episodeHref(episode)} target="_blank" rel="noopener noreferrer" className="underline">Xem trên kênh phát hành</a>
  </section>;
}
