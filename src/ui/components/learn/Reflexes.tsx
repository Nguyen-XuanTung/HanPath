import { useState } from "react";
import { Volume2 } from "lucide-react";
import type { LessonOverlay } from "@infra/data/learnData";
import { speakOnce } from "./speech";
import "./learn.css";

/** Situations to answer aloud first; the model sentence opens only after trying. */
export function Reflexes({ items }: { items: NonNullable<LessonOverlay["reflexes"]> }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return <ol className="hp-sent-list">{items.map((r, i) => <li key={r.zh} className="hp-reflex">
    <p><b>{i + 1}.</b> {r.promptVi}</p>
    {open[i] ? <>
      <p className="hp-sent-zh" lang="zh-Hans">{r.zh} <button type="button" className="hp-icon-btn" aria-label={"Nghe " + r.zh} onClick={() => speakOnce(r.zh, 0.8)}><Volume2 size={18} aria-hidden="true" /></button></p>
      <p className="hp-sent-py">{r.py}</p>{r.vi && <p className="hp-sent-vi">{r.vi}</p>}{r.noteVi && <p className="hp-muted">{r.noteVi}</p>}
    </> : <button type="button" className="hp-btn-ghost" onClick={() => { setOpen((o) => ({ ...o, [i]: true })); speakOnce(r.zh, 0.8); }}>Nói thành tiếng trước, rồi nghe câu mẫu</button>}
  </li>)}</ol>;
}
