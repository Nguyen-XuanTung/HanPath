import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_TRANSCRIPT_BYTES, parseTranscript, timeLabel, type CinemaCue, type TranscriptFormat } from "@domain/cinema/transcript";
import { readResume, writeResume } from "@domain/reader/save";
import type { CinemaEpisode } from "@domain/cinema/catalog";
import type { StudioChapter } from "@domain/cinema/studio";
import { useAppState } from "@ui/context/AppStateContext";
import { OfficialPlayer, type Playback } from "./OfficialPlayer";
import { ShadowingRecorder } from "./ShadowingRecorder";
import { StudioMap } from "./StudioMap";
import { TranscriptPanel } from "./TranscriptPanel";

export type CinemaSource = { kind: "publisher"; episode: CinemaEpisode } | { kind: "studio"; chapter: StudioChapter } | { kind: "local"; file: File; localId: string };
export function sourceKey(source: CinemaSource) {
  return source.kind === "publisher" ? source.episode.id : source.kind === "studio" ? source.chapter.id : source.localId;
}
function readTime(id: string) {
  try {
    const value = Number(localStorage.getItem("hanpath:cinema:seconds:" + id));
    return Number.isFinite(value) && value >= 0 && value <= 172800 ? value : 0;
  } catch { return 0; }
}

export function CinemaSession({ source, start }: { source: CinemaSource; start?: number }) {
  const { prefs } = useAppState();
  const id = sourceKey(source);
  const title = source.kind === "publisher" ? source.episode.titleVi : source.kind === "studio" ? source.chapter.titleVi : source.file.name;
  const [resume,setResume] = useState(() => start ?? readTime(id));
  const [position, setPosition] = useState(resume);
  const publisher = source.kind === "publisher";
  const level = prefs.currentEstimatedLevel;
  const [ready,setReady] = useState(!publisher || start !== undefined);
  useEffect(()=>{
    if(!publisher || start !== undefined) return;
    let active=true;
    const target={kind:"video" as const,id,level};
    void readResume(target).then(saved=>{
      if(!active)return;
      const seconds=saved ?? readTime(id);
      if(saved === undefined && seconds>0) void writeResume(target,seconds).catch(()=>{});
      setResume(seconds);setPosition(seconds);
    }).catch(()=>{}).finally(()=>{if(active)setReady(true);});
    return ()=>{active=false;};
  },[id,level,publisher,start]);
  const [loaded, setLoaded] = useState<CinemaCue[]>([]);
  const [error, setError] = useState("");
  const [fileLabel, setFileLabel] = useState("");
  const [canSeek, setCanSeek] = useState(false);
  const [pauseLookup, setPauseLookup] = useState(true);
  const [loop, setLoop] = useState<CinemaCue | null>(null);
  const [localUrl, setLocalUrl] = useState("");
  const [transcriptOpen, setTranscriptOpen] = useState(true);
  const [saveWarning, setSaveWarning] = useState("");
  const loopRef = useRef<CinemaCue | null>(null);
  const controls = useRef<Playback | null>(null);
  const wasPlaying = useRef(false);
  const lastWrite = useRef(-1);
  const generation = useRef(0);
  const native = useRef<HTMLVideoElement>(null);
  const file = source.kind === "local" ? source.file : null;
  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setLocalUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  useEffect(() => () => { generation.current++; }, []);
  const setControls = useCallback((next: Playback | null) => {
    controls.current = next; setCanSeek(Boolean(next));
  }, []);
  const save = useCallback((t: number, flush: boolean) => {
    if (!Number.isFinite(t) || t < 0) return;
    const currentLoop = loopRef.current;
    if (currentLoop?.end != null && currentLoop.start != null && t >= currentLoop.end && controls.current?.isPlaying()) {
      controls.current.seek(currentLoop.start); return;
    }
    setPosition(t);
    if ((!flush && Math.abs(lastWrite.current - t) < 5) || lastWrite.current === t) return;
    lastWrite.current = t;
    if(publisher) void writeResume({kind:"video",id,level},t).catch(()=>setSaveWarning("Không thể lưu vị trí xem vào bản sao lưu."));
    try { localStorage.setItem("hanpath:cinema:seconds:" + id, String(t)); }
    catch { setSaveWarning("Trình duyệt không cho lưu vị trí xem."); }
  }, [id,level,publisher]);
  const doLoop = (cue: CinemaCue | null) => {
    setLoop(cue); loopRef.current = cue;
    if (cue?.start != null && controls.current) { controls.current.seek(cue.start); controls.current.play(); }
  };
  const lookup = useCallback((opened: boolean) => {
    if (!pauseLookup || !controls.current) return;
    if (opened) { wasPlaying.current = controls.current.isPlaying(); controls.current.pause(); }
    else if (wasPlaying.current) { wasPlaying.current = false; controls.current.play(); }
  }, [pauseLookup]);
  const importFile = async (selected: File) => {
    const token = ++generation.current;
    setError("");
    try {
      if (selected.size > MAX_TRANSCRIPT_BYTES) throw new Error("Tệp phụ đề vượt quá 1 MB.");
      const extension = selected.name.split(".").pop()?.toLowerCase() as TranscriptFormat | undefined;
      if (!extension || !["srt", "vtt", "txt", "json"].includes(extension)) throw new Error("Chọn tệp SRT, VTT, TXT hoặc JSON.");
      const parsed = parseTranscript(await selected.text(), extension);
      if (token !== generation.current) return;
      doLoop(null); setLoaded(parsed); setFileLabel(selected.name); setTranscriptOpen(true);
    } catch (cause) {
      if (token === generation.current) setError(cause instanceof Error ? cause.message : "Không đọc được tệp.");
    }
  };
  const cues = source.kind === "studio" ? source.chapter.cues : loaded;
  return <article className="space-y-5" aria-label={title}>
    <header><h2 className="text-xl font-semibold">{title}</h2>{source.kind !== "studio" && resume > 0 && <p className="text-sm">Tiếp tục từ {timeLabel(resume)}.</p>}</header>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)]">
      <section className="min-w-0 space-y-3">
        {source.kind === "publisher" && ready && <OfficialPlayer episode={source.episode} resume={resume} onControls={setControls} onTime={save} />}
        {source.kind === "studio" && <StudioMap chapter={source.chapter} />}
        {source.kind === "local" && localUrl && <video ref={native} src={localUrl} controls playsInline preload="metadata" aria-label={title}
          className="aspect-video w-full bg-black" onLoadedMetadata={e => {
            const v = e.currentTarget; if (resume > 0 && Number.isFinite(v.duration) && resume < v.duration) v.currentTime = resume;
            setControls({ seek: t => { if (Number.isFinite(t) && Number.isFinite(v.duration)) v.currentTime = Math.min(v.duration, Math.max(0, t)); },
              isPlaying: () => !v.paused && !v.ended, pause: () => v.pause(), play: () => { void v.play().catch(() => setError("Hãy bấm nút phát trên video để tiếp tục.")); } });
          }} onTimeUpdate={e => { if (!e.currentTarget.paused) save(e.currentTarget.currentTime, false); }}
          onSeeked={e => save(e.currentTarget.currentTime, true)} onPause={e => save(e.currentTarget.currentTime, true)} onEnded={e => save(e.currentTarget.currentTime, true)}
          onError={() => { setControls(null); setError("Trình duyệt không phát được định dạng của tệp này."); }} />}
        {source.kind !== "studio" && <>
          <p className="text-sm text-[var(--text-secondary)]">{source.kind === "publisher" ? "Phụ đề của nhà phát hành chỉ hiển thị trong trình phát khi có. HanPath không sao chép lời thoại của tập này." : "Video phát ngay trên thiết bị. Lần tới, chọn lại cùng tệp để tiếp tục."}</p>
          <label className="block">Chọn phụ đề bạn có quyền sử dụng
            <input className="mt-1 block w-full" type="file" accept=".srt,.vtt,.txt,.json" onChange={e => {
              const f = e.currentTarget.files?.[0]; if (f) void importFile(f); e.currentTarget.value = "";
            }} />
          </label>
          <p className="text-xs">Tối đa 1 MB. SRT và VTT có mốc giờ; TXT giữ nguyên từng dòng. Tệp chỉ dùng trong phiên này.</p>
          <details className="text-sm"><summary>Mẫu JSON</summary><code>{'[{"start":1.5,"end":3,"zh":"你好","pinyin":"nǐ hǎo","vi":"Xin chào"}]'}</code><p>Thời gian tính bằng giây; có thể bỏ cả start và end nếu chưa có mốc thật.</p></details>
        </>}
        <ShadowingRecorder onStart={() => controls.current?.pause()} />
        {error && <p role="alert">{error}</p>}{saveWarning && <p role="status">{saveWarning}</p>}
      </section>
      <aside className="min-w-0 space-y-3" aria-label="Học theo lời thoại">
        {cues.length ? <>
          <button className="min-h-11 underline" type="button" aria-expanded={transcriptOpen} onClick={() => setTranscriptOpen(value => !value)}>{transcriptOpen ? "Ẩn phần học" : "Mở phần học"}</button>
          {transcriptOpen && <>{fileLabel && <p className="break-all text-sm">Phụ đề đã chọn: {fileLabel}</p>}
            {source.kind !== "studio" && <label className="block"><input type="checkbox" checked={pauseLookup} onChange={e => setPauseLookup(e.target.checked)} /> Tạm dừng khi tra từ</label>}
            <TranscriptPanel key={id + ":" + fileLabel} cues={cues} studioReview={source.kind === "studio" ? "original-studio" : undefined} episodeId={publisher ? id : undefined} sourceId={"cinema:" + id} sourceTitle={title} level={prefs.currentEstimatedLevel}
              position={position} canSeek={canSeek} onReplay={t => { controls.current?.seek(t); controls.current?.play(); }} onSeek={t => controls.current?.seek(t)} onLookup={lookup} onLoop={doLoop} loopId={loop?.id} />
          </>}
        </> : <p>Chưa có bản lời thoại dùng trong HanPath cho phần này. Bạn vẫn có thể xem video bình thường.</p>}
      </aside>
    </div>
  </article>;
}
