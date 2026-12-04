import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Brain, AlertTriangle, Calendar, SlidersHorizontal } from "lucide-react";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import type { ErrorEntry, FSRSCardState, HskLevel } from "@domain/schemas";

interface DashboardSnapshot {
  dueCardsCount: number;
  exposedCount: number;
  recognizedCount: number;
  activeMasteredCount: number;
  openErrorsCount: number;
  topErrors: ErrorEntry[];
  completedLessonsCount: number;
  examAttemptsCount: number;
  hasPlacement: boolean;
}

export const DashboardPage: React.FC = () => {
  const { prefs, setQuickSessionOpen } = useAppState();
  const [snap, setSnap] = useState<DashboardSnapshot>({
    dueCardsCount: 0,
    exposedCount: 0,
    recognizedCount: 0,
    activeMasteredCount: 0,
    openErrorsCount: 0,
    topErrors: [],
    completedLessonsCount: 0,
    examAttemptsCount: 0,
    hasPlacement: false
  });

  useEffect(() => {
    let active = true;
    const nowIso = new Date().toISOString();
    void Promise.all([
      db.fsrsCards.toArray(),
      db.errors.toArray(),
      db.lessonProgress.toArray(),
      db.examAttempts.toArray(),
      db.placements.count()
    ]).then(([cards, errors, lessons, exams, placementCount]) => {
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
      const openErrs = errors.filter((e) => e.status !== "resolved");
      const sortedErrs = [...openErrs].sort((a, b) => b.occurrences - a.occurrences).slice(0, 4);

      setSnap({
        dueCardsCount: due,
        exposedCount: exposedEntities.size,
        recognizedCount: recognizedEntities.size,
        activeMasteredCount: activeMasteredEntities.size,
        openErrorsCount: openErrs.length,
        topErrors: sortedErrs,
        completedLessonsCount: lessons.filter((l) => l.completedAt !== null).length,
        examAttemptsCount: exams.length,
        hasPlacement: placementCount > 0
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const currentSpec = HSK_3_0_SPEC.levels[prefs.currentEstimatedLevel];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bảng điều khiển học tập"
        subtitle={`Mục tiêu hiện tại: HSK ${prefs.targetLevel} (chuẩn 11/2025). Trình độ ước lượng: HSK ${prefs.currentEstimatedLevel}. Thời lượng mỗi ngày: ${prefs.dailyMinutes} phút.`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setQuickSessionOpen(true)}>
              Học nhanh 5 đến 15 phút
            </Button>
            <Link to="/placement-test">
              <Button size="sm">
                <SlidersHorizontal className="h-4 w-4" />
                {snap.hasPlacement ? "Đánh giá lại đầu vào" : "Làm bài kiểm tra đầu vào"}
              </Button>
            </Link>
          </>
        }
      />

      {!snap.hasPlacement && (
        <Card className="border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Bắt đầu bằng bài kiểm tra chẩn đoán thích ứng
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Dù em đang học HSK 2, hệ thống không mặc định em đã thuộc toàn bộ từ vựng và chữ Hán HSK 1 và 2. Bài kiểm tra đầu vào giúp phát hiện lỗ hổng nền tảng và xếp lộ trình phù hợp.
              </p>
            </div>
            <Link to="/placement-test" className="shrink-0">
              <Button>
                Làm kiểm tra đầu vào
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      )}

      <Card className="border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/30">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <Badge tone="jade">Buổi học thống nhất Daily Chinese</Badge>
            <h2 className="mt-1.5 text-base font-semibold text-[var(--text-primary)]">
              Một buổi học liên kết 9 bước theo chủ đề HSK {prefs.currentEstimatedLevel}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Ôn cũ, từ mới, chữ Hán, ngữ pháp, hội thoại, bài đọc, luyện viết, luyện nói và kiểm tra cuối buổi. Tự động giảm dần Pinyin và tiếng Việt khi trí nhớ ổn định (100% offline).
            </p>
          </div>
          <Link to="/study-plan?mode=daily" className="shrink-0">
            <Button>
              Vào buổi học Daily Chinese hôm nay
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </Card>

      {/* Thống kê thực tế (không số liệu giả) */}
      <section aria-label="Tổng quan nhiệm vụ hôm nay" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Đến hạn ôn hôm nay</span>
            <Brain className="h-4 w-4 text-[var(--brand-jade)]" />
          </div>
          <p className="mt-2 text-2xl font-bold">{snap.dueCardsCount}</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Thẻ FSRS cần ôn theo 8 chiều</p>
          <Link to="/review" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-jade)] hover:underline">
            Vào phiên ôn tập <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Từ đã tiếp xúc / chủ động</span>
            <BookOpen className="h-4 w-4 text-[var(--brand-jade)]" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {snap.exposedCount} <span className="text-sm font-normal text-[var(--text-muted)]">/ {snap.activeMasteredCount}</span>
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Nhận diện được: {snap.recognizedCount} mục
          </p>
          <Link to="/vocabulary" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-jade)] hover:underline">
            Mở kho từ vựng <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Lỗi sai đang mở</span>
            <AlertTriangle className="h-4 w-4 text-[var(--accent-seal)]" />
          </div>
          <p className="mt-2 text-2xl font-bold">{snap.openErrorsCount}</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Ghi nhận tự động từ bài tập</p>
          <Link to="/errors" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-seal)] hover:underline">
            Mở sổ tay lỗi sai <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Bài học và thi thử</span>
            <Calendar className="h-4 w-4 text-[var(--brand-jade)]" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {snap.completedLessonsCount} bài
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Đề thi thử đã làm: {snap.examAttemptsCount} · Nghe hằng ngày: {prefs.includeListening ? "Bật" : "Tắt"}
          </p>
          <Link to="/study-plan" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-jade)] hover:underline">
            Xem lộ trình học <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>
      </section>

      {/* Tiến độ theo 6 cấp độ chuẩn HSK 3.0 */}
      <section className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Tiến độ đề cương HSK 3.0 (cấp 1 đến 6)</h2>
            <Badge tone="jade">Chuẩn 11/2025</Badge>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Chỉ tiêu hiện tại cho HSK {prefs.currentEstimatedLevel}: {currentSpec.cumulativeVocab} từ, {currentSpec.cumulativeRecognitionChars} chữ nhận diện, {currentSpec.cumulativeWritingChars} chữ viết tay.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Lỗi tái diễn cần ưu tiên</h2>
          {snap.topErrors.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              Chưa có lỗi nào được ghi nhận. Khi em làm bài đọc, viết câu hoặc luyện dịch, các lỗi dùng từ, lượng từ và trật tự từ sẽ tự động lưu tại đây.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {snap.topErrors.map((err) => (
                <li
                  key={err.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="seal">{err.category}</Badge>
                    <span className="text-[var(--text-muted)]">Lặp {err.occurrences} lần</span>
                  </div>
                  <p className="font-hanzi mt-1.5 text-sm text-[var(--text-primary)]">
                    {err.originalInput}
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">{err.explanationVi}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
};
