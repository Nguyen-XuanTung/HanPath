import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { VocabEntry } from "@domain/schemas";
import { loadWordSets, type WordSet } from "@infra/data/learnData";
import { loadVocabById } from "@infra/data/vocabLoader";
import { WordStudy } from "@ui/components/learn/WordStudy";
import { useWordNotes } from "./WordPage";
import "@ui/components/learn/learn.css";

/** A small set of words that teach something together: polysemy, confusable words, honest whole-word cases. */
export default function WordSetPage() {
  const { setId = "" } = useParams();
  const notes = useWordNotes();
  const [set, setSet] = useState<WordSet | null | undefined>(undefined);
  const [words, setWords] = useState<Record<string, VocabEntry>>({});
  const [open, setOpen] = useState<string>("");
  useEffect(() => {
    let on = true;
    void loadWordSets().then(async (all) => {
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
