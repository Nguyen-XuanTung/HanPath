import { useState } from "react";
import type { GrammarPoint, HanziEntry } from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { loadHanziAll } from "@infra/data/hanziLoader";
import { HanziComponents } from "@ui/components/visualLearning";

export function WordComponents({word}:{word:string}) {
  const [rows,setRows]=useState<HanziEntry[]>();
  return <details onToggle={e=>{if(e.currentTarget.open&&!rows) void loadHanziAll().then(setRows);}}>
    <summary>Chữ này gồm những phần nào?</summary>
    {!rows ? <p>Đang tra chữ…</p> : [...new Set([...word])].map(ch=>{
      const entry=rows.find(r=>r.char===ch);
      return entry?.components?.some(c=>c.char&&c.char!==ch) ? <HanziComponents key={ch} entry={entry}/> : <p key={ch}>{ch}: chưa có sơ đồ thành phần đã kiểm tra.</p>;
    })}
  </details>;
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