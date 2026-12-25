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
  const [retry, setRetry] = useState(0);
  const notes = useWordNotes();
  useEffect(() => {
    let on = true;
    setV(undefined);
    void loadVocabById(vocabId).then((x) => { if (on) setV(x); }).catch(() => { if (on) setV(null); });
    return () => { on = false; };
  }, [vocabId, retry]);
  // The loaders answer "not found" when a file cannot be fetched, so offline the page says so and tries again by
  // itself when the connection comes back.
  const offline = v === null && !navigator.onLine;
  useEffect(() => {
    if (v !== null) return;
    const again = () => setRetry((n) => n + 1);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [v]);
  return <div className="hp-learn">
    {v === undefined && <p className="hp-note" aria-busy="true">Đang tải từ…</p>}
    {v === null && <><h1>{offline ? "Chưa mở được từ này" : "Không tìm thấy từ"}</h1>
      <p className="hp-note" role="alert">{offline
        ? "Đang ngoại tuyến và từ này chưa được lưu trên máy. Trang sẽ tự tải lại khi có mạng; muốn học không cần mạng, hãy tải gói của cấp này ở mục Cá nhân."
        : `Mã từ “${vocabId}” không có trong dữ liệu, hoặc mạng vừa bị gián đoạn.`}</p>
      <p className="hp-row"><button type="button" className="hp-btn" onClick={() => setRetry((n) => n + 1)}>Thử lại</button><Link className="hp-link" to="/dictionary">Mở từ điển</Link></p></>}
    {v && <WordStudy v={v} note={notes[v.id]} />}
  </div>;
}
