import { catalogueReadingHref, watchingHref } from "./notebookResume";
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
const sectionTitle = "font-serif text-xl font-semibold tracking-tight sm:text-2xl";
const textLink = "inline-flex min-h-11 items-center gap-2 font-medium text-[var(--brand-jade)] underline decoration-1 underline-offset-4";
const primaryLink = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[var(--brand-jade)] px-5 py-2 text-sm font-semibold text-white";
function lessonLabel(lesson: LessonProgressRecord) {
  const ordinal = lesson.lessonId.match(/-(\d+)$/)?.[1];
  return ordinal ? `HSK ${lesson.hskLevel}, bài ${Number(ordinal)}` : `Bài HSK ${lesson.hskLevel} đang học`;
}
export const DashboardPage: React.FC = () => {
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
  const resume = saved ? `/study-plan?mode=daily&mins=${saved.durationMins}` : lesson ? "/lessons/" + encodeURIComponent(lesson.lessonId) : "/hsk/" + level;
  const status = unavailable ? "Không đọc được tiến độ trên thiết bị này." : "Đang đọc tiến độ trên thiết bị…";
  return <article className="mx-auto max-w-4xl space-y-7 pb-4">
    <header className="border-b border-[var(--border-subtle)] pb-5">
      <p className="mb-1 text-sm text-[var(--text-secondary)]">{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p>
      <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">Học hôm nay</h1>
    </header>

    <section aria-labelledby="today-lesson" className="grid gap-5 border-l-4 border-[var(--brand-jade)] pl-4 sm:grid-cols-[1.3fr_1fr] sm:gap-8 sm:pl-6">
      <div>
        <p className="mb-2 text-sm text-[var(--text-secondary)]">{saved || lesson ? "Bài đang học dở" : snapshot ? "Bắt đầu học" : "Giáo trình của bạn"}</p>
        <h2 id="today-lesson" className={sectionTitle}>{saved ? saved.stepTitleVi : lesson ? lessonLabel(lesson) : `Giáo trình HSK ${level}`}</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{saved ? `Phiên ${saved.durationMins} phút, bước ${saved.stepIdx + 1} trong ${saved.totalSteps}.` : lesson ? "Mở lại bài tại vị trí đã lưu." : snapshot ? "Chọn bài bạn muốn bắt đầu. Lần tới có thể quay lại từ đây." : status}</p>
        <Link className={textLink} to={resume}>{saved || lesson ? "Tiếp tục học" : "Mở giáo trình"} <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className="border-t border-[var(--border-subtle)] pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
        <h3 className="mb-2 font-semibold">Bạn có bao nhiêu thời gian?</h3>
        <div role="group" aria-label="Chọn thời lượng" className="mb-2 flex flex-wrap gap-1">
          {minutes.map((n) => <button type="button" key={n} aria-pressed={n === duration} onClick={() => setDuration(n)} className={`min-h-11 min-w-11 rounded-md px-2 text-sm ${n === duration ? "bg-[var(--brand-jade-soft)] font-semibold text-[var(--brand-jade)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"}`}>{n} phút</button>)}
        </div>
        <Link to={`/study-plan?mode=daily&mins=${duration}`} className={primaryLink}>Bắt đầu học ngay <ArrowRight aria-hidden="true" size={16} /></Link>
      </div>
    </section>

    <section className="border-y border-[var(--border-subtle)] py-4 sm:grid sm:grid-cols-2 sm:gap-6" aria-labelledby="today-review">
      <div><h2 id="today-review" className={sectionTitle}>Nội dung cần ôn hôm nay</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{snapshot ? snapshot.due ? `${snapshot.due} thẻ đã đến lịch ôn.` : "Hiện không có thẻ đến hạn." : status}</p>
        <Link className={textLink} to="/review">Mở phần ôn tập</Link></div>
      <div className="mt-2 sm:mt-0"><h3 className="font-semibold">Kiến thức đang yếu cần khắc phục</h3>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{snapshot ? snapshot.errors ? `Còn ${snapshot.errors} lỗi đã lưu để tập lại.` : "Chưa có lỗi nào đang chờ luyện lại." : status}</p>
        <Link className={textLink} to="/errors">Mở sổ lỗi sai</Link></div>
    </section>

    {(reading || watching) && <section aria-label="Tiếp tục khám phá">
      <h2 className={sectionTitle}>Đang đọc và xem</h2>
      {reading && <Link to={catalogueReadingHref(reading.contentType, reading.contentId)!} className={textLink}><BookOpen size={17} />Đọc tiếp {reading.contentType === "what_if" ? "What If" : reading.contentType === "story" || reading.contentType === "serial" ? "truyện" : "bài khám phá"} HSK {reading.hskLevel}</Link>}
      {watching && <p><Link to={watchingHref(watching.contentId)!} className={textLink}><Headphones size={17} />Xem tiếp video HSK {watching.hskLevel}</Link></p>}
    </section>}

    {choice && <section aria-labelledby="today-discover" className="grid gap-2 sm:grid-cols-[1fr_2fr] sm:gap-6">
      <div><h2 id="today-discover" className={sectionTitle}>Đọc hôm nay</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">Gợi ý ở HSK {choice.hskLevel}</p></div>
      <div><p lang="zh" className="font-hanzi text-2xl leading-relaxed sm:text-3xl">{choice.titleZh}</p><p className="text-[var(--text-secondary)]">{choice.titleVi}</p><Link className={textLink} to={choice.to}>Đọc bài này <ArrowRight size={16} /></Link></div>
    </section>}
    <footer className="flex flex-wrap gap-x-5 border-t border-[var(--border-subtle)] text-sm"><Link className={textLink} to="/placement-test">Kiểm tra đầu vào</Link><Link className={textLink} to="/analytics">Xem tiến độ</Link><Link className={textLink} to="/discover">Mở thư viện</Link></footer>
  </article>;
};
