import { useId } from "react";
import type { StudioChapter } from "@domain/cinema/studio";

const ink="#37483e", clay="#a65e43", jade="#457266", cream="#f5e8cb";
function Windows({x=0,y=0}:{x?:number;y?:number}) {
  return <g transform={`translate(${x} ${y})`} fill="#70918c" stroke={ink} strokeWidth="2">{[0,19,38].map(n=><g key={n}><path d={`M${n} 21 V5 Q${n+6} -4 ${n+12} 5V21Z`}/><path d={`M${n+6} 2v18m-6-9h12`}/></g>)}</g>;
}
function Bridge(){return <g stroke={ink} strokeWidth="2"><path d="M3 54Q49 -6 96 54L96 66H83Q50 18 17 66H3Z" fill="#cfad84"/><path d="M9 53Q47 7 90 53" fill="none"/>{[19,35,52,68,81].map((x,i)=><path key={x} d={`M${x} ${[41,27,22,28,40][i]}l3 6`} />)}</g>}
function Photo(){return <g transform="rotate(-7)" stroke={ink} strokeWidth="2"><path d="M0 0H116L134 17V96H0Z" fill="#fff4d6"/><path d="M7 10H109L124 24V75H7Z" fill="#b4b8a3"/><g transform="translate(12 26) scale(.6)"><Bridge/></g><g transform="translate(71 29) scale(.9)"><Windows/></g><path d="M14 85h58m4 0h17" fill="none"/></g>}
function Friends(){return <g stroke={ink} strokeWidth="2" strokeLinejoin="round">
  <path d="M0 66q2-35 17-40 17 0 23 38l-5 8H3Z" fill={clay}/><ellipse cx="18" cy="19" rx="11" ry="14" fill="#deb18b"/><path d="M7 20Q2 3 17 3q14 0 14 14l-8-5-11 8-2 10-4-1Z" fill={ink}/><path d="m9 32 17 2-3 6-13-4m10 2 5 17 5-2-4-18" fill="#e9b258"/>
  <path d="M44 70q2-34 17-41 18-2 25 41Z" fill={jade}/><ellipse cx="64" cy="21" rx="11" ry="14" fill="#d7a982"/><path d="M52 20q-3-19 14-17 12 0 11 15l-9-6-13 7Z" fill={ink}/><path d="m54 36 21 28" fill="none"/><path d="M66 56h20v13H66z" fill="#c08e55"/>
</g>}
const scenes:Record<StudioChapter["stop"],{label:string;caption:string}>={
  dorm:{label:"Bản đồ mở trên bàn; tấm ảnh rách góc còn thấy vòm cầu và ba ô cửa.",caption:"01 / Tấm ảnh rách góc"},
  station:{label:"Mai và Tiểu Lâm đứng ở trạm. Biển trên xe buýt hiện số sáu.",caption:"02 / Tuyến số sáu"},
  museum:{label:"Áp phích ở bảo tàng có ba ô cửa giống bức ảnh nhỏ trên tay hai bạn.",caption:"03 / Ba ô cửa trên áp phích"},
  photo:{label:"Bức ảnh toàn cảnh cây cầu trong triển lãm. Tên 月亮桥 được ghi dưới mép ảnh.",caption:"04 / Một cái tên dưới ảnh"},
  crossing:{label:"Hai bạn đứng cạnh tường công viên; vượt khỏi bức tường có thể thấy vòm cầu.",caption:"05 / Phía sau bức tường"},
  bridge:{label:"Bưu điện cạnh cầu giữ nguyên ba ô cửa. Tấm bưu thiếp xếp cạnh ảnh cũ.",caption:"06 / Cùng một góc máy"}
};
export function StudioMap({chapter}:{chapter:StudioChapter}){
  const title=useId(), {stop}=chapter, scene=scenes[stop];
  return <figure className="hp-studio-plate"><svg viewBox="0 0 400 195" role="img" aria-labelledby={title}>
    <title id={title}>{scene.label}</title><rect width="400" height="195" fill={cream}/>
    {stop==="dorm"&&<g><path d="M0 107 400 72v123H0Z" fill="#bb8968"/><path d="m27 97 50-16 34 9 49-18 31 71-58 14-34-11-46 19Z" fill="#e8ddba" stroke={ink} strokeWidth="2"/><path d="m51 125 32-17 29 6 43-18" fill="none" stroke={jade} strokeWidth="4" strokeDasharray="5 4"/><g transform="translate(206 60)"><Photo/></g><path d="m154 158 45-19 3 5-45 20-10 1Z" fill={jade}/></g>}
    {stop==="station"&&<g><path d="M0 146h400v49H0Z" fill="#c5b69a"/><path d="M132 70q0-18 20-18h184q30 6 35 44v38H132Z" fill={jade} stroke={ink} strokeWidth="3"/>{[146,185,224,263].map(x=><rect key={x} x={x} y="69" width="31" height="31" fill="#c2d6c8"/>)}<rect x="308" y="65" width="38" height="32" fill="#ffe4a1"/><text x="327" y="89" textAnchor="middle" fontSize="25" fill={ink}>6</text>{[178,332].map(x=><circle key={x} cx={x} cy="134" r="16" fill={ink}/>)}<path d="M40 57v88m-16-90h34v-19H24z" fill="#dbad6a" stroke={ink} strokeWidth="3"/><g transform="translate(56 89)"><Friends/></g></g>}
    {stop==="museum"&&<g><path d="M25 68 166 15 305 65Z" fill="#bd9475" stroke={ink} strokeWidth="2"/><path d="M45 70h240v91H45Z" fill="#e0ccac"/>{[54,99,242,268].map(x=><rect key={x} x={x} y="73" width="10" height="83" fill="#b0a387"/>)}<rect x="130" y="73" width="87" height="78" fill="#f5dea7" stroke={ink} strokeWidth="2"/><Windows x={148} y={90}/><path d="M145 129h56" stroke={jade} strokeWidth="3"/><g transform="translate(276 105) scale(.85)"><Friends/></g></g>}
    {stop==="photo"&&<g><path d="M0 153h400" stroke="#b89d7e"/><rect x="48" y="17" width="209" height="125" fill="#8a6c50" stroke={ink} strokeWidth="2"/><rect x="57" y="25" width="191" height="107" fill="#dacdb1"/><g transform="translate(67 43)"><Bridge/></g><Windows x={175} y={64}/><text x="147" y="123" fill={ink} textAnchor="middle" fontSize="13">月亮桥</text><g transform="translate(284 84)"><Friends/></g></g>}
    {stop==="crossing"&&<g><path d="M0 95Q75 16 126 70q65-72 119 20l155 5v62H0Z" fill="#9eaf90"/><g transform="translate(279 66)"><Bridge/></g><path d="M0 160V92l235 13v48l-40 12Z" fill="#c69b79" stroke={ink} strokeWidth="2"/>{[31,71,111,151,191].map(x=><path key={x} d={`M${x} 105v47`} stroke="#ae8465" strokeWidth="2"/>)}<path d="M0 170 237 149l123-6-96 21-209 31H0Z" fill="#d7c5a3"/><g transform="translate(196 94) scale(.82)"><Friends/></g></g>}
    {stop==="bridge"&&<g><path d="M0 133Q93 115 191 135t209-2v62H0Z" fill="#88aba4"/><g transform="translate(25 43) scale(1.5)"><Bridge/></g><path d="M221 131V67l57-30 61 30v64Z" fill="#d8b58a" stroke={ink} strokeWidth="2"/><Windows x={254} y={66}/><text x="280" y="117" fill={ink} textAnchor="middle" fontSize="15">邮局</text><g transform="translate(160 101) scale(.8)"><Friends/></g><path d="m305 152 60-9 5 30-60 10Z" fill="#fff1cd" stroke={ink}/><path d="m316 160 16-2m-15 7 17-3m13-8 10-1 1 7-10 1Z" fill="none" stroke={jade}/></g>}
  </svg><figcaption><small>{scene.caption}</small><p>{chapter.sceneVi}</p></figcaption></figure>;
}
