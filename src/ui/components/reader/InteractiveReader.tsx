import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { HskLevel } from "@domain/schemas";
import { loadReaderLexicon, lookupReaderText, makeReaderSegmenter, selectRange, type ReaderGloss, type ReaderLexicon, type ReaderPassage } from "@domain/reader/model";
import { readerResumeTarget, readResume, writeResume, saveReadingEncounter } from "@domain/reader/save";
import { AudioButton } from "@ui/components/Primitives";
import { db } from "@db/hanpathDb";
import { readerStudyState, type ReaderStudyState } from "@domain/reader/studyState";
import "./reader.css";

const EMPTY_GLOSSARY: ReaderGloss[] = [];
const EMPTY_LEXICON: ReaderLexicon = new Map();
export interface InteractiveReaderProps {
  studioReview?: "original-studio";
  sourceId: string;
  sourceTitle: string;
  cinemaPosition?: {episodeId:string;seconds:number};
  level: HskLevel;
  passages: readonly ReaderPassage[];
  glossary?: readonly ReaderGloss[];
  showPinyin?: boolean;
  showVi?: boolean;
  includeListening?: boolean;
  onLookupChange?: (open: boolean) => void;
}
function remembered(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
function remember(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* Reading also works without storage. */ } }

/** Token positions grouped so punctuation stays with the word before it: word buttons are separate boxes, and a line
 * could otherwise start with "。". */
function groupPunct(tokens: string[]): number[][] {
  const out: number[][] = [];
  tokens.forEach((t, i) => { if (out.length && /^[\p{P}\u3000 ]+$/u.test(t)) out.at(-1)!.push(i); else out.push([i]); });
  return out;
}

export function InteractiveReader(props: InteractiveReaderProps) {
  return <ReaderDocument key={props.sourceId} {...props} />;
}

function ReaderDocument({sourceId,sourceTitle,cinemaPosition,studioReview,level,passages,glossary=EMPTY_GLOSSARY,showPinyin,showVi,includeListening=true,onLookupChange}:InteractiveReaderProps) {
  const [lexicon,setLexicon] = useState<ReaderLexicon>(EMPTY_LEXICON);
  const [dictStatus,setDictStatus] = useState<"loading"|"ready"|"error">("loading");
  const [retry,setRetry] = useState(0);
  const [mode,setMode] = useState(() => remembered("hanpath.reader.mode") ?? "zh");
  const [zoom,setZoom] = useState(() => remembered("hanpath.reader.zoom") === "large");
  const [paper,setPaper] = useState(() => remembered("hanpath.reader.paper") === "on");
  const [spacious,setSpacious] = useState(() => remembered("hanpath.reader.spacing") === "on");
  const [tap,setTap] = useState<string | null>(null);
  const [phrase,setPhrase] = useState(false);
  const [anchor,setAnchor] = useState<{p:string;i:number}|null>(null);
  const [chosen,setChosen] = useState<{text:string;p:ReaderPassage}|null>(null);
  const [senseId,setSenseId] = useState("");
  const [saveStatus,setSaveStatus] = useState<"idle"|"saving"|"saved"|"error">("idle");
  const [busy,setBusy] = useState(false);
  const [highlight,setHighlight] = useState(() => remembered("hanpath.reader.highlight")==="on");
  const [study,setStudy] = useState<Record<string,ReaderStudyState>>({});
  const [hasMandarin,setHasMandarin] = useState(false);
  const [message,setMessage] = useState("");
  const root = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement|null>(null);
  const lastStored = useRef<string|null>(null);
  const target = useMemo(()=>readerResumeTarget(sourceId,level),[sourceId,level]);
  const lastKey = "hanpath.reader.last." + sourceId;
  const markKey = "hanpath.reader.bookmark." + sourceId;
  const [bookmark,setBookmark] = useState(() => remembered(markKey));
  const ids = passages.map((p) => p.id).join("\u0000");

  useEffect(() => {
    let mounted = true;
    loadReaderLexicon().then((data) => { if (mounted) {setLexicon(data);setDictStatus("ready");} }).catch(() => {if(mounted)setDictStatus("error");});
    return () => {mounted = false;};
  }, [retry]);
  const segmenter = useMemo(() => makeReaderSegmenter(lexicon,glossary),[lexicon,glossary]);
  const rows = useMemo(() => passages.map((p) => ({p,tokens:segmenter.segmentSentence(p.zh)})),[passages,segmenter]);
  useEffect(()=>{
    if(typeof window==="undefined" || !("speechSynthesis" in window)) return;
    const speech=window.speechSynthesis;
    const update=()=>setHasMandarin(speech.getVoices().some(v=>/^(zh|cmn)(?:$|[-_])/i.test(v.lang)&&!/(?:HK|yue|cantonese)/i.test(v.lang+" "+v.name)));
    update();speech.addEventListener("voiceschanged",update);
    return ()=>speech.removeEventListener("voiceschanged",update);
  },[]);
  useEffect(()=>{
    let active=true;
    if(!highlight||dictStatus!=="ready")return;
    const words=Array.from(new Set(rows.flatMap(row=>row.tokens)));
    const entries=words.flatMap(word=>(lexicon.get(word)??[]).map(s=>({word,id:s.id})));
    const keys=entries.map(s=>"vocab:"+s.id);
    void Promise.all([db.personalVocab.bulkGet(keys),db.fsrsCards.bulkGet(keys.map(key=>key+":meaning_recall"))]).then(([saved,cards])=>{
      if(!active)return;
      const result:Record<string,ReaderStudyState>={};
      entries.forEach(({word},i)=>{
        const next=readerStudyState(Boolean(saved[i]),cards[i],Date.now());
        if(next!=="unseen"&&(!result[word]||next==="due"))result[word]=next;
      });
      setStudy(result);
    }).catch(()=>{if(active)setStudy({});});
    return ()=>{active=false;};
  },[highlight,dictStatus,lexicon,rows,saveStatus]);
  const answer = chosen ? lookupReaderText(chosen.text,chosen.p,glossary,lexicon) : null;
  const sense = answer?.senses.find((v)=>v.id===senseId) ?? (answer?.senses.length===1 ? answer.senses[0] : undefined);
  const visiblePy = showPinyin ?? ["pinyin","both"].includes(mode);
  const visibleVi = showVi ?? ["vi","both"].includes(mode);
  const lookupOpen = chosen !== null;
  useEffect(() => {
    if (lookupOpen) {
      if (panel.current && !panel.current.open) panel.current.showModal();
    } else {
      if (panel.current?.open) panel.current.close();
      trigger.current?.focus({preventScroll:true});
    }
    onLookupChange?.(lookupOpen);
  },[lookupOpen,onLookupChange]);

  useEffect(() => {
    const nodes = Array.from(root.current?.querySelectorAll<HTMLElement>("[data-reader-passage]") ?? []);
    if (!nodes.length) return;
    let raf = 0;
    let active = true, ready = false;
    const restore = async () => {
    const index = target ? await readResume(target).catch(()=>undefined) : undefined;
    if (!active) return;
    const saved = (index !== undefined ? nodes[index]?.dataset.readerPassage : undefined) ?? remembered(lastKey);
    if (target && index === undefined && saved) { const i=nodes.findIndex(n=>n.dataset.readerPassage===saved); if(i>=0) void writeResume(target,i).catch(()=>{}); }
    ready = true;
    if(saved) {
      lastStored.current = saved;
      raf = requestAnimationFrame(() => nodes.find(n=>n.dataset.readerPassage===saved)?.scrollIntoView({block:"center",behavior:"instant"}));
    }
    };
    void restore();
    let frame=0;
    function track() {
      if (!ready) return;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const focusY=window.innerHeight * 0.38;
        const node=nodes.find(n=>{const rect=n.getBoundingClientRect();return rect.top<=focusY && rect.bottom>=focusY;});
        const id=node?.dataset.readerPassage;
        if(id && lastStored.current!==id) {lastStored.current=id;remember(lastKey,id);if(target && node) void writeResume(target,nodes.indexOf(node)).catch(()=>{});}
      });
    }
    window.addEventListener("scroll",track,{passive:true});
    return ()=>{active=false;cancelAnimationFrame(raf);cancelAnimationFrame(frame);window.removeEventListener("scroll",track);};
  },[lastKey,ids,target]);

  function openLookup(text:string,p:ReaderPassage,el:HTMLElement) {
    if(!text.trim())return;
    trigger.current=el;
    lastStored.current=p.id;remember(lastKey,p.id);
    if(target) void writeResume(target,passages.findIndex(row=>row.id===p.id)).catch(()=>{});
    setSenseId("");setSaveStatus("idle");setChosen({text,p});
  }
  function openToken(p:ReaderPassage,tokens:string[],i:number,el:HTMLElement) {
    if(phrase && (!anchor || anchor.p!==p.id)) {setAnchor({p:p.id,i});return;}
    const text=phrase && anchor ? selectRange(tokens,anchor.i,i) : tokens[i] ?? "";
    setAnchor(null);setPhrase(false);
    openLookup(text,p,el);
  }
  async function save() {
    if(!chosen||!answer||busy)return;
    setBusy(true);setSaveStatus("saving");
    try {
      await saveReadingEncounter({sourceId,sourceTitle,cinemaPosition,level,includeListening,passage:chosen.p,text:chosen.text,sense,reviewEvidence: !sense && studioReview === "original-studio" && chosen.text === chosen.p.zh && chosen.p.vi && answer.context?.vi === chosen.p.vi ? "passage" : !sense && (target || /^hp3-h[1-6]-\d{2}-(speaking|readingListening)$/.test(sourceId)) && answer.context ? (chosen.text === chosen.p.zh && chosen.p.vi ? "passage" : "glossary") : undefined,meaning:sense?.vi??answer.context?.vi??answer.phrase?.vi,pinyin:sense?.pinyin??answer.context?.pinyin??answer.phrase?.pinyin});
      setSaveStatus("saved");
    } catch {setSaveStatus("error");} finally {setBusy(false);}
  }
  // Each person of a dialogue keeps one colour, so turns are easy to follow.
  const speakers=Array.from(new Set(passages.flatMap(p=>p.speaker?[p.speaker]:[])));
  const goTo=(id:string|null)=>{ if(!id)return; Array.from(root.current?.querySelectorAll<HTMLElement>("[data-reader-passage]")??[]).find(n=>n.dataset.readerPassage===id)?.scrollIntoView({block:"center"}); };

  return <section ref={root} aria-label="Đọc và tra từ" className={"hp-reader"+(paper?" hp-reader-paper":"")+(zoom?" hp-reader-large":"")+(spacious?" hp-reader-spacious":"")}>
    <div className="hp-reader-bar">
    <p className="hp-reader-hint">Chạm một từ để tra. <button type="button" aria-pressed={phrase} onClick={()=>{setPhrase(!phrase);setAnchor(null);}}>{phrase?"Hủy chọn cụm":"Chọn cụm từ"}</button></p>
    <details className="hp-reader-settings"><summary>Tùy chọn đọc</summary>
      {showPinyin===undefined && showVi===undefined && <label>Hiển thị <select value={mode} onChange={e=>{setMode(e.target.value);remember("hanpath.reader.mode",e.target.value);}}>
        <option value="zh">Chữ Hán</option><option value="pinyin">Chữ Hán và Pinyin</option><option value="vi">Chữ Hán và tiếng Việt</option><option value="both">Song ngữ và Pinyin</option></select></label>}
      <button type="button" aria-pressed={highlight} onClick={()=>{setHighlight(!highlight);remember("hanpath.reader.highlight",highlight?"off":"on");}}>Đánh dấu từ đã gặp</button>
      {highlight&&<p>Gạch chấm: đã lưu. Gạch đơn: đang học. Gạch đôi: đã ôn. Gạch đậm: đến hạn ôn.</p>}
      <button type="button" aria-pressed={zoom} onClick={()=>{setZoom(!zoom);remember("hanpath.reader.zoom",zoom?"normal":"large");}}>Chữ lớn</button>
      <button type="button" aria-pressed={spacious} onClick={()=>{setSpacious(!spacious);remember("hanpath.reader.spacing",spacious?"off":"on");}}>Giãn dòng</button>
      <button type="button" aria-pressed={paper} onClick={()=>{setPaper(!paper);remember("hanpath.reader.paper",paper?"off":"on");}}>Nền giấy</button>
      {typeof document!=="undefined" && document.fullscreenEnabled && <button type="button" onClick={()=>{const action=document.fullscreenElement?document.exitFullscreen():root.current?.requestFullscreen();void action?.catch(()=>setMessage("Trình duyệt không cho mở toàn màn hình."));}}>Toàn màn hình</button>}
      <button type="button" onClick={()=>{const id=lastStored.current??passages[0]?.id;if(id){remember(markKey,id);setBookmark(id);setMessage("Đã đánh dấu vị trí đọc.");}}}>Đánh dấu vị trí</button>
      {bookmark && <button type="button" onClick={()=>goTo(bookmark)}>Đến dấu trang</button>}
    </details>
    </div>
    {phrase && <p role="status">{anchor?"Chọn từ cuối trong cùng câu.":"Chọn từ đầu của cụm."}</p>}
    {dictStatus==="error" && <p role="status">Từ điển chưa tải được. Bạn vẫn có thể đọc và tra chú thích của bài. <button type="button" onClick={()=>{setDictStatus("loading");setRetry(n=>n+1);}}>Tải lại từ điển</button></p>}
    {!hasMandarin&&<p className="hp-reader-hint">Thiết bị chưa cung cấp giọng tiếng Trung. Bạn vẫn có thể đọc và tra từ.</p>}
    {message && <p role="status">{message}</p>}
    {rows.map(({p,tokens})=><Fragment key={p.id}>
      {p.scene&&<header className="hp-reader-scene"><h3>{p.scene.title}</h3>{p.scene.context&&<p>{p.scene.context}</p>}</header>}
      <article data-reader-passage={p.id} className="hp-reader-paragraph" data-voice={p.speaker ? speakers.indexOf(p.speaker)%2 : undefined}>
      {p.speaker&&<p className="hp-reader-speaker" data-voice={speakers.indexOf(p.speaker)%2}>{p.speaker}</p>}
      <p lang="zh-Hans" className="hp-reader-zh">{groupPunct(tokens).map(group=><span key={group[0]} className={group.some(i=>tokens[i]!.includes("\n"))?undefined:"hp-reader-w"}>{group.map(i=>{const token=tokens[i]!;return /\p{Script=Han}/u.test(token)?<button key={i} type="button" className="hp-reader-token" data-study={highlight?study[token]:undefined} aria-pressed={anchor?.p===p.id&&anchor.i===i} onClick={e=>openToken(p,tokens,i,e.currentTarget)}>{token}</button>:<span key={i}>{token}</span>;})}</span>)}</p>
      {visiblePy&&p.pinyin&&<p lang="zh-Latn" className="hp-reader-py">{p.pinyin}</p>}
      {visibleVi&&p.vi&&<p lang="vi">{p.vi}</p>}
      {!visibleVi&&p.vi&&<button type="button" className="hp-reader-subtle" aria-expanded={tap===p.id} onClick={()=>setTap(tap===p.id?null:p.id)}>{tap===p.id?"Ẩn nghĩa":"Xem nghĩa câu"}</button>}
      {!visibleVi&&tap===p.id&&<p lang="vi">{p.vi}</p>}
      {sourceId.startsWith("story:") ? <details className="hp-reader-actions"><summary>Công cụ của câu</summary><button type="button" onClick={e=>openLookup(p.zh,p,e.currentTarget)}>Tra cả câu</button>{hasMandarin?<AudioButton textZh={p.zh} label="Nghe câu" />:null}</details> : <div className="hp-reader-actions"><button type="button" onClick={e=>openLookup(p.zh,p,e.currentTarget)}>Tra cả câu</button>{hasMandarin?<AudioButton textZh={p.zh} label="Nghe câu" />:null}</div>}
    </article></Fragment>)}
    <dialog ref={panel} className="hp-reader-dialog" aria-label="Tra từ trong bài" onCancel={()=>setChosen(null)} onClose={()=>setChosen(null)}>
      {chosen&&answer&&<div><div className="hp-reader-head"><strong lang="zh-Hans">{chosen.text}</strong><button type="button" autoFocus onClick={()=>setChosen(null)}>Đóng</button></div>
        {answer.phrase && <p><b>{answer.phrase.label}:</b> {answer.phrase.pattern && <span lang="zh-Hans">{answer.phrase.pattern}: </span>}{answer.phrase.vi}{answer.phrase.pinyin && <small> · {answer.phrase.pinyin}</small>}</p>}{answer.context && <p><b>Nghĩa trong bài:</b> {answer.context.vi}</p>}
        {answer.context?.pinyin&&<p>{answer.context.pinyin}</p>}
        {answer.senses.length>0&&<fieldset><legend>Nghĩa từ điển</legend>{answer.senses.map(v=><label key={v.id} className="hp-reader-sense"><input type="radio" name="reader-sense" checked={sense?.id===v.id} onChange={()=>{setSenseId(v.id);setSaveStatus("idle");}}/> <span>{v.pinyin} · {v.vi} (HSK {v.level})</span></label>)}</fieldset>}
        {!answer.context&&!answer.phrase&&!answer.senses.length&&<p>{dictStatus==="loading"?"Đang tải từ điển.":"Chưa có nghĩa đã kiểm chứng cho lựa chọn này. Bạn có thể lưu nguyên văn và câu gốc."}</p>}
        {sense && <Link className="inline-flex min-h-11 items-center text-[var(--brand-jade)] underline" to={'/knowledge-map?word='+encodeURIComponent(sense.id)}>Xem trong bản đồ tri thức</Link>}
        {chosen.p.zh.length <= 180 && /\p{Script=Han}/u.test(chosen.p.zh) && <Link className="inline-flex min-h-11 items-center underline" to={"/pronunciation-lab#say="+encodeURIComponent(chosen.p.zh)}>Luyện nói theo câu này</Link>}
        <p className="hp-reader-source" lang="zh-Hans">{chosen.p.zh}</p>{hasMandarin&&<AudioButton textZh={chosen.text} label="Nghe lựa chọn" />}
        <button type="button" className="hp-reader-save" disabled={busy || saveStatus==="saved" || (answer.senses.length>1&&!sense)} onClick={()=>void save()}>{saveStatus==="saved"?"Đã lưu":saveStatus==="saving"?"Đang lưu":"Lưu vào sổ tay"}</button>
        {answer.senses.length>1&&!sense&&<p>Chọn nghĩa bạn gặp trong câu trước khi lưu.</p>}
        {saveStatus==="error"&&<p role="alert">Chưa lưu được trên thiết bị này. Bạn có thể thử lại.</p>}
      </div>}
    </dialog>
  </section>;
}
