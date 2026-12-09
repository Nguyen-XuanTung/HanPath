import { catalogueReadingHref, watchingHref } from "./notebookResume";
import { loadCurriculumV3Index, type CurriculumV3Summary } from "@infra/data/curriculumV3";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Headphones } from "lucide-react";
import { db, type ContentStateRecord, type LessonProgressRecord } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";

interface DailyMark { dateKey: string; durationMins: number; stepIdx: number; totalSteps: number; stepTitleVi: string }
const minutes = [5, 10, 15, 30] as const;
function dailyMark(): DailyMark | null {
  try {
    const value = JSON.parse(localStorage.getItem("hanpath_daily_progress_v1") ?? "null") as (Partial<DailyMark> & { finished?: boolean }) | null;
    if (!value || value.finished || value.dateKey !== new Date().toISOString().slice(0, 10)
      || typeof value.durationMins !== "number" || value.durationMins < 5 || value.durationMins > 180
      || typeof value.stepIdx !== "number" || !Number.isInteger(value.stepIdx) || value.stepIdx < 0
      || typeof value.totalSteps !== "number" || !Number.isInteger(value.totalSteps) || value.totalSteps <= value.stepIdx
      || typeof value.stepTitleVi !== "string") return null;
    return value as DailyMark;
  } catch { return null; }
}

interface TodaySnapshot {
  due: number;
  errors: number;
  lesson?: LessonProgressRecord;
  reading?: ContentStateRecord;
  watching?: ContentStateRecord;
}

async function readSnapshot(): Promise<TodaySnapshot> {
  const [due, errors, lessons, reading, watching] = await Promise.all([
    db.fsrsCards.where("dueAt").belowOrEqual(new Date().toISOString()).count(),
    db.errors.filter((record) => record.status !== "resolved").count(),
    db.lessonProgress.filter((record) => record.completedAt === null).toArray(),
    db.contentStates.orderBy("updatedAt").reverse().filter((record) =>
      record.consumptionStatus === "reading" && !!catalogueReadingHref(record.contentType, record.contentId)).first(),
    db.contentStates.orderBy("updatedAt").reverse().filter((record) =>
      record.consumptionStatus === "watching" && record.contentType === "video" && !!watchingHref(record.contentId)).first()
  ]);
  return { due, errors, lesson: lessons.sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt))[0], reading, watching };
}

interface ReadingChoice { id: string; titleVi: string; titleZh: string; hskLevel: number }
interface Featured { stories?: ReadingChoice[]; whatIfs?: ReadingChoice[] }
function lessonLabel(lesson: LessonProgressRecord) {
  const ordinal = lesson.lessonId.match(/-(\d+)$/)?.[1];
  return ordinal ? `HSK ${lesson.hskLevel}, bài ${Number(ordinal)}` : `Bài HSK ${lesson.hskLevel} đang học`;
}
function ReadingPlate() {
  return <figure className="hp-folio-plate">
    <svg viewBox="0 0 540 318" aria-labelledby="folio-art-title" role="img" preserveAspectRatio="xMidYMid meet">
      <title id="folio-art-title">Cuốn sách mở và tách trà cạnh cửa sổ. Bên kia sông, một người đang đi qua cầu đá giữa những mái ngói.</title>
      <defs>
        <clipPath id="folio-window"><path d="M27 234V89Q55 23 142 20H418Q486 34 511 87V234Z"/></clipPath>
        <pattern id="folio-tile" width="10" height="6" patternUnits="userSpaceOnUse"><path d="M0 5h10M2 0 0 5m10-5L8 5" fill="none" className="lightline" strokeWidth=".8"/></pattern>
        <pattern id="folio-page" width="7" height="9" patternUnits="userSpaceOnUse"><path d="M1 2h3m-2 2h3m-4 2h3" fill="none" className="inkline" strokeWidth=".7"/></pattern>
      </defs>
      <g clipPath="url(#folio-window)">
        <path className="wash" d="M0 0h540v250H0z"/>
        <circle cx="352" cy="77" r="24" fill="#bd7657" opacity=".75"/>
        <path className="hill" d="M0 148q36-8 69-44l15 11 51-47 44 36 15-12 44 24 59-58 37 27 17-12 68 45 41-34 60 43v65H0z"/>
        <path className="far" d="M0 146q67-21 108-10l40-22 58 14 43-20 32 13 34-9 69 22 44-14 112 28v33H0z"/>
        <path className="water" d="M0 147q129-2 222 15t318-13v114H0z"/>
        <g fill="none" className="lightline" strokeWidth="1.5" strokeLinecap="round"><path d="M38 177q42-4 88-1m16 4 43 2m78 4 51-2m40 4 42-1m18 7 62-2M77 199l49-1m94 4 41-2m49 5 80-3M104 212l75 1m184 7 46-1"/></g>
        <g className="page"><path d="M52 117h69v37H52zM113 121h51v34h-51zM366 125h64v29h-64zM426 114h56v44h-56z"/></g>
        <g className="ink"><path d="m38 121 18-9 21-16 27 4 19 15 8 3-8 4-66-2zM103 125l17-6 15-14 19 6 11 9 12 4-6 3zM356 128l20-11 13-10 20 4 9 8 21 7-6 3zM416 117l21-11 12-13 16 3 17 14 10 4-5 5z"/><path d="M62 131h10v21H62zm24 0h9v11h-9zm47 3h8v19h-8zm244 0h10v14h-10zm20 0h8v19h-8zm44-8h7v12h-7zm18 0h10v28h-10z"/></g>
        <g fill="url(#folio-tile)"><path d="m48 117 30-20 24 5 20 16zm67 7 22-17 26 16zm249 2 26-17 36 17zm62-12 24-19 32 20z"/></g>
        <path className="far" fillRule="evenodd" d="M131 160q34-4 65-23 36-21 76-17 43 3 91 29l31 4v9h-52q-13-24-44-29-39-6-57 33l-110 3zm124 3q15-26 40-22 23 3 34 22z"/>
        <path d="M131 157q40-4 62-18 42-26 81-21 34 4 87 27l33 5" fill="none" className="inkline" strokeWidth="3"/>
        <g className="inkline" fill="none" strokeWidth="1.5"><path d="m180 144-1-7m23-5-1-8m24-2v-8m23 3v-9m23 10 1-8m23 12 1-9m21 16 1-9m21 18 2-8"/><path d="M276 116q-2-8 1-14l6-1 3 8m-8-2-4 9m6-7 4 9"/></g><circle cx="280" cy="98" r="3" className="ink"/>
        <path className="ink" d="M13 181q40-31 60-93 3-12 4-34l4 1q2 17-1 32 12-11 27-11l1 2q-16 4-28 20-9 36-35 68 29-16 49-14l1 2q-26 2-58 28l-22 17z"/>
        <g className="far">{[[75,69,-14],[83,72,32],[93,76,62],[69,98,-42],[59,119,-36],[88,151,56],[52,158,-25]].map(([x,y,a])=><g key={x} transform={'translate('+x+' '+y+') rotate('+a+')'}><path d="M0 0Q-10-7-6-20 2-12 0 0zm1-1q0-15 9-21Q12-10 1-1z"/></g>)}</g>
      </g>
      <path d="M25 234h489" fill="none" className="inkline" strokeWidth="2"/>
      <path className="wood" d="m14 242 501-2 16 40-104 5-357-3-52-9z"/>
      <path className="ink" d="m81 262 75-35 55 10 69-11 50 33-5 8-85 17-23-4-48 3-84-14z"/>
      <path className="page" d="M86 259q37-25 69-36 26 2 54 12l4 41q-59-18-127-17zm127-24q40-15 65-12l45 34q-62 0-106 19z"/>
      <path d="m101 252 53-23 40 10 5 25q-41-13-98-12zm129-14 44-10 32 23q-37 1-76 14z" fill="url(#folio-page)"/>
      <path d="m205 237 7 38 4 3 10-4m-134-9q72-4 116 13m8 2q51-17 108-17" className="inkline" fill="none" strokeWidth="1.4"/>
      <ellipse cx="383" cy="260" rx="37" ry="8" className="far"/><path className="inkline" fill="none" strokeWidth="5" d="M401 236q21-11 20 2-1 11-20 13"/>
      <path className="page" d="M354 230q2 23 13 27 13 5 26-1 10-7 13-26z"/><ellipse cx="380" cy="230" rx="26" ry="6" className="ink"/><ellipse cx="380" cy="230" rx="21" ry="3" className="umber"/>
      <path d="M375 218q-8-9 0-17m9 17q9-10 1-15" fill="none" className="lightline" strokeWidth="2" strokeLinecap="round"/>
    </svg>
    <figcaption className="hp-plate-caption"><span lang="zh-Hans">窗边</span><span>chuāngbiān · bên cửa sổ</span></figcaption>
  </figure>;
}

export const DashboardPage: React.FC = () => {
  const [lessons,setLessons] = useState<CurriculumV3Summary[]>([]);
  useEffect(()=>{ let active=true; void loadCurriculumV3Index().then(data=>{if(active)setLessons(data.lessons);}).catch(()=>undefined);return ()=>{active=false;}; },[]);
  const { prefs } = useAppState();
  const [duration, setDuration] = useState<number>(() => minutes.some((n) => n === prefs.dailyMinutes) ? prefs.dailyMinutes : 15);
  const [saved] = useState(dailyMark);
  const [snapshot, setSnapshot] = useState<TodaySnapshot | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [featured, setFeatured] = useState<Featured | null>(null);
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    void readSnapshot().then((data) => { if (active) setSnapshot(data); })
      .catch(() => { if (active) setUnavailable(true); });
    void fetch("/data/discovery/featured-today.json", { signal: abort.signal })
      .then(async (r) => { if (!r.ok) return null; return await r.json() as Featured; })
      .then((data) => { if (active) setFeatured(data); }).catch(() => undefined);
    return () => { active = false; abort.abort(); };
  }, []);

  const level = prefs.currentEstimatedLevel;
  const lesson = snapshot?.lesson;
  const reading = snapshot?.reading;
  const watching = snapshot?.watching;
  const stories = featured?.stories ?? [];
  const ideas = featured?.whatIfs ?? [];
  const choices = [...stories.map((r) => ({ ...r, to: "/stories/" + encodeURIComponent(r.id) })),
    ...ideas.map((r) => ({ ...r, to: "/what-if?id=" + encodeURIComponent(r.id) }))];
  const choice = choices.sort((a,b) => Math.abs(a.hskLevel - level) - Math.abs(b.hskLevel - level))[0];
  const candidate = lessons.find(item => item.id === lesson?.lessonId) ?? (!lesson ? lessons.find(item => item.level === level) : undefined);
  const resume = saved ? `/study-plan?mode=daily&mins=${saved.durationMins}` : lesson ? "/lessons/" + encodeURIComponent(lesson.lessonId) : candidate ? "/lessons/" + encodeURIComponent(candidate.id) : "/hsk/" + level;
  const status = unavailable ? "Không đọc được tiến độ trên thiết bị này." : "Đang đọc tiến độ trên thiết bị…";
  const today = new Date();
  return <article className="hp-folio">
    <header className="hp-folio-head">
      <h1>Học hôm nay</h1><time dateTime={today.toLocaleDateString("sv-SE")}>{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day:"numeric", month:"long" }).format(today)}</time>
    </header>
    <section aria-labelledby="today-lesson" className="hp-folio-spread">
      <div className="hp-folio-copy">
        <p className="hp-folio-kicker">{saved ? "Phiên học đang dở" : candidate ? `HSK ${candidate.level} · Bài ${candidate.ordinal}` : lesson ? lessonLabel(lesson) : `Giáo trình HSK ${level}`}</p>
        <h2 id="today-lesson">{saved ? saved.stepTitleVi : candidate?.titleVi ?? (lesson ? lessonLabel(lesson) : "Mở giáo trình của bạn")}</h2>
        {!saved && candidate && <p className="hp-folio-zh" lang="zh-Hans">{candidate.titleZh}</p>}
        <p className="hp-folio-summary">{saved ? `Phiên ${saved.durationMins} phút, bước ${saved.stepIdx + 1} trong ${saved.totalSteps}.` : lesson ? "Mở lại bài tại vị trí đã lưu." : snapshot ? candidate?.goalVi ?? "Chọn một bài trong mục lục để bắt đầu." : status}</p>
        <Link className="hp-folio-cta" to={resume}>{saved || lesson ? "Tiếp tục học" : candidate ? "Mở bài đầu tiên" : "Chọn bài học"} <ArrowRight size={17} aria-hidden="true" /></Link>
        <p><Link className="hp-folio-link" to={"/hsk/"+level}>Mở giáo trình</Link></p>
      </div>
      <ReadingPlate />
    </section>
    <section className="hp-folio-time" aria-label="Học theo thời lượng">
      <h3>Bạn có bao nhiêu thời gian?</h3>
      <div role="group" aria-label="Chọn thời lượng">{minutes.map(n=><button type="button" key={n} aria-pressed={n===duration} onClick={()=>setDuration(n)}>{n} phút</button>)}</div>
      <Link className="hp-folio-link" to={`/study-plan?mode=daily&mins=${duration}`}>Bắt đầu học ngay <ArrowRight size={15} aria-hidden="true" /></Link>
    </section>
    <div className="hp-folio-lower">
      {choice && <section className="hp-folio-reading" aria-labelledby="today-discover"><p className="hp-folio-kicker">Gợi ý đọc · HSK {choice.hskLevel}</p><h2 id="today-discover">{choice.titleVi}</h2><p lang="zh-Hans">{choice.titleZh}</p><Link className="hp-folio-link" to={choice.to}>Đọc bài này <ArrowRight size={15} aria-hidden="true"/></Link></section>}
      <section aria-labelledby="today-review"><h2 id="today-review">Nội dung cần ôn hôm nay</h2>
        <p>{snapshot ? snapshot.due ? `${snapshot.due} thẻ đã đến lịch ôn.` : "Hiện không có thẻ đến hạn." : status}</p>
        <Link className="hp-folio-link" to="/review">Mở phần ôn tập</Link>
        <h3>Kiến thức đang yếu cần khắc phục</h3><p className="hp-folio-note">{snapshot ? snapshot.errors ? `Còn ${snapshot.errors} lỗi đã lưu để tập lại.` : "Chưa có lỗi nào đang chờ luyện lại." : status}</p><Link className="hp-folio-link" to="/errors">Mở sổ lỗi sai</Link>
      </section>
    </div>
    {(reading || watching) && <section aria-label="Tiếp tục khám phá"><h2 className="text-xl">Đang đọc và xem</h2>
      {reading && <p><Link to={catalogueReadingHref(reading.contentType,reading.contentId)!} className="hp-folio-link"><BookOpen size={17} />Đọc tiếp {reading.contentType==="what_if" ? "What If" : reading.contentType==="story" || reading.contentType==="serial" ? "truyện" : "bài khám phá"} HSK {reading.hskLevel}</Link></p>}
      {watching && <p><Link to={watchingHref(watching.contentId)!} className="hp-folio-link"><Headphones size={17}/>Xem tiếp video HSK {watching.hskLevel}</Link></p>}</section>}
    <footer className="hp-folio-footer"><Link className="hp-folio-link" to="/placement-test">Kiểm tra đầu vào</Link><Link className="hp-folio-link" to="/analytics">Xem tiến độ</Link><Link className="hp-folio-link" to="/discover">Mở thư viện</Link></footer>
  </article>;
};
