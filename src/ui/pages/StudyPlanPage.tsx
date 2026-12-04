import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Headphones, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { db } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { buildDailyStudyPlan } from "@domain/curriculum/studyPlanEngine";
import type { ErrorEntry, FSRSCardState, HskLevel } from "@domain/schemas";
import { DailyChineseSession } from "@ui/components/DailyChineseSession";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

export const StudyPlanPage: React.FC = () => {
  const { prefs, updatePrefs } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<"daily" | "planner">(() =>
    searchParams.get("mode") === "planner" ? "planner" : "daily"
  );
  const [cards, setCards] = useState<FSRSCardState[]>([]);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);

  useEffect(() => {
    const mode = searchParams.get("mode");
    if (mode === "daily" || mode === "planner") {
      setViewMode(mode);
    }
  }, [searchParams]);

  useEffect(() => {
    void Promise.all([db.fsrsCards.toArray(), db.errors.toArray()]).then(([c, e]) => {
      setCards(c);
      setErrors(e);
    });
  }, []);

  const plan = useMemo(
    () =>
      buildDailyStudyPlan({
        currentLevel: prefs.currentEstimatedLevel,
        targetLevel: prefs.targetLevel,
        dailyMinutes: prefs.dailyMinutes,
        targetMonths: prefs.targetMonths,
        includeListening: prefs.includeListening,
        cards,
        errors
      }),
    [prefs, cards, errors]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Chinese & Lịch học cá nhân"
        subtitle="Mỗi ngày một buổi học thống nhất theo chủ đề (9 bước liên kết chặt chẽ) kết hợp lộ trình 18 đến 24 tháng từ HSK 1 đến HSK 6."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={viewMode === "daily" ? "primary" : "secondary"}
              onClick={() => {
                setViewMode("daily");
                setSearchParams({ mode: "daily" });
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Buổi học Daily Chinese hôm nay
            </Button>
            <Button
              size="sm"
              variant={viewMode === "planner" ? "primary" : "secondary"}
              onClick={() => {
                setViewMode("planner");
                setSearchParams({ mode: "planner" });
              }}
            >
              Cấu hình lịch học & cột mốc
            </Button>
          </div>
        }
      />

      {viewMode === "daily" ? (
        <DailyChineseSession />
      ) : (
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="text-base font-semibold">Cấu hình lộ trình</h2>

          <div>
            <label className="flex justify-between text-xs font-medium" htmlFor="daily-mins-slider">
              <span>Thời gian học mỗi ngày</span>
              <span className="font-mono-code text-[var(--brand-jade)]">{prefs.dailyMinutes} phút</span>
            </label>
            <input
              id="daily-mins-slider"
              type="range"
              min={5}
              max={180}
              step={5}
              value={prefs.dailyMinutes}
              onChange={(e) => void updatePrefs({ dailyMinutes: Number(e.target.value) })}
              className="mt-2 w-full accent-[var(--brand-jade)]"
            />
            <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
              <span>5 phút</span>
              <span>30 phút</span>
              <span>90 phút</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[5, 10, 15, 30, 60, 90].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void updatePrefs({ dailyMinutes: m })}
                  className={`cursor-pointer rounded-md border px-2 py-1 text-xs ${
                    prefs.dailyMinutes === m
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold text-[var(--brand-jade)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                  }`}
                >
                  {m}p
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium" htmlFor="cur-lvl-select">
                Cấp độ đang học
              </label>
              <select
                id="cur-lvl-select"
                value={prefs.currentEstimatedLevel}
                onChange={(e) =>
                  void updatePrefs({ currentEstimatedLevel: Number(e.target.value) as HskLevel })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              >
                {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
                  <option key={lv} value={lv}>
                    HSK {lv}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="target-months-select">
                Khung mục tiêu
              </label>
              <select
                id="target-months-select"
                value={prefs.targetMonths}
                onChange={(e) => void updatePrefs({ targetMonths: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              >
                <option value={18}>18 tháng</option>
                <option value={20}>20 tháng</option>
                <option value={24}>24 tháng</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <div className="pr-2">
              <p className="flex items-center gap-1.5 text-sm font-medium">
                <Headphones className="h-4 w-4 text-[var(--brand-jade)]" />
                Luyện nghe trong lịch ngày
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Tắt nếu em tự luyện nghe bên ngoài; em vẫn có thể nhập kết quả ngoài vào hồ sơ.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Bật luyện nghe trong kế hoạch hằng ngày"
              checked={prefs.includeListening}
              onChange={(e) => void updatePrefs({ includeListening: e.target.checked })}
              className="h-4 w-4 accent-[var(--brand-jade)]"
            />
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
            <p className="font-semibold text-[var(--text-primary)]">Lưu ý thực tế</p>
            <p className="mt-1">
              Ước tính hiện tại khoảng {plan.projectedMonthsToHsk6} tháng để tiếp cận HSK 6 với nhịp {plan.newVocabQuota} mục mới mỗi ngày. Thời gian đủ tháng không thay thế cho việc đạt chuẩn ghi nhớ chủ động ở từng cấp.
            </p>
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-7">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Kế hoạch hôm nay ({plan.totalMinutes} phút)</h2>
              <Badge tone={plan.throttled ? "seal" : "jade"}>
                {plan.throttled ? "Đang ưu tiên ôn tập" : `Từ mới: ${plan.newVocabQuota}/ngày`}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{plan.throttleReasonVi}</p>

            <div className="mt-4 space-y-2.5">
              {plan.blocks.map((block) => (
                <div
                  key={block.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{block.titleVi}</span>
                      <Badge tone={block.priority === "high" ? "seal" : "neutral"}>
                        {block.minutes} phút
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{block.detailVi}</p>
                  </div>
                  <Link to={block.route} className="shrink-0">
                    <Button size="sm" variant="secondary">
                      Bắt đầu
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              {plan.levelPromotionGate.readyForNextLevel ? (
                <ShieldCheck className="h-5 w-5 text-[var(--brand-jade)]" />
              ) : (
                <Lock className="h-5 w-5 text-[var(--text-muted)]" />
              )}
              <h2 className="text-base font-semibold">
                Điều kiện chuyển cấp HSK {plan.levelPromotionGate.currentLevel}
              </h2>
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {plan.levelPromotionGate.gateMessageVi}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[var(--text-muted)]">Nhận diện</p>
                <p className="mt-1 text-base font-bold">{plan.levelPromotionGate.coveragePct}%</p>
              </div>
              <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[var(--text-muted)]">Chủ động câu</p>
                <p className="mt-1 text-base font-bold">{plan.levelPromotionGate.activeMasteryPct}%</p>
              </div>
              <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
                <p className="text-[var(--text-muted)]">Lỗi tồn</p>
                <p className="mt-1 text-base font-bold">{plan.levelPromotionGate.openErrorsAtLevel}</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
      )}
    </div>
  );
};
