import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { HskLevel } from "@domain/schemas";
import { db } from "@db/hanpathDb";
import { loadCurriculumV3Index, type CurriculumV3Summary } from "@infra/data/curriculumV3";

export function CurriculumCatalog({ level }: { level: HskLevel }) {
  const [lessons, setLessons] = useState<CurriculumV3Summary[]>();
  const [finished, setFinished] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLessons(undefined); setFailed(false); setFinished(new Set());
    void loadCurriculumV3Index().then(data => {
      if (active) setLessons(data.lessons.filter(l => l.level === level));
    }).catch(() => { if (active) setFailed(true); });
    void db.lessonProgress.where("hskLevel").equals(level).toArray().then(rows => {
      if (active) setFinished(new Set(rows.filter(r => r.completedAt).map(r => r.lessonId)));
    }).catch(() => { /* The course remains readable without device storage. */ });
    return () => { active = false; };
  }, [level, attempt]);
  if (failed) return <p role="alert">Không tải được mục lục. <button type="button" onClick={() => setAttempt(n => n + 1)}>Thử lại</button></p>;
  if (!lessons) return <p role="status">Đang mở mục lục…</p>;
  return <section aria-label={'Giáo trình HSK ' + level} className="space-y-4">
    <p className="text-sm text-[var(--text-secondary)]">{lessons.length} bài · {lessons.reduce((n,l) => n + l.vocabCount,0).toLocaleString("vi-VN")} từ mới</p>
    <ol className="divide-y divide-[var(--border-subtle)]">{lessons.map(l =>
      <li key={l.id}><Link to={'/lessons/'+l.id} className="flex gap-4 py-4 hover:text-[var(--brand-jade)] focus-visible:outline">
        <span aria-hidden="true" className="text-sm tabular-nums pt-1">{String(l.ordinal).padStart(2,"0")}</span>
        <div><h3 className="font-semibold">{l.titleVi}</h3><span lang="zh-Hans">{l.titleZh}</span>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{l.goalVi}</p>
        {finished.has(l.id) && <span className="text-sm">Đã hoàn thành</span>}</div>
      </Link></li>)}</ol>
  </section>;
}
