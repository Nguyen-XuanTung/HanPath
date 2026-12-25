import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Headphones, Lightbulb, Volume2 } from "lucide-react";
import { db } from "@db/hanpathDb";
import type { VocabEntry } from "@domain/schemas";
import { normalizeYiBu } from "@domain/pinyin/sandhi";
import { setWordHard } from "@domain/fsrs/learnedWords";
import { KNOWN_TAG, setWordKnown } from "@domain/learner/knownWords";
import { loadWordSentences, type BankSentence, type SlimHanzi, type WordNote } from "@infra/data/learnData";
import { VocabularyVisual } from "../visualLearning";
import { CharSemPho, CharTiles, HanziLayers, charParts, useHanzi } from "./HanziLayers";
import { SentenceRow } from "./SentenceRow";
import { WordFamilies } from "./WordFamilies";
import { useSavedSentences, useSentenceView, ViewToggles } from "./ReadAloud";
import { speakOnce } from "./speech";
import "./learn.css";

/** Kinds whose summary is shown under the meaning, with this label first. */
const KIND_VI: Record<string, string> = {
  semi_compositional: "Nghĩa ghép một phần, cần nhớ cả từ",
  reduplication: "Từ lặp"
};
const HAN = /\p{Script=Han}/u;
const FIRST = 5;
/** At the first lessons few words are known yet: the first view still shows this many sentences. */
const AT_LEAST = 3;

/** A word met in a lesson of 新HSK教程3: the meaning the book teaches there and a note on its use in the lesson. */
export interface LessonWordContext { lessonId: string; sense?: string; noteVi?: string }

export function useWordSentences(v: VocabEntry | null, lessonId?: string) {
  const [state, setState] = useState<{ id: string; list: BankSentence[] | null; failed: boolean }>({ id: "", list: null, failed: false });
  useEffect(() => {
    if (!v) return;
    let on = true;
    setState({ id: v.id, list: null, failed: false });
    void loadWordSentences(v.id, v.hskLevel, lessonId).then((list) => { if (on) setState({ id: v.id, list, failed: false }); })
      .catch(() => { if (on) setState({ id: v.id, list: null, failed: true }); });
    return () => { on = false; };
  }, [v, lessonId]);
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

/** What a learner needs at first sight: the word, its sound, Hán Việt, meaning (beside its picture, if it has one), then
 * how to remember it and one usage line. */
export function WordHead({ v, note, memory, visual, focus }: { v: VocabEntry; note?: WordNote; memory?: ReactNode; visual?: ReactNode; focus?: LessonWordContext }) {
  const { hard, known, toggleHard, toggleKnown } = useWordMarks(v);
  // In a lesson the meaning the lesson teaches comes first; the others follow on a quieter line.
  const taught = focus?.sense && v.senses.length > 1 ? v.senses.find((s) => s.senseId === focus.sense) : undefined;
  const meaning = taught ? taught.viMeaning : v.senses.length > 1 ? v.senses.map((s) => s.viMeaning).join("; ") : v.viMeaning;
  const others = taught ? v.senses.filter((s) => s !== taught).map((s) => s.viMeaning).join("; ") : "";
  // Entries written for the course (服务台, 联欢) are outside HSK 1-6: say so instead of a level.
  const levelText = v.curriculumSource === "textbook_2026_extension" ? v.levelLabel || "Ngoài đề cương HSK" : "HSK " + v.hskLevel;
  // Each character sits in its own writing square; long words get smaller squares (data-len).
  const glyphs = Array.from(v.simplified);
  return <header className="hp-word-head">
    <div className="hp-word-main">
      <h2 className="hp-word-zh" lang="zh-Hans" data-len={Math.min(glyphs.length, 6)}>{glyphs.map((c, i) => HAN.test(c) ? <span key={i} className="hp-zi">{c}</span> : <span key={i}>{c}</span>)}</h2>
      <div className="hp-word-sound">
        <p className="hp-word-py"><span lang="zh-Latn">{v.pinyinDisplay}</span>
          <button type="button" className="hp-say" aria-label={"Nghe " + v.simplified} onClick={() => speakOnce(v.simplified, 0.75)}><Volume2 size={20} aria-hidden="true" /></button>
        </p>
        <p className="hp-word-meta">{v.hanViet && <span className="hp-word-hv">Hán Việt <b>{v.hanViet}</b></span>}{v.posVi && <span>{v.posVi}</span>}<span>{levelText}</span></p>
      </div>
    </div>
    {visual && <div className="hp-word-visual">{visual}</div>}
    <p className="hp-word-vi">{taught && <span className="hp-word-taught">Nghĩa trong bài: </span>}{meaning}</p>
    {others && <p className="hp-muted">Nghĩa khác: {others}</p>}
    {focus?.noteVi && <p className="hp-word-usage"><b>Trong bài:</b> {focus.noteVi}</p>}
    {(note?.hanVietTrap || v.hanVietWarning) && <p className="hp-trap"><b>Dễ hiểu nhầm theo Hán Việt.</b> {note?.hanVietTrap ?? v.hanVietWarning}</p>}
    {memory}
    {note?.usageVi && <p className="hp-word-usage">{note.usageVi}</p>}
    <div className="hp-word-actions">
      <button type="button" className="hp-chip" aria-pressed={hard} onClick={() => void toggleHard()}>{hard ? "Đã đánh dấu từ khó" : "Đánh dấu từ khó"}</button>
      <button type="button" className="hp-chip" aria-pressed={known} title="Từ đã biết không được thêm vào lịch ôn khi bấm Xong nhóm"
        onClick={() => void toggleKnown()}>{known ? "Đã biết từ này" : "Tôi biết từ này rồi"}</button>
    </div>
  </header>;
}

/**
 * Right under the meaning, always open: how the word is built (its parts, or the character's parts for a
 * one-character word) and one memory aid, labelled as such. The full character layers stay in WordDepth.
 */
export function WordMemory({ v, map }: { v: VocabEntry; map: Map<string, SlimHanzi> | null }) {
  const ca = v.compoundAnalysis;
  const whole = ca?.kind === "loanword" || ca?.kind === "idiomatic";
  const chars = Array.from(v.simplified).filter((c) => HAN.test(c));
  // A one-character word shows the character's own structure: the data's "parts" for 按 give the sound part 安 a meaning.
  const parts = ca && !whole && ca.kind !== "reduplication" && chars.length > 1 && ca.parts.length > 1 ? ca.parts : [];
  const h = chars.length === 1 ? map?.get(chars[0]!) : undefined;
  const showChar = Boolean(h && map && (charParts(h).length >= 2 || h.sem || h.pho));
  // Until the character data arrives, its line keeps its place so the text below does not jump.
  const pendingChar = chars.length === 1 && !map && !whole;
  // The mnemonic repeats the parts for most compositional words; their summary is shown only without one.
  const tip = whole ? undefined : v.memoryTipVi;
  const note = !ca ? null
    // The data's summaries of these words make origin claims without sources (咖啡, 马上): not shown.
    : whole ? (ca.kind === "loanword" ? "Từ phiên âm: phần ghi âm không mang nghĩa của từng chữ. Hãy nhớ cả từ." : "Nghĩa của cả từ không cộng từ nghĩa từng chữ. Hãy nhớ cả từ qua câu.")
      : ca.kind === "semi_compositional" || ca.kind === "reduplication" || (ca.kind === "compositional" && !tip) ? ca.summaryVi : null;
  // Beside the parts and a memory aid, the summary of a partly compositional word says the same again: its label stays.
  const label = ca ? KIND_VI[ca.kind] : undefined;
  const repeats = Boolean(label && tip && parts.length);
  if (!parts.length && !showChar && !pendingChar && !note && !tip) return null;
  return <section className="hp-memory" aria-label={"Cấu tạo và mẹo nhớ " + v.simplified}>
    {parts.length > 0 && <div className="hp-memory-line"><span className="hp-memory-label">Cấu tạo</span>
      <span className="hp-parts">{parts.map((p, i) => <span key={p.segment + i} className="hp-part-step">{i > 0 && <span className="hp-parts-plus" aria-hidden="true">+</span>}
        <span className="hp-part"><b lang="zh-Hans">{p.segment}</b><span className="hp-part-py" lang="zh-Latn">{p.pinyin}</span><span className="hp-part-vi">{p.meaningVi}</span></span></span>)}</span></div>}
    {showChar && h && map && <div className="hp-memory-line"><span className="hp-memory-label">Chữ <span lang="zh-Hans">{h.c}</span></span>
      <div>{charParts(h).length >= 2 ? <CharTiles h={h} map={map} /> : <p className="hp-muted">Chữ đơn, không tách nhỏ hơn.</p>}{(h.sem || h.pho) && <p className="hp-memory-note"><CharSemPho h={h} map={map} /></p>}</div></div>}
    {pendingChar && <div className="hp-memory-line" aria-hidden="true"><span className="hp-memory-label">Chữ <span lang="zh-Hans">{chars[0]}</span></span><p className="hp-muted">…</p></div>}
    {note && <p className="hp-memory-note">{label && <b>{label}.</b>}{!repeats && <> {note}</>}</p>}
    {tip && <div className="hp-mnemonic"><p className="hp-mnemonic-label"><Lightbulb size={15} aria-hidden="true" /> Mẹo nhớ <span>(liên tưởng, không phải lịch sử chữ)</span></p><p>{tip}</p></div>}
  </section>;
}

/** Before the sentences: the phrases the word usually comes in, its measure words, and the mistake to avoid. */
export function WordUse({ v }: { v: VocabEntry }) {
  const items = v.collocationItems ?? [];
  const measure = v.usageDetails?.measureWords ?? [];
  if (!items.length && !measure.length && !v.commonMistake) return null;
  return <section className="hp-block hp-use" aria-labelledby={"use-" + v.id}>
    <h3 id={"use-" + v.id}>{items.length ? "Cụm hay dùng" : "Lưu ý khi dùng"}</h3>
    {items.length > 0 && <ul className="hp-colloc">{items.map((c) => <li key={c.zh}>
      <button type="button" className="hp-icon-btn" aria-label={"Nghe " + c.zh} onClick={() => speakOnce(c.zh, 0.8)}><Volume2 size={16} /></button>
      <span className="hp-colloc-text"><span lang="zh-Hans" className="hp-colloc-zh">{c.zh}</span> <span className="hp-colloc-py" lang="zh-Latn">{normalizeYiBu(c.zh, c.pinyin)}</span></span>
      <span className="hp-colloc-vi">{c.vi}</span>
    </li>)}</ul>}
    {measure.length > 0 && <p className="hp-use-measure"><span className="hp-memory-label">Lượng từ</span> <span lang="zh-Hans">{measure.join("、")}</span></p>}
    {v.commonMistake && <p className="hp-mistake"><b>Lỗi người Việt hay mắc.</b> {v.commonMistake}</p>}
  </section>;
}

/** The sentence list of one word: easy sentences first, the rest on demand, and a way to read all of them aloud. */
export function WordSentences({ v, initial = FIRST, focus }: { v: VocabEntry; initial?: number; focus?: LessonWordContext }) {
  const { list, failed } = useWordSentences(v, focus?.lessonId);
  const sv = useSentenceView();
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const [sense, setSense] = useState<string>("");
  const items = useMemo(() => list ?? [], [list]);
  const saved = useSavedSentences(items, v.hskLevel, "word:" + v.id);
  const senses = v.senses.filter((s) => items.some((x) => x.sense === s.senseId));
  // The meaning a lesson teaches is picked first when sentences are tied to it; "Tất cả" still shows every sentence.
  const [picked, setPicked] = useState(false);
  if (!picked && list && focus?.sense && senses.some((s) => s.senseId === focus.sense)) { setPicked(true); setSense(focus.sense); }
  const shown = sense ? items.filter((x) => x.sense === sense) : items;
  // Basic sentences use words and grammar already taught by this lesson; extended ones are longer or harder and
  // carry glosses. The bank lists each part easiest first.
  const basic = shown.filter((x) => !x.x);
  // Too few basic sentences (HSK 1, lesson 1): the easiest extended ones join the first view, glossed.
  const easiest = shown.filter((x) => x.x);
  const fill = easiest.slice(0, Math.max(0, AT_LEAST - basic.length));
  const extended = easiest.slice(fill.length);
  const visible = all ? basic : basic.slice(0, initial);
  const row = (s: BankSentence) => <SentenceRow key={s.id} s={s} term={v.simplified} view={sv.view} saved={saved.marks[s.id]} onSave={(m) => void saved.set(s, m)} />;
  if (failed) return <p className="hp-note">Không tải được câu ví dụ. Kiểm tra kết nối rồi mở lại trang.</p>;
  if (!list) return <p className="hp-note" aria-busy="true">Đang tải câu ví dụ…</p>;
  return <section className="hp-block" aria-labelledby={"sent-" + v.id}>
    <div className="hp-block-head">
      <h3 id={"sent-" + v.id}>Câu dùng <span lang="zh-Hans">{v.simplified}</span> <span className="hp-ra-count">{items.length} câu</span></h3>
      <div className="hp-block-tools">
        <ViewToggles {...sv} />
        <Link className="hp-btn-ghost hp-play-all" to={"/practice?set=word:" + v.id}><Headphones size={17} aria-hidden="true" /> Nghe liên tục</Link>
      </div>
    </div>
    {senses.length > 1 && <div className="hp-chips" role="group" aria-label="Lọc theo nghĩa">
      <button type="button" className="hp-chip" aria-pressed={!sense} onClick={() => setSense("")}>Tất cả</button>
      {senses.map((s) => <button key={s.senseId} type="button" className="hp-chip" aria-pressed={sense === s.senseId} onClick={() => setSense(s.senseId)}>{s.viMeaning}</button>)}
    </div>}
    {visible.length > 0 && <ol className="hp-sent-list">{visible.map(row)}</ol>}
    {fill.length > 0 && <>
      <p className="hp-muted">{visible.length ? "Thêm câu khó hơn một chút" : "Câu khó hơn một chút"}; nghĩa từ mới ghi ngay dưới câu.</p>
      <ol className="hp-sent-list">{fill.map(row)}</ol>
    </>}
    {basic.length > initial && <button type="button" className="hp-btn-ghost" onClick={() => setAll(!all)}>{all ? "Thu gọn" : `Xem thêm ${basic.length - initial} câu dễ`}</button>}
    {extended.length > 0 && <div className="hp-sent-more">
      <button type="button" className="hp-btn-ghost" aria-expanded={more} onClick={() => setMore(!more)}>
        {more ? "Ẩn câu mở rộng" : `Câu mở rộng (${extended.length})`}
      </button>
      {more && <>
        <p className="hp-muted">Câu dài hơn, hoặc có từ hay cấu trúc bạn chưa học. Nghĩa của từ mới ghi ngay dưới câu.</p>
        <ol className="hp-sent-list">{extended.map(row)}</ol>
      </>}
    </div>}
  </section>;
}

/** Everything beyond the first sight, opened only when the learner wants it. */
export function WordDepth({ v, note, map, open = false }: { v: VocabEntry; note?: WordNote; map: Map<string, SlimHanzi> | null; open?: boolean }) {
  const chars = Array.from(new Set(Array.from(v.simplified).filter((c) => HAN.test(c))));
  const usage = v.usageDetails;
  const hasUsage = Boolean(usage?.sentencePositionVi || usage?.nuanceVi || usage?.spokenVsWrittenVi);
  const hasConfuse = Boolean(note?.contrast || v.nearSynonyms.length);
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
    </details>}
    {hasUsage && <details open={open}>
      <summary>Vị trí trong câu, sắc thái</summary>
      {usage?.sentencePositionVi && <p>{usage.sentencePositionVi}</p>}
      {usage?.nuanceVi && <p className="hp-muted">{usage.nuanceVi}</p>}
      {usage?.spokenVsWrittenVi && <p className="hp-muted">{usage.spokenVsWrittenVi}</p>}
    </details>}
    {chars.length > 0 && <details>
      <summary>Chữ Hán trong từ</summary>
      {!map ? <p className="hp-note">Đang tải dữ liệu chữ…</p> : chars.map((c) => { const h = map.get(c); return h ? <HanziLayers key={c} h={h} map={map} /> : <p key={c} lang="zh-Hans">{c}: chưa có dữ liệu cấu tạo.</p>; })}
    </details>}
  </div>;
}

/** Full word study block used inside lessons and on /word/:id. */
export function WordStudy({ v, note, showVisual = true, focus }: { v: VocabEntry; note?: WordNote; showVisual?: boolean; focus?: LessonWordContext }) {
  const chars = useMemo(() => Array.from(new Set(Array.from(v.simplified).filter((c) => HAN.test(c)))), [v.simplified]);
  const { map } = useHanzi(chars);
  return <article className="hp-word" data-vocab-id={v.id}>
    <WordHead v={v} note={note} focus={focus} memory={<WordMemory v={v} map={map} />}
      visual={showVisual && !note?.hideVisual ? <VocabularyVisual level={v.hskLevel} vocabId={v.id} /> : undefined} />
    <WordUse v={v} />
    <WordSentences v={v} focus={focus} />
    <WordFamilies v={v} />
    <WordDepth v={v} note={note} map={map} />
  </article>;
}
