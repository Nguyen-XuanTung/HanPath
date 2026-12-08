import { episodeById } from "@domain/cinema/catalog";
import { studioChapters } from "@domain/cinema/studio";

export function cinemaNoteLink(tag: string) {
  const m = /^\/cinema\?episode=([a-z0-9-]+)&t=(\d+(?:\.\d+)?)$/.exec(tag);
  if (!m || m[0] !== tag) return null;
  const episode = episodeById(m[1] ?? null);
  const seconds = Number(m[2]);
  return episode && Number.isFinite(seconds) && seconds <= 172800
    ? { href: "/cinema?episode=" + episode.id + "&t=" + seconds, title: episode.titleVi, seconds } : null;
}

export function watchingHref(id: string) {
  if (episodeById(id) || studioChapters.some(item => item.id === id)) return "/cinema?episode=" + id;
  return /^vid-\d+$/.test(id) ? "/watch/" + encodeURIComponent(id) : null;
}

export function catalogueReadingHref(kind: string, id: string) {
  if ((kind === "story" || kind === "serial") && /^(?:story-\d+|(?:pilot-)?ser-\d+-ch\d+)$/.test(id)) return "/stories/" + encodeURIComponent(id);
  if (kind === "what_if" && /^whatif-\d+$/.test(id)) return "/what-if?id=" + encodeURIComponent(id);
  if (kind === "world" && /^world-\d+$/.test(id)) return "/world?id=" + encodeURIComponent(id);
  if (kind === "culture" && /^cdisc-\d+$/.test(id)) return "/world?collection=culture&id=" + encodeURIComponent(id);
  return null;
}
