import React from "react";
import { Star, Volume2 } from "lucide-react";
import { normalizeYiBu } from "@domain/pinyin/sandhi";
import type { BankSentence } from "@infra/data/learnData";
import type { SavedMark } from "@domain/sentences/savedSentences";
import { speakOnce } from "./speech";

/** Marks every occurrence of the studied word inside a sentence; an erhua word also without its 儿 (面条 for 面条儿). */
export function Highlighted({ text, term: word }: { text: string; term?: string }) {
  const term = word && !text.includes(word) && word.length > 2 && word.endsWith("儿") ? word.slice(0, -1) : word;
  if (!term || !text.includes(term)) return <>{text}</>;
  const parts = text.split(term);
  return <>{parts.map((p, i) => <React.Fragment key={i}>{p}{i < parts.length - 1 && <mark className="hp-term">{term}</mark>}</React.Fragment>)}</>;
}

export interface SentenceView { showPinyin: boolean; showVi: boolean }

export function SentenceRow({ s, term, view, saved, onSave, active, onSelect, extra, rate = 0.85 }: {
  s: BankSentence; term?: string; view: SentenceView; saved?: SavedMark; onSave?: (mark: SavedMark | null) => void;
  active?: boolean; onSelect?: () => void; extra?: React.ReactNode; rate?: number;
}) {
  const py = normalizeYiBu(s.zh, s.py);
  return <li className={"hp-sent" + (active ? " is-active" : "")} data-sentence-id={s.id} aria-current={active ? "true" : undefined}>
    <div className="hp-sent-body">
    <div className="hp-sent-text" onClick={onSelect} role={onSelect ? "button" : undefined} tabIndex={onSelect ? 0 : undefined}
      onKeyDown={onSelect ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } } : undefined}
      aria-label={onSelect ? "Chọn câu: " + s.zh : undefined}>
      <p className="hp-sent-zh" lang="zh-Hans">{s.sp && <span className="hp-sent-speaker">{s.sp}</span>}<Highlighted text={s.zh} term={term} /></p>
      {view.showPinyin && <p className="hp-sent-py" lang="zh-Latn">{py}</p>}
      {view.showVi && <p className="hp-sent-vi">{s.vi}</p>}
      {/* Extended sentences keep the meanings of their new words in view: they are reading help, not the translation. */}
      {(s.gl?.length || s.note) && (view.showVi || s.x) ? <p className="hp-sent-gloss">
        {s.gl?.map(([w, p, v, l]) => <span key={w}><span lang="zh-Hans">{w}</span> {p} · {v}{l ? <small> HSK{l}</small> : null}</span>)}
        {s.note && <span>{s.note}</span>}
      </p> : null}
    </div>
    {extra && <div className="hp-sent-extra">{extra}</div>}
    </div>
    <div className="hp-sent-actions">
      <button type="button" className="hp-icon-btn" aria-label={"Nghe câu: " + s.zh} title="Nghe" onClick={() => speakOnce(s.zh, rate)}><Volume2 size={19} aria-hidden="true" /></button>
      {onSave && <button type="button" className={"hp-icon-btn" + (saved ? " is-on" : "")} aria-pressed={!!saved}
        aria-label={saved ? "Bỏ lưu câu" : "Lưu câu để ôn"} title={saved ? "Đã lưu" : "Lưu câu"}
        onClick={() => onSave(saved ? null : "hay")}><Star size={19} aria-hidden="true" fill={saved ? "currentColor" : "none"} /></button>}
    </div>
  </li>;
}
