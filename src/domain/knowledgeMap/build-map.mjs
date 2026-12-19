// Regenerate compact neighborhoods from the shipped educational records, never from learner data.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const dir=fileURLToPath(new URL("./slices/",import.meta.url));
const read=name=>JSON.parse(readFileSync(new URL("../../../public/data/"+name+".json",import.meta.url),"utf8"));
const vocab=read("vocab/hsk-all"), hanzi=read("hanzi/hsk-all");
const byForm=new Map(); for(const w of vocab){let d=byForm.get(w.simplified)??[]; d.push(w.id); byForm.set(w.simplified,d);}
const chunks=Array.from({length:32},()=>Object.create(null));
function entry(key){let h=0; for(const c of key)h=(h*31+c.codePointAt(0))>>>0; const shard=chunks[h%32];return shard[key]??=( {e:[]} );}
function edge(key,t,label,note,src,to){const r=entry(key).e;if(!r.some(a=>a[0]===t&&a[1]===label&&a[4]===to))r.push([t,label,note,src,to??null]);}
const glyph=ch=>"c:"+ch, word=id=>"w:"+id;
for(const h of hanzi){let key=glyph(h.char);entry(key).g=[h.pinyin,h.viMeaning]; for(const c of h.components??[]){if(!/^\p{Script=Han}$/u.test(c.char)||c.char===h.char)continue;
const t=c.role==="phonetic"?"sound":c.role==="semantic"?"meaning":"shape";
edge(key,t,c.char,c.meaningVi??"","hanzi/"+h.char+"/components",glyph(c.char));}
}
for(const w of vocab){let key=word(w.id);const b=w.basicExample;if(b?.zh&&b.vi)entry(key).x=[b.zh,b.pinyin??"",b.vi];for(const ch of new Set([...w.simplified].filter(c=>/^\p{Script=Han}$/u.test(c)))){edge(key,"letters",ch,"","vocab/"+w.id+"/simplified",glyph(ch));}
for(const p of w.collocations??[]){if(!p.includes(w.simplified)||p===w.simplified||p.length>22)continue;edge(key,"pair",p,"","vocab/"+w.id+"/collocations",byForm.get(p)?.length===1?word(byForm.get(p)[0]):undefined);}}
for(const f of read("vocab/word-families"))for(const m of f.members??[]){if(!m.vocabId||!/^\p{Script=Han}$/u.test(f.anchor))continue; edge(glyph(f.anchor),"family",m.simplified,m.relationNoteVi??"",f.id,word(m.vocabId));edge(word(m.vocabId),"family",f.anchor,m.relationNoteVi??"",f.id,glyph(f.anchor));}
for(const f of read("hanzi/component-families"))for(const m of f.members??[]){if(m.char===f.component)continue;const record=hanzi.find(x=>x.char===m.char)?.components?.find(c=>c.char===f.component); const t=f.familyKind==="phonetic"&&record?.role==="phonetic"?"soundFamily":f.familyKind==="semantic"&&record?.role==="semantic"?"meaningFamily":"shapeFamily";edge(glyph(f.component),t,m.char,[m.pinyin,m.viMeaning].filter(Boolean).join(" · "),f.id,glyph(m.char));}
for(const f of read("confusables"))for(const a of f.items??[]){let ka=byForm.get(a);if(ka?.length!==1)continue;for(const b of f.items){let kb=byForm.get(b);if(a!==b&&kb?.length===1)edge(word(ka[0]),"confuse",b,"",f.id,word(kb[0]));}}
for(const g of read("grammar/word-usage-index")){let ids=byForm.get(g.word);if(ids?.length!==1||!g.usages?.length)continue;for(const u of g.usages.slice(0,3))edge(word(ids[0]),"grammar",u.usageTitleVi,[u.exampleZh,u.exampleVi].filter(Boolean).join(" · "),g.primaryGrammarId);}
mkdirSync(dir,{recursive:true});chunks.forEach((shard,i)=>writeFileSync(dir+i+".json",JSON.stringify(shard)+"\n"));
console.log("Knowledge neighborhoods:",chunks.reduce((n,d)=>n+Object.keys(d).length,0));