import "./cinema-editorial.css";
import { readStudioShelf, saveStudioPlace } from "@domain/cinema/studioResume";
import { StudioMap } from "@ui/components/cinema/StudioMap";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { cinemaSeries, episodeById, episodeHref } from "@domain/cinema/catalog";
import { studioChapters, studioSeasons } from "@domain/cinema/studio";
import { CinemaSession, sourceKey, type CinemaSource } from "@ui/components/cinema/CinemaSession";

const lastEpisodeKey = "hanpath:cinema:last-selection";
function lastSelection() {
  try { return localStorage.getItem(lastEpisodeKey); } catch { return null; }
}
function localIdentity(file: File) {
  // A small device-local fingerprint is enough for seeking; do not send or persist filenames.
  let h = 2166136261;
  for (const char of [file.name, file.size, file.lastModified].join(":")) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return "local-" + (h >>> 0).toString(36) + "-" + file.size;
}
export function CinemaPage() {
  const [params, setParams] = useSearchParams();
  const [previous, setPrevious] = useState<string | null>(null);
  useEffect(() => {
    let active=true;
    void readStudioShelf().then(id=>{ if(active) setPrevious(id ?? lastSelection()); })
      .catch(()=>{ if(active) setPrevious(lastSelection()); });
    return ()=>{ active=false; };
  }, []);
  const [local, setLocal] = useState<File | null>(null);
  const [error, setError] = useState("");
  const requested = params.get("episode") ?? previous;
  const isLocal = requested === "local";
  const episode = episodeById(requested);
  const chapter = studioChapters.find(item => item.id === requested);
  const source: CinemaSource | null = isLocal && local ? { kind: "local", file: local, localId: localIdentity(local) }
    : episode ? { kind: "publisher", episode } : chapter ? { kind: "studio", chapter } : null;
  useEffect(() => {
    if (!chapter) return;
    void saveStudioPlace(chapter.id).catch(() => { /* local pointer remains available */ });
    try { localStorage.setItem(lastEpisodeKey, chapter.id); } catch { /* The URL remains a bookmark. */ }
  }, [chapter]);
  const [initialFocus] = useState(() => params.has("episode"));
  const startRaw = params.get("t");
  const startNumber = startRaw !== null && /^\d+(?:\.\d+)?$/.test(startRaw) ? Number(startRaw) : undefined;
  const start = startNumber !== undefined && startNumber <= 172800 ? startNumber : undefined;
  function select(id: string) {
    if (id !== "local") { try { localStorage.setItem(lastEpisodeKey, id); } catch { /* Selection remains available in URL. */ } }
    setError(""); setParams({ episode: id });
  }
  const sequence = episode ? cinemaSeries.find(s => s.episodes.some(e => e.id === episode.id))?.episodes : chapter ? studioChapters : undefined;
  const index = sequence?.findIndex(x => x.id === requested) ?? -1;
  return <section aria-label="HanPath Cinema" className="hp-cinema mx-auto max-w-6xl space-y-7 px-1 pb-8">
    <header className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
      <p className="text-sm text-[var(--text-secondary)]">Khám phá / Xem và nghe</p>
      <h1 className="text-3xl font-semibold">HanPath Cinema</h1>
      <p>Chọn một tập để nghe tiếng Trung. Nếu có video và phụ đề riêng, bạn có thể mở chúng ngay trên thiết bị.</p>
    <nav aria-label="Các phần của Cinema" className="hp-cinema-nav"><a href="#studio">Đọc truyện Studio</a><a href="#phim">Nguồn phim</a><a href="#video-rieng">Mở video riêng</a></nav></header>
    {source?.kind === "publisher" && !source.episode.verifiedEmbed && <aside className="hp-film-note"><h2>{source.episode.titleVi}</h2><p>Tập này chưa được xác minh để phát trong HanPath. Phụ đề do nhà phát hành quản lý.</p><a href={episodeHref(source.episode)} target="_blank" rel="noopener noreferrer">Mở tại nhà phát hành</a></aside>}
    {source && (source.kind !== "publisher" || source.episode.verifiedEmbed) && <><CinemaSession key={sourceKey(source) + ":" + (start ?? "")} source={source} start={start} />
      {sequence && sequence.length > 1 && <nav aria-label="Chuyển tập" className="flex gap-5 border-y border-[var(--border-subtle)] py-2">
        {index > 0 && <button type="button" className="min-h-11 underline" onClick={() => select(sequence[index - 1]!.id)}>Phần trước</button>}
        {index + 1 < sequence.length && <button type="button" className="min-h-11 underline" onClick={() => select(sequence[index + 1]!.id)}>Phần tiếp</button>}
      </nav>}</>}
    {!source && requested && !isLocal && initialFocus && <p role="status">Không tìm thấy tập trong liên kết này. Bạn có thể chọn một tập bên dưới.</p>}
    <section id="studio" className="hp-studio-index space-y-2" aria-labelledby="studio-title"><p className="hp-folio">HanPath Studio · Truyện minh họa</p>
      <h2 id="studio-title" className="text-xl font-semibold">Tấm bưu thiếp của bà</h2><p>Một tấm ảnh rách góc. Ba ô cửa sổ. Mai và Tiểu Lâm lần theo dấu một hiệu sách mà bà vẫn nhớ.</p>
      <p>Hội thoại minh họa nguyên bản của HanPath. Đây không phải phim hoạt hình. Có thể nghe từng câu khi thiết bị có giọng đọc tiếng Trung phổ thông.</p>
      {!source && <div className="hp-studio-opener"><StudioMap chapter={studioChapters[0]!} /><div><p className="hp-folio">Mùa 1 · Chương mở đầu</p><h3>Một góc ảnh bị rách</h3><p>Nếu chỉ còn ba ô cửa trong ảnh, liệu có tìm lại được nơi bà từng sống?</p><button type="button" className="min-h-11 underline" onClick={() => select(studioChapters[0]!.id)}>Bắt đầu đọc</button></div></div>}
      {studioSeasons.map((s, season) => <div key={s.title}><h3 className="font-semibold">Mùa {season + 1}: {s.title}</h3><ol>{s.chapters.map((c, i) => <li key={c.id}><button type="button" className="min-h-11 text-left underline" onClick={() => select(c.id)} aria-current={requested === c.id ? "true" : undefined}>{i + 1}. <span lang="zh-CN">{c.titleZh}</span> · {c.titleVi}</button></li>)}</ol></div>)}
    </section>
    <section id="phim" aria-labelledby="series-title" className="space-y-5">
      <h2 id="series-title" className="text-xl font-semibold">Phim tiếng Trung từ nhà phát hành</h2>
      <p className="text-sm text-[var(--text-secondary)]">Các nguồn dưới đây mở tại trang của nhà phát hành. Không có bản sao phim hay phụ đề của hãng trong HanPath.</p>
      {cinemaSeries.map(s => <section key={s.id} className="border-l-2 border-[var(--border-strong)] pl-4">
        <h3 className="font-semibold"><span lang="zh-CN">{s.titleZh}</span> · {s.titleVi}</h3>
        <p className="text-sm">{s.seasonVi}. {s.topics}. {s.difficulty}</p>
        <ul>{s.episodes.map(e => <li key={e.id}>{e.verifiedEmbed ? <button type="button" className="min-h-11 underline" onClick={() => select(e.id)}>{e.titleVi} · Xem trong HanPath</button> : <a className="inline-flex min-h-11 items-center gap-1 underline" href={episodeHref(e)} target="_blank" rel="noopener noreferrer"><span lang="zh-CN">{e.titleZh}</span> · {e.titleVi}</a>}</li>)}</ul>
        <a className="text-sm underline" href={s.publisherUrl} target="_blank" rel="noopener noreferrer">Nguồn: {s.publisher}</a>
      </section>)}
    </section>
    <section id="video-rieng" className="space-y-2" aria-labelledby="own-video">
      <h2 id="own-video" className="text-xl font-semibold">Video của bạn</h2>
      <p>Chọn video bạn có quyền sử dụng, rồi chọn phụ đề. Video lẫn phụ đề không được gửi lên máy chủ.</p>
      <label className="block">Tệp video trên thiết bị<input type="file" accept="video/*,.mp4,.webm,.mov,.m4v" className="mt-2 block w-full" onChange={e => {
        const f = e.currentTarget.files?.[0]; if (!f) return;
        e.currentTarget.value = "";
        if (!(f.type.startsWith("video/") || /\.(?:mp4|webm|mov|m4v|ogv)$/i.test(f.name))) { setError("Hãy chọn tệp video."); return; }
        setLocal(f); select("local");
      }} /></label>
      {isLocal && !local && <p role="status">Chọn lại tệp trên thiết bị để tiếp tục xem.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  </section>;
}
export default CinemaPage;
