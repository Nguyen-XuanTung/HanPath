import { useEffect, useMemo, useRef, useState } from "react";
import { readStudioCue, saveStudioPlace } from "@domain/cinema/studioResume";
import { studioSpeaker } from "@domain/cinema/studio";
import type { HskLevel } from "@domain/schemas";
import { activeCue, timeLabel, type CinemaCue } from "@domain/cinema/transcript";
import { InteractiveReader } from "@ui/components/reader/InteractiveReader";

interface Props {
  studioReview?: "original-studio";
  episodeId?: string;
  cues: CinemaCue[]; sourceId: string; sourceTitle: string; level: HskLevel; position: number;
  onReplay: (time: number) => void; onSeek: (time: number) => void; canSeek: boolean; onLookup: (opened: boolean) => void;
  onLoop: (cue: CinemaCue | null) => void; loopId?: string;
}
export function TranscriptPanel({ cues, sourceId, sourceTitle, episodeId, studioReview, level, position, onSeek, onReplay, canSeek, onLookup, onLoop, loopId }: Props) {
  const active = useMemo(() => activeCue(cues, position), [cues, position]);
  const anchorKey = "hanpath:studio:cue:" + sourceId;
  const [chosen, setChosen] = useState("");
  const acted = useRef(false);
  const chapter = studioReview && sourceId.startsWith("cinema:") ? sourceId.slice(7) : undefined;
  useEffect(() => {
    if (!chapter) return;
    let active=true;
    const restore=(cue?:string)=>{
      if(!active || acted.current) return;
      let old:string|null=null;
      try { old=localStorage.getItem(anchorKey); } catch { /* optional legacy pointer */ }
      const id=cue??old;
      if(!id || !cues.some(c=>c.id===id)) return;
      setChosen(id);
      if(!cue) void saveStudioPlace(chapter,id).catch(()=>{});
    };
    void readStudioCue(chapter).then(restore).catch(()=>restore());
    return ()=>{active=false;};
  },[chapter,anchorKey,cues]);
  const [mode, setMode] = useState<"learn" | "listen" | "translate">("learn");
  const [reveal, setReveal] = useState(false);
  const [pinyin, setPinyin] = useState(true);
  const [chinese, setChinese] = useState(true);
  const [translation, setTranslation] = useState(true);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [follow, setFollow] = useState(true);
  const selected = (follow ? active : undefined) ?? cues.find(c => c.id === chosen) ?? cues[0];
  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return needle ? cues.filter(c => (c.zh + " " + (c.vi ?? "") + " " + (c.pinyin ?? "")).toLocaleLowerCase().includes(needle)) : cues;
  }, [cues, query]);
  useEffect(() => { setPage(0); }, [query]);
  useEffect(() => { setReveal(false); }, [mode, selected?.id]);
  useEffect(() => {
    if (follow && active && !query) setPage(Math.max(0, Math.floor(cues.indexOf(active) / 20)));
  }, [follow, active, cues, query]);
  if (!selected) return null;
  const gap = Boolean(canSeek && follow && !active && cues.some(cue => cue.start !== null));
  const showChinese = (mode !== "listen" && chinese) || reveal;
  const showTranslation = (mode === "learn" && translation) || reveal;
  const pageCount = Math.max(1, Math.ceil(matches.length / 20));
  const usablePage = Math.min(page, pageCount - 1);
  return <section aria-label="Lời thoại" className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <label>Chế độ <select value={mode} onChange={e => setMode(e.target.value as typeof mode)} className="min-h-11 bg-[var(--bg-surface)]">
        <option value="learn">Học theo câu</option><option value="listen">Luyện nghe, ẩn chữ</option><option value="translate">Tự dịch</option>
      </select></label>
      <label><input type="checkbox" checked={pinyin} onChange={e => setPinyin(e.target.checked)} /> Pinyin</label>
      {mode !== "listen" && <label><input type="checkbox" checked={chinese} onChange={e => setChinese(e.target.checked)} /> Tiếng Trung</label>}
      {mode === "learn" && <label><input type="checkbox" checked={translation} onChange={e => setTranslation(e.target.checked)} /> Bản dịch</label>}
      {canSeek && <label><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)} /> Theo lời đang phát</label>}
    </div>
    {mode !== "learn" && <button type="button" className="min-h-11 underline" onClick={() => setReveal(!reveal)}>{reveal ? "Ẩn gợi ý" : mode === "listen" ? "Hiện câu đang nghe" : "Đối chiếu bản dịch"}</button>}
    {gap && <p>Không có lời thoại ở thời điểm này.</p>}
    {!gap && (selected.provenance || selected.license) && <p className="text-sm">Thông tin do người nhập cung cấp, chưa xác minh: {[selected.provenance, selected.license].filter(Boolean).join(" · ")}</p>}
    {!gap && studioReview && <p className="hp-folio">{studioSpeaker(sourceId, selected.id)} · Câu {cues.indexOf(selected) + 1} / {cues.length}</p>}
    {!gap && showChinese && <InteractiveReader studioReview={studioReview} sourceId={sourceId + ":" + selected.id} sourceTitle={sourceTitle + (selected.start !== null ? " · " + timeLabel(selected.start) : "")}
      cinemaPosition={episodeId && selected.start !== null ? {episodeId,seconds:selected.start} : undefined}
      level={level} passages={[{ id: selected.id, zh: selected.zh, pinyin: selected.pinyin, vi: showTranslation ? selected.vi : undefined }]}
      showPinyin={pinyin} showVi={showTranslation} onLookupChange={onLookup} />}
    {!gap && !showChinese && showTranslation && selected.vi && <p lang="vi">{selected.vi}</p>}
    {!gap && !showChinese && pinyin && mode !== "listen" && selected.pinyin && <p lang="zh-Latn">{selected.pinyin}</p>}
    {!gap && canSeek && selected.start !== null && selected.end !== null && <div className="flex gap-4">
      <button className="min-h-11 underline" type="button" onClick={() => onReplay(selected.start!)}>Nghe lại từ {timeLabel(selected.start)}</button>
      <button className="min-h-11 underline" type="button" aria-pressed={loopId === selected.id} onClick={() => onLoop(loopId === selected.id ? null : selected)}>{loopId === selected.id ? "Dừng lặp câu" : "Lặp câu này"}</button>
    </div>}
    <label className="block">Tìm lời thoại <input type="search" className="block w-full rounded border bg-[var(--bg-surface)] p-2" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <ol className="divide-y divide-[var(--border-subtle)]">{matches.slice(usablePage * 20, usablePage * 20 + 20).map((cue, i) =>
      <li key={cue.id}><button type="button" aria-current={!gap && cue.id === selected.id ? "true" : undefined}
        className="flex min-h-11 w-full items-center gap-3 py-2 text-left aria-[current=true]:font-bold" onClick={() => {
          acted.current=true; setChosen(cue.id);
          if(chapter) void saveStudioPlace(chapter,cue.id).catch(()=>{ /* local pointer still available */ });
          if (studioReview) { try { localStorage.setItem(anchorKey, cue.id); } catch { /* Still readable for this session. */ } }
          setFollow(false); onLoop(null); if (canSeek && cue.start !== null) onSeek(cue.start);
        }}>
        <span className="text-xs text-[var(--text-secondary)]">{cue.start !== null ? timeLabel(cue.start) : usablePage * 20 + i + 1}</span>
        <span lang="zh-CN">{(!chinese || mode === "listen") && !(reveal && selected.id === cue.id) ? "Lời thoại ẩn" : cue.zh}</span>
      </button></li>)}</ol>
    {matches.length === 0 && <p>Không tìm thấy câu phù hợp.</p>}
    {pageCount > 1 && <div className="flex items-center gap-4"><button type="button" disabled={usablePage === 0} onClick={() => { setFollow(false); setPage(usablePage - 1); }}>Trang trước</button><span>{usablePage + 1} / {pageCount}</span><button type="button" disabled={usablePage + 1 >= pageCount} onClick={() => { setFollow(false); setPage(usablePage + 1); }}>Trang sau</button></div>}
  </section>;
}
