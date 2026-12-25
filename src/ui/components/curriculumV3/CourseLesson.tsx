import "./chapter.css";
import { stepTitles } from "./lessonSteps";
import { ChapterGrammar } from "./ChapterReferences";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db, type LessonProgressRecord } from "@db/hanpathDb";
import type { HskLevel, VocabEntry } from "@domain/schemas";
import { scheduleLearnedWords } from "@domain/fsrs/learnedWords";
import { knownIds } from "@domain/learner/knownWords";
import { LessonBackground } from "@ui/components/learn/BackgroundWords";
import { loadCurriculumV3Lesson, loadCurriculumV3Index, type CurriculumV3Lesson, type CurriculumV3Section } from "@infra/data/curriculumV3";
import { loadVocabForLesson } from "@infra/data/vocabLoader";
import { getCurriculumV3Targets } from "@domain/sync/curriculumV3Migration";
import { InteractiveReader } from "@ui/components/reader/InteractiveReader";
import { PicturePractice } from "@ui/components/visualLearning";
import { useAppState } from "@ui/context/AppStateContext";
import { loadLessonOverlay, loadWordNotes, type LessonOverlay, type WordNote } from "@infra/data/learnData";
import { WordStudy } from "@ui/components/learn/WordStudy";
import { Frame, GrammarFocus, useLessonGrammar } from "@ui/components/learn/GrammarFocus";
import { TextbookFolio, TextbookGrammar, TextbookNames, TextbookPractice } from "./TextbookParts";
import { ReadAloud, useSentenceView, ViewToggles } from "@ui/components/learn/ReadAloud";
import { lessonDialogueLines, lessonGroups, lessonReadingLines } from "@ui/components/learn/practiceSets";
import { speakOnce } from "@ui/components/learn/speech";
import { Reflexes } from "@ui/components/learn/Reflexes";
import { PairPractice } from "@ui/components/learn/PairPractice";
import { Check, Headphones, Volume2 } from "lucide-react";

const touchControls="[&_button]:min-h-11 [&_button]:min-w-11 [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:break-words [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2";
const button="min-w-11 min-h-11 rounded-md border border-[var(--border-subtle)] px-4 py-2 disabled:opacity-50";
const clamp=(n:number,max:number)=>Number.isFinite(n)?Math.max(0,Math.min(Math.trunc(n),Math.max(0,max))):0;
const val=(s:CurriculumV3Section,...keys:string[])=>keys.map(k=>s.content[k]).find((v):v is string=>typeof v==="string" && v.length>0);
function ReorderExercise({pieces, order, onChange}:{
  pieces: string[]; order: number[]; onChange: (next:number[])=>void;
}) {
  return <div className="space-y-2">
    <p>Chọn từng mảnh theo thứ tự. Chọn lại mảnh trong câu đã xếp để bỏ ra.</p>
    <div role="group" aria-label="Mảnh câu để chọn" className="flex flex-wrap gap-2">
      {pieces.map((piece,index)=><button type="button" lang="zh-Hans" key={index} className={button}
        disabled={order.includes(index)} onClick={()=>onChange([...order,index])}>{piece}</button>)}
    </div>
    <ol aria-label="Thứ tự đã xếp" className="flex flex-wrap gap-2">{order.map((index,position)=>
      <li key={index}><button type="button" className={button}
        aria-label={String(position+1)+'. '+pieces[index]+': bỏ mảnh'}
        onClick={()=>onChange(order.filter(i=>i!==index))}>
        <span aria-hidden="true">{position+1}. </span><span lang="zh-Hans">{pieces[index]}</span>
      </button></li>)}</ol>
    <button type="button" className={button} disabled={!order.length} onClick={()=>onChange([])}>Xếp lại từ đầu</button>
  </div>;
}
const sentenceText=(s:string)=>s.replace(/[\p{P}\s]/gu,"");

export function LegacyCourseLinks({id}:{id:string}) {
  const [links,setLinks]=useState<{id:string;titleVi:string}[]>([]);
  useEffect(()=>{let live=true; setLinks([]);
    void Promise.all([getCurriculumV3Targets(id),loadCurriculumV3Index()]).then(([ids,index])=>{
      const targets=new Set(ids); if(live)setLinks(index.lessons.filter(l=>targets.has(l.id)));
    }).catch(()=>{});return()=>{live=false;};},[id]);
  return links.length ? <aside className="mb-5 rounded-md border border-[var(--border-subtle)] p-4">
    <details><summary className="min-h-11 cursor-pointer py-2.5">Bài này thuộc giáo trình cũ. Xem phần tương ứng trong giáo trình mới</summary>
      <ul>{links.map(l=><li key={l.id}><Link className="flex min-h-11 items-center py-2 underline" to={'/lessons/'+l.id}>{l.titleVi}</Link></li>)}</ul>
    </details></aside>:null;
}
export function CourseLesson({id}:{id:string}) {
  const [data,setData]=useState<CurriculumV3Lesson|null>();
  const [record,setRecord]=useState<LessonProgressRecord>();
  const [overlay,setOverlay]=useState<LessonOverlay|null>(null);
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;setData(undefined);setFailed(false);
    void Promise.all([loadCurriculumV3Lesson(id),db.lessonProgress.get(id),loadLessonOverlay(id)]).then(([lesson,p,o])=>{
      if(active){setRecord(p);setOverlay(o);setData(lesson);}
    }).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};
  },[id,retry]);
  if(failed)return <p role="alert">Không tải được bài học. <button type="button" className={button} onClick={()=>setRetry(v=>v+1)}>Thử lại</button></p>;
  if(data===undefined||(data&&data.id!==id))return <p role="status">Đang mở bài…</p>;
  if(!data)return <p>Không tìm thấy bài này. <Link className="inline-flex min-h-11 items-center underline" to="/hsk-hub">Mở giáo trình</Link></p>;
  return <Chapter key={data.id} lesson={data} initial={record} overlay={overlay}/>;
}


/** The lesson's main grammar point: the overlay's choice, then the section's, then the first handbook entry found. */
/** Read with tap-to-look-up, or listen to every line in order with the shadowing bar. */
function ScenePanel({lesson,sourceId,lines,passages,level,includeListening,setId}:{
  lesson:CurriculumV3Lesson;sourceId:string;lines:ReturnType<typeof lessonDialogueLines>;
  passages:Array<{id:string;zh:string;pinyin?:string;vi?:string;speaker?:string;scene?:{title:string;context?:string}}>;
  level:HskLevel;includeListening:boolean;setId:string;
}){
  const sv=useSentenceView();
  const [listen,setListen]=useState(false);
  return <div className="hp-scene">
    <div className="hp-block-head">
      {lines.length>0?<div className="hp-toggles" role="group" aria-label="Cách học">
        <button type="button" aria-pressed={!listen} onClick={()=>setListen(false)}>Đọc, chạm để tra</button>
        <button type="button" aria-pressed={listen} onClick={()=>setListen(true)}><Headphones size={15} aria-hidden="true"/> Nghe liên tục</button>
      </div>:<span/>}
      {!listen&&<ViewToggles {...sv}/>}
    </div>
    {listen
      ? <ReadAloud key={setId} setId={setId} title={lesson.titleVi} sentences={lines} level={level} from={lesson.titleVi}/>
      : <InteractiveReader sourceId={sourceId} sourceTitle={lesson.titleVi} level={level} passages={passages} includeListening={includeListening} showPinyin={sv.view.showPinyin} showVi={sv.view.showVi}/>}
  </div>;
}

function Chapter({lesson,initial,overlay}:{lesson:CurriculumV3Lesson;initial?:LessonProgressRecord;overlay:LessonOverlay|null}){
  const level=lesson.level as HskLevel;
  const {prefs}=useAppState();
  const groups=lessonGroups(lesson,overlay);
  // ?phan=5 opens a part directly (the home page's "Luyện nói hai người"); otherwise the saved part.
  const [params]=useSearchParams();
  const asked=Number(params.get("phan"));
  const [step,setStep]=useState(asked>=1&&asked<=5?asked-1:clamp((initial?.currentStep??1)-1,4));
  const [session,setSession]=useState(clamp(initial?.sectionPositions?.vocabSession??0,groups.length-1));
  const [word,setWord]=useState(clamp(initial?.sectionPositions?.vocabWord??0,(groups[session]?.vocabIds.length??1)-1));
  const [done,setDone]=useState<string[]>(initial?.completedSections??[]);
  const [mode,setMode]=useState<"quick"|"full"|"review">(initial?.studyMode??"full");
  const [positions,setPositions]=useState<Record<string,number>>(initial?.sectionPositions??{});
  const titles=stepTitles(lesson.id);
  const saveQueue=useRef<Promise<void>>(Promise.resolve());
  // The group row scrolls sideways; keep the current group in view.
  const groupRow=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const row=groupRow.current, on=row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if(row&&on&&row.scrollWidth>row.clientWidth) row.scrollLeft=Math.max(0,on.offsetLeft-16);
  },[session,step]);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  const [groupDone,setGroupDone]=useState<{title:string;added:number;skipped:number;index:number}|null>(null);
  const [vocab,setVocab]=useState<Map<string,VocabEntry>>(new Map());
  const [notes,setNotes]=useState<Record<string,WordNote>>({});
  const [wordState,setWordState]=useState<"loading"|"ready"|"failed">("loading");
  const [wordTry,setWordTry]=useState(0);
  const [orders,setOrders]=useState<Record<number,number[]>>({});
  const [attempts,setAttempts]=useState<Record<number,string>>({});
  const [revealed,setRevealed]=useState<Record<number,boolean>>({});
  // Lessons of 新HSK教程3 show every language point of the book instead of one handbook entry.
  const textbook=Boolean(lesson.book);
  const focus=useLessonGrammar(lesson,overlay,step===1&&!textbook);
  const section=lesson.sections[step]!;
  const group=groups[session]!;
  const item=vocab.get(group.vocabIds[word]??"");
  useEffect(()=>{let live=true;setWordState("loading");
    void loadVocabForLesson(lesson.id,lesson.newVocabIds,level).then(rows=>{if(live){setVocab(new Map(rows.map(x=>[x.id,x])));setWordState(rows.length?"ready":"failed");}}).catch(()=>{if(live)setWordState("failed");});
    return()=>{live=false;};},[lesson.id,lesson.newVocabIds,level,wordTry]);
  useEffect(()=>{let live=true;void loadWordNotes().then(n=>{if(live)setNotes(n);}).catch(()=>undefined);return()=>{live=false;};},[]);
  // On a phone the lesson opens on the words area (groups and word strip under the sticky parts bar). It scrolls
  // there before the first paint: scrolling once the words had loaded moved the parts bar under the learner's
  // finger while they tapped it. The words area keeps a phone screen of height while loading (chapter.css).
  useLayoutEffect(()=>{
    if(step===0&&!asked&&window.matchMedia("(max-width: 63.99rem)").matches) document.querySelector(".hp-vocab")?.scrollIntoView({block:"start",behavior:"auto"});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the lesson opens
  },[]);
  // A word the learner moves to opens at the top of the words area, once it has loaded.
  const wantWordTop=useRef(false);
  const itemId=item?.id;
  useEffect(()=>{ if(step===0&&itemId&&wantWordTop.current){wantWordTop.current=false;document.querySelector(".hp-vocab")?.scrollIntoView({block:"start",behavior:"auto"});} },[step,session,word,itemId]);
  // Another part opens with its first line right under the parts bar, not under the lesson head.
  const opened=useRef(false);
  useLayoutEffect(()=>{ const first=!opened.current; opened.current=true;
    if(step===0||(first&&!asked))return;
    // The body, not the sticky bar itself: a stuck bar already counts as in view and nothing would scroll.
    document.querySelector(".hp-chapter-body")?.scrollIntoView({block:"start",behavior:"auto"}); },[step,asked]);

  /** Shows the part or word at once and saves the position behind it, in order: a tap while an earlier save
   *  is still running is never dropped. */
  function move(nextStep=step,nextSession=session,nextWord=word,marks:string[]=[],nextMode=mode) {
    if(nextStep===0&&(step!==0||nextSession!==session||nextWord!==word))wantWordTop.current=true;
    setStep(nextStep);setSession(nextSession);setWord(nextWord);setMode(nextMode);
    const run=saveQueue.current.then(()=>save(nextStep,nextSession,nextWord,marks,nextMode));
    saveQueue.current=run;
    return run;
  }
  async function save(nextStep:number,nextSession:number,nextWord:number,marks:string[],nextMode:typeof mode) {
    setSaving(true);
    const now=new Date().toISOString();
    try {
      const written=await db.transaction("rw",db.lessonProgress,async()=>{
        const old=await db.lessonProgress.get(lesson.id);
        const ids=new Set([...(old?.completedSections??[]),...marks]);
        if(groups.every(s=>ids.has(s.id))||lesson.sessions.every(s=>ids.has(s.id)))ids.add(lesson.sections[0]!.id);
        const complete=lesson.sections.every(s=>ids.has(s.id));
        const row:LessonProgressRecord={...old, lessonId:lesson.id,hskLevel:level,currentStep:nextStep+1,
          completedSteps:lesson.sections.flatMap((s,i)=>ids.has(s.id)?[i+1]:[]),
          completedSections:[...ids],completedAt:old?.completedAt??(complete?now:null),lastStudiedAt:now,
          score:old?.score??0,studyMode:nextMode,sectionPositions:{...old?.sectionPositions,vocabSession:nextSession,vocabWord:nextWord}};
        await db.lessonProgress.put(row);return row;});
      setDone(written.completedSections??[]);setPositions(written.sectionPositions??{});setNotice(marks.length?(written.completedAt?"Đã hoàn thành bài.":"Đã lưu phần vừa học."):"");
    }catch{setNotice("Chưa lưu được vị trí này. Lần sau bài có thể mở lại ở chỗ cũ.");}
    finally{setSaving(false);}
  }
  /** Practice scenes: the open scene (pairScene) and how many times each part was spoken (pair2A: 3). Merged into the row. */
  async function savePractice(key:string){
    const now=new Date().toISOString();
    try{
      const written=await db.transaction("rw",db.lessonProgress,async()=>{
        const old=await db.lessonProgress.get(lesson.id);
        const base:LessonProgressRecord=old??{lessonId:lesson.id,hskLevel:level,currentStep:step+1,completedSteps:[],completedSections:[],completedAt:null,lastStudiedAt:now,score:0,studyMode:mode};
        const pos={...base.sectionPositions};
        if(key.startsWith("pairScene:"))pos.pairScene=Number(key.slice(10));else pos[key]=(pos[key]??0)+1;
        const row:LessonProgressRecord={...base,lastStudiedAt:now,sectionPositions:pos};
        await db.lessonProgress.put(row);return row;});
      setPositions(written.sectionPositions??{});
    }catch{setNotice("Chưa lưu được phần luyện nói. Bạn vẫn luyện tiếp được.");}
  }
  // A second tap while the first is still saving would schedule the same words again and report them as already there.
  const finishing=useRef(false);
  async function finishGroup(){
    if(finishing.current)return;
    finishing.current=true;
    try{await finishGroupOnce();}finally{finishing.current=false;}
  }
  async function finishGroupOnce(){
    const index=session;
    let added=0, skipped=0;
    if(mode!=="review"){
      try{
        // Words the learner marked as already known get no review card.
        const known=await knownIds(db,group.vocabIds);
        skipped=known.size;
        added=await scheduleLearnedWords(db,group.vocabIds.filter(id=>!known.has(id)).map(id=>({id,level:vocab.get(id)?.hskLevel??level})));
      }
      catch{setNotice("Chưa thêm được từ vào lịch ôn. Tiến độ bài vẫn được lưu.");}
    }
    await (session<groups.length-1 ? move(0,session+1,0,mode==="review"?[]:[group.id]) : move(1,session,word,mode==="review"?[]:[group.id]));
    setGroupDone({title:group.titleVi,added,skipped,index});
  }
  const question=val(section,"promptVi","promptZh","questionZh","taskVi");
  const response=val(section,"modelAnswerZh","sampleAnswerZh","basicAnswerZh","shortAnswerZh","answerZh");
  const lastWord=word===group.vocabIds.length-1;
  const rawFocus=lesson.sections[0]?.content.focusVocabIds;
  const bookWord=item?lesson.book?.words.find(w=>w.id===item.id):undefined;
  const BOOK_ROLE={ext:"Từ mở rộng của sách, trên cấp HSK 3",add:"Sách dùng từ này nhưng đề cương HSK không có; HanPath soạn mục từ",old:"Từ HSK 1-2, sách dạy thêm cách dùng này",bridge:"Từ HSK 1-2 mới so với chuẩn cũ",new:undefined} as const;
  const wordRole=bookWord?BOOK_ROLE[bookWord.kind]:item&&Array.isArray(rawFocus)&&rawFocus.includes(item.id)
    ? "Từ trọng tâm của bài"
    : lesson.id==="hp3-h6-03"&&item?.id==="v-4017"
      ? "Từ học bổ sung. Hội thoại và bài đọc về chọn mẫu không sử dụng từ này."
      : undefined;
  const dialogueLines=lessonDialogueLines(lesson,overlay);
  const readingLines=lessonReadingLines(lesson,overlay);
  const scenePassages=(kind:"speaking"|"reading")=>{
    if(kind==="speaking"&&overlay?.dialogues?.length){let n=0;return overlay.dialogues.flatMap(d=>d.lines.map((l,j)=>({id:section.id+":"+(n++),zh:l.zh,pinyin:l.py,vi:l.vi,...(l.sp?{speaker:l.sp}:{}),...(j===0?{scene:{title:d.titleVi,...(d.contextVi?{context:d.contextVi}:{})}}:{})})));}
    if(kind==="reading"&&overlay?.reading)return overlay.reading.lines.map((l,i)=>({id:section.id+":"+i,zh:l.zh,pinyin:l.py,vi:l.vi,...(i===0?{scene:{title:overlay.reading!.titleVi}}:{})}));
    return section.lines.map((l,i)=>({...l,id:section.id+":"+i}));
  };
  return <section aria-labelledby="course-lesson-title" aria-busy={saving} className="hp-chapter">
    <header className="hp-chapter-head">
      <div className="hp-chapter-crumbs"><Link className="hp-chapter-back" to={'/hsk/'+level}>Mục lục HSK {level}</Link>
        <p className="hp-chapter-folio">HSK {level} <span aria-hidden="true">/</span> Bài {String(lesson.ordinal).padStart(2,"0")}</p></div>
      <p lang="zh-Hans" className="hp-chapter-subtitle">{lesson.titleZh}</p>
      <h1 id="course-lesson-title">{lesson.titleVi}</h1>
      <TextbookFolio lesson={lesson}/>
      <p className="hp-chapter-goal">{lesson.goalVi}</p>
      <p><Link className="hp-link" to={"/practice?set=lesson:"+lesson.id}><Headphones size={16} aria-hidden="true"/>&nbsp;Nghe và đọc theo cả bài</Link></p>
      <LessonBackground lessonId={lesson.id} level={level}/>
      <TextbookNames lesson={lesson}/>
    </header>
    <nav aria-label="Các phần của bài" className="hp-chapter-toc">{lesson.sections.map((s,i)=><button type="button" key={s.id} aria-current={i===step?"step":undefined} className={done.includes(s.id)?"is-done":undefined} onClick={()=>{setGroupDone(null);void move(i);}}><span className="hp-chapter-index" aria-hidden="true">{done.includes(s.id)?<Check size={13} strokeWidth={3}/>:i+1}</span><span className="hp-chapter-label">{titles[i]??s.titleVi}</span>{done.includes(s.id)&&<span className="sr-only"> · Đã học</span>}</button>)}</nav>
    <article className="hp-chapter-body"><div className="hp-chapter-running"><h2>{titles[step]??section.titleVi}</h2>
      <label className="hp-chapter-mode"><span className="sr-only">Cách học</span><select value={mode} onChange={e=>void move(e.target.value==="quick"?0:step,session,word,[],e.target.value as typeof mode)}>
        <option value="full">Học đầy đủ</option><option value="quick">Học nhanh một nhóm từ</option><option value="review">Đọc tự do</option>
      </select></label></div>
    {groupDone&&<div className="hp-done" role="status">
      <p><b>Xong nhóm “{groupDone.title}”.</b> {mode==="review"?"Chế độ đọc tự do không thêm từ vào lịch ôn.":groupDone.added>0?`Đã thêm ${groupDone.added} từ vào lịch ôn.`:"Các từ này đã có trong lịch ôn; lịch cũ được giữ nguyên."}{mode!=="review"&&groupDone.skipped>0?` ${groupDone.skipped} từ bạn đã đánh dấu là biết rồi không được thêm.`:""}</p>
      <p className="hp-row" style={{margin:0}}><Link className="hp-btn" to={"/practice?set=group:"+lesson.id+":"+groupDone.index}><Headphones size={18} aria-hidden="true"/> Đọc liền các câu của nhóm vừa học</Link>
        <button type="button" className="hp-btn-ghost" onClick={()=>setGroupDone(null)}>Đóng</button></p>
    </div>}
    {step===0&&<div className="hp-vocab">
      <aside className="hp-vocab-rail" aria-label="Nhóm từ và từ của bài">
        <div ref={groupRow} className="hp-chips hp-chips-row hp-vocab-groups" role="group" aria-label="Nhóm từ">{groups.map((g,i)=><button key={g.id} type="button" className={"hp-chip"+(done.includes(g.id)?" is-done":"")} aria-pressed={i===session} onClick={()=>{setGroupDone(null);void move(0,i,0);}}>
          <span className="hp-vocab-gn" aria-hidden="true">{done.includes(g.id)?<Check size={12} strokeWidth={3}/>:i+1}</span><span>{g.titleVi}</span>{done.includes(g.id)&&<span className="sr-only"> (đã xong)</span>}</button>)}</div>
        <div className="hp-group-list" role="group" aria-label={"Các từ trong nhóm "+group.titleVi}>{group.vocabIds.map((id,i)=><button key={id} type="button" className={"hp-chip"+(i<word?" is-seen":"")} aria-pressed={i===word} aria-label={(vocab.get(id)?.simplified??id)+", từ "+(i+1)} onClick={()=>void move(0,session,i)}><span lang="zh-Hans" className="hp-vocab-zh">{vocab.get(id)?.simplified??"…"}</span><span className="hp-vocab-py" aria-hidden="true">{vocab.get(id)?.pinyinDisplay??""}</span></button>)}</div>
      </aside>
      <div className="hp-vocab-main">
        <p aria-live="polite" className="hp-vocab-count">Từ {word+1} trong {group.vocabIds.length}{wordRole?" · "+wordRole:""}</p>
        <div className="hp-vocab-bar" aria-hidden="true"><span style={{width:`${((word+1)/group.vocabIds.length)*100}%`}}/></div>
        {item?<WordStudy key={item.id} v={item} note={notes[item.id]} focus={textbook?{lessonId:lesson.id,...(bookWord?.sense?{sense:bookWord.sense}:{}),...(bookWord?.noteVi?{noteVi:bookWord.noteVi}:{})}:undefined}/>
          :wordState==="loading"?<p>Đang mở từ vựng…</p>:<p role="alert">Chưa tải được từ vựng. <button type="button" className={button} onClick={()=>setWordTry(n=>n+1)}>Thử lại</button></p>}
        <div className="hp-group-nav"><button type="button" className="hp-btn-ghost" disabled={word===0&&session===0} onClick={()=>void (word>0?move(0,session,word-1):move(0,session-1,groups[session-1]!.vocabIds.length-1))}>Từ trước</button>
          {lastWord?<button type="button" className="hp-btn" disabled={!item} onClick={()=>void finishGroup()}>{mode==="review"?(session<groups.length-1?"Nhóm tiếp":"Sang ngữ pháp"):"Xong nhóm này"}</button>:
          <button type="button" className="hp-btn" disabled={!item} onClick={()=>void move(0,session,word+1)}>Từ tiếp</button>}</div>
        {mode==="full"&&item&&<details className="hp-chapter-further"><summary>Luyện bằng hình ảnh</summary><div className={touchControls+" [&_button]:m-1 [&_button]:rounded-md [&_button]:border [&_button]:px-3"}><PicturePractice level={level} vocabIds={group.vocabIds}/></div></details>}
      </div>
    </div>}
    {step===1&&textbook&&<>
      <TextbookGrammar lesson={lesson} overlay={overlay}/>
      {overlay?.frames?.length?<section className="hp-block"><h3>Tự thay vào</h3>{overlay.frames.map(f=><Frame key={f.frameZh} f={f}/>)}</section>:null}
    </>}
    {step===1&&!textbook&&<>
      {focus===undefined&&<p role="status">Đang mở ngữ pháp…</p>}
      {focus?<GrammarFocus g={focus} level={level} overlay={overlay} from={lesson.titleVi}/>:focus===null&&<><p lang="zh-Hans" className="text-xl">{val(section,"pattern","patternZh")}</p><p>{val(section,"explanationVi")}</p>
        {section.lines.map((l,i)=><blockquote key={i}><p lang="zh-Hans">{l.zh}</p><p>{l.vi}</p><button type="button" className="hp-icon-btn" aria-label={"Nghe "+l.zh} onClick={()=>speakOnce(l.zh,0.8)}><Volume2 size={18} aria-hidden="true"/></button></blockquote>)}</>}
      <details className="hp-depth-one"><summary>Các điểm ngữ pháp khác trong bài</summary><ChapterGrammar ids={lesson.grammarIds}/>
        <Link className="hp-link" to={'/grammar?level='+level}>Đọc thêm ngữ pháp HSK {level}</Link></details>
    </>}
    {step===2&&<><ScenePanel lesson={lesson} sourceId={section.id} lines={dialogueLines} passages={scenePassages("speaking")} level={level} includeListening={prefs.includeListening} setId={"dialogue:"+lesson.id}/>
      {question&&<p>{question}</p>}{response&&<details><summary className="min-h-11 cursor-pointer py-2.5">Xem một cách trả lời</summary><p lang="zh-Hans">{response}</p></details>}</>}
    {step===3&&<><ScenePanel lesson={lesson} sourceId={section.id} lines={readingLines} passages={scenePassages("reading")} level={level} includeListening={prefs.includeListening} setId={"reading:"+lesson.id}/>
      {question&&<p>{question}</p>}{response&&<details><summary className="min-h-11 cursor-pointer py-2.5">Xem một cách trả lời</summary><p lang="zh-Hans">{response}</p></details>}</>}
    {step===4&&<>
      {<PairPractice lessonId={lesson.id} practiced={positions} scene={positions.pairScene??0}
        onScene={n=>{setPositions(p=>({...p,pairScene:n}));void savePractice("pairScene:"+n);}} onPracticed={key=>void savePractice(key)}/>}
      {overlay?.reflexes?.length?<section className="hp-block"><h3>Gặp tình huống, nói ngay</h3><p className="hp-muted">Đọc tình huống, tự nói thành tiếng, rồi mới mở câu mẫu để so.</p><Reflexes items={overlay.reflexes}/></section>:null}
      {textbook&&overlay&&<TextbookPractice overlay={overlay}/>}
      {section.exercises.length>0&&<h3>Bài tập của bài</h3>}
      {section.exercises.map((ex,i)=>{
      const order=orders[i]??[];
      const ready=ex.pieces ? order.length===ex.pieces.length : !!attempts[i]?.trim();
      return <section key={i} aria-label={'Bài tập '+(i+1)} className="space-y-2">
        {ex.pieces ? <>
          <p>{i+1}. {ex.prompt}</p>
          <ReorderExercise pieces={ex.pieces} order={order} onChange={next=>{
            setOrders(o=>({...o,[i]:next}));setRevealed(o=>({...o,[i]:false}));
          }}/>
        </> : <label className="block"><span>{i+1}. {ex.prompt}</span><textarea className="mt-1 block w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3" value={attempts[i]??""} onChange={e=>setAttempts(o=>({...o,[i]:e.target.value}))}/></label>}
        <button type="button" className={button} disabled={!ready&&mode!=="review"} onClick={()=>setRevealed(o=>({...o,[i]:!o[i]}))}>{revealed[i]?"Ẩn đáp án":"Đối chiếu đáp án"}</button>
        {revealed[i]&&<div role="status">{ex.pieces&&ready&&<p>{sentenceText(order.map(n=>ex.pieces![n]).join(""))===sentenceText(ex.answer) ? "Đúng thứ tự." : "Chưa đúng thứ tự. Hãy so sánh hai cách xếp."}</p>}<p lang="zh-Hans">{ex.answer}</p><p>{ex.explanationVi}</p></div>}
      </section>;
    })}</>}
    {step>0&&mode!=="review"&&<div className="hp-row"><button type="button" className="hp-btn-ghost" disabled={done.includes(section.id)} onClick={()=>void move(step,session,word,[section.id])}>{done.includes(section.id)?"Đã học phần này":"Tôi đã học phần này"}</button>
      {step<4&&<button type="button" className="hp-btn" onClick={()=>void move(step+1)}>Sang phần {titles[step+1]?.toLowerCase()}</button>}</div>}
    </article><p role="status">{notice}</p>
  </section>;
}
