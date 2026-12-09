import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { cinemaSeries, episodeById } from "@domain/cinema/catalog";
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
  const [previous] = useState(lastSelection);
  const [local, setLocal] = useState<File | null>(null);
  const [error, setError] = useState("");
  const requested = params.get("episode") ?? previous;
  const isLocal = requested === "local";
  const episode = episodeById(requested);
  const chapter = studioChapters.find(item => item.id === requested);
  const source: CinemaSource | null = isLocal && local ? { kind: "local", file: local, localId: localIdentity(local) }
    : episode ? { kind: "publisher", episode } : chapter ? { kind: "studio", chapter } : null;
  const [initialFocus] = useState(() => params.has("episode"));
  const startRaw = params.get("t");
  const startNumber = startRaw !== null && /^\d+(?:\.\d+)?$/.test(startRaw) ? Number(startRaw) : undefined;
  const start = startNumber !== undefined && startNumber <= 172800 ? startNumber : undefined;
  function select(id: string) {
    if (id !== "local") { try { localStorage.setItem(lastEpisodeKey, id); } catch { /* Selection remains available in URL. */ } }
    setError(""); setParams({ episode: id });
  }
  const sequence = episode ? cinemaSeries.find(s => s.episodes.some(e => e.id === episode.id))?.episodes : chapter ? studioSeasons.find(s => s.chapters.some(c => c.id === chapter.id))?.chapters : undefined;
  const index = sequence?.findIndex(x => x.id === requested) ?? -1;
  return <main className="mx-auto max-w-6xl space-y-7 px-1 pb-8">
    <header className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
      <p className="text-sm text-[var(--text-secondary)]">Khám phá / Xem và nghe</p>
      <h1 className="text-3xl font-semibold">HanPath Cinema</h1>
      <p>Chọn một tập để nghe tiếng Trung. Nếu có video và phụ đề riêng, bạn có thể mở chúng ngay trên thiết bị.</p>
    </header>
    {source && <><CinemaSession key={sourceKey(source) + ":" + (start ?? "")} source={source} start={start} />
      {sequence && sequence.length > 1 && <nav aria-label="Chuyển tập" className="flex gap-5 border-y border-[var(--border-subtle)] py-2">
        {index > 0 && <button type="button" className="min-h-11 underline" onClick={() => select(sequence[index - 1]!.id)}>Phần trước</button>}
        {index + 1 < sequence.length && <button type="button" className="min-h-11 underline" onClick={() => select(sequence[index + 1]!.id)}>Phần tiếp</button>}
      </nav>}</>}
    {!source && requested && !isLocal && initialFocus && <p role="status">Không tìm thấy tập trong liên kết này. Bạn có thể chọn một tập bên dưới.</p>}
    <section aria-labelledby="series-title" className="space-y-5">
      <h2 id="series-title" className="text-xl font-semibold">Phim tiếng Trung từ nhà phát hành</h2>
      <p className="text-sm text-[var(--text-secondary)]">Khả năng phát tùy khu vực và quyền nhúng của từng tập. Đây là các liên kết nguồn, không phải bản phim lưu trong ứng dụng.</p>
      {cinemaSeries.map(s => <section key={s.id} className="border-l-2 border-[var(--border-strong)] pl-4">
        <h3 className="font-semibold"><span lang="zh-CN">{s.titleZh}</span> · {s.titleVi}</h3>
        <p className="text-sm">{s.seasonVi}. {s.topics}. {s.difficulty}</p>
        <ul>{s.episodes.map(e => <li key={e.id}><button className="min-h-11 text-left underline" type="button" aria-current={requested === e.id ? "true" : undefined} onClick={() => select(e.id)}><span lang="zh-CN">{e.titleZh}</span> · {e.titleVi}</button></li>)}</ul>
        <a className="text-sm underline" href={s.publisherUrl} target="_blank" rel="noopener noreferrer">Nguồn: {s.publisher}</a>
      </section>)}
    </section>
    <section className="space-y-2" aria-labelledby="studio-title">
      <h2 id="studio-title" className="text-xl font-semibold">Chuyện của Mai và Tiểu Lâm</h2>
      <p>Hội thoại minh họa nguyên bản của HanPath. Đây là truyện học tiếng, không phải phim hoạt hình. Có thể nghe từng câu khi thiết bị có giọng đọc tiếng Trung phổ thông.</p>
      {studioSeasons.map((s, season) => <div key={s.title}><h3 className="font-semibold">Mùa {season + 1}: {s.title}</h3><ol>{s.chapters.map((c, i) => <li key={c.id}><button type="button" className="min-h-11 text-left underline" onClick={() => select(c.id)} aria-current={requested === c.id ? "true" : undefined}>{i + 1}. <span lang="zh-CN">{c.titleZh}</span> · {c.titleVi}</button></li>)}</ol></div>)}
    </section>
    <section className="space-y-2" aria-labelledby="own-video">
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
  </main>;
}
export default CinemaPage;
