import {useId} from 'react';
import {cityPlaces,type CityPlace} from '@domain/immersion/cityPlaces';
const ink='#344941',paper='#f8f1db',jade='#659888',gold='#e5b66b',red='#b9664e',blue='#7f9fac',wood='#b7906b';
const box=(x:number,y:number,width:number,height:number,fill:string,rx=2)=><rect {...{x,y,width,height,fill,rx}}/>;
const d=(shape:string,fill='none')=><path d={shape} fill={fill}/>;
const e=(cx:number,cy:number,rx:number,ry:number,fill:string)=><ellipse {...{cx,cy,rx,ry,fill}}/>;
const lines=(x:number,y:number,n:number,width:number,step:number)=>Array.from({length:n},(_,i)=><path key={i} d={`M${x} ${y+i*step}h${width}`} fill="none"/>);
function Printed({text,x=50,y=48}:{text:string;x?:number;y?:number}){return <text x={x} y={y} fontSize="14" fill={ink} stroke="none" textAnchor="middle" fontFamily="serif">{text}</text>}
export function SceneObject({id}:{id:string}){
 let art;
 switch(id){
 case 'sofa':art=<>{box(15,18,70,41,jade,7)}{box(7,49,86,31,jade,8)}{box(4,36,17,29,'#92b5a4',5)}{box(79,36,17,29,'#92b5a4',5)}{d('M22 56h56 M50 20v33 M15 78v9 M84 78v9')}</>;break;
 case 'lamp':art=<>{d('M32 13h36l14 41H18z',gold)}{d('M48 54v30h4V54z',wood)}{e(50,88,24,6,jade)}{d('M68 54v17')}</>;break;
 case 'window':art=<>{box(7,5,86,89,wood)}{box(12,10,76,79,'#c6e1dc')}{d('M50 11v77 M13 50h74 M16 28l11-9 M61 73l15-12')}</>;break;
 case 'fridge':art=<>{box(10,2,80,93,'#afccc7',6)}{d('M11 37h78 M23 14v13 M23 49v16 M20 96v3 M80 96v3')}{box(62,7,13,10,paper)}</>;break;
 case 'coffee':case 'cup':art=<>{e(46,83,40,6,paper)}{d('M70 27c39-9 29 42 3 40',paper)}{d('M12 25h65l-6 44q-4 13-24 13T19 70z',id==='coffee'?blue:paper)}{e(44,26,32,7,id==='coffee'?'#75523f':'#bbcfc3')}{d('M22 40q9 4 17 2')}</>;break;
 case 'sticks':art=<>{d('M14 82 70 8l4 2-57 74z',wood)}{d('M27 89 82 9l4 2-56 80z',wood)}{d('m62 20 4 3m8-1 3 2')}</>;break;
 case 'bowl':art=<>{d('M4 34h92q-8 47-45 48Q15 80 4 34z',paper)}{e(50,34,46,8,'#bfcec2')}{d('M12 54q38 24 77-1 M33 83h35', 'none')}</>;break;
 case 'knife':art=<>{d('M5 54 65 22l9 17-29 29q-17 12-36 8z','#bbcdcb')}{d('m70 27 18-10q7-3 9 4l-20 16z',wood)}{d('m15 67 38-22')}</>;break;
 case 'kettle':art=<>{d('M27 43q-11-39 18-40 29 0 25 36',wood)}{d('M24 46q-18 37 10 40h30q25-4 13-43l-8-10H34z',jade)}{d('m27 54-20-19 1 12 14 22',jade)}{e(51,36,22,5,paper)}{e(52,30,5,4,wood)}</>;break;
 case 'menu': case 'book':case 'newspaper':case 'map':case 'magazine':case 'dictionary':case 'novel':case 'file':case 'passport':
 art=<>{d('M7 15q19-7 40-1l5 4q17-8 39-6l1 72q-23-3-41 4-16-7-42-2z',id==='passport'?red:id==='dictionary'?jade:id==='novel'?gold:paper)}{d('M50 18v66')}{id==='map'?<>{d('M12 54q13-31 25-19t19 7 31-18','none')}{d('M17 75l13-14 16 1 20-25 17-2')}{e(67,36,3,3,red)}</>:id==='menu'?<>{e(28,39,12,7,gold)}{d('M17 42q9 17 22-1')}{lines(56,35,4,27,8)}</>:id==='passport'?<>{e(29,46,14,15,gold)}{d('M16 47h25 M28 31q-10 15 0 29 M28 31q10 15 0 29')}{lines(56,33,3,22,10)}</>:id==='dictionary'||id==='novel'||id==='magazine'?<>{box(12,28,31,28,paper)}<Printed x={28} y={47} text={id==='dictionary'?'字典':id==='novel'?'小说':'月刊'}/>{lines(58,36,4,24,8)}</>:<>{lines(15,32,6,25,7)}{lines(57,33,4,23,8)}</>}</>;break;
 case 'plate':art=<>{e(50,52,46,28,paper)}{e(50,52,33,18,'#e3dbc5')}{d('M14 59q36 23 71-1')}</>;break;
 case 'milk':art=<>{d('M26 19 34 6h33l9 14v73H24z',paper)}{d('M26 20h48l-12 8H26z',blue)}{box(26,37,44,38,'#99b8c4')}<Printed text="牛奶" y={62}/>{d('m65 8-7 12')}</>;break;
 case 'spoon':case 'pen':art=id==='spoon'?<>{d('M25 76 63 36l5 4-37 43q-7 5-6-7z','#b7ccc6')}{e(72,28,16,20,'#b7ccc6')}</>:<>{d('M8 83 69 19l13 12-66 60-10 2z',gold)}{d('m71 20 8-9 13 11-9 11z',jade)}{d('m12 81 5 5')}</>;break;
 case 'apple':art=<>{d('M51 32q21-17 36 4 11 21-9 46-8 10-27 4-20 8-31-6Q-1 55 15 37q14-16 36-5z',red)}{d('M51 36q-4-17 5-26 M55 24q13-15 25-10-4 13-25 10z',jade)}{d('M28 42q-6 3-8 11')}</>;break;
 case 'banana':art=<>{d('M6 38q23 43 76 8l9-14q2 28-29 47T6 38z',gold)}{d('M19 39q21 19 55-9l7-14q1 25-22 37T19 39z','#dfc36a')}{d('M83 35l4-14 7 3-4 14',wood)}</>;break;
 case 'eggs':art=<>{d('M4 56h92L85 84H15z',wood)}{[22,49,76].map((cx,i)=><g key={cx}>{e(cx,48-i%2*8,13,20,i%2?paper:'#dcbe96')}</g>)}{d('M9 58l17 12 15-12 16 12 15-12 16 9')}</>;break;
 case 'board':art=<>{box(3,8,94,81,wood)}{box(8,13,84,70,'#476655')}<text x="18" y="48" fill={paper} stroke="none" fontSize="19">汉语课</text>{d('M13 70h39', 'none')}{box(74,85,12,4,paper)}</>;break;
 case 'table':art=<>{d('M4 28h84l9 14H8z',wood)}{d('M12 42v44h6l4-44 M77 43l2 43h6V43',wood)}</>;break;
 case 'bag':art=<>{d('M36 22q1-24 21-16l6 15')}{box(17,18,67,73,jade,13)}{box(25,50,48,33,'#96b8a8',7)}{d('M25 58h47 M27 28q23-9 47 1')}</>;break;
 case 'shelf':art=<>{box(5,4,90,88,wood)}{[10,46].map(y=><g key={y}>{box(10,y,80,33,'#6a6151')}{[14,25,39,55,68,78].map((x,i)=><g key={x}>{box(x,y+6+i%3,8,24-i%3,[jade,gold,red][i%3]!)}</g>)}</g>)}</>;break;
 case 'train':art=<>{d('M4 36q7-13 22-14h58q11 0 13 14v34H5z',blue)}{[12,32,52,72].map(x=><g key={x}>{box(x,31,13,18,paper)}</g>)}{d('M6 55h89')}{e(23,73,7,7,ink)}{e(79,73,7,7,ink)}</>;break;
 case 'ticket':art=<>{d('M5 24h89v16q-13 10 0 19v17H5V58q12-8 0-17z',gold)}{d('M67 27v44')}{lines(14,38,3,37,8)}</>;break;
 case 'plane':art=<>{d('m3 51 36-5 19-34 9 1-8 32 25 1q11 0 14 7-4 5-17 6l-23-1 7 29-8 1-18-30-22-1-7-4z',paper)}{d('M80 48l7 3')}</>;break;
 case 'suitcase':art=<>{d('M35 24V11h29v13')}{box(10,22,80,62,wood,8)}{d('M27 24v58 M70 24v58')}{e(23,88,5,5,ink)}{e(77,88,5,5,ink)}</>;break;
 case 'bed':art=<>{d('M6 22v64h7V69h76v17h6V43H12V22z',wood)}{box(13,43,76,19,paper)}{box(17,34,24,14,'#f2d9b2',5)}{box(44,37,47,25,jade)}</>;break;
 case 'key':art=<>{d('M29 43 86 69l-5 13-12-6 3-6-9-4-4 6-34-15z',gold)}{e(25,41,19,19,gold)}{e(23,39,8,8,paper)}</>;break;
 case 'towel':art=<>{box(10,38,78,39,paper,6)}{d('M8 37 22 21h61l8 16z','#c7d9d2')}{d('M16 63h65 M20 67h59 M79 22v14')}</>;break;
 case 'chair':art=<>{box(22,8,52,44,jade,6)}{d('M24 51h54l11 14H13z',wood)}{d('M20 65v26 M79 65v26 M23 49v11 M72 49v10')}</>;break;
 case 'medicine':art=<>{box(26,22,49,63,paper,8)}{box(29,11,43,16,jade)}{box(29,42,43,24,'#c9d6c3')}<Printed text="药" y={60}/></>;break;
 case 'phone':art=<>{d('M13 66 26 39h46l15 28v12H12z',jade)}{d('M9 32q34-28 78-2l-2 13-13-1-7-9q-16-7-32 0l-8 11-15-1z','#6b8b7f')}{box(37,48,26,15,paper)}</>;break;
 case 'tree':art=<>{d('M43 91 46 48h10l6 43z',wood)}{d('M22 62q-22-13-7-37 0-13 18-17 18-14 34 1 23-1 25 26 12 23-16 30-19 7-30-6-11 10-24 3z',jade)}{d('m39 43 12 12 17-17')}</>;break;
 case 'flower':art=<>{[24,50,75].map((x,i)=><g key={x}>{d(`M${x} 90v-${47+i%2*17}q-13 12-17 2 13-4 17-2`,jade)}{[0,90,180,270].map(a=><ellipse key={a} cx={x} cy={28-i%2*11} rx="6" ry="10" transform={`rotate(${a} ${x} ${38-i%2*11})`} fill={red}/>)}{e(x,38-i%2*11,6,6,gold)}</g>)}</>;break;
 case 'computer':art=<>{box(5,12,90,56,ink,4)}{box(11,18,78,44,'#b9d5ce')}{d('M45 69h10l4 11H41z',ink)}{d('m18 83 61 1 10 8H9z',paper)}</>;break;
 case 'card':art=<>{box(5,22,90,57,jade,6)}{box(14,36,16,14,gold)}{d('M15 62h40 M61 62h15')}</>;break;
 case 'cash':art=<>{d('m4 50 69-27 22 22-70 33z','#abc2a0')}{d('m4 45 69-26 22 21-70 33z','#c8d1a5')}{e(49,45,11,7,jade)}</>;break;
 case 'shirt':art=<>{d('m31 12 11 4q8 14 16 0l12-4 23 18-11 17-11-7v49H29V40l-12 8L6 30z',blue)}{d('M40 16q6 18 20 0 M33 81h33')}</>;break;
 case 'hat':art=<>{d('M19 59q2-44 35-42 23 4 27 40z',gold)}{d('M9 58q36 15 78-3 11 1 8 11-51 27-89 0z',wood)}{d('M24 48q31 11 53-1')}</>;break;
 case 'shoe':art=<>{d('M8 29q11 11 25 3l13-9 12 18q7 12 29 15 12 5 10 18H7z',blue)}{d('M6 73h91v6H7z',paper)}{d('m42 34 10-2m-5 9 10-3m-4 9 10-3')}</>;break;
 }
 return <g fill="none" stroke={ink} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">{art}</g>;
}
function Room({place}:{place:CityPlace}){
 const s=place.setting;
 return <g stroke={ink} strokeWidth="1.8" fill="none">
 {box(0,0,480,260,'#f3ebd6',0)}{d('M0 167h480v93H0z',place.tint)}
 {s==='park'?<>{d('M0 114Q75 63 166 111t156-4q79-52 158 0v63H0z','#a2bca4')}{d('M437 109q-111 39-134 151H143q86-79 294-151z','#e3cba5')}{d('M0 204q120-19 178-7')}</>:
 s==='rail'||s==='airport'?<>{box(0,18,480,90,'#bed6d9',0)}{d('M0 83q59-25 101-6t94-1 68-5 100 0 117 4v34H0z','#92ada8')}{s==='rail'?<>{d('m0 190 480-46m-480 61 480-56')}{d('M20 184v17m52-22v18m68-22v15m60-21v13m68-19v11')}</>:<>{d('M0 129h480 M105 19v91 M215 19v91 M345 19v91')}{d('M0 156h480l-28 26H25z',wood)}</>}</>:
 s==='counter'||s==='market'||s==='bank'||s==='office'||s==='kitchen'||s==='shelves'?<>
 {s==='bank'?<>{box(27,22,427,89,'#c9ded7')}{d('M178 23v87m142-87v87 M27 108h425')}{e(243,76,18,18,paper)}</>:
 s==='market'||s==='counter'?<>{d('M0 14h480l-9 32H8z',place.tint)}{Array.from({length:12},(_,i)=><path key={i} d={`M${i*41} 14v31q12 10 24 0V14`} fill={i%2?paper:place.tint}/>)}{box(29,53,47,35,wood)}{d('M37 65h30m-30 9h23')}</>:
 s==='kitchen'?<>{Array.from({length:9},(_,i)=><path key={i} d={`M${i*61} 70v69`} stroke="#c6c3ad"/>)}{d('M0 71h480 M0 102h480 M0 137h480')}</>:
 s==='shelves'?<>{[31,70].map(y=><g key={y}>{box(217,y,228,5,wood)}{Array.from({length:12},(_,i)=><rect key={i} x={224+i*16} y={y-13-i%4*4} width={9+i%3} height={13+i%4*4} fill={[jade,red,gold][i%3]}/>)}</g>)}</>:
 <>{box(265,21,109,61,'#cddeda')}{d('M318 22v58 M266 52h106')}</>}
 {d('M0 178h480v17H0z',wood)}{d('M0 195h480v64H0z','#bba58a')}{d('M12 204h456 M121 206v53 M238 206v53 M354 206v53')}</>:
 <>{d('M0 168h480 M0 179h480')}{s==='clinic'?<>{box(207,27,61,57,paper)}{d('M233 37h10v10h10v10h-10v11h-10V57h-11V47h11z',jade)}</>:
 s==='bedroom'||s==='living'?<>{box(300,20,103,57,'#abbfb6')}{d('m303 63 23-19 19 12 20-17 34 29',jade)}</>:
 s==='shop'?<>{d('M12 48h450 M34 48v96 M454 48v91')}{d('m92 41 12-14 12 14z')}</>:null}
 {s==='bedroom'?<>{box(242,183,202,9,wood)}{d('M252 192v44 M437 192v44')}</>:null}</>}
 </g>;
}
export function PlaceScene({place,selected,onPick}:{place:CityPlace;selected:string;onPick:(id:string)=>void}){
 const title=useId();
 return <svg viewBox="0 0 480 260" role="group" aria-labelledby={title} className="imm-scene"><title id={title}>{place.title + ': chạm vào một đồ vật trong tranh'}</title><Room place={place}/>
 {place.objects.map((o,i)=><g key={o.id} className="imm-target" role="button" tabIndex={0} aria-label={o.word} aria-pressed={o.id===selected} onClick={()=>onPick(o.id)} onKeyDown={ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();onPick(o.id);}}}>
 <rect className="imm-hit" x={o.x} y={o.y} width={o.w} height={o.h} rx={6}/><svg x={o.x} y={o.y} width={o.w} height={o.h} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><SceneObject id={o.id}/></svg>
 <g aria-hidden="true"><circle cx={o.x+10} cy={o.y+9} r={8.5} fill={paper} stroke={ink}/><text x={o.x+10} y={o.y+12.5} textAnchor="middle" fill={ink} fontSize={10}>{i+1}</text></g>
 </g>)}</svg>;
}
const sx=[34,174,355,495],sy=[36,133,235,332];
function Landmark({n}:{n:number}){
 const colors=[wood,red,blue,jade];
 return <g stroke={ink} strokeWidth="1.35" strokeLinejoin="round">
 {n===11?<>{e(42,31,32,15,'#b4c695')}{[20,44,62].map((x,i)=><g key={x}>{d(`M${x} 36V20`)}{e(x,17+i%2*3,10,13,'#709a79')}</g>)}</>:
 <>{d(n===7?'M5 23 19 6h58l7 17z':n===8?'M4 22 17 16h18V5h10v10h27l9 9z':n%3===0?'M4 24 21 8h43l15 16z':'M6 23 11 12h61l7 11z',colors[n%4])}{box(11,24,63,25,paper)}{d('M6 50h74')}{n===14||n===3||n===15||n===4?<>{d('M10 24h66l3 7H8z',colors[n%4])}{box(15,32,25,13,'#aac8bc')}{box(46,32,12,17,wood)}</>:
 n===13?<>{[21,36,51,65].map(x=><rect key={x} x={x} y={26} width={4} height={22} fill={wood}/>)}</>:
 <>{[17,32,48,62].map((x,i)=><rect key={x} x={x} y={29} width={8} height={i===2?19:9} fill={i===2?wood:'#9dbeb7'}/>)}</>}</>}
 </g>
}
export function CityAtlas({onVisit}:{onVisit:(id:string)=>void}){
 return <svg className="imm-atlas" viewBox="0 0 660 426" role="group" aria-label="Bản đồ thành phố, gồm mười sáu địa điểm">
 {box(0,0,660,426,'#e9e4cf',0)}
 <path d="M305-15q-67 75-7 153t-7 136q-43 62 20 172" fill="none" stroke="#95b9b3" strokeWidth={37}/>
 {[105,207,308].map(y=><g key={y}><path d={`M0 ${y}q122 9 234-2t231 0 195-4`} stroke="#c2b796" strokeWidth={13} fill="none"/><path d={`M0 ${y}q122 9 234-2t231 0 195-4`} stroke="#f7efda" strokeWidth={9} fill="none"/></g>)}
 {[147,466].map(x=><path key={x} d={`M${x} 0v426`} stroke="#f8f1de" strokeWidth={10}/>)}
 {cityPlaces.map((p,i)=>{const x=sx[i%4]!,y=sy[Math.floor(i/4)]!;return <g key={p.id} transform={`translate(${x} ${y-12})`} className="imm-target" role="button" tabIndex={0} aria-label={p.title} onClick={()=>onVisit(p.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onVisit(p.id)}}}>
 <rect className="imm-hit" x="-8" y="-4" width="102" height="72" rx={6}/><Landmark n={i}/><text x={42} y={65} textAnchor="middle" fill={ink} fontSize="13">{p.title}</text></g>})}
 </svg>
}

