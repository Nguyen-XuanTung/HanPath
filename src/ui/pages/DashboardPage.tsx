import { catalogueReadingHref, watchingHref } from "./notebookResume";
import { loadCurriculumV3Index, loadTextbookCourse, type CurriculumV3Summary } from "@infra/data/curriculumV3";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Brain, Headphones, Layers, PenLine, type LucideIcon } from "lucide-react";
import "@ui/components/learn/learn.css";
import { db, type ContentStateRecord, type LessonProgressRecord } from "@db/hanpathDb";
import { wordStates } from "@domain/learner/knownWords";
import { loadBackgroundWords } from "@infra/data/learnData";
import { useAppState } from "@ui/context/AppStateContext";
import { ERROR_CATEGORY_LABELS_VI } from "@domain/error-notebook/errorRemediationEngine";
import type { ErrorEntry } from "@domain/schemas";
import { lessonPlace, partsDone, STEP_TITLES, stepTitles } from "@ui/components/curriculumV3/lessonSteps";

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
  /** Finished lessons, to suggest the first lesson not finished yet. */
  done: Set<string>;
  learnedWords: number;
  reading?: ContentStateRecord;
  watching?: ContentStateRecord;
}

async function readSnapshot(): Promise<TodaySnapshot> {
  const [due, openErrors, lessons, anyLesson, learnedWords, reading, watching, done] = await Promise.all([
    db.fsrsCards.where("dueAt").belowOrEqual(new Date().toISOString()).count(),
    db.errors.filter((record) => record.status !== "resolved").toArray(),
    db.lessonProgress.filter((record) => record.completedAt === null).toArray(),
    db.lessonProgress.count().then((n) => n > 0),
    db.fsrsCards.where("entityType").equals("vocab").count(),
    db.contentStates.orderBy("updatedAt").reverse().filter((record) =>
      record.consumptionStatus === "reading" && !!catalogueReadingHref(record.contentType, record.contentId)).first(),
    db.contentStates.orderBy("updatedAt").reverse().filter((record) =>
      record.consumptionStatus === "watching" && record.contentType === "video" && !!watchingHref(record.contentId)).first(),
    db.lessonProgress.filter((record) => record.completedAt !== null).primaryKeys()
  ]);
  const topError = [...openErrors].sort((a, b) => (b.occurrences - a.occurrences) || b.detectedAt.localeCompare(a.detectedAt))[0];
  return { due, errors: openErrors.length, topError, anyLesson, done: new Set(done.map(String)), learnedWords, openLessons: lessons.sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt)), reading, watching };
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

/** One row of the day's list: what to do, and one short line about it. */
function Task({ to, icon: Icon, title, detail, zh, due }: { to: string; icon: LucideIcon; title: string; detail?: string; zh?: string; due?: boolean }) {
  return <li><Link to={to}>
    <Icon size={18} aria-hidden="true" />
    <span><b>{title}</b>{zh && <span lang="zh-Hans"> {zh}</span>}{detail && <small className={due ? "is-due" : undefined}>{detail}</small>}</span>
    <ArrowRight size={16} aria-hidden="true" />
  </Link></li>;
}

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
  const [state, setState] = useState<{ read: boolean; left: number | null }>({ read: false, left: null });
  useEffect(() => {
    if (!on) return;
    let live = true;
    void loadBackgroundWords().then(async (bg) => {
      const states = await wordStates(db, bg.words.map((w) => w.id));
      if (live) setState({ read: true, left: bg.words.length - states.size });
    }).catch(() => { if (live) setState({ read: true, left: null }); });
    return () => { live = false; };
  }, [on]);
  return { left: on && state.read ? state.left : null, settled: !on || state.read };
}

export const DashboardPage: React.FC = () => {
  const [lessons,setLessons] = useState<CurriculumV3Summary[] | null>(null);
  // HSK 3 follows 新HSK教程3: its lessons come first, so they are the ones suggested at level 3.
  useEffect(()=>{ let active=true; void Promise.all([loadCurriculumV3Index(), loadTextbookCourse().catch(()=>null)]).then(([data,book])=>{if(active)setLessons([...(book?.lessons??[]),...data.lessons]);}).catch(()=>{if(active)setLessons([]);});return ()=>{active=false;}; },[]);
  const { prefs, loaded, updatePrefs } = useAppState();
  const [duration, setDuration] = useState<number>(() => minutes.some((n) => n === prefs.dailyMinutes) ? prefs.dailyMinutes : 15);
  // The saved daily time arrives with the preferences, after the first render.
  const savedMinutes = loaded && minutes.some((n) => n === prefs.dailyMinutes) ? prefs.dailyMinutes : undefined;
  const [syncedMinutes, setSyncedMinutes] = useState<number>();
  if (savedMinutes !== undefined && savedMinutes !== syncedMinutes) { setSyncedMinutes(savedMinutes); setDuration(savedMinutes); }
  const [saved] = useState(dailyMark);
  const [read, setSnapshot] = useState<TodaySnapshot | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [featured, setFeatured] = useState<Featured | null>(null);
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    void readSnapshot().then((data) => { if (active) setSnapshot(data); })
      .catch(() => { if (active) setUnavailable(true); });
    void fetch("/data/discovery/featured-today.json", { signal: abort.signal })
      .then(async (r) => { if (!r.ok) return {}; return await r.json() as Featured; })
      .then((data) => { if (active) setFeatured(data); }).catch(() => { if (active) setFeatured((f) => f ?? {}); });
    // A slow suggestion does not hold the page back.
    const wait = setTimeout(() => { if (active) setFeatured((f) => f ?? {}); }, 1500);
    return () => { active = false; abort.abort(); clearTimeout(wait); };
  }, []);

  // Until the saved preferences are read, the defaults would pick the wrong lesson and ask the prior-study question.
  const snapshot = loaded ? read : null;
  const level = prefs.currentEstimatedLevel;
  // A learner who studied the HSK 2.0 levels 1-2 lists starts at HSK 3: unfinished level 1-2 lessons do not lead.
  const fromOldHsk2 = prefs.priorStudy === "hsk2_2010";
  // At HSK 3 an unfinished lesson of the earlier HanPath path does not lead; it is listed below the plan instead.
  const textbookLevel = level === 3 && Boolean(lessons?.some((l) => l.id.startsWith("nhsk2026-")));
  const leads = (l: LessonProgressRecord) => (!fromOldHsk2 || l.hskLevel >= 3) && !(textbookLevel && l.lessonId.startsWith("hp3-h3-"));
  const lesson = snapshot?.openLessons.find(leads);
  const oldOpen = textbookLevel ? snapshot?.openLessons.find((l) => l.lessonId.startsWith("hp3-h3-")) : undefined;
  const background = useBackgroundLeft(loaded && fromOldHsk2);
  const backgroundLeft = background.left;
  // Everything the first screen shows is read before it is drawn, so nothing moves once it appears.
  // Without device storage the page still opens, with the course link and a note.
  const ready = (Boolean(snapshot) || unavailable) && lessons !== null && featured !== null && background.settled;
  const reading = snapshot?.reading;
  const watching = snapshot?.watching;
  const stories = featured?.stories ?? [];
  const ideas = featured?.whatIfs ?? [];
  const choices = [...stories.map((r) => ({ ...r, to: "/stories/" + encodeURIComponent(r.id) })),
    ...ideas.map((r) => ({ ...r, to: "/what-if?id=" + encodeURIComponent(r.id) }))];
  const choice = choices.sort((a,b) => Math.abs(a.hskLevel - level) - Math.abs(b.hskLevel - level))[0];
  const candidate = snapshot && lessons ? lessons.find(item => item.id === lesson?.lessonId)
    ?? (!lesson ? lessons.find(item => item.level === level && !snapshot.done.has(item.id)) ?? lessons.find(item => item.level === level) : undefined) : undefined;
  const [unavailablePlate, setUnavailablePlate] = useState<string>();
  // A timed session is not a specific lesson. Do not pair it with a suggested lesson's picture.
  const matchedPlate = !saved && snapshot && candidate ? lessonPlates[candidate.id] : undefined;
  const plate = matchedPlate?.src === unavailablePlate ? undefined : matchedPlate;
  const resume = saved ? `/study-plan?mode=daily&mins=${saved.durationMins}` : lesson ? "/lessons/" + encodeURIComponent(lesson.lessonId) : candidate ? "/lessons/" + encodeURIComponent(candidate.id) : "/hsk/" + level;
  const status = unavailable ? "Không đọc được tiến độ trên thiết bị này." : "Đang đọc tiến độ trên thiết bị…";
  // A 3.0 lesson in progress says where it reopens and shows its five parts.
  const place = !saved && (lesson?.lessonId.startsWith("hp3-") || lesson?.lessonId.startsWith("nhsk2026-")) ? lesson : undefined;
  const done = place ? partsDone(place) : 0;
  const summary = saved ? `Phiên ${saved.durationMins} phút, bước ${saved.stepIdx + 1} trong ${saved.totalSteps}.`
    : place ? `Mở lại đúng chỗ đang học: ${lessonPlace(place)}.` : lesson ? "Mở lại bài tại vị trí đã lưu."
      : snapshot ? candidate?.goalVi ?? "Chọn một bài trong mục lục để bắt đầu." : status;
  const today = new Date();
  return <article className="hp-folio hp-home">
    <header className="hp-folio-head">
      <h1>Học hôm nay</h1><time dateTime={today.toLocaleDateString("sv-SE")}>{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day:"numeric", month:"long" }).format(today)}</time>
    </header>
    {!ready ? <div className="hp-home-grid"><p className="hp-folio-summary" role="status">{status}</p></div> : <>
    <div className="hp-home-grid">
      <section aria-labelledby="today-lesson" className="hp-home-lesson">
        <p className="hp-folio-kicker">{saved ? "Phiên học đang dở" : candidate ? `HSK ${candidate.level}${candidate.id.startsWith("nhsk2026-") ? " · 新HSK教程3" : ""} · Bài ${candidate.ordinal}${lesson ? " · đang học" : ""}` : lesson ? lessonLabel(lesson) : `Giáo trình HSK ${level}`}</p>
        <h2 id="today-lesson">{saved ? saved.stepTitleVi : candidate?.titleVi ?? (lesson ? lessonLabel(lesson) : snapshot ? "Mở giáo trình của bạn" : "Đang mở bài học…")}</h2>
        {!saved && candidate && <p className="hp-folio-zh" lang="zh-Hans">{candidate.titleZh}</p>}
        <p className="hp-folio-summary">{summary}</p>
        {place && <ol className="hp-home-steps" aria-label={`Đã xong ${done} trong ${STEP_TITLES.length} phần`}>
          {stepTitles(place.lessonId).map((t, i) => <li key={t} title={t} className={(place.completedSteps.includes(i + 1) ? "is-done" : "") + (place.currentStep === i + 1 ? " is-now" : "")}><span className="sr-only">{t}</span></li>)}
        </ol>}
        <div className="hp-home-actions">
          <Link className="hp-folio-cta" to={resume}>{saved || lesson ? "Tiếp tục học" : candidate ? "Mở bài đầu tiên" : "Chọn bài học"} <ArrowRight size={17} aria-hidden="true" /></Link>
          <Link className="hp-folio-link" to={"/hsk/"+level}>Mở giáo trình</Link>
        </div>
        {plate && <LessonFigure plate={plate} onUnavailable={()=>setUnavailablePlate(plate.src)} />}
      </section>
      <section aria-labelledby="today-plan" className="hp-home-plan">
        <h2 id="today-plan">Ôn, luyện và đọc</h2>
        <ul className="hp-home-tasks">
          <Task to="/review" icon={Brain} title="Ôn tập" detail={snapshot ? snapshot.due ? `${snapshot.due} thẻ đến hạn` : "Không có thẻ đến hạn" : undefined} due={Boolean(snapshot?.due)} />
          {backgroundLeft !== null && backgroundLeft > 0 && <Task to="/words/background" icon={Layers} title="Bù HSK 1-2" detail={`Còn ${backgroundLeft} từ chưa xem, học song song với HSK 3`} />}
          {oldOpen && <Task to={"/lessons/" + oldOpen.lessonId} icon={BookOpen} title="Bài HanPath 3.0 đang dở" detail={lessonLabel(oldOpen)} />}
          {snapshot?.topError && <Task to={"/errors?entry=" + encodeURIComponent(snapshot.topError.id)} icon={PenLine} title="Sửa lỗi đã ghi" detail={ERROR_CATEGORY_LABELS_VI[snapshot.topError.category]} />}
          <Task to={lesson ? "/practice?set=lesson:"+lesson.lessonId : "/practice?set=learned"} icon={Headphones} title="Nghe và đọc theo" detail={lesson ? "Câu của bài đang học" : "Câu của từ đã học"} />
          {snapshot && snapshot.learnedWords > 0 && lesson && <Task to="/practice?set=learned" icon={Headphones} title={`Đọc câu của ${snapshot.learnedWords} từ đã học`} />}
          {reading && <Task to={catalogueReadingHref(reading.contentType,reading.contentId)!} icon={BookOpen} title={`Đọc tiếp ${reading.contentType==="what_if" ? "What If" : reading.contentType==="story" || reading.contentType==="serial" ? "truyện" : "bài khám phá"}`} detail={`HSK ${reading.hskLevel}`} />}
          {watching && <Task to={watchingHref(watching.contentId)!} icon={Headphones} title="Xem tiếp video" detail={`HSK ${watching.hskLevel}`} />}
          {choice && <Task to={choice.to} icon={BookOpen} title={choice.titleVi} zh={choice.titleZh} detail={`Gợi ý đọc · HSK ${choice.hskLevel}`} />}
        </ul>
      </section>
    </div>
    {snapshot && prefs.priorStudy === undefined && level <= 3 && <section className="hp-card" aria-labelledby="prior-study">
      <h2 id="prior-study">Bạn đã học HSK 2 theo giáo trình cũ?</h2>
      <p className="hp-muted">Nếu đã học, HanPath bắt đầu từ HSK 3 theo chuẩn 3.0. Mỗi bài chỉ nhắc những từ HSK 1-2 mới mà giáo trình cũ (2010) chưa có. Không có bài kiểm tra, và đổi lại được ở trang Từ nền.</p>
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
    <section className="hp-folio-time" aria-label="Học theo thời lượng">
      <h3>Bạn có bao nhiêu thời gian?</h3>
      <div role="group" aria-label="Chọn thời lượng">{minutes.map(n=><button type="button" key={n} aria-pressed={n===duration} onClick={()=>setDuration(n)}>{n} phút</button>)}</div>
      <Link className="hp-folio-link" to={`/study-plan?mode=daily&mins=${duration}`}>Bắt đầu học ngay <ArrowRight size={15} aria-hidden="true" /></Link>
    </section>
    <footer className="hp-folio-footer"><Link className="hp-folio-link" to="/placement-test">Kiểm tra đầu vào</Link><Link className="hp-folio-link" to="/analytics">Xem tiến độ</Link><Link className="hp-folio-link" to="/discover">Mở thư viện</Link></footer>
    </>}
  </article>;
};
