import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { db } from "@db/hanpathDb";
import { listSavedSentences } from "@domain/sentences/savedSentences";
import { loadWordSets, type WordSet } from "@infra/data/learnData";
import { loadCurriculumV3Index } from "@infra/data/curriculumV3";
import { ReadAloud } from "@ui/components/learn/ReadAloud";
import { resolvePracticeSet, type PracticeSet } from "@ui/components/learn/practiceSets";
import "@ui/components/learn/learn.css";

const LAST = "hanpath.practice.last";

function Hub() {
  const [counts, setCounts] = useState<{ saved: number; hard: number; learned: number } | null>(null);
  const [lesson, setLesson] = useState<{ id: string; title: string } | null>(null);
  const [sets, setSets] = useState<WordSet[]>([]);
  const last = (() => { try { return JSON.parse(localStorage.getItem(LAST) ?? "null") as { id: string; title: string } | null; } catch { return null; } })();
  useEffect(() => {
    let on = true;
    void (async () => {
      const saved = await listSavedSentences(db);
      const learned = new Set((await db.fsrsCards.where("entityType").equals("vocab").toArray()).map((c) => c.entityId)).size;
      const progress = await db.lessonProgress.orderBy("lessonId").toArray();
      const recent = progress.filter((p) => p.lessonId.startsWith("hp3-")).sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt))[0];
      if (on) { setCounts({ saved: saved.length, hard: saved.filter((s) => s.notes === "khó").length, learned }); }
      if (recent) { const idx = await loadCurriculumV3Index().catch(() => null); const sum = idx?.lessons.find((l) => l.id === recent.lessonId); if (on) setLesson({ id: recent.lessonId, title: sum ? `HSK ${sum.level} · ${sum.titleVi}` : recent.lessonId }); }
    })().catch(() => undefined);
    void loadWordSets().then((s) => { if (on) setSets(s); }).catch(() => undefined);
    return () => { on = false; };
  }, []);
  return <div className="hp-learn">
    <h1>Luyện đọc</h1>
    <p className="hp-learn-sub">Nghe từng câu, dừng lại để đọc nhại, ghi giọng mình rồi nghe lại. Chọn một bộ câu.</p>
    <ul className="hp-list hp-card" aria-label="Bộ câu">
      {last && <li><Link to={"/practice?set=" + encodeURIComponent(last.id)}><span>Tiếp tục: {last.title}</span><ChevronRight size={18} aria-hidden="true" /></Link></li>}
      {lesson && <li><Link to={"/practice?set=lesson:" + lesson.id}><span>{lesson.title} <small>(hội thoại, bài đọc, câu của từ mới)</small></span><ChevronRight size={18} aria-hidden="true" /></Link></li>}
      <li><Link to="/practice?set=learned"><span>Câu của từ đã học {counts ? <small>({counts.learned} từ trong lịch ôn)</small> : null}</span><ChevronRight size={18} aria-hidden="true" /></Link></li>
      <li><Link to="/practice?set=saved"><span>Câu đã lưu {counts ? <small>({counts.saved})</small> : null}</span><ChevronRight size={18} aria-hidden="true" /></Link></li>
      {counts && counts.hard > 0 && <li><Link to="/practice?set=saved:khó"><span>Câu khó <small>({counts.hard})</small></span><ChevronRight size={18} aria-hidden="true" /></Link></li>}
    </ul>
    {sets.length > 0 && <section className="hp-card">
      <h2>Nhóm từ đáng chú ý</h2>
      <ul className="hp-list">{sets.map((s) => <li key={s.id}><Link to={"/words/" + s.id}><span>{s.titleVi}<br /><small>{s.introVi}</small></span><ChevronRight size={18} aria-hidden="true" /></Link></li>)}</ul>
    </section>}
    <p className="hp-muted">Trên mỗi trang từ và mỗi bài học đều có nút “Nghe và đọc theo” để mở bộ câu của từ hoặc bài đó.</p>
  </div>;
}

export default function PracticePage() {
  const [params] = useSearchParams();
  const setId = params.get("set");
  const [state, setState] = useState<{ id: string; set: PracticeSet | null; error?: string } | null>(null);
  useEffect(() => {
    if (!setId) return;
    let on = true;
    setState(null);
    void resolvePracticeSet(setId).then((set) => {
      if (!on) return;
      setState({ id: setId, set });
      if (set && set.sentences.length && !setId.startsWith("saved")) try { localStorage.setItem(LAST, JSON.stringify({ id: setId, title: set.title })); } catch { /* not needed */ }
    }).catch(() => { if (on) setState({ id: setId, set: null, error: "Không tải được bộ câu. Nếu đang ngoại tuyến, hãy mở lại khi có mạng; các trang đã mở trước đó vẫn dùng được." }); });
    return () => { on = false; };
  }, [setId]);
  if (!setId) return <Hub />;
  if (!state || state.id !== setId) return <div className="hp-learn"><p className="hp-note" aria-busy="true">Đang chuẩn bị bộ câu…</p></div>;
  const { set } = state;
  if (!set) return <div className="hp-learn"><h1>Luyện đọc</h1><p className="hp-note" role="alert">{state.error ?? "Không tìm thấy bộ câu này."}</p><Link className="hp-link" to="/practice">Chọn bộ câu khác</Link></div>;
  return <div className="hp-learn">
    <p className="hp-row" style={{ margin: 0 }}>
      <Link className="hp-link" to="/practice">Luyện đọc</Link>
      {set.backTo && <><span className="hp-muted">·</span><Link className="hp-link" to={set.backTo.href}>{set.backTo.label}</Link></>}
    </p>
    <h1 lang={/\p{Script=Han}/u.test(set.title) ? undefined : "vi"}>{set.title}</h1>
    {set.subtitle && <p className="hp-learn-sub">{set.subtitle}</p>}
    {set.sentences.length === 0
      ? <p className="hp-note">{set.id.startsWith("saved") ? "Chưa có câu nào. Bấm ngôi sao cạnh một câu để lưu vào đây." : set.id === "learned" ? "Chưa có từ nào trong lịch ôn. Học xong một nhóm từ trong bài, bấm “Xong nhóm này” để thêm." : "Bộ này chưa có câu."}</p>
      : <ReadAloud key={set.id} setId={set.id} title={set.title} sentences={set.sentences} level={set.level} term={(s) => set.terms[s.id]} from={set.title} />}
  </div>;
}
