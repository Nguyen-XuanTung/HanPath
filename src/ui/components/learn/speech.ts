import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Read-aloud built on the browser's speech synthesis (no paid service, works offline when the
 * device has a Chinese voice). Only one thing speaks at a time: any new speech, a route change
 * or hiding the tab stops the current queue through the "hanpath:speech-stop" event.
 */
const STOP = "hanpath:speech-stop";
const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

export function stopAllSpeech() {
  synth()?.cancel();
  if (typeof window !== "undefined") window.dispatchEvent(new Event(STOP));
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = synth()?.getVoices() ?? [];
  const zh = voices.filter((v) => /^(zh|cmn)([-_]|$)/i.test(v.lang) && !/(HK|yue|canton)/i.test(v.lang + " " + v.name));
  return zh.find((v) => /CN|Hans/i.test(v.lang)) ?? zh[0] ?? null;
}

/** "checking" until the browser has listed its voices (they load asynchronously). */
export function useMandarinVoice() {
  const [state, setState] = useState<{ status: "checking" | "ready" | "none" | "unsupported"; voice: SpeechSynthesisVoice | null }>(() =>
    synth() ? { status: "checking", voice: null } : { status: "unsupported", voice: null });
  useEffect(() => {
    const s = synth();
    if (!s) return;
    const update = (final: boolean) => {
      const voice = pickVoice();
      if (voice) setState({ status: "ready", voice });
      else if (final) setState({ status: "none", voice: null });
    };
    update(false);
    const onChange = () => update(false);
    s.addEventListener?.("voiceschanged", onChange);
    const t = window.setTimeout(() => update(true), 1800);
    return () => { s.removeEventListener?.("voiceschanged", onChange); window.clearTimeout(t); };
  }, []);
  return state;
}

/** Rough reading time for one sentence, used when no voice exists and as a watchdog. */
export function estimateMs(zh: string, rate: number) {
  const n = Array.from(zh).filter((c) => /\p{Script=Han}/u.test(c)).length;
  return Math.round((n * 300 + 500) / Math.max(0.5, rate));
}

export function speakOnce(text: string, rate = 0.85) {
  const s = synth();
  if (!s) return false;
  stopAllSpeech();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "zh-CN";
  const voice = pickVoice();
  if (voice) u.voice = voice;
  u.rate = rate;
  s.speak(u);
  return true;
}

/**
 * Speaks one line and calls onEnd once when it is over (or, with no Chinese voice, after the time it would take to
 * read it). Returns a function that cancels the call-back. Any other speech stops it too (stopAllSpeech); then onStop runs.
 */
export function speakLine(text: string, rate: number, onEnd: () => void, onStop?: () => void): () => void {
  const s = synth();
  const voice = s ? pickVoice() : null;
  let over = false;
  let watch = 0;
  const est = estimateMs(text, rate);
  const finish = () => { if (over) return; over = true; window.clearTimeout(watch); window.removeEventListener(STOP, stopped); onEnd(); };
  const cancel = () => { over = true; window.clearTimeout(watch); window.removeEventListener(STOP, stopped); };
  const stopped = () => { if (over) return; cancel(); onStop?.(); };
  stopAllSpeech();
  window.addEventListener(STOP, stopped);
  watch = window.setTimeout(finish, voice ? est * 2 + 4000 : est);
  if (s && voice) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN"; u.voice = voice; u.rate = rate;
    u.onend = finish;
    u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") finish(); };
    s.speak(u);
  }
  return () => { cancel(); if (voice) synth()?.cancel(); };
}

export type Pace = "flow" | "short" | "echo";
export type Repeat = "off" | "one" | "all";
export interface ReadItem { id: string; zh: string }
export type PlayerStatus = "idle" | "playing" | "gap" | "paused";

export function useReadAloud(items: ReadItem[], opts: { rate: number; pace: Pace; repeat: Repeat; startIndex?: number; onIndex?: (i: number) => void }) {
  const voice = useMandarinVoice();
  const [index, setIndexState] = useState(() => Math.min(Math.max(0, opts.startIndex ?? 0), Math.max(0, items.length - 1)));
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const gen = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const live = useRef({ items, opts, voice });
  live.current = { items, opts, voice };
  const ownStop = useRef(false);

  const halt = useCallback(() => {
    gen.current++;
    window.clearTimeout(timer.current);
    ownStop.current = true;
    synth()?.cancel();
    ownStop.current = false;
  }, []);

  const setIndex = useCallback((i: number) => {
    setIndexState(i);
    live.current.opts.onIndex?.(i);
  }, []);

  const speakAt = useCallback((i: number, g: number) => {
    const { items: list, opts: o, voice: v } = live.current;
    const item = list[i];
    if (!item) { setStatus("idle"); return; }
    setIndex(i);
    setStatus("playing");
    const est = estimateMs(item.zh, o.rate);
    let finished = false;
    const done = (spent: number) => {
      if (finished || g !== gen.current) return;
      finished = true;
      window.clearTimeout(timer.current);
      const pace = live.current.opts.pace;
      const gap = pace === "flow" ? 350 : pace === "short" ? 1500 : Math.max(1500, Math.round(spent * 1.15) + 400);
      setStatus("gap");
      timer.current = window.setTimeout(() => {
        if (g !== gen.current) return;
        const { items: now, opts: cur } = live.current;
        if (cur.repeat === "one") speakAt(i, g);
        else if (i + 1 < now.length) speakAt(i + 1, g);
        else if (cur.repeat === "all" && now.length) speakAt(0, g);
        else setStatus("idle");
      }, gap);
    };
    const s = synth();
    if (s && v.voice) {
      const u = new SpeechSynthesisUtterance(item.zh);
      u.lang = "zh-CN"; u.voice = v.voice; u.rate = o.rate;
      const start = performance.now();
      u.onend = () => done(performance.now() - start);
      u.onerror = (e) => { if (e.error === "interrupted" || e.error === "canceled") return; done(est); };
      s.speak(u);
      // Some engines never fire onend; move on rather than freeze the queue.
      timer.current = window.setTimeout(() => done(est), est * 2 + 4000);
    } else {
      // No Chinese voice: keep the rhythm so the learner can read the highlighted sentence aloud.
      timer.current = window.setTimeout(() => done(est), est);
    }
  }, [setIndex]);

  const play = useCallback((i?: number) => {
    stopAllSpeech();
    halt();
    const g = gen.current;
    speakAt(i ?? index, g);
  }, [halt, index, speakAt]);

  const pause = useCallback(() => { halt(); setStatus("paused"); }, [halt]);
  const go = useCallback((delta: number) => {
    const n = live.current.items.length;
    if (!n) return;
    const next = Math.min(n - 1, Math.max(0, index + delta));
    if (status === "playing" || status === "gap") play(next);
    else { halt(); setIndex(next); }
  }, [halt, index, play, setIndex, status]);

  useEffect(() => {
    const stop = () => { if (!ownStop.current) { gen.current++; window.clearTimeout(timer.current); setStatus((s) => (s === "idle" ? s : "paused")); } };
    const hide = () => { if (document.visibilityState === "hidden") { halt(); setStatus((s) => (s === "idle" ? s : "paused")); } };
    window.addEventListener(STOP, stop);
    document.addEventListener("visibilitychange", hide);
    return () => { window.removeEventListener(STOP, stop); document.removeEventListener("visibilitychange", hide); halt(); };
  }, [halt]);

  return { index, status, voice: voice.status, play, pause, next: () => go(1), prev: () => go(-1), select: (i: number) => (status === "playing" || status === "gap" ? play(i) : (halt(), setIndex(i), setStatus("idle"))) };
}

/** Records the learner's own voice for one sentence (kept in memory only, never uploaded). */
export function useRecorder(maxSeconds = 15) {
  const [state, setState] = useState<"idle" | "recording" | "ready" | "denied" | "unsupported">(() =>
    typeof window !== "undefined" && "MediaRecorder" in window && !!navigator.mediaDevices?.getUserMedia ? "idle" : "unsupported");
  const [url, setUrl] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => () => { window.clearTimeout(stopTimer.current); rec.current?.stream.getTracks().forEach((t) => t.stop()); }, []);
  const start = async () => {
    if (state === "unsupported") return;
    try {
      stopAllSpeech();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream);
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setUrl(URL.createObjectURL(new Blob(chunks, { type: r.mimeType || "audio/webm" })));
        setState("ready");
      };
      rec.current = r;
      r.start();
      setState("recording");
      stopTimer.current = window.setTimeout(() => { if (r.state === "recording") r.stop(); }, maxSeconds * 1000);
    } catch { setState("denied"); }
  };
  const stop = () => { window.clearTimeout(stopTimer.current); if (rec.current?.state === "recording") rec.current.stop(); };
  const reset = () => { setUrl(null); setState((s) => (s === "unsupported" ? s : "idle")); };
  return { state, url, start, stop, reset };
}
