import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Volume2 } from "lucide-react";
import { db } from "@db/hanpathDb";
import type { VocabEntry } from "@domain/schemas";
import { normalizeYiBu } from "@domain/pinyin/sandhi";
import { setWordHard } from "@domain/fsrs/learnedWords";
import { KNOWN_TAG, setWordKnown } from "@domain/learner/knownWords";
import { loadWordSentences, type BankSentence, type WordNote } from "@infra/data/learnData";
import { VocabularyVisual } from "../visualLearning";
import { HanziLayers, useHanzi } from "./HanziLayers";
import { SentenceRow } from "./SentenceRow";
import { WordFamilies } from "./WordFamilies";
import { useSavedSentences, useSentenceView, ViewToggles } from "./ReadAloud";
import { speakOnce } from "./speech";
import "./learn.css";

const KIND_VI: Record<string, string> = {
  compositional: "Nghĩa ghép từ các thành phần",
  semi_compositional: "Nghĩa ghép một phần, cần nhớ cả từ",
  idiomatic: "Nghĩa cả cụm, không suy từ từng chữ",
  loanword: "Từ phiên âm, các chữ chỉ ghi âm",
  reduplication: "Từ lặp",
  single_char: "Từ một chữ"
};
const FIRST = 5;
/** At the first lessons few words are known yet: the first view still shows this many sentences. */
const AT_LEAST = 3;

export function useWordSentences(v: VocabEntry | null) {
  const [state, setState] = useState<{ id: string; list: BankSentence[] | null; failed: boolean }>({ id: "", list: null, failed: false });
  useEffect(() => {
    if (!v) return;
    let on = true;
    setState({ id: v.id, list: null, failed: false });
    void loadWordSentences(v.id, v.hskLevel).then((list) => { if (on) setState({ id: v.id, list, failed: false }); })
      .catch(() => { if (on) setState({ id: v.id, list: null, failed: true }); });
    return () => { on = false; };
  }, [v]);
  return state.id === v?.id ? state : { id: "", list: null, failed: false };
}

function useWordMarks(v: VocabEntry) {
  const [marks, setMarks] = useState({ hard: false, known: false });
  useEffect(() => {
    let on = true;
    void db.personalVocab.get("vocab:" + v.id).then((r) => { if (on) setMarks({ hard: Boolean(r?.isHard), known: Boolean(r?.customTags.includes(KNOWN_TAG)) }); }).catch(() => undefined);
    return () => { on = false; };
  }, [v.id]);
  const toggleHard = async () => { const next = !marks.hard; await setWordHard(db, { id: v.id, level: v.hskLevel }, next); setMarks((m) => ({ ...m, hard: next })); };
  const toggleKnown = async () => { const next = !marks.known; await setWordKnown(db, { id: v.id, level: v.hskLevel }, next); setMarks((m) => ({ ...m, known: next })); };
  return { ...marks, toggleHard, toggleKnown };
}

/** What a learner needs at first sight: the word, its sound, Hán Việt, meaning and one usage line. */
export function WordHead({ v, note }: { v: VocabEntry; note?: WordNote }) {
  const { hard, known, toggleHard, toggleKnown } = useWordMarks(v);
  const meaning = v.senses.length > 1 ? v.senses.map((s) => s.viMeaning).join("; ") : v.viMeaning;
  return <header className="hp-word-head">
    <div className="hp-word-main">
      <h2 className="hp-word-zh" lang="zh-Hans">{v.simplified}</h2>
      <div>
        <p className="hp-word-py" lang="zh-Latn">{v.pinyinDisplay}
          <button type="button" className="hp-icon-btn" aria-label={"Nghe " + v.simplified} onClick={() => speakOnce(v.simplified, 0.75)}><Volume2 size={20} /></button>
        </p>
        <p className="hp-word-meta">{v.hanViet && <span>Hán Việt: <b>{v.hanViet}</b></span>}{v.posVi && <span>{v.posVi}</span>}<span>HSK {v.hskLevel}</span></p>
      </div>
    </div>
    <p className="hp-word-vi">{meaning}</p>
    {(note?.hanVietTrap || v.hanVietWarning) && <p className="hp-trap"><b>Dễ hiểu nhầm theo Hán Việt.</b> {note?.hanVietTrap ?? v.hanVietWarning}</p>}
    {note?.usageVi && <p className="hp-word-usage">{note.usageVi}</p>}
    <div className="hp-word-actions">
      <button type="button" className="hp-chip" aria-pressed={hard} onClick={() => void toggleHard()}>{hard ? "Đã đánh dấu từ khó" : "Đánh dấu từ khó"}</button>
      <button type="button" className="hp-chip" aria-pressed={known} title="Từ đã biết không được thêm vào lịch ôn khi bấm Xong nhóm"
        onClick={() => void toggleKnown()}>{known ? "Đã biết từ này" : "Tôi biết từ này rồi"}</button>
    </div>
  </header>;
}

/** The sentence list of one word: easy sentences first, the rest on demand, and a way to read all of them aloud. */
export function WordSentences({ v, initial = FIRST }: { v: VocabEntry; initial?: number }) {
  const { list, failed } = useWordSentences(v);
  const sv = useSentenceView();
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const [sense, setSense] = useState<string>("");
  const items = useMemo(() => list ?? [], [list]);
  const saved = useSavedSentences(items, v.hskLevel, "word:" + v.id);
  const senses = v.senses.filter((s) => items.some((x) => x.sense === s.senseId));
  const shown = sense ? items.filter((x) => x.sense === sense) : items;
  // Basic sentences use words already taught by this lesson; extended ones are longer and carry glosses.
  const basic = shown.filter((x) => !x.x);
  // Too few basic sentences (HSK 1, lesson 1): the easiest extended ones join the first view, glossed.
  const easiest = shown.filter((x) => x.x).sort((a, b) => (a.h ?? 0) - (b.h ?? 0) || a.zh.length - b.zh.length);
  const fill = easiest.slice(0, Math.max(0, AT_LEAST - basic.length));
  const extended = easiest.slice(fill.length);
  const visible = all ? basic : basic.slice(0, initial);
  const row = (s: BankSentence) => <SentenceRow key={s.id} s={s} term={v.simplified} view={sv.view} saved={saved.marks[s.id]} onSave={(m) => void saved.set(s, m)} />;
  if (failed) return <p className="hp-note">Không tải được câu ví dụ. Kiểm tra kết nối rồi mở lại trang.</p>;
  if (!list) return <p className="hp-note" aria-busy="true">Đang tải câu ví dụ…</p>;
  return <section className="hp-block" aria-labelledby={"sent-" + v.id}>
    <div className="hp-block-head">
      <h3 id={"sent-" + v.id}>Câu dùng {v.simplified} <span className="hp-ra-count">{items.length} câu</span></h3>
      <ViewToggles {...sv} />
    </div>
    {senses.length > 1 && <div className="hp-chips" role="group" aria-label="Lọc theo nghĩa">
      <button type="button" className="hp-chip" aria-pressed={!sense} onClick={() => setSense("")}>Tất cả</button>
      {senses.map((s) => <button key={s.senseId} type="button" className="hp-chip" aria-pressed={sense === s.senseId} onClick={() => setSense(s.senseId)}>{s.viMeaning}</button>)}
    </div>}
    {visible.length > 0 && <ol className="hp-sent-list">{visible.map(row)}</ol>}
    {fill.length > 0 && <>
      <p className="hp-muted">{visible.length ? "Thêm câu có từ bạn chưa học" : "Câu có từ bạn chưa học"}; nghĩa từ mới ghi ngay dưới câu.</p>
      <ol className="hp-sent-list">{fill.map(row)}</ol>
    </>}
    {basic.length > initial && <button type="button" className="hp-btn-ghost" onClick={() => setAll(!all)}>{all ? "Thu gọn" : `Xem thêm ${basic.length - initial} câu dễ`}</button>}
    {extended.length > 0 && <div className="hp-sent-more">
      <button type="button" className="hp-btn-ghost" aria-expanded={more} onClick={() => setMore(!more)}>
        {more ? "Ẩn câu mở rộng" : `Câu mở rộng (${extended.length})`}
      </button>
      {more && <>
        <p className="hp-muted">Câu dài hơn, có từ bạn chưa học. Nghĩa của từ mới ghi ngay dưới câu.</p>
        <ol className="hp-sent-list">{extended.map(row)}</ol>
      </>}
    </div>}
    <div className="hp-row">
      <Link className="hp-btn" to={"/practice?set=word:" + v.id}><Headphones size={18} /> Nghe và đọc theo cả {items.length} câu</Link>
    </div>
  </section>;
}

/** Everything beyond the first sight, opened only when the learner wants it. */
export function WordDepth({ v, note, open = false }: { v: VocabEntry; note?: WordNote; open?: boolean }) {
  const chars = useMemo(() => Array.from(new Set(Array.from(v.simplified).filter((c) => /\p{Script=Han}/u.test(c)))), [v.simplified]);
  const { map } = useHanzi(chars);
  const ca = v.compoundAnalysis;
  const honestWhole = ca && (ca.kind === "loanword" || ca.kind === "idiomatic");
  const usage = v.usageDetails;
  const hasUsage = Boolean(v.collocationItems?.length || usage?.sentencePositionVi || usage?.nuanceVi || usage?.measureWords?.length || usage?.spokenVsWrittenVi);
  const hasConfuse = Boolean(note?.contrast || v.nearSynonyms.length || v.commonMistake);
  return <div className="hp-depth">
    {v.senses.length > 1 && <details open={open}>
      <summary>Các nghĩa ({v.senses.length})</summary>
      <ol className="hp-senses">{v.senses.map((s) => <li key={s.senseId}><b>{s.viMeaning}</b>{s.pos && s.pos !== v.pos ? <span className="hp-muted"> · {s.pos}</span> : null}
        {s.usageContext && <p className="hp-muted">{s.usageContext}</p>}</li>)}</ol>
    </details>}
    {note?.readings && <details open>
      <summary>Một chữ, nhiều cách đọc</summary>
      <ul className="hp-readings">{note.readings.map((r) => <li key={r.py}>
        <p><b lang="zh-Latn">{r.py}</b>: {r.vi}</p>
        <p lang="zh-Hans" className="hp-sent-zh">{r.zh} <button type="button" className="hp-icon-btn" aria-label={"Nghe " + r.zh} onClick={() => speakOnce(r.zh, 0.8)}><Volume2 size={18} /></button></p>
        <p className="hp-sent-py">{r.sentPy}</p><p className="hp-sent-vi">{r.sentVi}</p>
      </li>)}</ul>
    </details>}
    {hasConfuse && <details open={open || Boolean(note?.contrast)}>
      <summary>Dễ nhầm với</summary>
      {note?.contrast && <div className="hp-contrast">
        <p><b>{note.contrast.titleVi}</b></p>
        <ul>{note.contrast.rows.map((r) => <li key={r.word + r.zh}>
          <p><b lang="zh-Hans">{r.word}</b> {r.vi}</p>
          <p lang="zh-Hans" className="hp-sent-zh"><span>{r.zh}</span> <button type="button" className="hp-icon-btn" aria-label={"Nghe " + r.zh} onClick={() => speakOnce(r.zh, 0.8)}><Volume2 size={18} /></button></p>
          <p className="hp-sent-py">{normalizeYiBu(r.zh, r.py)}</p><p className="hp-sent-vi">{r.sentVi}</p>
        </li>)}</ul>
        {note.contrast.noteVi && <p className="hp-muted">{note.contrast.noteVi}</p>}
      </div>}
      {!note?.contrast && v.nearSynonyms.length > 0 && <ul className="hp-plain">{v.nearSynonyms.map((s) => <li key={s} lang="zh-Hans">{s}</li>)}</ul>}
      {v.commonMistake && <p className="hp-mistake"><b>Lỗi người Việt hay mắc.</b> {v.commonMistake}</p>}
    </details>}
    {hasUsage && <details open={open}>
      <summary>Cách dùng</summary>
      {usage?.sentencePositionVi && <p>{usage.sentencePositionVi}</p>}
      {usage?.nuanceVi && <p className="hp-muted">{usage.nuanceVi}</p>}
      {usage?.spokenVsWrittenVi && <p className="hp-muted">{usage.spokenVsWrittenVi}</p>}
      {usage?.measureWords && usage.measureWords.length > 0 && <p>Lượng từ: <span lang="zh-Hans">{usage.measureWords.join("、")}</span></p>}
      {v.collocationItems && v.collocationItems.length > 0 && <ul className="hp-colloc">{v.collocationItems.map((c) => <li key={c.zh}>
        <button type="button" className="hp-icon-btn" aria-label={"Nghe " + c.zh} onClick={() => speakOnce(c.zh, 0.8)}><Volume2 size={16} /></button>
        <span lang="zh-Hans" className="hp-colloc-zh">{c.zh}</span> <span className="hp-sent-py">{normalizeYiBu(c.zh, c.pinyin)}</span> <span>{c.vi}</span>
      </li>)}</ul>}
    </details>}
    {ca && <details open={open && chars.length > 1}>
      <summary>Cấu tạo từ</summary>
      <p className="hp-kind">{KIND_VI[ca.kind] ?? ""}</p>
      {honestWhole
        ? <p>{ca.kind === "loanword" ? "Các chữ trong từ này được chọn để ghi âm, không ghép nghĩa. Hãy nhớ cả từ." : "Nghĩa của cả từ không cộng từ nghĩa từng chữ. Hãy nhớ cả từ qua câu."}</p>
        : <>{ca.parts.length > 1 && <ul className="hp-parts">{ca.parts.map((p) => <li key={p.segment}><b lang="zh-Hans">{p.segment}</b> <span className="hp-muted">{p.pinyin}</span> {p.meaningVi}</li>)}</ul>}
          <p className="hp-muted">{ca.summaryVi}</p></>}
    </details>}
    {chars.length > 0 && <details>
      <summary>Chữ Hán trong từ</summary>
      {!map ? <p className="hp-note">Đang tải dữ liệu chữ…</p> : chars.map((c) => { const h = map.get(c); return h ? <HanziLayers key={c} h={h} map={map} /> : <p key={c} lang="zh-Hans">{c}: chưa có dữ liệu cấu tạo.</p>; })}
      {v.memoryTipVi && !honestWhole && <p className="hp-mnemonic"><b>Mẹo liên tưởng</b> (để nhớ, không phải lịch sử chữ): {v.memoryTipVi}</p>}
    </details>}
  </div>;
}

/** Full word study block used inside lessons and on /word/:id. */
export function WordStudy({ v, note, showVisual = true }: { v: VocabEntry; note?: WordNote; showVisual?: boolean }) {
  return <article className="hp-word" data-vocab-id={v.id}>
    <WordHead v={v} note={note} />
    {showVisual && !note?.hideVisual && <div className="hp-word-visual"><VocabularyVisual level={v.hskLevel} vocabId={v.id} /></div>}
    <WordSentences v={v} />
    <WordFamilies v={v} />
    <WordDepth v={v} note={note} />
  </article>;
}
