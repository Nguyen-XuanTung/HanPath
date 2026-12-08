import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clock, Lock, Play, RotateCcw } from "lucide-react";
import { db, type LessonProgressRecord } from "@db/hanpathDb";
import { HSK_2_0_REFERENCE, HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { canUnlockLesson } from "@domain/curriculum/lessonEngine";
import { collectLegacySeenVocabIds, summarizeLessonKnowledge } from "@domain/sync/curriculumMigration";
import type { FSRSCardState, GrammarPoint, HanziEntry, HskLevel, Lesson, VocabEntry } from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { loadHanziAll } from "@infra/data/hanziLoader";
import { loadLessonIdMapping, loadLessonIndex, type LessonIdMappingEntry } from "@infra/data/lessonLoader";
import { loadVocabForLevel } from "@infra/data/vocabLoader";
import { Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";

export const HskAcademyPage: React.FC = () => {
  const { level } = useParams();
  const num = Number(level);
  const hskLevel: HskLevel = num >= 1 && num <= 6 ? (num as HskLevel) : 1;
  const spec = HSK_3_0_SPEC.levels[hskLevel];

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<LessonProgressRecord[]>([]);
  const [allProgress, setAllProgress] = useState<LessonProgressRecord[]>([]);
  const [levelVocab, setLevelVocab] = useState<VocabEntry[]>([]);
  const [levelHanzi, setLevelHanzi] = useState<HanziEntry[]>([]);
  const [levelGrammar, setLevelGrammar] = useState<GrammarPoint[]>([]);
  const [grammarMap, setGrammarMap] = useState<Map<string, GrammarPoint>>(new Map());
  const [fsrsCards, setFsrsCards] = useState<FSRSCardState[]>([]);
  const [idMapping, setIdMapping] = useState<Record<string, LessonIdMappingEntry>>({});
  const [kindFilter, setKindFilter] = useState<"all" | "core" | "review_bridge">("all");

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadLessonIndex(),
      loadVocabForLevel(hskLevel),
      loadHanziAll(),
      loadGrammarIndex().catch(() => [] as GrammarPoint[]),
      db.lessonProgress.where("hskLevel").equals(hskLevel).toArray(),
      db.lessonProgress.toArray(),
      db.fsrsCards.where("entityType").equals("vocab").toArray(),
      loadLessonIdMapping()
    ]).then(([ls, vb, hz, gr, prog, allProg, cards, map]) => {
      if (!active) return;
      setLessons(ls.filter((l) => l.hskLevel === hskLevel));
      setLevelVocab(vb);
      setLevelHanzi(hz.filter((h) => h.recognitionLevel === hskLevel));
      setLevelGrammar(gr.filter((g) => g.hskLevel === hskLevel));
      setGrammarMap(new Map(gr.map((g) => [g.id, g])));
      setProgress(prog);
      setAllProgress(allProg);
      setFsrsCards(cards);
      setIdMapping(map);
    });
    return () => {
      active = false;
    };
  }, [hskLevel]);

  const progressByLesson = useMemo(
    () => new Map(progress.map((p) => [p.lessonId, p])),
    [progress]
  );

  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completedAt !== null).map((p) => p.lessonId)),
    [progress]
  );

  const legacySeenVocab = useMemo(
    () => collectLegacySeenVocabIds(allProgress, idMapping),
    [allProgress, idMapping]
  );

  const writingCharsCount = useMemo(
    () => levelHanzi.filter((h) => h.writingLevel === hskLevel).length,
    [levelHanzi, hskLevel]
  );

  const coreLessons = useMemo(
    () => lessons.filter((l) => (l.unitKind ?? "core") === "core"),
    [lessons]
  );
  const reviewBridgeCount = lessons.length - coreLessons.length;
  const completedCoreCount = coreLessons.filter((l) => completedIds.has(l.id)).length;

  const visibleLessons = useMemo(() => {
    if (kindFilter === "core") return coreLessons;
    if (kindFilter === "review_bridge") return lessons.filter((l) => l.unitKind && l.unitKind !== "core");
    return lessons;
  }, [lessons, coreLessons, kindFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Học viện HSK ${hskLevel}`}
        subtitle={`Chuẩn HSK 3.0 (11/2025): ${spec.cumulativeVocab} từ tích lũy (+${spec.newVocab} mới), ${spec.cumulativeRecognitionChars} chữ nhận diện, ${spec.cumulativeWritingChars} chữ viết tay. Đối chiếu HSK 2.0 cũ: ${HSK_2_0_REFERENCE.cumulativeVocab[hskLevel]} từ.`}
        actions={
          <div className="flex flex-wrap gap-2">
            {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
              <Link key={lv} to={`/hsk/${lv}`}>
                <Button size="sm" variant={lv === hskLevel ? "primary" : "secondary"}>
                  HSK {lv}
                </Button>
              </Link>
            ))}
            <Link to="/exams">
              <Button variant="secondary" size="sm">
                Thi thử HSK {hskLevel}
              </Button>
            </Link>
            <Link to="/workbook">
              <Button size="sm">In cẩm nang A4</Button>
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
          <p className="text-xs text-[var(--text-secondary)]">Viết tay mới cấp này: {writingCharsCount} chữ</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-[var(--text-muted)]">Điểm ngữ pháp cấp {hskLevel}</p>
          <p className="mt-1 text-xl font-bold">{levelGrammar.length} mục</p>
          <p className="text-xs text-[var(--text-secondary)]">Liên kết trực tiếp trong từng bài</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-[var(--text-muted)]">Tiến độ bài học</p>
          <p className="mt-1 text-xl font-bold">
            {completedCoreCount}/{coreLessons.length} bài chính
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Kèm {reviewBridgeCount} bài ôn tập tích lũy & chuyển tiếp
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="text-sm font-semibold">Quy cách thi và truy cập nhanh theo kỹ năng HSK {hskLevel}</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{spec.computerVsPaperNotesVi}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/vocabulary">
            <Button size="sm" variant="secondary">Luyện {levelVocab.length} từ mới</Button>
          </Link>
          <Link to="/hanzi-lab">
            <Button size="sm" variant="secondary">Phân tích {levelHanzi.length} chữ Hán</Button>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            Lộ trình bài học theo chủ đề HSK {hskLevel} ({visibleLessons.length} đơn vị)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant={kindFilter === "all" ? "primary" : "secondary"}
              onClick={() => setKindFilter("all")}
            >
              Tất cả ({lessons.length})
            </Button>
            <Button
              size="sm"
              variant={kindFilter === "core" ? "primary" : "secondary"}
              onClick={() => setKindFilter("core")}
            >
              Bài học chủ đề ({coreLessons.length})
            </Button>
            <Button
              size="sm"
              variant={kindFilter === "review_bridge" ? "primary" : "secondary"}
              onClick={() => setKindFilter("review_bridge")}
            >
              Ôn tích lũy & Chuyển tiếp ({reviewBridgeCount})
            </Button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {visibleLessons.map((ls) => {
            const pRec = progressByLesson.get(ls.id);
            const isDone = Boolean(pRec?.completedAt);
            const gate = canUnlockLesson(ls, completedIds);
            const isReviewOrBridge = ls.unitKind && ls.unitKind !== "core";
            const knowledge = summarizeLessonKnowledge(ls, fsrsCards, legacySeenVocab);
            const gramNames = ls.newGrammarIds
              .map((gid) => grammarMap.get(gid)?.hanziHeadword || grammarMap.get(gid)?.pattern)
              .filter(Boolean)
              .slice(0, 3);

            return (
              <Card
                key={ls.id}
                padding="sm"
                className={`flex flex-col justify-between gap-3 ${
                  isReviewOrBridge ? "border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/15" : ""
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ls.topicLabelVi && <Badge tone="neutral">{ls.topicLabelVi}</Badge>}
                      {isReviewOrBridge && (
                        <Badge tone="jade">
                          <RotateCcw className="h-3 w-3" />
                          {ls.unitKind === "level_bridge" ? "Chuyển tiếp cấp độ" : "Ôn tập tích lũy"}
                        </Badge>
                      )}
                    </div>
                    {isDone ? (
                      <Badge tone="jade">
                        <CheckCircle2 className="h-3 w-3" /> Đã hoàn thành
                      </Badge>
                    ) : pRec?.partiallyMigrated ? (
                      <Badge tone="amber">Đã tiếp xúc một phần ({knowledge.seenViaLegacyCount}/{ls.newVocabIds.length} từ cũ)</Badge>
                    ) : pRec && pRec.currentStep > 1 ? (
                      <Badge tone="amber">Đang học dở: Phần {pRec.currentStep}/10</Badge>
                    ) : gate.unlocked ? (
                      <Badge tone="amber">Sẵn sàng học</Badge>
                    ) : (
                      <Badge tone="neutral">
                        <Lock className="h-3 w-3" /> Gợi ý học theo thứ tự
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">{ls.titleVi}</h3>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-hanzi text-sm font-semibold text-[var(--brand-jade)]">
                        {ls.titleZh}
                      </span>
                      {ls.titlePinyin && <PinyinText pinyin={ls.titlePinyin} className="text-xs" />}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                    {ls.newVocabIds.length > 0 ? (
                      <span>{ls.newVocabIds.length} từ mới chính</span>
                    ) : (
                      <span>{ls.reviewVocabIds.length} từ ôn tập trọng tâm</span>
                    )}
                    {ls.newHanziChars.length > 0 && <span>· {ls.newHanziChars.length} chữ Hán mới</span>}
                    {ls.estimatedMinutes && (
                      <span className="inline-flex items-center gap-1">
                        · <Clock className="h-3 w-3" /> ~{ls.estimatedMinutes} phút
                      </span>
                    )}
                  </div>

                  {gramNames.length > 0 && (
                    <p className="text-xs text-[var(--text-muted)]">
                      Ngữ pháp trọng tâm: <span className="font-hanzi text-[var(--text-primary)]">{gramNames.join(" | ")}</span>
                    </p>
                  )}
                </div>

                {/* Cho phép mở trực tiếp từng phần, không bắt hoàn thành theo khóa cứng */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                  <div className="flex flex-wrap gap-1">
                    {[
                      [2, "Từ vựng"],
                      [5, "Hội thoại"],
                      [7, "Speaking"],
                      [8, "Đọc"]
                    ].map(([stepNo, lbl]) => (
                      <Link
                        key={String(stepNo)}
                        to={`/lessons/${ls.id}?step=${stepNo}`}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--brand-jade)] hover:text-[var(--brand-jade)]"
                      >
                        {lbl}
                      </Link>
                    ))}
                  </div>
                  <Link to={`/lessons/${ls.id}`}>
                    <Button size="sm" variant={isDone ? "secondary" : "primary"}>
                      <Play className="h-3.5 w-3.5" />
                      {isDone ? "Ôn lại bài" : pRec ? "Học tiếp" : "Vào học"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};
