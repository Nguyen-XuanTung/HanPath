import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Volume2 } from "lucide-react";
import type { GrammarComparisonGroup, GrammarHandbookDetail, HskLevel } from "@domain/schemas";
import { normalizeYiBu } from "@domain/pinyin/sandhi";
import { loadGrammarComparisons, loadGrammarHandbookById } from "@infra/data/grammarLoader";
import type { CurriculumV3Lesson, TextbookPoint } from "@infra/data/curriculumV3";
import type { BankSentence, LessonOverlay, LessonOverlayExercise, LessonOverlayLine, LessonPointNote } from "@infra/data/learnData";
import { GrammarFocus } from "@ui/components/learn/GrammarFocus";
import { SentenceRow } from "@ui/components/learn/SentenceRow";
import { useSavedSentences, useSentenceView, ViewToggles } from "@ui/components/learn/ReadAloud";
import { speakOnce } from "@ui/components/learn/speech";

const asSentence = (l: LessonOverlayLine, id: string): BankSentence => ({ id, zh: l.zh, py: l.py, vi: l.vi, src: "lesson", ...(l.gl ? { gl: l.gl } : {}) });
/** The fixed words of a point (看上去, 看起来, 又) to highlight in its examples: every part of the quoted forms. */
const keyWords = (p: TextbookPoint) => Array.from(p.nameZh.matchAll(/“([^”]+)”/g)).flatMap((m) => m[1]!.split(/[／/+＋…（）()×]+/))
  .map((x) => x.replace(/[^\p{Script=Han}]/gu, "")).filter(Boolean).sort((a, b) => b.length - a.length);

/** A handbook entry or a comparison group behind a point, loaded only when opened. */
function PointReference({ p, level, from }: { p: TextbookPoint; level: HskLevel; from: string }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<GrammarHandbookDetail[] | null>(null);
  const [groups, setGroups] = useState<GrammarComparisonGroup[]>([]);
  useEffect(() => {
    if (!open || entries) return;
    let live = true;
    void Promise.all([
      Promise.all(p.grammarIds.map((id) => loadGrammarHandbookById(id, level).catch(() => null))),
      p.comparisonIds.length ? loadGrammarComparisons().catch(() => []) : Promise.resolve([] as GrammarComparisonGroup[])
    ]).then(([hb, cmp]) => {
      if (!live) return;
      setEntries(hb.filter((x): x is GrammarHandbookDetail => !!x));
      setGroups(cmp.filter((c) => p.comparisonIds.includes(c.id)));
    });
    return () => { live = false; };
  }, [open, entries, p, level]);
  if (!p.grammarIds.length && !p.comparisonIds.length) return null;
  return <details className="hp-depth-one" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
    <summary>Thêm câu mẫu và lỗi hay gặp (sổ tay ngữ pháp)</summary>
    {open && !entries && <p role="status">Đang mở sổ tay…</p>}
    {entries?.map((g) => <GrammarFocus key={g.id} g={g} level={level} from={from} />)}
    {groups.map((c) => <section key={c.id} className="hp-block hp-contrast">
      <h4>{c.titleVi}</h4>
      <p>{c.differencesVi}</p>
      {c.usageConditionsVi.map((u) => <p key={u.item}><b lang="zh-Hans">{u.item}</b>: {u.conditionVi}</p>)}
      {c.contrastPairs.slice(0, 3).map((pair) => <div key={pair.contextVi} className="hp-usage">
        <p className="hp-muted">{pair.contextVi}</p>
        {pair.sentences.map((s) => <p key={s.zh}><span lang="zh-Hans" className="hp-sent-zh">{s.zh}</span>
          <button type="button" className="hp-icon-btn" aria-label={"Nghe " + s.zh} onClick={() => speakOnce(s.zh, 0.8)}><Volume2 size={16} /></button>
          <br /><span className="hp-sent-vi">{s.vi}</span></p>)}
        <p className="hp-muted">{pair.noteVi}</p>
      </div>)}
      <Link className="hp-link" to={"/grammar?id=" + c.id}>Mở đầy đủ trong Ngữ pháp</Link>
    </section>)}
  </details>;
}

const HAN_RUN = /(\p{Script=Han}+(?:[／/…·]+\p{Script=Han}+)*)/u;
/** A book point's pattern ("又 + tính từ + 又 + tính từ") drawn as parts: the fixed Chinese words in cinnabar, the slots
 * to fill outlined, bracketed parts dashed. Mixed parts keep their words, with the Chinese runs marked. */
export function BookPattern({ pattern }: { pattern: string }) {
  const parts = pattern.split(/\s\+\s/u);
  return <div className="hp-formula">
    <p className="hp-formula-parts" aria-label={pattern}>{parts.map((raw, i) => {
      const t = raw.trim();
      const optional = /^[(（].*[)）]$/u.test(t);
      const text = optional ? t.slice(1, -1) : t;
      const han = /\p{Script=Han}/u.test(text), latin = /\p{Script=Latin}/u.test(text);
      const kind = optional ? "optional" : han && !latin ? "fixed" : !han ? "required" : "mixed";
      return <span key={t + i} className="hp-formula-step" aria-hidden="true">
        {i > 0 && <span className="hp-formula-plus">+</span>}
        <span className={"hp-formula-part is-" + kind} lang={kind === "fixed" ? "zh-Hans" : undefined}>
          {kind === "mixed" || kind === "optional" ? text.split(HAN_RUN).map((x, k) => k % 2 ? <span key={k} className="hp-formula-han" lang="zh-Hans">{x}</span> : x) : text}
        </span></span>;
    })}</p>
    <p className="hp-formula-key" aria-hidden="true"><span className="is-fixed">chữ cố định</span><span className="is-required">thay từ của bạn</span>{parts.some((x) => /^[(（]/u.test(x.trim())) && <span className="is-optional">có thể bỏ</span>}</p>
  </div>;
}

function PointView({ p, note, level, from, lessonId }: { p: TextbookPoint; note?: LessonPointNote; level: HskLevel; from: string; lessonId: string }) {
  const sv = useSentenceView();
  const examples = useMemo(() => (note?.examples ?? []).map((l, i) => asSentence(l, `${lessonId}:p${p.n}:${i}`)), [note, lessonId, p.n]);
  const saved = useSavedSentences(examples, level, from);
  const keys = keyWords(p);
  return <article className="hp-grammar" data-point={p.n}>
    <header>
      <p className="hp-muted">Điểm {p.n} trong sách · <span lang="zh-Hans">{p.nameZh}</span></p>
      <h3 className="hp-grammar-title">{p.nameVi}</h3>
      <BookPattern pattern={p.pattern} />
      {note?.noteVi && <p>{note.noteVi}</p>}
    </header>
    {examples.length > 0 && <section className="hp-block">
      <div className="hp-block-head"><h4>Câu mẫu</h4><ViewToggles {...sv} /></div>
      <ol className="hp-sent-list">{examples.map((s) => <SentenceRow key={s.id} s={s} term={keys.find((k) => s.zh.includes(k))} view={sv.view} saved={saved.marks[s.id]} onSave={(m) => void saved.set(s, m)} />)}</ol>
    </section>}
    {note && note.wrong.length > 0 && <section className="hp-block">
      <h4>Người Việt hay nói sai</h4>
      <ul className="hp-errors">{note.wrong.map((e) => <li key={e.bad}>
        <p className="hp-wrong"><span>Sai:</span> <s lang="zh-Hans">{e.bad}</s></p>
        <p className="hp-right"><span>Đúng:</span> <span lang="zh-Hans">{e.zh}</span>
          <button type="button" className="hp-icon-btn" aria-label={"Nghe " + e.zh} onClick={() => speakOnce(e.zh, 0.8)}><Volume2 size={16} /></button></p>
        <p className="hp-sent-py">{normalizeYiBu(e.zh, e.py)} · {e.vi}</p>
        <p className="hp-muted">{e.whyVi}</p>
      </li>)}</ul>
    </section>}
    {note && note.contrast.length > 0 && <section className="hp-block">
      <h4>Đặt cạnh để phân biệt</h4>
      {note.contrast.map((c) => <div key={c.zh} className="hp-contrast">
        <p className="hp-sent-zh" lang="zh-Hans">{c.zh} <button type="button" className="hp-icon-btn" aria-label={"Nghe " + c.zh} onClick={() => speakOnce(c.zh, 0.8)}><Volume2 size={16} /></button></p>
        <p className="hp-sent-py">{normalizeYiBu(c.zh, c.py)}</p><p className="hp-sent-vi">{c.vi}</p>
        <p className="hp-muted">{c.noteVi}</p>
      </div>)}
    </section>}
    <PointReference p={p} level={level} from={from} />
  </article>;
}

/** Every language point of a textbook lesson, in the book's order; one at a time on small screens. */
export function TextbookGrammar({ lesson, overlay }: { lesson: CurriculumV3Lesson; overlay: LessonOverlay | null }) {
  const points = lesson.book?.points ?? [];
  const [i, setI] = useState(0);
  const p = points[i];
  if (!p) return null;
  return <>
    <p className="hp-muted">Bài này có {points.length} điểm ngữ pháp. Tên điểm theo mục lục sách; giải thích và câu mẫu do HanPath viết.</p>
    <div className="hp-chips hp-chips-row" role="group" aria-label="Điểm ngữ pháp">{points.map((x, n) => <button key={x.n} type="button" className="hp-chip" aria-pressed={n === i} onClick={() => setI(n)}>{x.n}. {x.nameVi.split(":")[0]}</button>)}</div>
    <PointView key={p.n} p={p} note={overlay?.points?.find((x) => x.n === p.n)} level={lesson.level as HskLevel} from={lesson.titleVi} lessonId={lesson.id} />
    <div className="hp-group-nav">
      <button type="button" className="hp-btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Điểm trước</button>
      <button type="button" className="hp-btn-ghost" disabled={i === points.length - 1} onClick={() => setI(i + 1)}>Điểm tiếp</button>
    </div>
  </>;
}

function Answer({ ex }: { ex: LessonOverlayLine & { whyVi?: string } }) {
  return <div role="status" className="hp-note">
    <p lang="zh-Hans" className="hp-sent-zh">{ex.zh} <button type="button" className="hp-icon-btn" aria-label={"Nghe " + ex.zh} onClick={() => speakOnce(ex.zh, 0.8)}><Volume2 size={16} /></button></p>
    <p className="hp-sent-py">{normalizeYiBu(ex.zh, ex.py)}</p><p className="hp-sent-vi">{ex.vi}</p>
    {ex.whyVi && <p className="hp-muted">{ex.whyVi}</p>}
  </div>;
}

const plain = (s: string) => s.replace(/[\p{P}\s]/gu, "");

function Exercise({ ex, n }: { ex: LessonOverlayExercise; n: number }) {
  const [order, setOrder] = useState<number[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  if (ex.kind === "choose") return <section className="hp-block" aria-label={"Bài tập " + n}>
    <p>{n}. Chọn từ đúng cho chỗ trống.</p>
    <p className="hp-sent-zh" lang="zh-Hans">{ex.gapZh.replace("___", pick === null ? "＿＿" : ex.options[pick]!)}</p>
    <div className="hp-chips" role="group" aria-label="Lựa chọn">{ex.options.map((o, k) => <button key={o} type="button" className="hp-chip" lang="zh-Hans" aria-pressed={pick === k} onClick={() => { setPick(k); setShown(true); }}>{o}</button>)}</div>
    {shown && pick !== null && <><p role="status"><b>{pick === ex.correct ? "Đúng." : "Chưa đúng."}</b></p><Answer ex={ex} /></>}
  </section>;
  if (ex.kind === "order") {
    const done = order.length === ex.pieces.length;
    return <section className="hp-block" aria-label={"Bài tập " + n}>
      <p>{n}. Xếp các mảnh thành câu: “{ex.vi}”</p>
      <div className="hp-chips" role="group" aria-label="Mảnh câu để chọn">{ex.pieces.map((p, k) => <button key={k} type="button" className="hp-chip" lang="zh-Hans" disabled={order.includes(k)} onClick={() => setOrder([...order, k])}>{p}</button>)}</div>
      <p className="hp-sent-zh" lang="zh-Hans" aria-live="polite">{order.map((k) => ex.pieces[k]).join(" ") || "…"}</p>
      <div className="hp-row">
        <button type="button" className="hp-btn-ghost" disabled={!order.length} onClick={() => { setOrder([]); setShown(false); }}>Xếp lại</button>
        <button type="button" className="hp-btn-ghost" disabled={!done} onClick={() => setShown(!shown)}>{shown ? "Ẩn đáp án" : "Đối chiếu"}</button>
      </div>
      {shown && done && <><p role="status"><b>{plain(order.map((k) => ex.pieces[k]).join("")) === plain(ex.zh) ? "Đúng thứ tự." : "Chưa đúng thứ tự, hãy so với câu dưới."}</b></p><Answer ex={ex} /></>}
    </section>;
  }
  return <section className="hp-block" aria-label={"Bài tập " + n}>
    <label className="block"><span>{n}. Nói hoặc viết bằng tiếng Trung: “{ex.promptVi}”</span>
      <textarea lang="zh-Hans" className="mt-1 block w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3" value={text} onChange={(e) => setText(e.target.value)} /></label>
    <button type="button" className="hp-btn-ghost" onClick={() => setShown(!shown)}>{shown ? "Ẩn câu mẫu" : "Xem câu mẫu"}</button>
    {shown && <Answer ex={ex} />}
  </section>;
}

/** Questions on the texts, then the exercises; nothing here is required to finish the lesson. */
export function TextbookPractice({ overlay }: { overlay: LessonOverlay }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return <>
    {overlay.questions?.length ? <section className="hp-block"><h3>Hỏi lại hội thoại và bài đọc</h3>
      <ol className="hp-sent-list">{overlay.questions.map((q, k) => <li key={q.qZh} className="hp-sent"><div className="hp-sent-body"><div className="hp-sent-text">
        <p className="hp-sent-zh" lang="zh-Hans">{q.qZh}</p><p className="hp-sent-py">{normalizeYiBu(q.qZh, q.qPy)}</p>
        <button type="button" className="hp-btn-ghost" onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}>{open[k] ? "Ẩn câu trả lời" : "Xem câu trả lời"}</button>
        {open[k] && <Answer ex={q} />}
      </div></div></li>)}</ol></section> : null}
    {overlay.exercises?.length ? <><h3>Bài tập</h3><p className="hp-muted">Không bắt buộc. Làm xong mới mở đáp án để so.</p>
      {overlay.exercises.map((ex, k) => <Exercise key={k} ex={ex} n={k + 1} />)}</> : null}
  </>;
}

/** Proper nouns of the lesson: read, not learned as words. */
export function TextbookNames({ lesson }: { lesson: CurriculumV3Lesson }) {
  const names = lesson.book?.names ?? [];
  if (!names.length) return null;
  return <details className="hp-depth-one"><summary>Tên riêng trong bài ({names.length})</summary>
    <ul className="hp-plain">{names.map((x) => <li key={x.w}><span lang="zh-Hans">{x.w}</span> {x.py}: {x.vi}</li>)}</ul>
  </details>;
}

/** Book reference under the lesson title: lesson number, page, how far the word list is checked. */
export function TextbookFolio({ lesson }: { lesson: CurriculumV3Lesson }) {
  const b = lesson.book;
  if (!b) return null;
  return <p className="hp-chapter-source">新HSK教程3 · Bài {b.lesson} · trang {b.page}{b.verification.words === "official" ? "" : " · danh sách từ theo hai nguồn phụ khớp nhau, chưa đối chiếu trang sách"}</p>;
}
