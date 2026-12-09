import { useEffect, useRef, useState } from "react";

/** Optional, user-initiated, in-memory practice. Never transmits or stores microphone data. */
export function ShadowingRecorder({ onStart }: { onStart: () => void }) {
  const [state, setState] = useState<"idle" | "requesting" | "recording">("idle");
  const [audio, setAudio] = useState("");
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const blobUrl = useRef("");
  const timer = useRef<number | undefined>(undefined);
  const busy = useRef(false);
  const release = () => {
    window.clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null; recorder.current = null; busy.current = false;
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    };
  }, []);
  async function begin() {
    if (busy.current) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Trình duyệt không hỗ trợ ghi âm. Bạn vẫn có thể nghe và nhắc lại."); return;
    }
    busy.current = true; setState("requesting");
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { mic.getTracks().forEach(t => t.stop()); return; }
      stream.current = mic; const current = new MediaRecorder(mic); recorder.current = current;
      const chunks: Blob[] = [];
      current.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      current.onstop = () => {
        release();
        if (!mounted.current) return;
        if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
        blobUrl.current = chunks.length ? URL.createObjectURL(new Blob(chunks, { type: current.mimeType || chunks[0]?.type || "audio/webm" })) : "";
        setAudio(blobUrl.current); setState("idle");
      };
      onStart(); current.start(); setState("recording");
      timer.current = window.setTimeout(() => { if (current.state === "recording") current.stop(); }, 45000);
    } catch {
      release(); if (mounted.current) { setState("idle"); setError("Không ghi được âm thanh. Hãy kiểm tra quyền micro của trang."); }
    }
  }
  const supported = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
  if (!supported) return <p className="text-sm">Thiết bị này không hỗ trợ ghi âm tại đây. Bạn vẫn có thể nghe và tự nhắc lại.</p>;
  return <details className="border-t border-[var(--border-subtle)] pt-3"><summary className="min-h-11">Luyện nhắc lại bằng giọng của bạn</summary>
    <p className="text-sm">Chỉ bật micro khi bạn bấm ghi. Bản ghi tối đa 45 giây, chỉ nghe lại trên thiết bị và không được lưu sau khi rời tập.</p>
    {state === "recording" ? <button type="button" className="min-h-11 underline" onClick={() => recorder.current?.stop()}>Dừng ghi</button> :
      <button type="button" className="min-h-11 underline" disabled={state === "requesting"} onClick={() => void begin()}>{state === "requesting" ? "Đang chờ quyền micro" : "Ghi giọng của tôi"}</button>}
    {audio && <audio controls src={audio} className="max-w-full" aria-label="Nghe lại giọng của tôi" />}
    {error && <p role="status">{error}</p>}
  </details>;
}
