import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import { setWordsKnown } from "@domain/learner/knownWords";
import { loadBackgroundWords, type BackgroundWord } from "@infra/data/learnData";
import { useAppState } from "@ui/context/AppStateContext";
import { WordPeek, chipGloss, useWordStates } from "@ui/components/learn/BackgroundWords";
import "@ui/components/learn/learn.css";

const TIERS: Array<{ tier: 1 | 2 | 3; titleVi: string; noteVi: string; bulk: boolean }> = [
  { tier: 3, titleVi: "Có chữ mới", noteVi: "Mỗi từ có ít nhất một chữ mà danh sách HSK 1-2 cũ không có. Đây là phần nên học.", bulk: false },
  { tier: 2, titleVi: "Chữ đã gặp, nay đứng riêng thành từ", noteVi: "Bạn đã gặp chữ này trong một từ cũ (说 trong 说话, 站 trong 火车站). Nhiều chữ giữ nghĩa quen; vài chữ đứng riêng có nghĩa khác (站 còn là “đứng”, 面 là “mì”). Lướt qua rồi đánh dấu từ đã biết.", bulk: true },
  { tier: 1, titleVi: "Ghép từ những chữ đã học", noteVi: "Mọi chữ đều có trong danh sách cũ (他们, 洗手间, 白天), nhưng biết từng chữ chưa chắc đã biết cả từ (个子 là “vóc dáng”, 经常 là “thường xuyên”). Mỗi bài HSK 3 trở lên nhắc vài từ của nhóm này.", bulk: true }
];

/**
 * The HSK 3.0 level 1-2 words missing from the HSK 2.0 level 1-2 lists, for a learner who studied those lists and
 * starts at level 3. Nothing is marked known without the learner's tap.
 */
export default function BackgroundWordsPage() {
  const { prefs, updatePrefs } = useAppState();
  const [words, setWords] = useState<BackgroundWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState("");
  const [msg, setMsg] = useState("");
  const [onlyNew, setOnlyNew] = useState(true);
  useEffect(() => {
    let on = true;
    void loadBackgroundWords().then((bg) => { if (on) setWords(bg.words); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, []);
  const { states, reload } = useWordStates((words ?? []).map((w) => w.id));
  if (failed) return <div className="hp-learn"><h1>Từ nền HSK 1-2</h1><p className="hp-note">Không tải được danh sách. Kiểm tra kết nối rồi mở lại trang.</p></div>;
  if (!words || !states) return <div className="hp-learn"><p className="hp-note" aria-busy="true">Đang tải…</p></div>;
  const counts = { known: 0, learning: 0 };
  for (const s of states.values()) counts[s]++;
  const left = words.length - counts.known - counts.learning;
  const markAll = async (list: BackgroundWord[]) => {
    try { await setWordsKnown(db, list.map((w) => ({ id: w.id, level: w.L as HskLevel })), true); setMsg(`Đã ghi ${list.length} từ là từ bạn biết. Các từ này không vào lịch ôn.`); }
    catch { setMsg("Chưa lưu được. Thử lại sau."); }
    reload();
  };
  return <div className="hp-learn">
    <h1>Từ nền HSK 1-2 (chuẩn 3.0)</h1>
    <p className="hp-learn-sub">Danh sách HSK 1-2 cũ (2010) có 297 từ. Chuẩn HSK 3.0 có 500 từ ở hai cấp này; {words.length} từ dưới đây không có trong danh sách cũ.
      Không cần học hết trước khi vào HSK 3: mỗi bài HSK 3 trở lên sẽ nhắc những từ nền mà hội thoại, bài đọc hoặc câu ví dụ của bài dùng đến.</p>
    {prefs.priorStudy !== "hsk2_2010"
      ? <section className="hp-card">
        <p>Bạn đã học HSK 1-2 theo giáo trình cũ? Bật lựa chọn này để bắt đầu từ HSK 3 và nhận gợi ý từ nền trong từng bài.</p>
        <button type="button" className="hp-btn" onClick={() => void updatePrefs({ priorStudy: "hsk2_2010", currentEstimatedLevel: prefs.currentEstimatedLevel < 3 ? 3 : prefs.currentEstimatedLevel })}>Tôi đã học HSK 2 cũ</button>
      </section>
      : <p className="hp-muted">Bạn đã chọn: đã học HSK 1-2 theo giáo trình cũ. <button type="button" className="hp-link" onClick={() => void updatePrefs({ priorStudy: "none" })}>Bỏ chọn</button></p>}
    <p><b>Đã biết {counts.known}</b> · đang ôn {counts.learning} · chưa xem {left}</p>
    <label className="hp-muted"><input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} /> Chỉ hiện từ chưa xem</label>
    <p role="status" className="hp-muted">{msg}</p>
    {TIERS.map((t) => {
      const all = words.filter((w) => w.tier === t.tier);
      const unmarked = all.filter((w) => !states.has(w.id));
      const shown = onlyNew ? all.filter((w) => !states.has(w.id) || w.id === open) : all;
      return <section key={t.tier} className="hp-block" aria-labelledby={"bg-tier-" + t.tier}>
        <h2 id={"bg-tier-" + t.tier} className="hp-bg-tier">{t.titleVi} <span className="hp-ra-count">{unmarked.length}/{all.length} chưa xem</span></h2>
        <p className="hp-muted">{t.noteVi}</p>
        <div className="hp-group-list">
          {shown.map((w) => <button key={w.id} type="button" className="hp-chip" aria-expanded={open === w.id} aria-pressed={states.has(w.id)} onClick={() => setOpen(open === w.id ? "" : w.id)}>
            <span lang="zh-Hans">{w.w}</span><small className="hp-muted" style={{ fontFamily: "var(--font-ui)" }}>&nbsp;{chipGloss(w.vi)}</small></button>)}
          {!shown.length && <p className="hp-muted">Đã xem hết nhóm này.</p>}
        </div>
        {open && all.some((w) => w.id === open) && <WordPeek w={all.find((w) => w.id === open)!} state={states.get(open)} onChange={(m) => { setMsg(m); setOpen(""); reload(); }} />}
        {t.bulk && unmarked.length > 0 && <button type="button" className="hp-btn-ghost" onClick={() => void markAll(unmarked)}>Tôi biết cả {unmarked.length} từ còn lại của nhóm này</button>}
      </section>;
    })}
    <p><Link className="hp-link" to="/hsk/3">Mở giáo trình HSK 3</Link></p>
  </div>;
}
