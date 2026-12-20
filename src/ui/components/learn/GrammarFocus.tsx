import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Volume2 } from "lucide-react";
import type { GrammarFormula, GrammarHandbookDetail, HskLevel } from "@domain/schemas";
import { normalizeYiBu } from "@domain/pinyin/sandhi";
import { loadGrammarHandbookById } from "@infra/data/grammarLoader";
import type { BankSentence, LessonOverlay } from "@infra/data/learnData";
import type { CurriculumV3Lesson } from "@infra/data/curriculumV3";
import { SentenceRow } from "./SentenceRow";
import { useSavedSentences, useSentenceView, ViewToggles } from "./ReadAloud";
import { speakOnce } from "./speech";
import "./learn.css";

export function useHandbook(id: string | undefined, level: HskLevel) {
  const [entry, setEntry] = useState<GrammarHandbookDetail | null | undefined>(undefined);
  useEffect(() => {
    if (!id) { setEntry(null); return; }
    let on = true;
    setEntry(undefined);
    void loadGrammarHandbookById(id, level).then((e) => { if (on) setEntry(e); }).catch(() => { if (on) setEntry(null); });
    return () => { on = false; };
  }, [id, level]);
  return entry;
}

/**
 * The handbook entry a lesson centres on: the overlay's focus, then the lesson's own grammar ids.
 * A level handbook is 1-3 MB, so nothing is fetched until `active` (the grammar part is open).
 */
export function useLessonGrammar(lesson: CurriculumV3Lesson | null | undefined, overlay: LessonOverlay | null | undefined, active = true) {
  const [g, setG] = useState<GrammarHandbookDetail | null | undefined>(undefined);
  const [wanted, setWanted] = useState(active);
  if (active && !wanted) setWanted(true);
  useEffect(() => {
    if (!wanted) return;
    if (!lesson) { setG(null); return; }
    let live = true;
    const level = lesson.level as HskLevel;
    const fromSection = lesson.sections[1]?.content.focusGrammarId;
    const ids = [overlay?.focusGrammarId, typeof fromSection === "string" ? fromSection : undefined, ...lesson.grammarIds.filter((x) => !x.startsWith("syl-"))]
      .filter((x): x is string => !!x);
    void (async () => {
      for (const id of ids) {
        const hit = await loadGrammarHandbookById(id, level).catch(() => null);
        if (hit) { if (live) setG(hit); return; }
      }
      if (live) setG(null);
    })();
    return () => { live = false; };
  }, [lesson, overlay, wanted]);
  return g;
}

/** Example sentences of a handbook entry as bank sentences, for lists and continuous reading. */
export function handbookSentences(g: GrammarHandbookDetail): BankSentence[] {
  const out: BankSentence[] = [];
  for (const u of g.usages) for (const e of u.examples) out.push({ id: e.id, zh: e.zh, py: e.pinyin, vi: e.vi, src: "grammar", ref: g.id });
  return out;
}

/** A substitution drill authored for one lesson: each choice fills the gap and the whole sentence is shown. */
function Frame({ f }: { f: NonNullable<LessonOverlay["frames"]>[number] }) {
  const [i, setI] = useState(0);
  const slot = f.slots[i] ?? f.slots[0];
  if (!slot) return null;
  const zh = f.frameZh.replace("___", slot.zh);
  return <div className="hp-frame">
    <p className="hp-frame-pattern" lang="zh-Hans">{f.frameZh.replace("___", "＿＿")}</p>
    <p className="hp-muted">{f.frameVi}</p>
    <div className="hp-chips" role="group" aria-label="Chọn phần thay vào">
      {f.slots.map((s, n) => <button type="button" key={s.zh} className="hp-chip" aria-pressed={n === i} lang="zh-Hans" onClick={() => { setI(n); speakOnce(f.frameZh.replace("___", s.zh), 0.8); }}>{s.zh}</button>)}
    </div>
    <p className="hp-sent-zh" lang="zh-Hans" aria-live="polite">{zh} <button type="button" className="hp-icon-btn" aria-label={"Nghe " + zh} onClick={() => speakOnce(zh, 0.8)}><Volume2 size={18} /></button></p>
    <p className="hp-sent-py">{normalizeYiBu(zh, slot.py)}</p>
    <p className="hp-sent-vi">{slot.vi}</p>
  </div>;
}

const ROLE_VI = { fixed: "cố định", required: "bắt buộc", optional: "có thể bỏ" } as const;

/** A formula as its parts: the fixed words stand out, optional parts are dashed. */
function Formula({ f }: { f: GrammarFormula }) {
  return <div className="hp-formula">
    <p className="hp-formula-label">{f.labelVi}</p>
    <p className="hp-formula-parts" aria-label={f.formulaText}>{f.parts.map((p, i) => {
      // Optional parts get their brackets from the style; some are written with them already.
      const text = p.role === "optional" ? p.text.replace(/^[(（](.*)[)）]$/u, "$1") : p.text;
      return <span key={p.text + i} className="hp-formula-step" aria-hidden="true">
        {i > 0 && <span className="hp-formula-plus">+</span>}
        <span className={"hp-formula-part is-" + p.role} title={ROLE_VI[p.role]} lang={/\p{Script=Han}/u.test(text) && !/\p{Script=Latin}/u.test(text) ? "zh-Hans" : undefined}>{text}</span>
      </span>;
    })}</p>
    {f.conditionNoteVi && <p className="hp-formula-note">{f.conditionNoteVi}</p>}
  </div>;
}

/**
 * The grammar point of a lesson, examples first: what it means, sentences to hear, the
 * mistakes Vietnamese learners make, and gap-fill frames.
 */
export function GrammarFocus({ g, level, overlay, from }: { g: GrammarHandbookDetail; level: HskLevel; overlay?: LessonOverlay | null; from?: string }) {
  const sv = useSentenceView();
  const sentences = useMemo(() => handbookSentences(g), [g]);
  const saved = useSavedSentences(sentences, level, from ?? "grammar:" + g.id);
  const firstUsage = g.usages[0];
  const traps = g.notes.vietnameseTrapsVi.slice(0, 3);
  return <article className="hp-grammar" data-grammar-id={g.id}>
    <header>
      <h3 className="hp-grammar-title">{g.titleVi}</h3>
      {g.formulas.length ? g.formulas.slice(0, 2).map((f) => <Formula key={f.id} f={f} />) : <p className="hp-grammar-pattern" lang="zh-Hans">{g.pattern}</p>}
      {overlay?.grammarNoteVi ? <p>{overlay.grammarNoteVi}</p> : firstUsage && <p>{firstUsage.meaningVi}</p>}
    </header>
    <section className="hp-block">
      <div className="hp-block-head"><h4>Nghe trước, hiểu sau</h4><ViewToggles {...sv} /></div>
      {g.usages.map((u) => <div key={u.id} className="hp-usage">
        {g.usages.length > 1 && <p className="hp-usage-title"><b>{u.titleVi}</b>{u.situationVi ? <span className="hp-muted"> · {u.situationVi}</span> : null}</p>}
        <ol className="hp-sent-list">{u.examples.slice(0, 4).map((e) => { const s = sentences.find((x) => x.id === e.id)!;
          return <SentenceRow key={e.id} s={s} term={g.hanziHeadword} view={sv.view} saved={saved.marks[s.id]} onSave={(m) => void saved.set(s, m)} />; })}</ol>
      </div>)}
      <Link className="hp-btn" to={"/practice?set=grammar:" + g.id}><Headphones size={18} /> Nghe và đọc theo {sentences.length} câu mẫu</Link>
    </section>
    {g.commonErrors.length > 0 && <section className="hp-block">
      <h4>Người Việt hay nói sai</h4>
      <ul className="hp-errors">{g.commonErrors.slice(0, 3).map((e) => <li key={e.wrongZh}>
        <p className="hp-wrong"><span>Sai:</span> <s lang="zh-Hans">{e.wrongZh}</s></p>
        <p className="hp-right"><span>Đúng:</span> <span lang="zh-Hans">{e.correctZh}</span>
          <button type="button" className="hp-icon-btn" aria-label={"Nghe " + e.correctZh} onClick={() => speakOnce(e.correctZh, 0.8)}><Volume2 size={16} /></button></p>
        <p className="hp-sent-py">{normalizeYiBu(e.correctZh, e.correctPinyin)} · {e.correctVi}</p>
        <p className="hp-muted">{e.whyWrongVi}</p>
      </li>)}</ul>
    </section>}
    {overlay?.frames && overlay.frames.length > 0 && <section className="hp-block">
      <h4>Tự thay vào</h4>
      {overlay.frames.map((f) => <Frame key={f.frameZh} f={f} />)}
    </section>}
    <details className="hp-depth-one">
      <summary>Ghi nhớ nhanh và lưu ý</summary>
      <ul className="hp-plain">{g.quickMemoryVi.map((t) => <li key={t}>{t}</li>)}</ul>
      {traps.length > 0 && <><p><b>Bẫy khi nghĩ bằng tiếng Việt</b></p><ul className="hp-plain">{traps.map((t) => <li key={t}>{t}</li>)}</ul></>}
      {g.comparisons.slice(0, 2).map((c) => <div key={c.targetPattern} className="hp-contrast">
        <p><b lang="zh-Hans">{c.targetPattern}</b></p><p>{c.differenceVi}</p>
        <p className="hp-sent-zh" lang="zh-Hans">{c.correctExample.zh}</p><p className="hp-sent-vi">{c.correctExample.vi}</p>
      </div>)}
      <Link className="hp-link" to={"/grammar?id=" + g.id}>Mở đầy đủ trong Ngữ pháp</Link>
    </details>
  </article>;
}
