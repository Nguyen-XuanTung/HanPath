import { useEffect, useState } from "react";
import type { GrammarPoint, HanziEntry } from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { loadHanziAll } from "@infra/data/hanziLoader";
import { HanziComponents } from "@ui/components/visualLearning";

export function WordComponents({word,showBasic=false}:{word:string;showBasic?:boolean}) {
  const [open,setOpen]=useState(false);
  const [rows,setRows]=useState<HanziEntry[]>();
  useEffect(()=>{
    if(!showBasic&&!open)return;
    let active=true;
    void loadHanziAll().then(data=>{if(active)setRows(data);}).catch(()=>{if(active)setRows([]);});
    return ()=>{active=false;};
  },[showBasic,open]);
  const chars=[...new Set([...word])];
  const entries=chars.flatMap(ch=>{
    const entry=rows?.find(r=>r.char===ch);
    return entry?.components?.some(c=>c.char&&c.char!==ch)?[entry]:[];
  });
  return <>{showBasic&&<p>{!rows?"Đang tra thành phần chữ…":entries.length?
    entries.map(e=>e.char+" = "+(e.components??[]).filter(c=>c.char&&c.char!==e.char).map(c=>c.char).join(" + ")).join("; "):
    "Chưa có phân tích thành phần đã kiểm tra cho chữ này."}</p>}
    <details className="hp-chapter-further" onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>Chữ này gồm những phần nào?</summary>
      {!rows?<p>Đang tra chữ…</p>:entries.length?entries.map(entry=><HanziComponents key={entry.char} entry={entry}/>):<p>Chưa có sơ đồ thành phần đã kiểm tra cho từ này.</p>}
    </details></>;
}

export function ChapterGrammar({ids}:{ids:string[]}) {
  const [rows,setRows]=useState<GrammarPoint[]>();
  if(!ids.length) return null;
  return <details onToggle={e=>{if(e.currentTarget.open&&!rows) void loadGrammarIndex().then(setRows);}}>
    <summary>Tra {ids.length} mục ngữ pháp trong bài</summary>
    {!rows ? <p>Đang tra ngữ pháp…</p> : ids.map(id=>{
      const point=rows.find(r=>r.id===id);
      return point ? <article key={id} className="my-3"><h3 lang="zh-Hans">{point.pattern}</h3><p>{point.simpleMeaningVi}</p><p>{point.structureFormula}</p><p>{point.whenToUseVi}</p></article> : <p key={id}>Chưa tra được mục {id}.</p>;
    })}
  </details>;
}
