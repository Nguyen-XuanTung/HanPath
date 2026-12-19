import React,{useEffect,useMemo,useState} from "react";
import {useSearchParams} from "react-router-dom";
import {db} from "@db/hanpathDb";
import {loadLearningProfile,type LearningProfile} from "@domain/learningProfile";
import {loadReaderLexicon,type ReaderSense} from "@domain/reader/model";
import {saveReadingEncounter} from "@domain/reader/save";
import {AudioButton} from "@ui/components/Primitives";
import {drills,edgesFor,labels,readNeighborhood,uniqueSenses,type Edge,type Neighborhood} from "@domain/knowledgeMap/model";
import "./knowledge-map.css";
type Mode="all"|"known"|"weak"|"chars"|"family"|"confuse";
const modes:Record<Mode,string>={all:"Khám phá",known:"Đã nhớ",weak:"Còn yếu",chars:"Họ chữ",family:"Họ từ",confuse:"Dễ nhầm"};
const evidence={known:"Đã nhớ theo lần ôn",learning:"Đang ôn",saved:"Đã lưu",met:"Đã gặp"};
export function KnowledgeMapPage(){
 const [params,setParams]=useSearchParams(),[words,setWords]=useState<ReaderSense[]>([]),[query,search]=useState(""),[row,setRow]=useState<{key:string;data:Neighborhood}|null>(null),[err,setErr]=useState(""),[profile,setProfile]=useState<LearningProfile|null>(null),[mode,filter]=useState<Mode>("all"),[limit,more]=useState(8),[status,say]=useState(""),[inspect,detail]=useState<Edge|null>(null),[index,exercise]=useState(0),[answer,choose]=useState<number|null>(null);
 const key=params.has("word")?"w:"+params.get("word"):"c:"+(params.get("char")??"学");
 const sense=key.startsWith("w:")?words.find(w=>w.id===key.slice(2)):undefined;
 const text=sense?.zh??key.slice(2),focus=row?.key===key?row.data:undefined;
 const candidates=words.filter(w=>w.zh===text);const matching=sense??(candidates.length===1?candidates[0]:undefined),reading=sense?.pinyin??focus?.g?.[0]??matching?.pinyin;
 useEffect(()=>{let alive=true;loadReaderLexicon().then(x=>{if(alive)setWords(uniqueSenses(x));}).catch(()=>{if(alive)setErr("Chưa tải được từ điển.");});loadLearningProfile(db).then(p=>{if(alive)setProfile(p);}).catch(()=>{});return()=>{alive=false;};},[]);
 useEffect(()=>{let alive=true;setErr("");say("");detail(null);more(8);readNeighborhood(key).then(data=>{if(alive)setRow({key,data});}).catch(()=>{if(alive)setErr("Chưa tải được nhánh này. Hãy thử lại khi có mạng.");});return()=>{alive=false;};},[key]);
 const edges=useMemo(()=>focus?edgesFor(key,text,focus,words):[],[key,text,focus,words]);
 const matches=useMemo(()=>query.trim()?words.filter(w=>w.zh.includes(query.trim())||(w.pinyin??"").toLocaleLowerCase().startsWith(query.trim().toLocaleLowerCase())||w.id===query.trim()).slice(0,8):[],[words,query]);
 const shown=useMemo(()=>edges.filter(e=>{const id=e[4]?.startsWith("w:")?e[4].slice(2):null;if(mode==="known")return !!id&&profile?.vocabulary.get(id)==="known";if(mode==="weak")return !!id&&profile?.openErrors.some(a=>a.relatedKnowledgeId===id);if(mode==="chars")return ["shape","meaning","sound","shapeFamily","meaningFamily","soundFamily"].includes(e[0]);if(mode==="family")return e[0]==="family"||e[0]==="contains";return mode==="confuse"?e[0]==="confuse":true;}),[edges,mode,profile]);
 const navigate=(k:string)=>{search("");setParams(k.startsWith("w:")?{word:k.slice(2)}:{char:k.slice(2)});};
 const focusEdge=(e:Edge)=>{detail(e);};
 async function save(chosen=matching){if(!chosen)return;try {const matching=chosen;const src=(await readNeighborhood("w:"+matching.id)).x; await saveReadingEncounter({sourceId:"knowledge-map",sourceTitle:"Bản đồ tri thức",passage:{id:matching.id,zh:src?.[0]??matching.zh,pinyin:src?.[1]??matching.pinyin,vi:src?.[2]??matching.vi},text:matching.zh,meaning:matching.vi,pinyin:matching.pinyin,sense:matching,level:matching.level,includeListening:false});say("Đã lưu vào sổ tay và thẻ ôn.");setProfile(await loadLearningProfile(db));}catch{say("Không lưu được trên thiết bị này.");}}
 const inspectedSense=inspect?.[4]?.startsWith("w:")?words.find(w=>w.id===inspect[4]!.slice(2)):undefined;const d=drills[index%drills.length]!,state=matching?profile?.vocabulary.get(matching.id):undefined;
 return <section className="km-page"><header><p>Khám phá tiếng Trung</p><h1>Bản đồ tri thức</h1><p>Chọn một chữ, rồi lần theo cách viết, âm đọc và những từ thường gặp.</p></header>
 <form onSubmit={e=>{e.preventDefault();const q=query.trim();if([...q].length===1&&/^\p{Script=Han}$/u.test(q))navigate("c:"+q);else if(matches[0])navigate("w:"+matches[0].id);}}><label htmlFor="km-search">Tìm chữ hoặc từ</label><input id="km-search" value={query} onChange={e=>search(e.target.value)} placeholder="学, 青, 学习"/><button type="submit">Tìm</button></form>
 {query.trim()&&<div className="km-chips">{matches.map(w=><button key={w.id} onClick={()=>navigate("w:"+w.id)}>{w.zh} · {w.pinyin}</button>)}</div>}
 <nav className="km-chips" aria-label="Điểm xuất phát">{["学","青","请"].map(ch=><button key={ch} onClick={()=>navigate("c:"+ch)}>{ch}</button>)}</nav>
 {err&&<p role="alert">{err}</p>}
 <section className="km-focus" aria-label="Nút trung tâm"><div><h2 lang="zh-Hans">{text}</h2><p>{reading}</p></div><div><p>{sense?.vi??focus?.g?.[1]??matching?.vi??(focus?"Chưa có chú giải riêng cho nút này.":"Đang mở nhánh…")}</p>{focus?.x&&<p><span lang="zh-Hans">{focus.x[0]}</span><br/>{focus.x[2]}</p>}<AudioButton textZh={text}/>{matching&&<button onClick={()=>void save()}>Lưu để ôn</button>}{state&&<small>{evidence[state]}</small>}<span role="status">{status}</span></div></section>
 <div className="km-chips" aria-label="Lọc liên kết">{(Object.keys(modes) as Mode[]).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>{filter(m);more(8);detail(null);}}>{modes[m]}</button>)}</div>
 <p>{shown.length} liên kết{mode==="weak"?" có lỗi luyện tập chưa khắc phục":""}.</p>
 {shown.length>0&&<figure className="km-figure"><svg viewBox="0 0 420 160" role="group" aria-label={"Sơ đồ các liên kết của "+text}><g>{shown.slice(0,6).map((e,i)=>{const x=[55,210,365][i%3]!,y=i<3?20:140;return <g key={i} role="button" tabIndex={0} aria-label={e[1]+": "+labels[e[0]]} onClick={()=>focusEdge(e)} onKeyDown={ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();focusEdge(e);}}}><line x1="210" y1="80" x2={x} y2={y}/><rect x={x-49} y={y-14} width="98" height="28" rx="8"/><text x={x} y={y+5}>{[...e[1]].slice(0,6).join("")}</text></g>;})}<rect x="158" y="58" width="104" height="44" rx="12"/><text className="km-center" x="210" y="87">{[...text].slice(0,5).join("")}</text></g></svg><figcaption>Danh sách bên dưới cho biết từng mối liên hệ.</figcaption></figure>}
 <ul className="km-edges">{shown.slice(0,limit).map((e,i)=><li key={e[0]+e[1]+i}><button onClick={()=>focusEdge(e)}><strong>{e[1]}</strong><span>{labels[e[0]]}</span></button></li>)}</ul>{shown.length>limit&&<button onClick={()=>more(limit+8)}>Xem thêm 8 liên kết</button>}
 {inspect&&<aside className="km-detail" aria-live="polite"><h3>{inspect[1]}</h3><p>{labels[inspect[0]]}. {inspect[2]}</p>{inspectedSense&&<div><p>{inspectedSense.pinyin} · {inspectedSense.vi}</p><AudioButton textZh={inspectedSense.zh}/><button onClick={()=>void save(inspectedSense)}>Lưu từ này để ôn</button></div>}<small>Học liệu: {inspect[3]}</small>{inspect[4]&&<button onClick={()=>navigate(inspect[4]!)}>Lấy làm trung tâm</button>}<button onClick={()=>detail(null)}>Đóng chi tiết</button></aside>}
 <section className="km-drill"><h2>Luyện qua liên kết</h2><p>{d.q}</p><div className="km-chips">{d.choices.map((c,i)=><button key={c} aria-pressed={answer===i} onClick={()=>choose(i)}>{c}</button>)}</div>{answer!==null&&<p role="status">{answer===d.answer?"Đúng. ":"Chưa đúng. "}{d.why}</p>}<button onClick={()=>{exercise(index+1);choose(null);}}>Câu tiếp theo</button></section></section>;
}