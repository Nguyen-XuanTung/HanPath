import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Lock, Play } from "lucide-react";
import { db, type LessonProgressRecord } from "@db/hanpathDb";
import { HSK_2_0_REFERENCE, HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { canUnlockLesson } from "@domain/curriculum/lessonEngine";
import type { GrammarPoint, HanziEntry, HskLevel, Lesson, VocabEntry } from "@domain/schemas";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

export const HskAcademyPage: React.FC = () => {
  const { level } = useParams();
  const num = Number(level);
  const hskLevel: HskLevel = num >= 1 && num <= 6 ? (num as HskLevel) : 1;
  const spec = HSK_3_0_SPEC.levels[hskLevel];

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<LessonProgressRecord[]>([]);
  const [levelVocab, setLevelVocab] = useState<VocabEntry[]>([]);
  const [levelHanzi, setLevelHanzi] = useState<HanziEntry[]>([]);
  const [levelGrammar, setLevelGrammar] = useState<GrammarPoint[]>([]);

  useEffect(() => {
    void Promise.all([
      fetch("/data/lessons.json")
        .then((r) => (r.ok ? (r.json() as Promise<Lesson[]>) : []))
        .catch(() => [] as Lesson[]),
      fetch(`/data/vocab/hsk${hskLevel}.json`).then((r) => r.json() as Promise<VocabEntry[]>),
      fetch("/data/hanzi/hsk-all.json").then((r) => r.json() as Promise<HanziEntry[]>),
      fetch("/data/grammar/hsk1-6.json").then((r) => r.json() as Promise<GrammarPoint[]>),
      db.lessonProgress.where("hskLevel").equals(hskLevel).toArray()
    ]).then(([ls, vb, hz, gr, prog]) => {
      setLessons(ls.filter((l) => l.hskLevel === hskLevel));
      setLevelVocab(vb);
      setLevelHanzi(hz.filter((h) => h.recognitionLevel === hskLevel));
      setLevelGrammar(gr.filter((g) => g.hskLevel === hskLevel));
      setProgress(prog);
    });
  }, [hskLevel]);

  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completedAt !== null).map((p) => p.lessonId)),
    [progress]
  );

  const writingCharsCount = useMemo(
    () => levelHanzi.filter((h) => h.writingLevel === hskLevel).length,
    [levelHanzi, hskLevel]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Học viện HSK ${hskLevel}`}
        subtitle={`Chuẩn HSK 3.0 (11/2025): ${spec.cumulativeVocab} từ tích lũy (+${spec.newVocab} mới), ${spec.cumulativeRecognitionChars} chữ nhận diện, ${spec.cumulativeWritingChars} chữ viết tay. Đối chiếu HSK 2.0 cũ: ${HSK_2_0_REFERENCE.cumulativeVocab[hskLevel]} từ.`}
        actions={
          <div className="flex gap-2">
            <Link to="/exams">
              <Button variant="secondary" size="sm">
                Thi cuối cấp HSK {hskLevel}
              </Button>
            </Link>
            <Link to="/workbook">
              <Button size="sm">In bài tập A4 HSK {hskLevel}</Button>
            </Link>
          </div>
        }
      />

      {/* Chỉ số thực của cấp độ */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="sm">
          <p className="text-xs text-[var(--text-muted)]">Từ vựng mới cấp {hskLevel}</p>
          <p className="mt-1 text-xl font-bold">{levelVocab.length} từ</p>
          <p className="text-xs text-[var(--text-secondary)]">Tích lũy: {spec.cumulativeVocab} từ</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-[var(--text-muted)]">Chữ Hán nhận diện mới</p>
          <p className="mt-1 text-xl font-bold">{levelHanzi.length} chữ</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Viết tay mới cấp này: {writingCharsCount} chữ
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-[var(--text-muted)]">Điểm ngữ pháp cấp {hskLevel}</p>
          <p className="mt-1 text-xl font-bold">{levelGrammar.length} mục</p>
          <p className="text-xs text-[var(--text-secondary)]">Liên kết chặt chẽ Xưởng ghép câu</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-[var(--text-muted)]">Bài học hoàn thành</p>
          <p className="mt-1 text-xl font-bold">
            {completedIds.size}/{lessons.length} bài
          </p>
          <p className="text-xs text-[var(--text-secondary)]">Theo quy trình 10 bước chuẩn</p>
        </Card>
      </div>

      <Card>
        <h2 className="text-sm font-semibold">Quy cách thi và chú ý sư phạm HSK {hskLevel}</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{spec.computerVsPaperNotesVi}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/vocabulary">
            <Button size="sm" variant="secondary">Luyện {levelVocab.length} từ mới</Button>
          </Link>
          <Link to="/hanzi-lab">
            <Button size="sm" variant="secondary">Luyện {levelHanzi.length} chữ Hán</Button>
          </Link>
          <Link to={`/grammar?level=${hskLevel}`}>
            <Button size="sm" variant="secondary">Học {levelGrammar.length} điểm ngữ pháp HSK {hskLevel}</Button>
          </Link>
          <Link to="/reading">
            <Button size="sm" variant="secondary">Bài đọc HSK {hskLevel}</Button>
          </Link>
        </div>
      </Card>

      <div className="space-y-3">
        <h2 className="text-base font-bold">Lộ trình bài học 10 bước (HSK {hskLevel})</h2>
        {lessons.length === 0 ? (
          <Card>
            <p className="text-sm text-[var(--text-secondary)]">
              Các bài học chi tiết cho HSK {hskLevel} đang được nạp ở bước M14/M15. Em có thể học ngay toàn bộ từ vựng, chữ Hán và ngữ pháp của cấp {hskLevel} qua các nút truy cập nhanh phía trên.
            </p>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {lessons.map((ls) => {
              const isDone = completedIds.has(ls.id);
              const gate = canUnlockLesson(ls, completedIds);
              return (
                <Card key={ls.id} padding="sm" className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-hanzi text-xs font-semibold text-[var(--brand-jade)]">
                        {ls.titleZh}
                      </span>
                      {isDone ? (
                        <Badge tone="jade">
                          <CheckCircle2 className="h-3 w-3" /> Đã hoàn thành
                        </Badge>
                      ) : gate.unlocked ? (
                        <Badge tone="amber">Sẵn sàng học</Badge>
                      ) : (
                        <Badge tone="neutral">
                          <Lock className="h-3 w-3" /> Chưa mở khóa
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold">{ls.titleVi}</h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {ls.newVocabIds.length} từ mới · {ls.newHanziChars.length} chữ Hán ·{" "}
                      {ls.guidedDrills.length + ls.independentDrills.length + ls.transferDrills.length} bài tập
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                    <Link to={`/lessons/${ls.id}`}>
                      <Button size="sm" variant={isDone ? "secondary" : "primary"}>
                        <Play className="h-3.5 w-3.5" />
                        {isDone ? "Ôn lại bài" : "Vào học"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
