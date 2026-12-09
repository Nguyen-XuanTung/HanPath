import type { StudioChapter } from "@domain/cinema/studio";

export function StudioMap({ chapter }: { chapter: StudioChapter }) {
  if (chapter.stop === "photo") return <figure className="space-y-2"><svg viewBox="0 0 320 122" role="img" aria-label="Ảnh cũ chụp cây cầu, bên dưới chú thích tên cầu bằng chữ Hán" className="w-full rounded bg-[#eee7d9]">
    <g transform="rotate(-3 160 60)"><rect x="55" y="8" width="210" height="104" fill="#fffaf0" stroke="#795f46"/>
    <rect x="64" y="16" width="192" height="65" fill="#d8cbae"/><path d="M64 69 Q113 58 153 71 T256 65 V81 H64Z" fill="#938976"/>
    <path d="M75 67 Q135 -1 196 67 V74 H177 Q136 37 96 74 H75Z" fill="#a19074" stroke="#544d41" strokeWidth="2"/>
    <text x="160" y="101" textAnchor="middle" fill="#453d32">月亮桥</text></g></svg><figcaption>{chapter.sceneVi}</figcaption></figure>;
  if (chapter.stop === "crossing") return <figure className="space-y-2"><svg viewBox="0 0 320 122" role="img" aria-label="Sơ đồ: qua đường ở bến xe rồi đi dọc tường công viên đến cầu" className="w-full rounded bg-[#f4f2e9]">
    <rect x="80" y="12" width="159" height="46" fill="#d6e4cb" stroke="#49674c" strokeWidth="2"/>
    <path d="M0 74 H320 M57 0 V122" fill="none" stroke="#c8bda9" strokeWidth="15"/>
    <path d="M25 99 H68 V65 H261" fill="none" stroke="#176d65" strokeDasharray="5 3" strokeWidth="3"/>
    <path d="M256 60 L266 65 L256 70" fill="none" stroke="#176d65" strokeWidth="3"/>
    <g fill="#263e32" textAnchor="middle"><text x="157" y="40">公园</text><text x="26" y="118">车站</text><text x="289" y="66">桥</text></g></svg><figcaption>{chapter.sceneVi}</figcaption></figure>;
  if (chapter.stop === "bridge") return <figure className="space-y-2"><svg viewBox="0 0 320 122" role="img" aria-label="Cầu đá bắc qua sông, bên phải là bưu điện" className="w-full rounded bg-[#f4f2e9]">
    <path d="M0 96 Q60 80 120 98 T240 98 T340 90 V122 H0Z" fill="#78a7ac"/>
    <path d="M25 81 Q91 17 162 81 L162 92 H140 Q92 43 47 92 H25Z" fill="#b99e78" stroke="#624f38" strokeWidth="3"/>
    <path d="M206 85 V40 H283 V85Z M200 40 L246 17 L290 40Z" fill="#e4d8bb" stroke="#68563e" strokeWidth="3"/>
    <text x="245" y="67" textAnchor="middle" fill="#293c35">邮局</text></svg><figcaption>{chapter.sceneVi}</figcaption></figure>;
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
