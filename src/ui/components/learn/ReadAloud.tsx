import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mic, Pause, Play, Repeat, Repeat1, SkipBack, SkipForward, Square } from "lucide-react";
import { db } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import type { BankSentence } from "@infra/data/learnData";
import { saveSentence, savedMarks, unsaveSentence, type SavedMark } from "@domain/sentences/savedSentences";
import { SentenceRow, type SentenceView } from "./SentenceRow";
import { useReadAloud, useRecorder, type Pace, type Repeat as RepeatMode } from "./speech";
import "./learn.css";

function stored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try { const v = localStorage.getItem(key); return (allowed as readonly string[]).includes(v ?? "") ? v as T : fallback; } catch { return fallback; }
}
function keep(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* settings stay for this visit */ } }

/** Pinyin / meaning toggles shared by every sentence list, remembered on the device. */
export function useSentenceView(defaults: SentenceView = { showPinyin: true, showVi: true }) {
  const [view, setView] = useState<SentenceView>(() => ({
    showPinyin: stored("hanpath.sent.py", ["on", "off"], defaults.showPinyin ? "on" : "off") === "on",
    showVi: stored("hanpath.sent.vi", ["on", "off"], defaults.showVi ? "on" : "off") === "on"
  }));
  const toggle = (k: keyof SentenceView) => setView((v) => {
    const next = { ...v, [k]: !v[k] };
    keep(k === "showPinyin" ? "hanpath.sent.py" : "hanpath.sent.vi", next[k] ? "on" : "off");
    return next;
  });
  return { view, toggle };
}

export function ViewToggles({ view, toggle }: ReturnType<typeof useSentenceView>) {
  return <div className="hp-toggles" role="group" aria-label="Hiển thị">
    <button type="button" aria-pressed={view.showPinyin} onClick={() => toggle("showPinyin")}>Pinyin</button>
    <button type="button" aria-pressed={view.showVi} onClick={() => toggle("showVi")}>Nghĩa</button>
  </div>;
}

/** Saved state for a list of sentences, with save / unsave actions. */
export function useSavedSentences(sentences: BankSentence[], level: HskLevel, from?: string) {
  const [marks, setMarks] = useState<Record<string, SavedMark>>({});
  const ids = useMemo(() => sentences.map((s) => s.id), [sentences]);
  useEffect(() => { let on = true; void savedMarks(db, ids).then((m) => { if (on) setMarks(m); }).catch(() => undefined); return () => { on = false; }; }, [ids]);
  const set = useCallback(async (s: BankSentence, mark: SavedMark | null) => {
    if (mark) await saveSentence(db, { id: s.id, zh: s.zh, py: s.py, vi: s.vi, level, from }, mark);
    else await unsaveSentence(db, s.id);
    setMarks((m) => { const n = { ...m }; if (mark) n[s.id] = mark; else delete n[s.id]; return n; });
  }, [level, from]);
  return { marks, set };
}

const RATES = [0.6, 0.8, 1] as const;

/**
 * Continuous reading: a list of sentences and a bar that plays them in order, with speed, a
 * pause after each sentence for shadowing, and repeat. The position is kept per set.
 */
export function ReadAloud({ setId, title, sentences, level, term, from }: {
  setId: string; title?: string; sentences: BankSentence[]; level: HskLevel; term?: (s: BankSentence) => string | undefined; from?: string;
}) {
  const posKey = "hanpath.practice.pos." + setId;
  const [start] = useState(() => { try { const n = Number(localStorage.getItem(posKey)); return Number.isInteger(n) && n >= 0 && n < sentences.length ? n : 0; } catch { return 0; } });
  const [rate, setRate] = useState(() => Number(stored("hanpath.ra.rate", ["0.6", "0.8", "1"], "0.8")));
  const [pace, setPace] = useState<Pace>(() => stored("hanpath.ra.pace", ["flow", "short", "echo"], "echo"));
  const [repeat, setRepeat] = useState<RepeatMode>(() => stored("hanpath.ra.repeat", ["off", "one", "all"], "off"));
  const sv = useSentenceView();
  const { marks, set } = useSavedSentences(sentences, level, from ?? title);
  const items = useMemo(() => sentences.map((s) => ({ id: s.id, zh: s.zh })), [sentences]);
  const onIndex = useCallback((i: number) => keep(posKey, String(i)), [posKey]);
  const player = useReadAloud(items, { rate, pace, repeat, startIndex: start, onIndex });
  const list = useRef<HTMLOListElement>(null);
  const rec = useRecorder();
  const recFor = useRef<string | null>(null);

  useEffect(() => {
    const node = list.current?.querySelector<HTMLElement>(`[data-sentence-id="${CSS.escape(sentences[player.index]?.id ?? "")}"]`);
    if (!node) return;
    const r = node.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 170) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      node.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }
  }, [player.index, sentences]);
  useEffect(() => { if (recFor.current && recFor.current !== sentences[player.index]?.id) { rec.reset(); recFor.current = null; } }, [player.index, sentences, rec]);

  const playing = player.status === "playing" || player.status === "gap";
  const current = sentences[player.index];
  if (!sentences.length) return <p>Chưa có câu nào trong bộ này.</p>;
  return <section className="hp-ra" aria-label={title ?? "Luyện đọc liên tục"}>
    <div className="hp-ra-head">
      <p className="hp-ra-count">{sentences.length} câu · đang ở câu {player.index + 1}</p>
      <ViewToggles {...sv} />
    </div>
    {player.voice === "none" && <p className="hp-note" role="status">Thiết bị chưa có giọng đọc tiếng Trung. Khi bấm phát, câu sẽ được tô sáng lần lượt theo nhịp để bạn tự đọc thành tiếng. Có thể cài giọng tiếng Trung trong phần cài đặt giọng nói của hệ điều hành.</p>}
    {player.voice === "unsupported" && <p className="hp-note" role="status">Trình duyệt này không có chức năng đọc. Bạn vẫn đọc được danh sách và chế độ tô sáng theo nhịp.</p>}
    <ol className="hp-sent-list" ref={list}>
      {sentences.map((s, i) => <SentenceRow key={s.id + i} s={s} term={term?.(s)} view={sv.view} rate={rate} active={i === player.index}
        saved={marks[s.id]} onSave={(m) => void set(s, m)} onSelect={() => player.select(i)}
        extra={i === player.index ? <>
          <button type="button" className={"hp-chip" + (marks[s.id] === "khó" ? " is-on" : "")} aria-pressed={marks[s.id] === "khó"}
            onClick={() => void set(s, marks[s.id] === "khó" ? null : "khó")}>Câu khó</button>
          {rec.state !== "unsupported" && (rec.state === "recording"
            ? <button type="button" className="hp-chip is-rec" onClick={rec.stop}><Square size={14} aria-hidden="true" /> Dừng ghi</button>
            : <button type="button" className="hp-chip" onClick={() => { recFor.current = s.id; if (playing) player.pause(); void rec.start(); }}><Mic size={14} aria-hidden="true" /> Ghi giọng mình</button>)}
        </> : undefined} />)}
    </ol>
    {current && rec.state === "ready" && rec.url && recFor.current === current.id && <div className="hp-ra-rec"><span>Giọng của bạn:</span><audio controls src={rec.url} /><button type="button" className="hp-chip" onClick={rec.reset}>Xóa</button></div>}
    {rec.state === "denied" && <p className="hp-note" role="status">Không mở được micro. Hãy cho phép micro trong trình duyệt nếu muốn ghi âm; luyện đọc vẫn dùng bình thường.</p>}
    <div className="hp-ra-bar" role="group" aria-label="Điều khiển đọc">
      <div className="hp-ra-main">
        <button type="button" className="hp-icon-btn" aria-label="Câu trước" onClick={player.prev} disabled={player.index === 0}><SkipBack size={20} aria-hidden="true" /></button>
        <button type="button" className="hp-play" aria-label={playing ? "Tạm dừng" : "Phát từ câu đang chọn"} onClick={() => (playing ? player.pause() : player.play())}>
          {playing ? <Pause size={24} aria-hidden="true" /> : <Play size={24} aria-hidden="true" />}
        </button>
        <button type="button" className="hp-icon-btn" aria-label="Câu sau" onClick={player.next} disabled={player.index >= sentences.length - 1}><SkipForward size={20} aria-hidden="true" /></button>
        <span className="hp-ra-pos" aria-live="polite">{player.index + 1}/{sentences.length}</span>
      </div>
      <div className="hp-ra-opts">
        <label><span className="sr-only">Tốc độ</span><select aria-label="Tốc độ đọc" value={String(rate)} onChange={(e) => { const r = Number(e.target.value); setRate(r); keep("hanpath.ra.rate", e.target.value); }}>
          {RATES.map((r) => <option key={r} value={String(r)}>{r === 1 ? "Tốc độ thường" : r === 0.8 ? "Chậm" : "Rất chậm"}</option>)}
        </select></label>
        <label><span className="sr-only">Khoảng nghỉ</span><select aria-label="Khoảng nghỉ sau mỗi câu" value={pace} onChange={(e) => { const p = e.target.value as Pace; setPace(p); keep("hanpath.ra.pace", p); }}>
          <option value="echo">Nghỉ đọc nhại</option><option value="short">Nghỉ ngắn</option><option value="flow">Đọc liền</option>
        </select></label>
        <button type="button" className={"hp-icon-btn" + (repeat !== "off" ? " is-on" : "")} aria-label={repeat === "off" ? "Lặp: tắt" : repeat === "one" ? "Lặp: một câu" : "Lặp: cả bộ"}
          title={repeat === "off" ? "Không lặp" : repeat === "one" ? "Lặp câu này" : "Lặp cả bộ"}
          onClick={() => { const n: RepeatMode = repeat === "off" ? "one" : repeat === "one" ? "all" : "off"; setRepeat(n); keep("hanpath.ra.repeat", n); }}>
          {repeat === "one" ? <Repeat1 size={19} aria-hidden="true" /> : <Repeat size={19} aria-hidden="true" />}
        </button>
      </div>
    </div>
  </section>;
}
