import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import type { HskLevel } from "@domain/schemas";
import { db, type LessonProgressRecord } from "@db/hanpathDb";
import { loadCurriculumV3Index, type CurriculumV3Summary } from "@infra/data/curriculumV3";
import { lessonPlace, partsDone, STEP_TITLES } from "./lessonSteps";
import "./catalog.css";

export function CurriculumCatalog({ level }: { level: HskLevel }) {
  const [lessons, setLessons] = useState<CurriculumV3Summary[]>();
  const [progress, setProgress] = useState<Map<string, LessonProgressRecord>>(new Map());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLessons(undefined); setFailed(false); setProgress(new Map());
    void loadCurriculumV3Index().then(data => {
      if (active) setLessons(data.lessons.filter(l => l.level === level));
    }).catch(() => { if (active) setFailed(true); });
    void db.lessonProgress.where("hskLevel").equals(level).toArray().then(rows => {
      if (active) setProgress(new Map(rows.map(r => [r.lessonId, r])));
    }).catch(() => { /* The course remains readable without device storage. */ });
    return () => { active = false; };
  }, [level, attempt]);
  if (failed) return <p role="alert">Không tải được mục lục. <button type="button" className="underline" onClick={() => setAttempt(n => n + 1)}>Thử lại</button></p>;
  if (!lessons) return <p role="status">Đang mở mục lục…</p>;
  const finished = lessons.filter(l => progress.get(l.id)?.completedAt).length;
  // The lesson to go back to: the one studied last and not finished, or else the first one not finished.
  const open = lessons.map(l => progress.get(l.id)).filter((r): r is LessonProgressRecord => Boolean(r && !r.completedAt))
    .sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt))[0];
  const resume = open ? lessons.find(l => l.id === open.lessonId) : finished && finished < lessons.length ? lessons.find(l => !progress.get(l.id)?.completedAt) : undefined;
  return <>
    {resume && <Link to={"/lessons/" + resume.id} className="hp-catalog-resume">
      <span>
        <small>{open ? "Đang học" : "Bài tiếp theo"} · Bài {resume.ordinal}</small>
        <b>{resume.titleVi}</b>
        <small>{open ? `${lessonPlace(open)} · xong ${partsDone(open)}/${STEP_TITLES.length} phần` : resume.goalVi}</small>
      </span>
      <ArrowRight size={18} aria-hidden="true" />
    </Link>}
    <section aria-label={"Giáo trình HSK " + level} className="hp-catalog">
      <p className="hp-catalog-meta">{lessons.length} bài · {lessons.reduce((n, l) => n + l.vocabCount, 0).toLocaleString("vi-VN")} từ mới{finished > 0 && <> · đã xong {finished}</>}</p>
      <ol className="hp-catalog-list">{lessons.map(l => {
        const p = progress.get(l.id);
        const status = p?.completedAt ? "done" : p ? "open" : "new";
        return <li key={l.id} data-status={status}><Link to={"/lessons/" + l.id} aria-current={p && p === open ? "step" : undefined}>
          <span className="hp-catalog-n" aria-hidden="true">{status === "done" ? <Check size={15} strokeWidth={2.5} /> : String(l.ordinal).padStart(2, "0")}</span>
          <span className="hp-catalog-body">
            <h3>{l.titleVi} <span lang="zh-Hans">{l.titleZh}</span></h3>
            <span className="hp-catalog-goal">{l.goalVi}</span>
            {status === "open" && p && <span className="hp-catalog-status">Đang học · {lessonPlace(p)}</span>}
            {status === "done" && <span className="hp-catalog-status">Đã hoàn thành</span>}
          </span>
        </Link></li>;
      })}</ol>
    </section>
  </>;
}
