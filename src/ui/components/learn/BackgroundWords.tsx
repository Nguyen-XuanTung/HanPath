import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Volume2 } from "lucide-react";
import { db } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import { scheduleLearnedWords } from "@domain/fsrs/learnedWords";
import { setWordKnown, setWordsLater, wordStates, type WordState } from "@domain/learner/knownWords";
import { normalizeYiBu } from "@domain/pinyin/sandhi";
import { loadBackgroundWords, loadWordSentences, type BackgroundWord, type BankSentence } from "@infra/data/learnData";
import { useAppState } from "@ui/context/AppStateContext";
import { speakOnce } from "./speech";
import "./learn.css";

/** First meaning of a word, short enough for a chip. */
export function chipGloss(vi: string) {
  const first = (vi.split(/[,，;；(]/)[0] ?? vi).trim();
  if (first.length <= 20) return first;
  const cut = first.slice(0, 20);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 12)) + "…";
}

/** States of the given background words, reloadable after the learner acts on one. */
export function useWordStates(ids: string[]) {
  const key = ids.join(",");
  const [states, setStates] = useState<Map<string, WordState> | null>(null);
  const reload = useCallback(() => { void wordStates(db, key ? key.split(",") : []).then(setStates).catch(() => setStates(new Map())); }, [key]);
  useEffect(reload, [reload]);
  return { states, reload };
}

/** A word to look at without leaving the page. */
export interface PeekWord { id: string; w: string; py: string; vi: string; L: number }

/** A quick look at one word: sound, meaning, one easy sentence, then "known" or "learn", and back to the page. */
export function WordPeek({ w, state, onChange, later, firstUse }: {
  w: PeekWord; state?: WordState; onChange: (msg: string) => void;
  /** On the bridge page: the word was put off, and the textbook lesson that first uses it. */
  later?: boolean; firstUse?: { id: string; n: number };
}) {
  const [sentence, setSentence] = useState<BankSentence | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    setSentence(null);
    void loadWordSentences(w.id).then((list) => { if (on) setSentence(list.find((s) => !s.x) ?? list[0] ?? null); }).catch(() => undefined);
    return () => { on = false; };
  }, [w.id]);
  const act = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try { await fn(); onChange(msg); } catch { onChange("Chưa lưu được. Thử lại sau."); } finally { setBusy(false); }
  };
  const level = w.L as HskLevel;
  return <div className="hp-bg-card">
    <p className="hp-bg-word"><span lang="zh-Hans">{w.w}</span> <span lang="zh-Latn" className="hp-sent-py">{w.py}</span>
      <button type="button" className="hp-icon-btn" aria-label={"Nghe " + w.w} onClick={() => speakOnce(w.w, 0.75)}><Volume2 size={18} aria-hidden="true" /></button></p>
    <p>{w.vi} <span className="hp-muted">· HSK {w.L}</span></p>
    {firstUse && <p className="hp-muted">Giáo trình dùng từ này lần đầu ở <Link className="hp-link" to={"/lessons/" + firstUse.id}>bài {firstUse.n}</Link>.</p>}
    {sentence && <div className="hp-bg-sent">
      <p lang="zh-Hans" className="hp-sent-zh">{sentence.zh} <button type="button" className="hp-icon-btn" aria-label={"Nghe câu: " + sentence.zh} onClick={() => speakOnce(sentence.zh, 0.85)}><Volume2 size={17} aria-hidden="true" /></button></p>
      <p className="hp-sent-py">{normalizeYiBu(sentence.zh, sentence.py)}</p>
      <p className="hp-sent-vi">{sentence.vi}</p>
    </div>}
    <p className="hp-row" style={{ margin: 0 }}>
      {state === "known"
        ? <button type="button" className="hp-btn-ghost" disabled={busy} onClick={() => void act(() => setWordKnown(db, { id: w.id, level }, false), `Đã bỏ đánh dấu ${w.w}.`)}>Bỏ đánh dấu đã biết</button>
        : state === "learning" ? <span className="hp-muted">Từ này đã có trong lịch ôn.</span>
        : <>
          <button type="button" className="hp-btn" disabled={busy} onClick={() => void act(() => setWordKnown(db, { id: w.id, level }, true), `Đã ghi ${w.w} là từ bạn biết. Từ này không vào lịch ôn.`)}>Biết rồi</button>
          <button type="button" className="hp-btn-ghost" disabled={busy} onClick={() => void act(() => scheduleLearnedWords(db, [{ id: w.id, level }]), `Đã thêm ${w.w} vào lịch ôn.`)}>Học từ này</button>
          {later !== undefined && <button type="button" className="hp-btn-ghost" disabled={busy} onClick={() => void act(() => setWordsLater(db, [{ id: w.id, level }], !later), later ? `Đã đưa ${w.w} trở lại danh sách.` : `Đã để ${w.w} sang sau.`)}>{later ? "Bỏ để sau" : "Để sau"}</button>}
        </>}
      <Link className="hp-link" to={"/word/" + w.id}>Xem đầy đủ</Link>
    </p>
  </div>;
}

/**
 * In an HSK 3-6 lesson, for a learner who studied the HSK 2.0 levels 1-2 lists: the level 1-2 words of HSK 3.0 that
 * this lesson's dialogues, reading or word-page sentences use and those lists did not have (a word no lesson text
 * uses is placed where its sentences first show it). Words built only from old characters (个子, 经常, 他们) are not
 * taken as known: each comes once, in one lesson that uses it, at most four a lesson, under a fold of their own.
 * Known words and words under review disappear.
 */
export function LessonBackground({ lessonId, level }: { lessonId: string; level: HskLevel }) {
  const { prefs } = useAppState();
  const on = prefs.priorStudy === "hsk2_2010" && level >= 3;
  const [items, setItems] = useState<BackgroundWord[]>([]);
  const [compounds, setCompounds] = useState<BackgroundWord[]>([]);
  const [open, setOpen] = useState("");
  const [msg, setMsg] = useState("");
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (!on) return;
    let live = true;
    void loadBackgroundWords().then((bg) => {
      if (!live) return;
      const pick = (ids: string[] | undefined) => (ids ?? []).map((id) => bg.byId.get(id)).filter((w): w is BackgroundWord => !!w);
      setItems(pick(bg.lessons[lessonId]).filter((w) => w.tier >= 2));
      setCompounds(pick(bg.compounds[lessonId]).filter((w) => w.tier === 1));
    }).catch(() => undefined);
    return () => { live = false; };
  }, [on, lessonId]);
  const { states, reload } = useWordStates([...items, ...compounds].map((w) => w.id));
  if (!on || !states) return null;
  const left = (list: BackgroundWord[]) => list.filter((w) => !states.has(w.id) || w.id === open);
  const unmarked = (list: BackgroundWord[]) => list.filter((w) => !states.has(w.id)).length;
  const pending = left(items), pendingCompounds = left(compounds);
  // A textbook lesson shows at most 8 words first; the rest wait behind "Xem thêm".
  const firstEight = more ? pending : pending.slice(0, 8);
  if (!pending.length && !pendingCompounds.length) return msg ? <p role="status" className="hp-muted">{msg}</p> : null;
  const done = (m: string) => { setMsg(m); setOpen(""); reload(); };
  const chips = (list: BackgroundWord[], label: string) => <>
    <div className="hp-chips" role="group" aria-label={label}>
      {list.map((w) => <button key={w.id} type="button" className="hp-chip" aria-expanded={open === w.id} aria-pressed={states.has(w.id)} onClick={() => setOpen(open === w.id ? "" : w.id)}>
        <span lang="zh-Hans">{w.w}</span><small className="hp-muted">&nbsp;{chipGloss(w.vi)}</small></button>)}
    </div>
    {list.some((w) => w.id === open) && <WordPeek w={list.find((w) => w.id === open)!} state={states.get(open)} onChange={done} />}
  </>;
  return <details className="hp-bg">
    <summary>{lessonId.startsWith("nhsk2026-") ? "Bù HSK 1–2: từ bài này dùng" : "Từ nền HSK 1-2 trong bài"} <span className="hp-ra-count">{unmarked(pending) + unmarked(pendingCompounds)} từ</span></summary>
    {pending.length > 0 && <>
      <p className="hp-muted">{lessonId.startsWith("nhsk2026-") ? "HSK 2 cũ chưa dạy những từ này; bài này dùng chúng lần đầu trong hội thoại, bài đọc hoặc câu ví dụ. Xem trước khi học bài. Bấm một từ để xem nhanh." : "Giáo trình HSK 2 cũ chưa dạy những từ này, còn hội thoại, bài đọc hoặc câu ví dụ của bài có dùng. Bấm một từ để xem nhanh."}</p>
      {chips(firstEight, "Từ nền trong bài")}
      {pending.length > firstEight.length && <button type="button" className="hp-btn-ghost" onClick={() => setMore(true)}>Xem thêm {pending.length - firstEight.length} từ</button>}
    </>}
    {pendingCompounds.length > 0 && <details className="hp-bg-more">
      <summary>Từ ghép từ chữ đã học <span className="hp-ra-count">{unmarked(pendingCompounds)} từ</span></summary>
      <p className="hp-muted">Mọi chữ đều có trong danh sách cũ, nhưng biết từng chữ chưa chắc đã biết cả từ (个子 là “vóc dáng”). Từ nào đã quen thì bấm “Biết rồi”.</p>
      {chips(pendingCompounds, "Từ ghép từ chữ đã học")}
    </details>}
    <p role="status" className="hp-muted">{msg}</p>
    <Link className="hp-link" to="/words/background">Mở phần Bù HSK 1–2</Link>
  </details>;
}
