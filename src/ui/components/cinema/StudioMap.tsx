import type { StudioChapter } from "@domain/cinema/studio";

export function StudioMap({ chapter }: { chapter: StudioChapter }) {
  const place = { dorm: 44, station: 155, museum: 271 }[chapter.stop];
  return <figure className="space-y-2">
    <svg viewBox="0 0 322 122" role="img" aria-label={chapter.sceneVi} className="w-full rounded bg-[#f4f2e9]">
      <path d="M44 85 L44 61 L155 61 L155 85 L271 85" stroke="#608d87" strokeWidth="4" strokeDasharray="6 5" fill="none" />
      <g fill="#efe5c8" stroke="#5a6054" strokeWidth="2">
        <path d="M23 49 V23 H66 V49 Z M32 29 H39 V35 H32 Z M49 29 H56 V35 H49 Z" />
        <path d="M134 49 V32 H175 V49 M128 32 L138 21 H174 L182 32 Z M141 49 H170" />
        <path d="M244 48 H297 M246 23 L271 10 L295 23 Z M251 25 V45 M264 25 V45 M278 25 V45 M291 25 V45" />
      </g>
      <circle cx="155" cy="85" r="5" fill="#27668a" />
      <circle cx={place} cy="85" r="10" fill="none" stroke="#8a4429" strokeWidth="3" />
      <g fill="#273a37" fontSize="15" textAnchor="middle"><text x="44" y="110">宿舍</text><text x="155" y="110">车站</text><text x="271" y="110">博物馆</text></g>
    </svg>
    <figcaption>{chapter.sceneVi}</figcaption>
  </figure>;
}
