import { catalogueReadingHref, watchingHref } from "./notebookResume";
import { loadCurriculumV3Index, type CurriculumV3Summary } from "@infra/data/curriculumV3";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Brain, Headphones, Layers } from "lucide-react";
import "@ui/components/learn/learn.css";
import { db, type ContentStateRecord, type LessonProgressRecord } from "@db/hanpathDb";
import { wordStates } from "@domain/learner/knownWords";
import { loadBackgroundWords } from "@infra/data/learnData";
import { useAppState } from "@ui/context/AppStateContext";
import { ERROR_CATEGORY_LABELS_VI } from "@domain/error-notebook/errorRemediationEngine";
import type { ErrorEntry } from "@domain/schemas";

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
  /** The open error noted most often, to practise again today. */
  topError?: ErrorEntry;
  /** Unfinished lessons, most recently studied first. */
  openLessons: LessonProgressRecord[];
  /** Any lesson ever opened: a profile with none is new and may pick a starting level. */
  anyLesson: boolean;
  learnedWords: number;
  reading?: ContentStateRecord;
  watching?: ContentStateRecord;
}

async function readSnapshot(): Promise<TodaySnapshot> {
  const [due, openErrors, lessons, anyLesson, learnedWords, reading, watching] = await Promise.all([
    db.fsrsCards.where("dueAt").belowOrEqual(new Date().toISOString()).count(),
    db.errors.filter((record) => record.status !== "resolved").toArray(),
    db.lessonProgress.filter((record) => record.completedAt === null).toArray(),
    db.lessonProgress.count().then((n) => n > 0),
    db.fsrsCards.where("entityType").equals("vocab").count(),
    db.contentStates.orderBy("updatedAt").reverse().filter((record) =>
      record.consumptionStatus === "reading" && !!catalogueReadingHref(record.contentType, record.contentId)).first(),
    db.contentStates.orderBy("updatedAt").reverse().filter((record) =>
      record.consumptionStatus === "watching" && record.contentType === "video" && !!watchingHref(record.contentId)).first()
  ]);
  const topError = [...openErrors].sort((a, b) => (b.occurrences - a.occurrences) || b.detectedAt.localeCompare(a.detectedAt))[0];
  return { due, errors: openErrors.length, topError, anyLesson, learnedWords, openLessons: lessons.sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt)), reading, watching };
}

interface ReadingChoice { id: string; titleVi: string; titleZh: string; hskLevel: number }
interface Featured { stories?: ReadingChoice[]; whatIfs?: ReadingChoice[] }
function lessonLabel(lesson: LessonProgressRecord) {
  const ordinal = lesson.lessonId.match(/-(\d+)$/)?.[1];
  return ordinal ? `HSK ${lesson.hskLevel}, bài ${Number(ordinal)}` : `Bài HSK ${lesson.hskLevel} đang học`;
}
interface LessonPlate {
  src: string;
  alt: string;
  caption: string;
  credit: string;
  source?: string;
  license?: { label: string; href: string };
}

// These are chapter-to-scene decisions, not a search for the first word with an image.
const lessonPlates: Readonly<Partial<Record<string, LessonPlate>>> = {
  "hp3-h1-08": {
    src: "/assets/context/editorial/noodle-counter.svg",
    alt: "Một thực khách chỉ vào hình bát mì trên thực đơn; người bán ghi món.",
    caption: "两碗面 · Hai bát mì. Khi cả hai đã chọn món, một người gọi cho cả bàn.",
    credit: "Minh họa HanPath"
  }
};

function LessonFigure({ plate, onUnavailable }: { plate: LessonPlate; onUnavailable: () => void }) {
  return <figure className="hp-folio-plate">
    <img src={plate.src} alt={plate.alt} onError={onUnavailable} className="block max-h-72 w-full object-contain" />
    <figcaption className="hp-plate-caption flex-wrap">
      <span>{plate.caption}</span>
      <small>{plate.source ? <a className="underline" href={plate.source}>{plate.credit}</a> : plate.credit}
        {plate.license && <> · <a className="underline" href={plate.license.href}>{plate.license.label}</a></>}</small>
    </figcaption>
  </figure>;
}

/** Background words (HSK 3.0 levels 1-2 missing from the HSK 2.0 lists) the learner has neither marked nor started. */
function useBackgroundLeft(on: boolean) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!on) { setLeft(null); return; }
    let live = true;
    void loadBackgroundWords().then(async (bg) => {
      const states = await wordStates(db, bg.words.map((w) => w.id));
      if (live) setLeft(bg.words.length - states.size);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [on]);
  return left;
}

export const DashboardPage: React.FC = () => {
  const [lessons,setLessons] = useState<CurriculumV3Summary[]>([]);
  useEffect(()=>{ let active=true; void loadCurriculumV3Index().then(data=>{if(active)setLessons(data.lessons);}).catch(()=>undefined);return ()=>{active=false;}; },[]);
  const { prefs, updatePrefs } = useAppState();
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
  // A learner who studied the HSK 2.0 levels 1-2 lists starts at HSK 3: unfinished level 1-2 lessons do not lead.
  const fromOldHsk2 = prefs.priorStudy === "hsk2_2010";
  const lesson = snapshot?.openLessons.find((l) => !fromOldHsk2 || l.hskLevel >= 3);
  const backgroundLeft = useBackgroundLeft(fromOldHsk2);
  const reading = snapshot?.reading;
  const watching = snapshot?.watching;
  const stories = featured?.stories ?? [];
  const ideas = featured?.whatIfs ?? [];
  const choices = [...stories.map((r) => ({ ...r, to: "/stories/" + encodeURIComponent(r.id) })),
    ...ideas.map((r) => ({ ...r, to: "/what-if?id=" + encodeURIComponent(r.id) }))];
  const choice = choices.sort((a,b) => Math.abs(a.hskLevel - level) - Math.abs(b.hskLevel - level))[0];
  const candidate = lessons.find(item => item.id === lesson?.lessonId) ?? (!lesson ? lessons.find(item => item.level === level) : undefined);
  const [unavailablePlate, setUnavailablePlate] = useState<string>();
  // A timed session is not a specific lesson. Do not pair it with a suggested lesson's picture.
  const matchedPlate = !saved && snapshot && candidate ? lessonPlates[candidate.id] : undefined;
  const plate = matchedPlate?.src === unavailablePlate ? undefined : matchedPlate;
  const resume = saved ? `/study-plan?mode=daily&mins=${saved.durationMins}` : lesson ? "/lessons/" + encodeURIComponent(lesson.lessonId) : candidate ? "/lessons/" + encodeURIComponent(candidate.id) : "/hsk/" + level;
  const status = unavailable ? "Không đọc được tiến độ trên thiết bị này." : "Đang đọc tiến độ trên thiết bị…";
  const today = new Date();
  return <article className="hp-folio">
    <header className="hp-folio-head">
      <h1>Học hôm nay</h1><time dateTime={today.toLocaleDateString("sv-SE")}>{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day:"numeric", month:"long" }).format(today)}</time>
    </header>
    <section aria-labelledby="today-lesson" className="hp-folio-spread" style={plate ? undefined : { gridTemplateColumns:"1fr", gridTemplateAreas:'"copy"' }}>
      <div className="hp-folio-copy">
        <p className="hp-folio-kicker">{saved ? "Phiên học đang dở" : candidate ? `HSK ${candidate.level} · Bài ${candidate.ordinal}` : lesson ? lessonLabel(lesson) : `Giáo trình HSK ${level}`}</p>
        <h2 id="today-lesson">{saved ? saved.stepTitleVi : candidate?.titleVi ?? (lesson ? lessonLabel(lesson) : "Mở giáo trình của bạn")}</h2>
        {!saved && candidate && <p className="hp-folio-zh" lang="zh-Hans">{candidate.titleZh}</p>}
        <p className="hp-folio-summary">{saved ? `Phiên ${saved.durationMins} phút, bước ${saved.stepIdx + 1} trong ${saved.totalSteps}.` : lesson ? "Mở lại bài tại vị trí đã lưu." : snapshot ? candidate?.goalVi ?? "Chọn một bài trong mục lục để bắt đầu." : status}</p>
        <Link className="hp-folio-cta" to={resume}>{saved || lesson ? "Tiếp tục học" : candidate ? "Mở bài đầu tiên" : "Chọn bài học"} <ArrowRight size={17} aria-hidden="true" /></Link>
        <p><Link className="hp-folio-link" to={"/hsk/"+level}>Mở giáo trình</Link></p>
      </div>
      {plate && <LessonFigure plate={plate} onUnavailable={()=>setUnavailablePlate(plate.src)} />}
    </section>
    {snapshot && prefs.priorStudy === undefined && level <= 3 && <section className="hp-card" aria-labelledby="prior-study">
      <h2 id="prior-study">Bạn đã học HSK 2 theo giáo trình cũ?</h2>
      <p className="hp-muted">Nếu đã học, HanPath bắt đầu từ HSK 3 theo chuẩn 3.0. Mỗi bài chỉ nhắc những từ HSK 1–2 mới mà giáo trình cũ (2010) chưa có. Không có bài kiểm tra, và đổi lại được ở trang Từ nền.</p>
      <div className="hp-row">
        <button type="button" className="hp-btn" onClick={() => void updatePrefs({ priorStudy: "hsk2_2010", currentEstimatedLevel: level < 3 ? 3 : level })}>Đã học HSK 2 cũ</button>
        <button type="button" className="hp-btn-ghost" onClick={() => void updatePrefs({ priorStudy: "none" })}>Chưa học</button>
      </div>
    </section>}
    {snapshot && !snapshot.anyLesson && !saved && prefs.priorStudy !== undefined && <section className="hp-card" aria-labelledby="pick-level">
      <h2 id="pick-level">Bắt đầu từ cấp nào?</h2>
      <p className="hp-muted">Mới học thì bắt đầu từ HSK 1. Không cần làm bài kiểm tra; có thể đổi bất cứ lúc nào.</p>
      <div className="hp-chips" role="group" aria-label="Chọn cấp bắt đầu">{([1,2,3,4,5,6] as const).map(n=><button key={n} type="button" className="hp-chip" aria-pressed={level===n} onClick={()=>void updatePrefs({currentEstimatedLevel:n})}>HSK {n}</button>)}</div>
    </section>}
    <section className="hp-card" aria-labelledby="today-plan">
      <h2 id="today-plan">Hôm nay</h2>
      <ul className="hp-list">
        <li><Link to="/review"><span><Brain size={17} aria-hidden="true" style={{display:"inline",marginRight:6}}/>{snapshot ? snapshot.due ? `Ôn ${snapshot.due} thẻ đến hạn` : "Không có thẻ đến hạn" : "Ôn tập"}</span><ArrowRight size={16} aria-hidden="true"/></Link></li>
        {backgroundLeft !== null && backgroundLeft > 0 && <li><Link to="/words/background"><span><Layers size={17} aria-hidden="true" style={{display:"inline",marginRight:6}}/>Từ nền HSK 1–2: còn {backgroundLeft} từ chưa xem</span><ArrowRight size={16} aria-hidden="true"/></Link></li>}
        {snapshot?.topError && <li><Link to={"/errors?entry=" + encodeURIComponent(snapshot.topError.id)}><span><Brain size={17} aria-hidden="true" style={{display:"inline",marginRight:6}}/>Sửa lỗi đã ghi: {ERROR_CATEGORY_LABELS_VI[snapshot.topError.category]}</span><ArrowRight size={16} aria-hidden="true"/></Link></li>}
        <li><Link to={resume}><span><Layers size={17} aria-hidden="true" style={{display:"inline",marginRight:6}}/>{lesson ? "Học tiếp nhóm từ đang dở" : "Học nhóm từ đầu tiên"}</span><ArrowRight size={16} aria-hidden="true"/></Link></li>
        <li><Link to={lesson ? "/practice?set=lesson:"+lesson.lessonId : "/practice?set=learned"}><span><Headphones size={17} aria-hidden="true" style={{display:"inline",marginRight:6}}/>{lesson ? "Nghe và đọc theo câu của bài đang học" : "Nghe và đọc theo câu của từ đã học"}</span><ArrowRight size={16} aria-hidden="true"/></Link></li>
        {snapshot && snapshot.learnedWords > 0 && lesson && <li><Link to="/practice?set=learned"><span><Headphones size={17} aria-hidden="true" style={{display:"inline",marginRight:6}}/>Đọc câu của {snapshot.learnedWords} từ đã học</span><ArrowRight size={16} aria-hidden="true"/></Link></li>}
      </ul>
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
