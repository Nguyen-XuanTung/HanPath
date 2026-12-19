import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { liveQuery } from "dexie";
import { db, type ContentStateRecord } from "@db/hanpathDb";
import type { HskLevel, KnowledgeArticle } from "@domain/schemas";
import { InteractiveReader } from "@ui/components/reader/InteractiveReader";
import { AudioButton } from "@ui/components/Primitives";
import "./whatIfBook.css";

interface Props {
  pool: KnowledgeArticle[]; current?: KnowledgeArticle; selectedId: string | null; level: number;
  loading: boolean; failed: boolean; progressUnavailable: boolean; includeListening: boolean;
  states: Map<string,ContentStateRecord>; captions: Record<string,string>; savedChunks: Record<string,boolean>;
  select: (id:string|null)=>void; filter:(lv:number)=>void; retry:()=>void;
  toggleRead:(a:KnowledgeArticle)=>Promise<void>; saveChunk:(zh:string,lv:HskLevel)=>Promise<void>;
}
const intro = [
  {id:"intro-1",zh:"如果地球离太阳更近，阳光会更强。",pinyin:"Rúguǒ Dìqiú lí Tàiyáng gèng jìn, yángguāng huì gèng qiáng.",vi:"Nếu Trái Đất ở gần Mặt Trời hơn, ánh nắng sẽ mạnh hơn."},
  {id:"intro-2",zh:"阳光更强，不等于气温变成四倍。",pinyin:"Yángguāng gèng qiáng, bù děngyú qìwēn biànchéng sì bèi.",vi:"Nắng mạnh hơn không có nghĩa là nhiệt độ không khí tăng gấp bốn."}
];
function readingLabel(a:KnowledgeArticle,state?:ContentStateRecord) {
  if(state?.consumptionStatus==="read")return "Đã đọc";
  const i=state?.lastPosition.sentenceIndex;
  if(i!=null && i>=0 && i<a.coreSentences.length)return "Đọc tới câu "+(i+1)+"/"+a.coreSentences.length;
  return state?.consumptionStatus==="reading"?"Đang đọc":"Chưa đọc";
}
type IssuePassage = { id:string; zh:string; pinyin:string; vi:string };
type IssueEdition = { level:2|4|6; note:string; question:string; answer:string; passages:IssuePassage[] };
type Issue = { id:string; zh:string; vi:string; topic:string; cap:string; art:string; source:string; url:string; glossary:{zh:string;pinyin:string;vi:string}[]; editions:IssueEdition[] };
const issuePath="/data/discovery/field-notes-v4.json";
function IssueShelf({includeListening}:{includeListening:boolean}) {
  const [params, setParams]=useSearchParams();
  const issueId=params.get("issue");
  const level=params.get("edition");
  const [issues,setIssues]=useState<Issue[]|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const focus=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    const ctl=new AbortController();
    setFailed(false);
    fetch(issuePath,{signal:ctl.signal}).then(async r=>{
      if(!r.ok)throw Error("unavailable");
      const result:Issue[]=await r.json();
      if(!Array.isArray(result)||!result.length)throw Error("empty issue");
      if(!ctl.signal.aborted)setIssues(result);
    }).catch(()=>{if(!ctl.signal.aborted)setFailed(true);});
    return ()=>ctl.abort();
  },[attempt]);
  useEffect(()=>{if(issueId)focus.current?.focus();},[issueId,issues]);
  function choose(id?:string, lv?:number) {
    setParams(previous=>{const q=new URLSearchParams(previous);
      q.delete("id");q.delete("level");
      if(id){q.set("issue",id);q.set("edition",String(lv??2));}else{q.delete("issue");q.delete("edition");}
      return q;
    },{preventScrollReset:true});
  }
  const selected=issues?.find(i=>i.id===issueId);
  const edition=selected?.editions.find(e=>String(e.level)===level)??selected?.editions[0];
  const band=(n:number)=>n===2?"HSK 1, 2":n===4?"HSK 3, 4":"HSK 5, 6";
  if(failed)return <section className="wi-issue-shelf"><h2>Sổ khám phá</h2><p>Chưa tải được chuyên đề. Bạn vẫn có thể đọc các bài đã lưu.</p><button onClick={()=>setAttempt(v=>v+1)}>Tải lại chuyên đề</button>{issueId&&<button onClick={()=>choose()}>Trở về tủ sách</button>}</section>;
  if(!issues)return <p role="status">Đang mở chuyên đề.</p>;
  if(issueId&&!selected)return <section className="wi-issue-shelf"><p>Không tìm thấy chuyên đề này.</p><button onClick={()=>choose()}>Trở về tủ sách</button></section>;
  if(selected&&edition)return <article className="wi-issue-read">
    <button onClick={()=>choose()}>Về tủ sách</button><header><small>{selected.topic} / Sổ khám phá</small>
    <h2 ref={focus} tabIndex={-1} lang="zh-Hans">{selected.zh}</h2><p>{selected.vi}</p></header>
    <figure><img src={selected.art} width="640" height="240" alt={selected.cap}/><figcaption>{selected.cap}</figcaption></figure>
    <div className="wi-issue-versions" role="group" aria-label="Chọn bản đọc theo cấp độ">{selected.editions.map(e=><button key={e.level} aria-pressed={e===edition} onClick={()=>choose(selected.id,e.level)}>{band(e.level)}</button>)}</div>
    <p>{edition.note}</p><InteractiveReader sourceId={"what_if:discovery-"+selected.id+"-h"+edition.level} sourceTitle={selected.vi} passages={edition.passages} glossary={selected.glossary} level={edition.level} includeListening={includeListening}/>
    <details key={selected.id+edition.level}><summary>{edition.question}</summary><p>{edition.answer}</p></details>
    <p className="wi-meta">Nguồn đối chiếu: <a href={selected.url} target="_blank" rel="noreferrer">{selected.source}</a></p>
    <nav aria-label="Chuyên đề tiếp theo">{issues.filter(i=>i.id!==selected.id).map(i=><button key={i.id} onClick={()=>choose(i.id,edition.level)}>{i.vi}</button>)}</nav>
  </article>;
  return <section className="wi-issue-shelf" aria-label="Sổ khám phá"><header><h2>Sổ khám phá</h2><p>Một câu hỏi, ba cách đọc tiếng Trung. Chọn bản đọc để xem gợi ý từ mới.</p></header>
    <div>{issues.map(issue=><button key={issue.id} onClick={()=>choose(issue.id)}><img alt="" src={issue.art} width="160" height="60" loading="lazy"/><span><small>{issue.topic}</small><strong lang="zh-Hans">{issue.zh}</strong>{issue.vi}</span></button>)}</div>
  </section>;
}

export function WhatIfBook(p:Props) {
  const [issueParams]=useSearchParams();
  const reader = useRef<HTMLDivElement>(null);
  const index = useRef<HTMLElement>(null);
  const [simple,setSimple]=useState(false);
  const [error,setError]=useState("");
  // The shared reader owns cue persistence. Subscribe to its actual writes, not page visits.
  const [records,setRecords]=useState<ContentStateRecord[]>();
  useEffect(()=>{const sub=liveQuery(()=>db.contentStates.where("contentType").equals("what_if").toArray()).subscribe({next:setRecords,error:()=>setRecords(undefined)});return ()=>sub.unsubscribe();},[]);
  const states=records?new Map(records.map(s=>[s.key,s])):p.states;
  const state=(a:KnowledgeArticle)=>states.get("what_if:"+a.id);
  const a=p.current;
  const inArticle=Boolean(p.selectedId && a);
  const active=a?state(a):undefined;
  function open(id:string){setSimple(false);setError("");p.select(id);requestAnimationFrame(()=>reader.current?.focus());}
  const resumed=p.pool.filter(x=>state(x)?.consumptionStatus==="reading").sort((x,y)=>(state(y)?.updatedAt??"").localeCompare(state(x)?.updatedAt??""))[0];
  const featured=resumed??a;
  const next=a?p.pool[p.pool.indexOf(a)+1]:undefined;
  return <section className={"wi-book"+(inArticle?" wi-open":"")} aria-label="Nếu như">
    <header className="wi-mast"><div><span className="wi-series">HanPath / Tủ sách khoa học</span><h1>Nếu như<span>?</span></h1></div>
      <p>Những câu hỏi khoa học, đọc bằng tiếng Trung.</p></header>
    {!p.selectedId&&<IssueShelf includeListening={p.includeListening}/>}
    {issueParams.get("issue")&&!p.selectedId?null:<>{p.loading&&<p role="status">Đang tải bài đọc.</p>}
    {p.failed&&<div role="alert"><p>Chưa tải được bài đọc. Hãy kiểm tra kết nối hoặc thử lại.</p><button onClick={p.retry}>Thử lại</button></div>}
    {!p.loading&&!p.failed&&!a&&<div role="status"><p>{p.selectedId?"Không tìm thấy bài đọc này.":"Chưa có bài ở cấp độ này."}</p>{p.selectedId&&<button onClick={()=>p.select(null)}>Về danh sách bài</button>}</div>}
    {p.progressUnavailable&&<p role="status">Bạn vẫn có thể đọc, nhưng hiện không thể lưu tiến độ trên thiết bị này.</p>}
    {!inArticle && featured && <div className="wi-cover">
      {featured.assetPath&&<img src={featured.assetPath} alt={p.captions[featured.id]??featured.titleVi}/>}
      <div><small>{resumed?"Tại dấu trang của bạn":"Câu hỏi mở sách"} · {featured.domainLabelVi}</small>
      <h2 lang="zh-Hans">{featured.titleZh}</h2><p>{featured.titleVi}</p><button onClick={()=>open(featured.id)}>{resumed?"Tiếp tục đọc":"Mở bài đọc"}</button></div></div>}
    {inArticle&&<button className="wi-jump" onClick={()=>index.current?.focus()}>Chọn bài khác hoặc lọc HSK</button>}
    <div className="wi-spread">
    {inArticle&&a&&<div id="knowledge-reading" ref={reader} tabIndex={-1} className="wi-chapter">
      <header><small>{a.domainLabelVi} / Bài {a.id.split("-").pop()}</small><h2 lang="zh-Hans">{a.titleZh}</h2><p className="wi-trans">{a.titleVi}</p>
      <p className="wi-meta">HSK {a.hskLevel} tham khảo{a.id==="whatif-001"?" · Có từ ngoài cấp về bức xạ và khí quyển":""} · {readingLabel(a,active)}</p>
      <p className="wi-lede">{a.premiseVi}</p></header>
      {a.assetPath&&<figure><img src={a.assetPath} alt={p.captions[a.id]??a.titleVi}/>{p.captions[a.id]&&<figcaption>{p.captions[a.id]}</figcaption>}</figure>}
      {a.id==="whatif-001"&&<div className="wi-edition"><span>Chọn bản đọc</span>
       <button aria-pressed={!simple} onClick={()=>setSimple(false)}>Bản đầy đủ</button><button aria-pressed={simple} onClick={()=>setSimple(true)}>Bản có trợ giúp</button>
       {simple&&<p>Dành cho người đang học HSK 2 với từ gợi ý: 地球 là Trái Đất, 阳光 là ánh nắng. Đây không phải bài chỉ dùng từ HSK 2.</p>}</div>}
      <InteractiveReader sourceId={"what_if:"+a.id+(simple?":scaffold":"")} sourceTitle={a.titleVi} level={a.hskLevel}
       passages={simple&&a.id==="whatif-001"?intro:a.coreSentences.map(s=>({id:String(s.index),zh:s.zh,pinyin:s.pinyin,vi:s.vi}))}
       glossary={a.keyChunks} includeListening={p.includeListening}/>
      <section className="wi-note"><h3>Đọc sâu hơn</h3><p>{a.deeperScienceOrContextVi}</p>
        {a.id==="whatif-001"?<p className="wi-meta">Nguồn: NASA · <a href="https://science.nasa.gov/earth/earth-observatory/climate-and-earths-energy-budget/" target="_blank" rel="noreferrer">Cân bằng năng lượng</a> · <a href="https://science.nasa.gov/ems/13_radiationbudget/" target="_blank" rel="noreferrer">Bức xạ Trái Đất</a></p>:<small>Nguồn: {a.sourceLabel}</small>}</section>
      <details><summary>Cụm từ trong bài</summary><dl>{a.keyChunks.map(c=><div className="wi-chunk" key={c.zh}><dt lang="zh-Hans">{c.zh}</dt><dd>{c.pinyin} · {c.vi}</dd><button disabled={p.progressUnavailable||p.savedChunks[c.zh]} onClick={()=>{void p.saveChunk(c.zh,a.hskLevel).catch(()=>setError("Chưa lưu được cụm từ."));}}>{p.savedChunks[c.zh]?"Đã lưu":"Lưu vào FSRS"}</button></div>)}</dl></details>
      <aside className="wi-note"><small>Thử tự giải thích</small><p lang="zh-Hans">{a.discussionPrompt.zh}</p><p>{a.discussionPrompt.vi}</p></aside>
      <div className="wi-foot"><button disabled={p.progressUnavailable} onClick={()=>{void p.toggleRead(a).catch(()=>setError("Chưa lưu được trạng thái đọc."));}}>{active?.consumptionStatus==="read"?"Đã đọc":"Đánh dấu đã đọc"}</button><AudioButton textZh={(simple&&a.id==="whatif-001"?intro:a.coreSentences).map(s=>s.zh).join(" ")} label="Nghe cả bài"/></div>
      {error&&<p role="status">{error}</p>}
      {next&&<button className="wi-next" onClick={()=>open(next.id)}><small>Bài tiếp theo</small><span lang="zh-Hans">{next.titleZh}</span>{next.titleVi}</button>}
    </div>}
    <aside id="knowledge-index" ref={index} tabIndex={-1} className="wi-index"><small>Mục lục</small><h2>Chọn bài đọc</h2>
      <div className="wi-levels" aria-label="Lọc theo trình độ tham khảo">{[0,1,2,3,4,5,6].map(lv=><button key={lv} aria-pressed={lv===p.level} onClick={()=>{setSimple(false);p.filter(lv);}}>{lv?"HSK "+lv:"Mọi cấp"}</button>)}</div>
      <div className="wi-items">{p.pool.map((x,i)=><button key={x.id} data-article-id={x.id} aria-current={a?.id===x.id?"true":undefined} onClick={()=>open(x.id)}>
        <span className="wi-num">{String(i+1).padStart(2,"0")}</span><span><small>{x.domainLabelVi} · HSK {x.hskLevel} · {readingLabel(x,state(x))}</small><p lang="zh-Hans">{x.titleZh}</p><p>{x.titleVi}</p></span></button>)}</div></aside>
    </div></>}</section>;
}
