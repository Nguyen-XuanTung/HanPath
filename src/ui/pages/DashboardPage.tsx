import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  Brain,
  ChevronDown,
  GraduationCap,
  HelpCircle,
  Play,
  SlidersHorizontal,
  Sparkles,
  Video
} from "lucide-react";
import { db, type ContentStateRecord, type LessonProgressRecord, type UserTemplateRecord } from "@db/hanpathDb";
import { DAILY_DURATION_PRESETS } from "@domain/daily-chinese/dailySessionEngine";
import { SKILL_DIMENSION_LABELS_VI } from "@domain/fsrs/fsrsEngine";
import type { ErrorEntry, FSRSCardState, HskLevel } from "@domain/schemas";
import { HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { useAppState } from "@ui/context/AppStateContext";

interface SavedDailyProgress {
  dateKey: string;
  durationMins: number;
  stepIdx: number;
  stepTitleVi: string;
  totalSteps: number;
}

interface FeaturedTodayBundle {
  playbooks: Array<{
    id: string;
    hskLevel: number;
    titleVi: string;
    zh: string;
    pinyin: string;
    vi: string;
    patternZh: string;
  }>;
  stories: Array<{
    id: string;
    hskLevel: number;
    titleZh: string;
    titlePinyin: string;
    titleVi: string;
    introVi: string;
    genre: string;
  }>;
  videos: Array<{
    id: string;
    hskLevel: number;
    youtubeVideoId: string;
    titleZh: string;
    titleVi: string;
    channelName: string;
    topicTag: string;
  }>;
  whatIfs: Array<{
    id: string;
    hskLevel: number;
    titleZh: string;
    titlePinyin: string;
    titleVi: string;
    domainLabelVi: string;
  }>;
}

interface DashboardSnapshot {
  dueCardsCount: number;
  exposedCount: number;
  recognizedCount: number;
  activeMasteredCount: number;
  openErrorsCount: number;
  topErrors: ErrorEntry[];
  weakestDimLabel: string | null;
  completedLessonsCount: number;
  inProgressLesson: LessonProgressRecord | null;
  savedDaily: SavedDailyProgress | null;
  examAttemptsCount: number;
  hasPlacement: boolean;
  recentMediaState: ContentStateRecord | null;
  fallbackTemplate: UserTemplateRecord | null;
}

function readSavedDailyProgress(todayKey: string): SavedDailyProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("hanpath_daily_progress_v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDailyProgress> & { finished?: boolean };
    if (parsed.dateKey !== todayKey || parsed.finished) return null;
    if (typeof parsed.stepIdx !== "number" || typeof parsed.totalSteps !== "number") return null;
    return {
      dateKey: parsed.dateKey,
      durationMins: parsed.durationMins ?? 15,
      stepIdx: parsed.stepIdx,
      stepTitleVi: parsed.stepTitleVi ?? "Tiếp tục buổi học",
      totalSteps: parsed.totalSteps
    };
  } catch {
    return null;
  }
}

export const DashboardPage: React.FC = () => {
  const { prefs } = useAppState();
  const [selectedMins, setSelectedMins] = useState<number>(() =>
    (DAILY_DURATION_PRESETS as readonly number[]).includes(prefs.dailyMinutes)
      ? prefs.dailyMinutes
      : 15
  );
  const [featured, setFeatured] = useState<FeaturedTodayBundle | null>(null);
  const [snap, setSnap] = useState<DashboardSnapshot>({
    dueCardsCount: 0,
    exposedCount: 0,
    recognizedCount: 0,
    activeMasteredCount: 0,
    openErrorsCount: 0,
    topErrors: [],
    weakestDimLabel: null,
    completedLessonsCount: 0,
    inProgressLesson: null,
    savedDaily: null,
    examAttemptsCount: 0,
    hasPlacement: false,
    recentMediaState: null,
    fallbackTemplate: null
  });

  useEffect(() => {
    let active = true;
    const todayKey = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();
    void fetch("/data/discovery/featured-today.json")
      .then((r) => (r.ok ? (r.json() as Promise<FeaturedTodayBundle>) : null))
      .then((data) => {
        if (active && data) setFeatured(data);
      })
      .catch(() => undefined);
    void Promise.all([
      db.fsrsCards.toArray(),
      db.errors.toArray(),
      db.lessonProgress.toArray(),
      db.examAttempts.toArray(),
      db.placements.count(),
      db.contentStates.toArray(),
      db.userTemplates.filter((t) => !t.archived).toArray()
    ]).then(([cards, errors, lessons, exams, placementCount, cStates, uTemplates]) => {
      if (!active) return;
      const due = cards.filter((c: FSRSCardState) => c.dueAt <= nowIso).length;
      const exposedEntities = new Set(cards.map((c) => `${c.entityType}:${c.entityId}`));
      const recognizedEntities = new Set(
        cards
          .filter(
            (c) =>
              (c.dimension === "meaning_recall" || c.dimension === "hanzi_recognition") &&
              c.reps >= 2 &&
              c.stability >= 7
          )
          .map((c) => `${c.entityType}:${c.entityId}`)
      );
      const activeMasteredEntities = new Set(
        cards
          .filter(
            (c) =>
              (c.dimension === "active_production" || c.dimension === "contextual_usage") &&
              c.reps >= 3 &&
              c.stability >= 21
          )
          .map((c) => `${c.entityType}:${c.entityId}`)
      );

      let weakestDimLabel: string | null = null;
      if (cards.length > 0) {
        const dimBuckets = new Map<FSRSCardState["dimension"], { sum: number; count: number }>();
        for (const c of cards) {
          const cur = dimBuckets.get(c.dimension) ?? { sum: 0, count: 0 };
          cur.sum += c.stability;
          cur.count += 1;
          dimBuckets.set(c.dimension, cur);
        }
        let minAvg = Infinity;
        for (const [dim, val] of dimBuckets.entries()) {
          const avg = val.sum / Math.max(1, val.count);
          if (avg < minAvg) {
            minAvg = avg;
            weakestDimLabel = SKILL_DIMENSION_LABELS_VI[dim];
          }
        }
      }

      const openErrs = errors.filter((e) => e.status !== "resolved");
      const sortedErrs = [...openErrs].sort((a, b) => b.occurrences - a.occurrences).slice(0, 3);
      const inProgressLesson =
        lessons
          .filter((l) => l.completedAt === null)
          .sort((a, b) => b.lastStudiedAt.localeCompare(a.lastStudiedAt))[0] ?? null;

      const recentMediaState =
        cStates
          .filter((s) => s.consumptionStatus === "reading" || s.consumptionStatus === "watching")
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
      const fallbackTemplate =
        uTemplates.find((t) => t.isFallback) ?? uTemplates[0] ?? null;

      setSnap({
        dueCardsCount: due,
        exposedCount: exposedEntities.size,
        recognizedCount: recognizedEntities.size,
        activeMasteredCount: activeMasteredEntities.size,
        openErrorsCount: openErrs.length,
        topErrors: sortedErrs,
        weakestDimLabel,
        completedLessonsCount: lessons.filter((l) => l.completedAt !== null).length,
        inProgressLesson,
        savedDaily: readSavedDailyProgress(todayKey),
        examAttemptsCount: exams.length,
        hasPlacement: placementCount > 0,
        recentMediaState,
        fallbackTemplate
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const currentSpec = HSK_3_0_SPEC.levels[prefs.currentEstimatedLevel];
  const resumeHref = snap.savedDaily
    ? `/study-plan?mode=daily&mins=${snap.savedDaily.durationMins}`
    : snap.inProgressLesson
      ? `/lessons/${snap.inProgressLesson.lessonId}`
      : `/lessons/l-${prefs.currentEstimatedLevel}-01`;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Học hôm nay"
        subtitle={`Đang học HSK ${prefs.currentEstimatedLevel}, mục tiêu HSK ${prefs.targetLevel}. Nghe hằng ngày: ${prefs.includeListening ? "Bật" : "Tắt"}.`}
        actions={
          !snap.hasPlacement ? (
            <Link to="/placement-test">
              <Button size="sm" variant="secondary">
                <SlidersHorizontal className="h-4 w-4" />
                Kiểm tra đầu vào
              </Button>
            </Link>
          ) : null
        }
      />

      {/* 3 lối vào nhanh rõ ràng */}
      <section aria-label="Ba lối vào chính hôm nay" className="grid gap-2.5 sm:grid-cols-3">
        <Link
          to={`/study-plan?mode=daily&mins=${selectedMins}`}
          className="flex min-h-[54px] items-center justify-between rounded-xl border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/30 px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-jade)]"
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
            <span>Học tiếng Trung ({selectedMins}p)</span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-[var(--brand-jade)]" />
        </Link>
        <Link
          to="/hsk-hub"
          className="flex min-h-[54px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-jade)]"
        >
          <span className="inline-flex items-center gap-2">
            <GraduationCap className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
            <span>Luyện HSK {prefs.currentEstimatedLevel} & Bộ khung</span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        </Link>
        <Link
          to="/discover"
          className="flex min-h-[54px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-jade)]"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
            <span>Đọc truyện hoặc xem video</span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        </Link>
      </section>

      {/* 1. Hôm nay học gì: Bắt đầu Daily Chinese trong 1 đến 2 thao tác */}
      <Card className="space-y-3 border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge tone="jade">Hôm nay học gì</Badge>
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              HSK {prefs.currentEstimatedLevel}
            </span>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            {selectedMins <= 15
              ? "Phiên ngắn trọng tâm: ôn cũ, từ mới, ví dụ, kiểm tra"
              : "Phiên đầy đủ 9 bước theo chủ đề"}
          </span>
        </div>

        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Buổi học Daily Chinese {selectedMins} phút
        </h2>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn thời lượng buổi học">
          {DAILY_DURATION_PRESETS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => setSelectedMins(mins)}
              className={`min-h-[36px] cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                selectedMins === mins
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                  : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-jade)]"
              }`}
            >
              {mins} phút
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Link to={`/study-plan?mode=daily&mins=${selectedMins}`} className="w-full sm:w-auto">
            <Button className="min-h-[44px] w-full sm:w-auto">
              <Sparkles className="h-4 w-4" />
              Bắt đầu học ngay ({selectedMins} phút)
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </Card>

      {/* 2. Bao nhiêu nội dung cần ôn + 3. Bài đang học dở */}
      <section aria-label="Nhiệm vụ ưu tiên hôm nay" className="grid gap-3.5 sm:grid-cols-2">
        <Card className="flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                Nội dung cần ôn hôm nay
              </span>
              <Brain className="h-4 w-4 text-[var(--brand-jade)]" />
            </div>
            <p className="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
              {snap.dueCardsCount} <span className="text-sm font-normal text-[var(--text-secondary)]">thẻ FSRS</span>
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Ưu tiên từ sắp quên theo 8 chiều ghi nhớ.
            </p>
          </div>
          <Link to="/review">
            <Button variant="secondary" size="sm" className="min-h-[40px] w-full justify-between">
              <span>Ôn từ ngay</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                Bài đang học dở
              </span>
              <Play className="h-4 w-4 text-[var(--brand-jade)]" />
            </div>
            {snap.savedDaily ? (
              <>
                <p className="mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                  Daily Chinese ({snap.savedDaily.durationMins} phút)
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Đang ở bước {snap.savedDaily.stepIdx + 1}/{snap.savedDaily.totalSteps}:{" "}
                  {snap.savedDaily.stepTitleVi}
                </p>
              </>
            ) : snap.inProgressLesson ? (
              <>
                <p className="mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                  Bài {snap.inProgressLesson.lessonId.toUpperCase()} (HSK {snap.inProgressLesson.hskLevel})
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Đang dừng ở bước {snap.inProgressLesson.currentStep}/10
                </p>
              </>
            ) : (
              <>
                <p className="mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                  Bài trọng tâm HSK {prefs.currentEstimatedLevel}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Chưa có bài dang dở; mở bài tiếp theo để học ngay.
                </p>
              </>
            )}
          </div>
          <Link to={resumeHref}>
            <Button variant="secondary" size="sm" className="min-h-[40px] w-full justify-between">
              <span>{snap.savedDaily || snap.inProgressLesson ? "Tiếp tục đúng bước đang học" : `Mở bài HSK ${prefs.currentEstimatedLevel}`}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>
      </section>

      {/* 4. Kiến thức đang yếu */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[var(--accent-seal)]" />
            <h2 className="text-sm font-bold">Kiến thức đang yếu cần khắc phục</h2>
          </div>
          <Badge tone={snap.openErrorsCount > 0 ? "seal" : "jade"}>
            {snap.openErrorsCount} lỗi đang mở
          </Badge>
        </div>

        {snap.weakestDimLabel && (
          <p className="text-xs text-[var(--text-secondary)]">
            Kỹ năng yếu nhất theo FSRS: <strong>{snap.weakestDimLabel}</strong>.{" "}
            <Link to="/review" className="font-medium text-[var(--brand-jade)] underline">
              Lọc ôn chiều này
            </Link>
          </p>
        )}

        {snap.topErrors.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Chưa có lỗi tồn đọng. Lỗi dùng từ hoặc ngữ pháp khi luyện tập sẽ tự lưu tại đây.
          </p>
        ) : (
          <ul className="space-y-2">
            {snap.topErrors.map((err) => (
              <li
                key={err.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-hanzi text-sm font-medium text-[var(--text-primary)]">
                    {err.originalInput} {"->"} <span className="text-[var(--brand-jade)]">{err.correctedAnswer}</span>
                  </p>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{err.explanationVi}</p>
                </div>
                <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                  Lặp {err.occurrences}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap gap-3 pt-1 text-xs">
          <Link to="/errors" className="font-medium text-[var(--accent-seal)] hover:underline">
            Mở Sổ tay lỗi sai
          </Link>
          <Link to={`/hsk/${prefs.currentEstimatedLevel}`} className="font-medium text-[var(--brand-jade)] hover:underline">
            Bài học HSK {prefs.currentEstimatedLevel}
          </Link>
        </div>
      </Card>

      {/* 5. Bộ khung cá nhân + Khám phá nhẹ nhàng hôm nay */}
      <div className="grid gap-3.5 md:grid-cols-2">
        <Card className="flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-jade)]">
                <BookMarked className="h-4 w-4" />
                Bộ khung cá nhân dự phòng
              </span>
              <Badge tone="jade">HSK {snap.fallbackTemplate?.hskLevel ?? prefs.currentEstimatedLevel}</Badge>
            </div>
            {snap.fallbackTemplate ? (
              <>
                <p className="text-sm font-bold">{snap.fallbackTemplate.titleVi}</p>
                <p className="font-hanzi text-base font-semibold text-[var(--text-primary)]">
                  {snap.fallbackTemplate.zh}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{snap.fallbackTemplate.vi}</p>
              </>
            ) : featured?.playbooks[0] ? (
              <>
                <p className="text-sm font-bold">{featured.playbooks[0].titleVi}</p>
                <p className="font-hanzi text-base font-semibold text-[var(--text-primary)]">
                  {featured.playbooks[0].zh}
                </p>
                <p className="text-xs font-medium text-[var(--brand-jade)]">{featured.playbooks[0].pinyin}</p>
                <p className="text-xs text-[var(--text-secondary)]">{featured.playbooks[0].vi}</p>
              </>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Mở Playbook để chọn một khung câu mặc định và 42 câu chuyện cá nhân.
              </p>
            )}
          </div>
          <Link to="/playbook">
            <Button size="sm" variant="secondary" className="min-h-[40px] w-full justify-between">
              <span>Mở My Chinese Playbook</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-jade)]">
                <Video className="h-4 w-4" />
                Nội dung thú vị hôm nay
              </span>
              <Link to="/discover" className="text-xs font-semibold text-[var(--brand-jade)] hover:underline">
                Xem tất cả
              </Link>
            </div>
            {snap.recentMediaState && (
              <Link
                to={
                  snap.recentMediaState.contentType === "video"
                    ? `/watch/${snap.recentMediaState.contentId}`
                    : `/stories/${snap.recentMediaState.contentId}`
                }
                className="block truncate rounded-lg border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/25 p-2 text-xs font-medium"
              >
                Tiếp tục nội dung đang xem/đọc ({snap.recentMediaState.contentId})
              </Link>
            )}
            {featured && (
              <div className="min-w-0 space-y-1.5 text-xs">
                {featured.stories[0] && (
                  <Link
                    to={`/stories/${featured.stories[0].id}`}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 hover:border-[var(--brand-jade)]"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      Truyện: {featured.stories[0].titleVi}
                    </span>
                    <Badge tone="neutral" className="shrink-0">HSK {featured.stories[0].hskLevel}</Badge>
                  </Link>
                )}
                {featured.videos[0] && (
                  <Link
                    to={`/watch/${featured.videos[0].id}`}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 hover:border-[var(--brand-jade)]"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      Video: {featured.videos[0].titleVi}
                    </span>
                    <Badge tone="neutral" className="shrink-0">HSK {featured.videos[0].hskLevel}</Badge>
                  </Link>
                )}
                {featured.whatIfs[0] && (
                  <Link
                    to={`/what-if?id=${featured.whatIfs[0].id}`}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 hover:border-[var(--brand-jade)]"
                  >
                    <span className="inline-flex min-w-0 flex-1 items-center gap-1 font-medium">
                      <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--brand-jade)]" />
                      <span className="truncate">{featured.whatIfs[0].titleVi}</span>
                    </span>
                    <Badge tone="amber" className="shrink-0">What If</Badge>
                  </Link>
                )}
              </div>
            )}
          </div>
          <Link to="/think-in-chinese">
            <Button size="sm" variant="secondary" className="min-h-[40px] w-full justify-between">
              <span>Hiểu trực tiếp theo ngữ cảnh (7 lớp)</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>
      </div>

      {/* Thống kê chi tiết và lộ trình HSK 1 đến 6 thu gọn mặc định */}
      <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <span>
            Lộ trình HSK 1 đến 6 và thống kê chi tiết ({snap.exposedCount} từ tiếp xúc ·{" "}
            {snap.completedLessonsCount} bài xong · {snap.examAttemptsCount} đề)
          </span>
          <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
        </summary>
        <div className="mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-3">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
              <p className="text-[var(--text-muted)]">Đã tiếp xúc</p>
              <p className="mt-0.5 text-base font-bold">{snap.exposedCount}</p>
            </div>
            <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
              <p className="text-[var(--text-muted)]">Nhận diện được</p>
              <p className="mt-0.5 text-base font-bold">{snap.recognizedCount}</p>
            </div>
            <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
              <p className="text-[var(--text-muted)]">Chủ động câu</p>
              <p className="mt-0.5 text-base font-bold">{snap.activeMasteredCount}</p>
            </div>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            Chỉ tiêu HSK {prefs.currentEstimatedLevel} (chuẩn 11/2025): {currentSpec.cumulativeVocab} từ,{" "}
            {currentSpec.cumulativeRecognitionChars} chữ nhận diện, {currentSpec.cumulativeWritingChars} chữ viết tay.
          </p>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => {
              const sp = HSK_3_0_SPEC.levels[lv];
              return (
                <Link
                  key={lv}
                  to={`/hsk/${lv}`}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 transition-colors hover:border-[var(--brand-jade)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">HSK {lv}</span>
                    <Badge tone={lv === prefs.currentEstimatedLevel ? "jade" : "neutral"}>
                      {sp.cumulativeVocab} từ
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Nhận diện: {sp.cumulativeRecognitionChars} chữ · Viết tay: {sp.cumulativeWritingChars} chữ
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </details>
    </div>
  );
};
