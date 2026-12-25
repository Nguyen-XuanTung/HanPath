import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import { scheduleLearnedWords } from "@domain/fsrs/learnedWords";
import { laterIds, setWordsKnown, setWordsLater } from "@domain/learner/knownWords";
import { loadBackgroundWords, type BackgroundWord, type BridgeGroup } from "@infra/data/learnData";
import { useAppState } from "@ui/context/AppStateContext";
import { WordPeek, chipGloss, useWordStates } from "@ui/components/learn/BackgroundWords";
import "@ui/components/learn/learn.css";

const TIERS: Array<{ tier: 1 | 2 | 3; titleVi: string; noteVi: string }> = [
  { tier: 3, titleVi: "Từ mới hẳn", noteVi: "Mỗi từ có ít nhất một chữ mà danh sách HSK 1-2 cũ không có. Đây là phần nên học." },
  { tier: 2, titleVi: "Chữ đã gặp, nay đứng riêng thành từ", noteVi: "Bạn đã gặp chữ này trong một từ cũ (说 trong 说话, 站 trong 火车站). Nhiều chữ giữ nghĩa quen; vài chữ đứng riêng có nghĩa khác (站 còn là “đứng”, 面 là “mì”)." },
  { tier: 1, titleVi: "Ghép từ những chữ đã học", noteVi: "Mọi chữ đều có trong danh sách cũ (他们, 洗手间, 白天), nhưng biết từng chữ chưa chắc đã biết cả từ (个子 là “vóc dáng”, 经常 là “thường xuyên”)." }
];

const groupTitle = (g: BridgeGroup) => g.from === null ? "Giáo trình chưa dùng đến" : g.from === g.to ? `Cần cho bài ${g.from}` : `Cần cho bài ${g.from}-${g.to}`;

/**
 * Bù HSK 1-2: the HSK 1-2 words of the current syllabus that the HSK 2.0 level 1-2 lists did not have, for a learner
 * who studied those lists and goes on with HSK 3. Grouped by the 新HSK教程3 lesson that first uses them, so they can be
 * learned alongside the course. Nothing is marked known or put in the review schedule without the learner's tap.
 */
export default function BackgroundWordsPage() {
  const { prefs, updatePrefs } = useAppState();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadBackgroundWords>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState("");
  const [msg, setMsg] = useState("");
  const [onlyNew, setOnlyNew] = useState(true);
  const [view, setView] = useState<"lessons" | "kinds">("lessons");
  const [later, setLater] = useState<Set<string>>(new Set());
  useEffect(() => {
    let on = true;
    void loadBackgroundWords().then((bg) => { if (on) setData(bg); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, []);
  const words = data?.words ?? null;
  const { states, reload: reloadStates } = useWordStates((words ?? []).map((w) => w.id));
  const reloadLater = useCallback(() => { if (words) void laterIds(db, words.map((w) => w.id)).then(setLater).catch(() => undefined); }, [words]);
  useEffect(reloadLater, [reloadLater]);
  const reload = () => { reloadStates(); reloadLater(); };
  if (failed) return <div className="hp-learn"><h1>Bù HSK 1-2</h1><p className="hp-note">Không tải được danh sách. Kiểm tra kết nối rồi mở lại trang.</p></div>;
  if (!data || !words || !states) return <div className="hp-learn"><p className="hp-note" aria-busy="true">Đang tải…</p></div>;
  const counts = { known: 0, learning: 0 };
  for (const s of states.values()) counts[s]++;
  const putOff = words.filter((w) => !states.has(w.id) && later.has(w.id)).length;
  const left = words.length - counts.known - counts.learning - putOff;
  const asLevel = (list: BackgroundWord[]) => list.map((w) => ({ id: w.id, level: w.L as HskLevel }));
  const bulk = async (fn: () => Promise<unknown>, m: string) => { try { await fn(); setMsg(m); } catch { setMsg("Chưa lưu được. Thử lại sau."); } reload(); };
  const lessonNo = (id: string) => Number(id.slice(-2));
  const isOpen = (w: BackgroundWord) => !states.has(w.id) && !later.has(w.id);
  // Groups fold; the first one with words left to look at is open.
  const firstLeft = view === "lessons" ? data.groups.find((g) => g.vocabIds.some((id) => { const w = data.byId.get(id); return w && isOpen(w); }))?.id : undefined;
  const section = (key: string, title: string, note: string | null, all: BackgroundWord[]) => {
    const unmarked = all.filter(isOpen);
    const shown = onlyNew ? all.filter((w) => isOpen(w) || w.id === open) : all;
    const peek = all.find((w) => w.id === open);
    return <details key={key} className="hp-block hp-bg-group" open={view === "kinds" || key === firstLeft || all.some((w) => w.id === open)}>
      <summary><span className="hp-bg-tier">{title}</span> <span className="hp-ra-count">{unmarked.length}/{all.length} chưa xem</span></summary>
      {note && <p className="hp-muted">{note}</p>}
      <div className="hp-group-list hp-bg-words">
        {shown.map((w) => <button key={w.id} type="button" className="hp-chip" aria-expanded={open === w.id} aria-pressed={states.has(w.id)} onClick={() => setOpen(open === w.id ? "" : w.id)}>
          <span lang="zh-Hans" className="hp-bg-zh">{w.w}</span><small className="hp-bg-vi">{chipGloss(w.vi)}{later.has(w.id) && !states.has(w.id) ? " · để sau" : ""}</small></button>)}
        {!shown.length && <p className="hp-muted">Đã xem hết nhóm này.</p>}
      </div>
      {peek && <WordPeek w={peek} state={states.get(peek.id)} later={later.has(peek.id)}
        firstUse={data.firstUse[peek.id] ? { id: data.firstUse[peek.id]!, n: lessonNo(data.firstUse[peek.id]!) } : undefined}
        onChange={(m) => { setMsg(m); setOpen(""); reload(); }} />}
      {unmarked.length > 0 && <div className="hp-row">
        <button type="button" className="hp-btn-ghost" onClick={() => void bulk(() => setWordsKnown(db, asLevel(unmarked), true), `Đã ghi ${unmarked.length} từ là từ bạn biết. Các từ này không vào lịch ôn.`)}>Biết cả {unmarked.length} từ còn lại</button>
        <button type="button" className="hp-btn-ghost" onClick={() => void bulk(() => scheduleLearnedWords(db, asLevel(unmarked)), `Đã thêm ${unmarked.length} từ vào lịch ôn.`)}>Học cả {unmarked.length} từ</button>
        <button type="button" className="hp-btn-ghost" onClick={() => void bulk(() => setWordsLater(db, asLevel(unmarked), true), `Đã để ${unmarked.length} từ sang sau.`)}>Để sau cả nhóm</button>
      </div>}
    </details>;
  };
  // Lesson 1 needs many words: same titles get a number (Cần cho bài 1 · phần 2).
  const titled = data.groups.map((g, i) => {
    const t = groupTitle(g);
    const same = data.groups.filter((x) => groupTitle(x) === t);
    return same.length > 1 ? `${t} · phần ${same.indexOf(data.groups[i]!) + 1}/${same.length}` : t;
  });
  const byId = data.byId;
  return <div className="hp-learn">
    <h1>Bù HSK 1-2</h1>
    <p className="hp-learn-sub">Danh sách HSK 1-2 cũ (2010) có 300 từ; HSK 1-2 theo đề cương mới có 500 từ. {words.length} từ dưới đây không có trong danh sách cũ.
      Học song song với HSK 3, không cần xong trước: mỗi bài của giáo trình sẽ đưa ra những từ bài đó dùng lần đầu, ngay trên đầu bài.</p>
    {prefs.priorStudy !== "hsk2_2010"
      ? <section className="hp-card">
        <p>Bạn đã học HSK 1-2 theo giáo trình cũ? Bật lựa chọn này để bắt đầu từ HSK 3 và thấy từ cần bù trong từng bài.</p>
        <button type="button" className="hp-btn" onClick={() => void updatePrefs({ priorStudy: "hsk2_2010", currentEstimatedLevel: prefs.currentEstimatedLevel < 3 ? 3 : prefs.currentEstimatedLevel })}>Tôi đã học HSK 2 cũ</button>
      </section>
      : <p className="hp-muted">Bạn đã chọn: đã học HSK 1-2 theo giáo trình cũ. <button type="button" className="hp-link" onClick={() => void updatePrefs({ priorStudy: "none" })}>Bỏ chọn</button></p>}
    {/* Progress over the whole list; only the counts that are not zero are named. */}
    <div className="hp-bg-progress" aria-hidden="true">{([["is-known", counts.known], ["is-learning", counts.learning], ["is-later", putOff]] as const).map(([c, n]) => n > 0 && <span key={c} className={c} style={{ width: `${(n / words.length) * 100}%` }} />)}</div>
    <p className="hp-bg-counts">{left === words.length ? <>Chưa xem từ nào trong {words.length} từ.</> : <><b>Còn {left} từ chưa xem.</b>{[[counts.known, "đã biết"], [counts.learning, "đang ôn"], [putOff, "để sau"]].filter(([n]) => Number(n) > 0).map(([n, t]) => <span key={String(t)}> · {t} {n}</span>)}</>}</p>
    <div className="hp-row">
      <div className="hp-toggles" role="group" aria-label="Cách xếp">
        <button type="button" aria-pressed={view === "lessons"} onClick={() => setView("lessons")}>Theo bài sẽ dùng</button>
        <button type="button" aria-pressed={view === "kinds"} onClick={() => setView("kinds")}>Theo loại từ</button>
      </div>
      <label className="hp-muted"><input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} /> Chỉ hiện từ chưa xem</label>
    </div>
    <p role="status" className="hp-muted">{msg}</p>
    {view === "lessons" && data.groups.length > 0
      ? data.groups.map((g, i) => section(g.id, titled[i]!, null, g.vocabIds.map((id) => byId.get(id)).filter((w): w is BackgroundWord => !!w)))
      : TIERS.map((t) => section("t" + t.tier, t.titleVi, t.noteVi, words.filter((w) => w.tier === t.tier)))}
    <p><Link className="hp-link" to="/hsk/3">Mở giáo trình HSK 3</Link></p>
  </div>;
}
