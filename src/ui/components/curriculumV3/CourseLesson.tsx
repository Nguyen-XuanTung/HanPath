import "./chapter.css";
import { ChapterGrammar, WordComponents } from "./ChapterReferences";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { db, type LessonProgressRecord } from "@db/hanpathDb";
import type { HskLevel, VocabEntry } from "@domain/schemas";
import { saveReadingEncounter } from "@domain/reader/save";
import { loadCurriculumV3Lesson, loadCurriculumV3Index, type CurriculumV3Lesson, type CurriculumV3Section } from "@infra/data/curriculumV3";
import { loadVocabForLevel } from "@infra/data/vocabLoader";
import { getCurriculumV3Targets } from "@domain/sync/curriculumV3Migration";
import { InteractiveReader } from "@ui/components/reader/InteractiveReader";
import { PicturePractice, VocabularyVisual } from "@ui/components/visualLearning";
import { AudioButton } from "@ui/components/Primitives";
import { useAppState } from "@ui/context/AppStateContext";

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
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;setData(undefined);setFailed(false);
    void Promise.all([loadCurriculumV3Lesson(id),db.lessonProgress.get(id)]).then(([lesson,p])=>{
      if(active){setRecord(p);setData(lesson);}
    }).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};
  },[id,retry]);
  if(failed)return <p role="alert">Không tải được bài học. <button type="button" className={button} onClick={()=>setRetry(v=>v+1)}>Thử lại</button></p>;
  if(data===undefined||(data&&data.id!==id))return <p role="status">Đang mở bài…</p>;
  if(!data)return <p>Không tìm thấy bài này. <Link className="inline-flex min-h-11 items-center underline" to="/hsk-hub">Mở giáo trình</Link></p>;
  return <Chapter key={data.id} lesson={data} initial={record}/>;
}

function Chapter({lesson,initial}:{lesson:CurriculumV3Lesson;initial?:LessonProgressRecord}){
  const level=lesson.level as HskLevel;
  const {prefs}=useAppState();
  const [step,setStep]=useState(clamp((initial?.currentStep??1)-1,4));
  const [session,setSession]=useState(clamp(initial?.sectionPositions?.vocabSession??0,lesson.sessions.length-1));
  const [word,setWord]=useState(clamp(initial?.sectionPositions?.vocabWord??0,(lesson.sessions[session]?.vocabIds.length??1)-1));
  const [done,setDone]=useState<string[]>(initial?.completedSections??[]);
  const [mode,setMode]=useState<"quick"|"full"|"review">(initial?.studyMode??"full");
  const moveLock=useRef(false);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  const [vocab,setVocab]=useState<Map<string,VocabEntry>>(new Map());
  const [wordState,setWordState]=useState<"loading"|"ready"|"failed">("loading");
  const [wordTry,setWordTry]=useState(0);
  const [orders,setOrders]=useState<Record<number,number[]>>({});
  const [attempts,setAttempts]=useState<Record<number,string>>({});
  const [revealed,setRevealed]=useState<Record<number,boolean>>({});
  const section=lesson.sections[step]!;
  const group=lesson.sessions[session]!;
  const item=vocab.get(group.vocabIds[word]??"");
  useEffect(()=>{let live=true;setWordState("loading");
    void loadVocabForLevel(level).then(rows=>{if(live){setVocab(new Map(rows.map(x=>[x.id,x])));setWordState(rows.length?"ready":"failed");}}).catch(()=>{if(live)setWordState("failed");});
    return()=>{live=false;};},[level,wordTry]);

  async function move(nextStep=step,nextSession=session,nextWord=word,marks:string[]=[],nextMode=mode) {
    if(moveLock.current)return;
    moveLock.current=true;setSaving(true);
    const now=new Date().toISOString();
    try {
      const written=await db.transaction("rw",db.lessonProgress,async()=>{
        const old=await db.lessonProgress.get(lesson.id);
        const ids=new Set([...(old?.completedSections??[]),...marks]);
        if(lesson.sessions.every(s=>ids.has(s.id)))ids.add(lesson.sections[0]!.id);
        const complete=lesson.sections.every(s=>ids.has(s.id));
        const row:LessonProgressRecord={...old, lessonId:lesson.id,hskLevel:level,currentStep:nextStep+1,
          completedSteps:lesson.sections.flatMap((s,i)=>ids.has(s.id)?[i+1]:[]),
          completedSections:[...ids],completedAt:old?.completedAt??(complete?now:null),lastStudiedAt:now,
          score:old?.score??0,studyMode:nextMode,sectionPositions:{...old?.sectionPositions,vocabSession:nextSession,vocabWord:nextWord}};
        await db.lessonProgress.put(row);return row;});
      setStep(nextStep);setSession(nextSession);setWord(nextWord);setMode(nextMode);
      setDone(written.completedSections??[]);setNotice(marks.length?(written.completedAt?"Đã hoàn thành bài.":"Đã lưu phần vừa học."):"");
    }catch{setNotice("Chưa lưu được tiến độ. Vị trí cũ vẫn được giữ; hãy thử chuyển lại.");}
    finally{moveLock.current=false;setSaving(false);}
  }
  async function saveWord(v:VocabEntry){
    const ex=v.basicExample;
    try{await saveReadingEncounter({sourceId:lesson.id,sourceTitle:lesson.titleVi,level,includeListening:prefs.includeListening,
      text:v.simplified,pinyin:v.pinyinDisplay,meaning:v.viMeaning,sense:{id:v.id,level,zh:v.simplified,pinyin:v.pinyinDisplay,vi:v.viMeaning},
      passage:{id:ex?.id??v.id,zh:ex?.zh??v.simplified,vi:ex?.vi??v.viMeaning,pinyin:ex?.pinyin??v.pinyinDisplay}});
      setNotice("Đã lưu từ và ngữ cảnh vào sổ tay.");
    }catch{setNotice("Không thể lưu từ. Hãy kiểm tra dung lượng của thiết bị.");}
  }
  const question=val(section,"promptVi","promptZh","questionZh","taskVi");
  const response=val(section,"modelAnswerZh","sampleAnswerZh","basicAnswerZh","shortAnswerZh","answerZh");
  const passages=section.lines.map((l,i)=>({...l,id:section.id+":"+i}));
  const lastWord=word===group.vocabIds.length-1;
  const context=item?.senses?.[0]?.usageContext;
  const example=item?.basicExample ?? item?.examples?.[0];
  const rawFocus=lesson.sections[0]?.content.focusVocabIds;
  const wordRole=item&&Array.isArray(rawFocus)&&rawFocus.includes(item.id)
    ? "Từ trọng tâm của bài"
    : lesson.id==="hp3-h6-03"&&item?.id==="v-4017"
      ? "Từ học bổ sung. Hội thoại và bài đọc về chọn mẫu không sử dụng từ này."
      : undefined;
  const nextGroup=()=>session<lesson.sessions.length-1
    ? move(0,session+1,0,mode==="review"?[]:[group.id])
    : move(1,session,word,mode==="review"?[]:[group.id]);
  return <section aria-labelledby="course-lesson-title" aria-busy={saving} className="hp-chapter">
    <header className="hp-chapter-head">
      <Link className="hp-chapter-back" to={'/hsk/'+level}>Mục lục HSK {level}</Link>
      <p className="hp-chapter-folio">HSK {level} <span aria-hidden="true">/</span> Bài {String(lesson.ordinal).padStart(2,"0")}</p>
      <h1 id="course-lesson-title">{lesson.titleVi}</h1>
      <p lang="zh-Hans" className="hp-chapter-subtitle">{lesson.titleZh}</p>
      <p className="hp-chapter-goal">{lesson.goalVi}</p>
    </header>
    <nav aria-label="Các phần của bài" className="hp-chapter-toc">{lesson.sections.map((s,i)=><button type="button" key={s.id} aria-current={i===step?"step":undefined} onClick={()=>void move(i)}><span className="hp-chapter-index" aria-hidden="true">0{i+1}</span>{s.titleVi}{done.includes(s.id)&&<span className="sr-only"> · Đã học</span>}</button>)}</nav>
    <article className="hp-chapter-body"><div className="hp-chapter-running"><h2>{section.titleVi}</h2>
      <label className="hp-chapter-mode"><span className="sr-only">Cách học</span><select value={mode} onChange={e=>void move(e.target.value==="quick"?0:step,session,word,[],e.target.value as typeof mode)}>
        <option value="full">Học đầy đủ</option><option value="quick">Học nhanh một nhóm từ</option><option value="review">Đọc tự do</option>
      </select></label></div>
    {step===0&&<>
      <div className="hp-chapter-position"><label>Nhóm từ <select aria-label="Nhóm từ" value={session} onChange={e=>void move(0,Number(e.target.value),0)}>{lesson.sessions.map((s,i)=><option key={s.id} value={i}>{i+1}/{lesson.sessions.length} · {s.vocabIds.length} từ</option>)}</select></label>
      <p aria-live="polite">Từ {word+1} trong {group.vocabIds.length}</p><progress aria-label="Vị trí trong nhóm từ" value={word+1} max={group.vocabIds.length}/></div>
      {item?<section key={item.id} data-vocab-id={item.id} className="hp-chapter-word">
        <div className="hp-chapter-spread">
          <div className="hp-chapter-plate"><VocabularyVisual level={level} vocabId={item.id}/></div>
          <div className="hp-chapter-definition">
            {wordRole&&<p className="hp-chapter-word-role">{wordRole}</p>}
            <h3 lang="zh-Hans">{item.simplified}</h3><p className="hp-chapter-pinyin">{item.pinyinDisplay}</p>
            <p className="hp-chapter-meaning">{item.viMeaning}</p><p className="hp-chapter-pos">{item.posVi}</p>
            <div className={'hp-chapter-toolrow '+touchControls}><AudioButton textZh={item.simplified} label="Nghe từ"/><button type="button" onClick={()=>void saveWord(item)}>Lưu từ để ôn</button></div>
          </div>
        </div>
        <div className="hp-chapter-notes">
          <section><h4>Cấu tạo và ghi nhớ</h4>
            {item.compoundAnalysis?.summaryVi&&<p>{item.compoundAnalysis.summaryVi}</p>}
            {item.memoryTipVi&&<p><strong>Mẹo liên tưởng: </strong>{item.memoryTipVi}</p>}
            <WordComponents key={item.id} word={item.simplified} showBasic={!item.compoundAnalysis?.summaryVi}/>
          </section>
          {example&&<section><h4>Trong câu</h4><blockquote><p lang="zh-Hans">{example.zh}</p><p className="hp-chapter-pinyin">{example.pinyin}</p><p>{example.vi}</p></blockquote>
            {context&&<p className="hp-chapter-context">{context}</p>}<div className={'hp-chapter-toolrow '+touchControls}><AudioButton textZh={example.zh} label="Nghe câu"/></div>
          </section>}
        </div>
        <details className="hp-chapter-further"><summary>Cách dùng mở rộng</summary>
          {!!item.collocations?.length&&<p>Cụm thường gặp: <span lang="zh-Hans">{item.collocations.join(" · ")}</span></p>}
          {item.commonMistake&&<p>Lưu ý: {item.commonMistake}</p>}
          <Link className="inline-flex min-h-11 items-center underline" to={'/vocabulary?q='+encodeURIComponent(item.simplified)}>Mở từ điển</Link>
          <Link className="inline-flex min-h-11 items-center underline" to={'/knowledge-map?word='+encodeURIComponent(item.id)}>Xem trong bản đồ tri thức</Link>
        </details>
      </section>:wordState==="loading"?<p>Đang mở từ vựng…</p>:<p role="alert">Chưa tải được từ vựng. <button type="button" className={button} onClick={()=>setWordTry(n=>n+1)}>Thử lại</button></p>}
      <div className="hp-chapter-turn"><button type="button" disabled={word===0&&session===0} onClick={()=>void (word>0?move(0,session,word-1):move(0,session-1,lesson.sessions[session-1]!.vocabIds.length-1))}>Từ trước</button>
        {lastWord?<button type="button" className="hp-chapter-action" disabled={!item} onClick={()=>void nextGroup()}>{(mode==="review"||done.includes(group.id)?"":"Hoàn thành nhóm · ")+(session<lesson.sessions.length-1?"Nhóm tiếp":"Sang ngữ pháp")}</button>:
        <button type="button" className="hp-chapter-action" disabled={!item} onClick={()=>void move(0,session,word+1)}>Từ tiếp</button>}</div>
      {mode==="full"&&<details className="hp-chapter-further"><summary>Luyện bằng hình ảnh</summary><div className={touchControls+" [&_button]:m-1 [&_button]:rounded-md [&_button]:border [&_button]:px-3"}><PicturePractice level={level} vocabIds={group.vocabIds}/></div></details>}
    </>}
    {step===1&&<><p lang="zh-Hans" className="text-xl">{val(section,"pattern","patternZh")}</p><p>{val(section,"explanationVi")}</p>
      {section.lines.map((l,i)=><blockquote key={i}><p lang="zh-Hans">{l.zh}</p><p>{l.vi}</p><div className={touchControls}><AudioButton textZh={l.zh}/></div></blockquote>)}
      <ChapterGrammar ids={lesson.grammarIds}/>{val(section,"commonMistakeVi")&&<p>Lỗi thường gặp: {val(section,"commonMistakeVi")}</p>}<Link className="inline-flex min-h-11 items-center underline" to={'/grammar?level='+level}>Đọc thêm ngữ pháp HSK {level}</Link></>}
    {(step===2||step===3)&&<><InteractiveReader sourceId={section.id} sourceTitle={lesson.titleVi} level={level} passages={passages} includeListening={prefs.includeListening}/>
      {question&&<p>{question}</p>}{response&&<details><summary className="min-h-11 cursor-pointer py-2.5">Xem một cách trả lời</summary><p lang="zh-Hans">{response}</p></details>}</>}
    {step===4&&section.exercises.map((ex,i)=>{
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
    })}
    {step>0&&mode!=="review"&&<button type="button" className={button} disabled={done.includes(section.id)||(step===4&&!section.exercises.every((_,i)=>revealed[i]))} onClick={()=>void move(step,session,word,[section.id])}>{done.includes(section.id)?"Đã học phần này":"Tôi đã học phần này"}</button>}
    </article><p role="status">{notice}</p>
  </section>;
}
