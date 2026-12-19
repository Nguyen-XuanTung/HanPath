import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { VocabEntry } from "@domain/schemas";
import { loadWordNotes, type WordNote } from "@infra/data/learnData";
import { loadVocabById } from "@infra/data/vocabLoader";
import { WordStudy } from "@ui/components/learn/WordStudy";
import "@ui/components/learn/learn.css";

export function useWordNotes() {
  const [notes, setNotes] = useState<Record<string, WordNote>>({});
  useEffect(() => { let on = true; void loadWordNotes().then((n) => { if (on) setNotes(n); }).catch(() => undefined); return () => { on = false; }; }, []);
  return notes;
}

export default function WordPage() {
  const { vocabId = "" } = useParams();
  const [v, setV] = useState<VocabEntry | null | undefined>(undefined);
  const notes = useWordNotes();
  useEffect(() => {
    let on = true;
    setV(undefined);
    void loadVocabById(vocabId).then((x) => { if (on) setV(x); }).catch(() => { if (on) setV(null); });
    return () => { on = false; };
  }, [vocabId]);
  return <div className="hp-learn">
    {v === undefined && <p className="hp-note" aria-busy="true">Đang tải từ…</p>}
    {v === null && <><h1>Không tìm thấy từ</h1><p className="hp-note" role="alert">Mã từ “{vocabId}” không có trong dữ liệu, hoặc chưa tải được khi ngoại tuyến.</p><Link className="hp-link" to="/dictionary">Mở từ điển</Link></>}
    {v && <WordStudy v={v} note={notes[v.id]} />}
  </div>;
}
