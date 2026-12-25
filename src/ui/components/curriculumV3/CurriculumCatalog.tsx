import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import type { HskLevel } from "@domain/schemas";
import { db, type LessonProgressRecord } from "@db/hanpathDb";
import { loadCurriculumV3Index, loadTextbookCourse, type CurriculumV3Summary, type TextbookCourse } from "@infra/data/curriculumV3";
import { lessonPlace, partsDone, STEP_TITLES } from "./lessonSteps";
import "./catalog.css";

export function CurriculumCatalog({ level }: { level: HskLevel }) {
  const [lessons, setLessons] = useState<CurriculumV3Summary[]>();
  const [course, setCourse] = useState<TextbookCourse | null>(null);
  const [progress, setProgress] = useState<Map<string, LessonProgressRecord>>(new Map());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLessons(undefined); setCourse(null); setFailed(false); setProgress(new Map());
    // HSK 3 follows 新HSK教程3 (2026); the 3.0 lessons stay readable under "Lộ trình trước đây".
    void Promise.all([loadCurriculumV3Index(), level === 3 ? loadTextbookCourse() : Promise.resolve(null)]).then(([data, book]) => {
      if (active) { setCourse(book); setLessons(data.lessons.filter(l => l.level === level)); }
    }).catch(() => { if (active) setFailed(true); });
    void db.lessonProgress.where("hskLevel").equals(level).toArray().then(rows => {
      if (active) setProgress(new Map(rows.map(r => [r.lessonId, r])));
    }).catch(() => { /* The course remains readable without device storage. */ });
    return () => { active = false; };
  }, [level, attempt]);
  if (failed) return <p role="alert">Không tải được mục lục. <button type="button" className="underline" onClick={() => setAttempt(n => n + 1)}>Thử lại</button></p>;
  if (!lessons) return <p role="status">Đang mở mục lục…</p>;
  if (!course) return <LessonList lessons={lessons} progress={progress} label={"Giáo trình HSK " + level} intro={syllabusNote(level)} />;
  const oldStarted = lessons.filter(l => progress.has(l.id)).length;
  return <>
    <LessonList lessons={course.lessons} progress={progress} label="新HSK教程3, 18 bài"
      intro={<>Theo giáo trình <span lang="zh-Hans">{course.book.titleZh}</span> ({course.book.publisher}, {course.book.year}): đúng thứ tự bài, từ mới và điểm ngữ pháp của sách. Hội thoại, bài đọc và bài tập do HanPath viết.</>} />
    <details className="hp-catalog-more">
      <summary>Lộ trình trước đây: {lessons.length} bài HanPath 3.0{oldStarted > 0 ? ` · đã mở ${oldStarted} bài` : ""}</summary>
      <p className="hp-muted">Tiến độ, thẻ ôn và ghi chú của các bài này vẫn được giữ. Từ đã có thẻ ôn sẽ không bị tạo thẻ lần nữa khi học lại trong giáo trình mới.</p>
      <LessonList lessons={lessons} progress={progress} label="HanPath 3.0, HSK 3" resumeLink={false} />
    </details>
    <CourseSources course={course} />
  </>;
}

/** Levels without a textbook track: what the lessons follow, and why not a book (sources checked 2026-12-25). */
function syllabusNote(level: HskLevel): ReactNode {
  const book = level <= 2 ? <>Sách <span lang="zh-Hans">新HSK教程{level}</span> đã có nhưng chưa có danh sách từ theo bài để đối chiếu.</>
    : level === 4 ? <>Sách <span lang="zh-Hans">新HSK教程4</span> (2026) đã xuất bản nhưng chưa có trang danh sách từ để đối chiếu.</>
    : <>Chưa có sách <span lang="zh-Hans">新HSK教程{level}</span>.</>;
  return <>Theo đề cương HSK 3.0: từ và ngữ pháp của cấp chia thành bài. {book} Hội thoại, bài đọc và bài luyện do HanPath viết.</>;
}

/** Where the lesson list comes from and how far it is checked; the syllabus words the book does not teach. */
function CourseSources({ course }: { course: TextbookCourse }) {
  const c = course.coverage;
  const official = c.lessons.filter(r => r.wordsVerified === "official").map(r => r.lesson);
  return <details className="hp-catalog-more">
    <summary>Nguồn và mức đối chiếu</summary>
    <ul className="hp-plain">
      <li>Tên bài, số trang và {c.bookPoints} điểm ngữ pháp: theo mục lục chính thức của sách.</li>
      <li>Từ mới: {c.bookWords} từ. Bài {official.join(", ")} đối chiếu với trang sách; các bài còn lại theo hai nguồn phụ độc lập khớp nhau, chưa đối chiếu trang sách.</li>
      <li>{c.aboutCounts}</li>
      <li>{c.added} từ sách dùng mà đề cương HSK không có (như 服务台, 充电宝): HanPath soạn mục từ riêng, ghi rõ ngoài đề cương.</li>
      <li>Đề cương HSK 3 có {c.syllabusLevel3} từ; sách dạy {c.syllabusLevel3InBook} từ. {c.syllabusLevel3NotInBook.length} từ còn lại có ở mục “Từ HSK 3 sách không dạy”.</li>
    </ul>
    <p><Link className="hp-link" to="/words/hsk3-not-in-book">Từ HSK 3 sách không dạy ({c.syllabusLevel3NotInBook.length} từ)</Link></p>
    <ul className="hp-plain">{Object.entries(course.sources).map(([k, src]) => <li key={k}>{src.labelVi} · <a className="hp-link" href={src.url} target="_blank" rel="noreferrer">nguồn</a> (xem ngày {src.checked})</li>)}</ul>
  </details>;
}

function LessonList({ lessons, progress, label, intro, resumeLink = true }: {
  lessons: CurriculumV3Summary[]; progress: Map<string, LessonProgressRecord>; label: string; intro?: ReactNode; resumeLink?: boolean;
}) {
  const finished = lessons.filter(l => progress.get(l.id)?.completedAt).length;
  // The lesson to go back to: the one studied last and not finished, or else the first one not finished.
  const open = lessons.map(l => progress.get(l.id)).filter((r): r is LessonProgressRecord => Boolean(r && !r.completedAt))
    .sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt))[0];
  const resume = open ? lessons.find(l => l.id === open.lessonId) : finished && finished < lessons.length ? lessons.find(l => !progress.get(l.id)?.completedAt) : undefined;
  return <>
    {resumeLink && resume && <Link to={"/lessons/" + resume.id} className="hp-catalog-resume">
      <span>
        <small>{open ? "Đang học" : "Bài tiếp theo"} · Bài {resume.ordinal}</small>
        <b>{resume.titleVi}</b>
        <small>{open ? `${lessonPlace(open)} · xong ${partsDone(open)}/${STEP_TITLES.length} phần` : resume.goalVi}</small>
      </span>
      <ArrowRight size={18} aria-hidden="true" />
    </Link>}
    <section aria-label={label} className="hp-catalog">
      {intro && <p className="hp-catalog-intro">{intro}</p>}
      <p className="hp-catalog-meta">{lessons.length} bài · {lessons.reduce((n, l) => n + l.vocabCount, 0).toLocaleString("vi-VN")} từ mới{finished > 0 && <> · đã xong {finished}</>}</p>
      {progress.size > 0 && <ol className="hp-catalog-strip" aria-hidden="true">{lessons.map(l => { const p = progress.get(l.id);
        return <li key={l.id} className={p?.completedAt ? "is-done" : p ? "is-open" : undefined} title={`Bài ${l.ordinal}`} />; })}</ol>}
      <ol className="hp-catalog-list">{lessons.map(l => {
        const p = progress.get(l.id);
        const status = p?.completedAt ? "done" : p ? "open" : "new";
        return <li key={l.id} data-status={status}><Link to={"/lessons/" + l.id} aria-current={p && p === open ? "step" : undefined}>
          <span className="hp-catalog-n" aria-hidden="true">{status === "done" ? <Check size={15} strokeWidth={2.5} /> : String(l.ordinal).padStart(2, "0")}</span>
          <span className="hp-catalog-body">
            <span className="hp-catalog-zh" lang="zh-Hans">{l.titleZh}</span>
            <h3>{l.titleVi}</h3>
            <span className="hp-catalog-goal">{l.goalVi}</span>
            {status === "open" && p && <span className="hp-catalog-status">Đang học · {lessonPlace(p)}</span>}
            {status === "done" && <span className="hp-catalog-status">Đã hoàn thành</span>}
          </span>
          <ArrowRight size={16} aria-hidden="true" className="hp-catalog-go" />
        </Link></li>;
      })}</ol>
    </section>
  </>;
}
