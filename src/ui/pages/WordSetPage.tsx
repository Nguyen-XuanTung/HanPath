import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { VocabEntry } from "@domain/schemas";
import { loadWordSets, type WordSet } from "@infra/data/learnData";
import { loadTextbookCourse } from "@infra/data/curriculumV3";
import { loadVocabById } from "@infra/data/vocabLoader";
import { WordStudy } from "@ui/components/learn/WordStudy";
import { useWordNotes } from "./WordPage";
import "@ui/components/learn/learn.css";

/** HSK 3 syllabus words that 新HSK教程3 does not teach, so a learner following the book can still meet them. */
async function notInBookSet(): Promise<WordSet> {
  const ids = (await loadTextbookCourse()).coverage.syllabusLevel3NotInBook;
  const groups: WordSet["groups"] = [];
  for (let i = 0; i < ids.length; i += 12) groups.push({ titleVi: `Nhóm ${groups.length + 1}`, vocabIds: ids.slice(i, i + 12) });
  return { id: "hsk3-not-in-book", titleVi: "Từ HSK 3 sách không dạy", groups,
    introVi: `Đề cương HSK 3 có ${ids.length} từ không nằm trong danh sách từ mới của 新HSK教程3. Đề thi vẫn có thể dùng chúng; học dần khi đã xong vài bài. Trong lộ trình HanPath 3.0 trước đây, các từ này đều có bài.` };
}

/** A small set of words that teach something together: polysemy, confusable words, honest whole-word cases. */
export default function WordSetPage() {
  const { setId = "" } = useParams();
  const notes = useWordNotes();
  const [set, setSet] = useState<WordSet | null | undefined>(undefined);
  const [words, setWords] = useState<Record<string, VocabEntry>>({});
  const [open, setOpen] = useState<string>("");
  useEffect(() => {
    let on = true;
    void (setId === "hsk3-not-in-book" ? notInBookSet().then((s) => [s]) : loadWordSets()).then(async (all) => {
      const s = all.find((x) => x.id === setId) ?? null;
      if (!on) return;
      setSet(s);
      if (!s) return;
      const ids = s.groups.flatMap((g) => g.vocabIds);
      const found = await Promise.all(ids.map((id) => loadVocabById(id)));
      if (on) setWords(Object.fromEntries(found.filter((v): v is VocabEntry => !!v).map((v) => [v.id, v])));
    }).catch(() => { if (on) setSet(null); });
    return () => { on = false; };
  }, [setId]);
  if (set === undefined) return <div className="hp-learn"><p className="hp-note" aria-busy="true">Đang tải…</p></div>;
  if (!set) return <div className="hp-learn"><h1>Không tìm thấy nhóm từ</h1><Link className="hp-link" to="/practice">Về Luyện đọc</Link></div>;
  const current = open ? words[open] : undefined;
  return <div className="hp-learn">
    <h1>{set.titleVi}</h1>
    <p className="hp-learn-sub">{set.introVi}</p>
    {set.groups.map((g) => <section key={g.titleVi} className="hp-block">
      <h3>{g.titleVi}</h3>
      {g.noteVi && <p className="hp-muted">{g.noteVi}</p>}
      <div className="hp-group-list">
        {g.vocabIds.map((id) => { const v = words[id]; return <button key={id} type="button" className="hp-chip" aria-pressed={open === id} aria-expanded={open === id}
          onClick={() => setOpen(open === id ? "" : id)} disabled={!v}>{v ? <><span lang="zh-Hans">{v.simplified}</span><small className="hp-muted" style={{ fontFamily: "var(--font-ui)" }}>&nbsp;{v.viMeaning.split(/[;,]/)[0]}</small></> : "…"}</button>; })}
      </div>
      {current && g.vocabIds.includes(current.id) && <WordStudy v={current} note={notes[current.id]} showVisual={false} />}
    </section>)}
  </div>;
}
