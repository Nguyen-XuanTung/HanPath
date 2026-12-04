import React, { useEffect, useMemo, useState } from "react";
import { db, type ExamAttemptRecord, type ReadingHistoryRecord, type StudySessionLog } from "@db/hanpathDb";
import {
  ALL_SKILL_DIMENSIONS,
  SKILL_DIMENSION_LABELS_VI,
  evaluateEntityMastery
} from "@domain/fsrs/fsrsEngine";
import type { ErrorEntry, FSRSCardState, HskLevel, SkillDimension, VocabEntry } from "@domain/schemas";
import { HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { Badge, Card, PageHeader } from "@ui/components/Primitives";
import { useAppState } from "@ui/context/AppStateContext";

interface LevelProgressSummary {
  level: HskLevel;
  totalOfficialVocab: number;
  exposedCount: number;
  recognizedCount: number;
  activeCount: number;
}

export const AnalyticsPage: React.FC = () => {
  const { prefs } = useAppState();
  const [cards, setCards] = useState<FSRSCardState[]>([]);
  const [vocabList, setVocabList] = useState<VocabEntry[]>([]);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [readingHistory, setReadingHistory] = useState<ReadingHistoryRecord[]>([]);
  const [examAttempts, setExamAttempts] = useState<ExamAttemptRecord[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudySessionLog[]>([]);
  const [writingCount, setWritingCount] = useState(0);
  const [speakingCount, setSpeakingCount] = useState(0);
  const [hanziStrokesCompleted, setHanziStrokesCompleted] = useState(0);

  useEffect(() => {
    let active = true;
    void Promise.all([
      db.fsrsCards.toArray(),
      fetch("/data/vocab/hsk-all.json")
        .then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : []))
        .catch(() => [] as VocabEntry[]),
      db.errors.toArray(),
      db.readingHistory.toArray(),
      db.examAttempts.orderBy("takenAt").reverse().toArray(),
      db.studyLogs.toArray(),
      db.writingSubmissions.count(),
      db.speakingSessions.count(),
      db.hanziPractice.filter((h) => h.completed).count()
    ]).then(([c, v, e, rh, ex, logs, wCount, sCount, hzCount]) => {
      if (!active) return;
      setCards(c);
      setVocabList(v);
      setErrors(e);
      setReadingHistory(rh);
      setExamAttempts(ex);
      setStudyLogs(logs);
      setWritingCount(wCount);
      setSpeakingCount(sCount);
      setHanziStrokesCompleted(hzCount);
    });
    return () => {
      active = false;
    };
  }, []);

  const levelSummaries = useMemo<LevelProgressSummary[]>(() => {
    const cardsByVocab = new Map<string, FSRSCardState[]>();
    for (const c of cards) {
      if (c.entityType === "vocab") {
        const arr = cardsByVocab.get(c.entityId) ?? [];
        arr.push(c);
        cardsByVocab.set(c.entityId, arr);
      }
    }

    return ([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => {
      const levelVocabs = vocabList.filter((v) => v.hskLevel === lv);
      let exposedCount = 0;
      let recognizedCount = 0;
      let activeCount = 0;

      for (const v of levelVocabs) {
        const stage = evaluateEntityMastery(cardsByVocab.get(v.id) ?? []);
        if (stage === "exposed") exposedCount++;
        else if (stage === "recognized") recognizedCount++;
        else if (stage === "active_mastered") activeCount++;
      }

      return {
        level: lv,
        totalOfficialVocab: levelVocabs.length || HSK_3_0_SPEC.levels[lv].newVocab,
        exposedCount,
        recognizedCount,
        activeCount
      };
    });
  }, [cards, vocabList]);

  const dimensionStats = useMemo(() => {
    return ALL_SKILL_DIMENSIONS.map((dim: SkillDimension) => {
      const subset = cards.filter((c) => c.dimension === dim && c.reps > 0);
      const avgStability =
        subset.length > 0
          ? subset.reduce((sum, c) => sum + c.stability, 0) / subset.length
          : 0;
      return {
        dimension: dim,
        labelVi: SKILL_DIMENSION_LABELS_VI[dim],
        cardCount: subset.length,
        avgStability: Number(avgStability.toFixed(1))
      };
    });
  }, [cards]);

  const avgReadingCpm = useMemo(() => {
    const valid = readingHistory.filter((r) => r.cpm > 0);
    if (valid.length === 0) return 0;
    return Math.round(valid.reduce((s, r) => s + r.cpm, 0) / valid.length);
  }, [readingHistory]);

  const totalMinutes = useMemo(
    () => studyLogs.reduce((sum, l) => sum + l.minutes, 0),
    [studyLogs]
  );

  const openErrors = errors.filter((e) => e.status !== "resolved").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phân tích năng lực học tập"
        subtitle="Mọi số liệu bên dưới được tính trực tiếp từ lịch sử học tập thực tế của em trong IndexedDB, tách riêng khả năng nhận diện và chủ động sử dụng."
        actions={<Badge tone="jade">HSK {prefs.currentEstimatedLevel} hiện tại</Badge>}
      />

      {/* Tổng quan thực tế */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Thẻ trí nhớ FSRS đang theo dõi</div>
          <div className="mt-1 text-2xl font-bold">{cards.length}</div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Tốc độ đọc trung bình</div>
          <div className="mt-1 text-2xl font-bold">
            {avgReadingCpm > 0 ? `${avgReadingCpm} chữ/phút` : "Chưa có dữ liệu"}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Bài viết / Nói / Viết nét</div>
          <div className="mt-1 text-lg font-bold">
            {writingCount} viết | {speakingCount} nói | {hanziStrokesCompleted} chữ
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-xs text-[var(--text-muted)]">Thời gian tích lũy / Lỗi tồn</div>
          <div className="mt-1 text-lg font-bold">
            {totalMinutes} phút |{" "}
            <span className={openErrors > 0 ? "text-[var(--accent-seal)]" : ""}>
              {openErrors} lỗi
            </span>
          </div>
        </Card>
      </div>

      {/* Nhận diện vs Chủ động theo cấp HSK */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-semibold">
            Độ phủ từ vựng: Nhận diện (từ 7 ngày) và Chủ động dùng (từ 21 ngày)
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Chỉ khi ôn ổn định từ 21 ngày trở lên ở chiều đặt câu và ngữ cảnh, từ mới được xếp vào nhóm Chủ động sử dụng.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {levelSummaries.map((row) => (
            <div
              key={row.level}
              className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>HSK {row.level}</span>
                <span className="text-[var(--text-muted)]">{row.totalOfficialVocab} từ mới</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px]">
                <div className="rounded bg-[var(--bg-surface)] p-1.5">
                  <div className="font-bold text-amber-600">{row.exposedCount}</div>
                  <div className="text-[var(--text-muted)]">Đã tiếp xúc</div>
                </div>
                <div className="rounded bg-[var(--bg-surface)] p-1.5">
                  <div className="font-bold text-[var(--text-primary)]">{row.recognizedCount}</div>
                  <div className="text-[var(--text-muted)]">Nhận diện</div>
                </div>
                <div className="rounded bg-[var(--bg-surface)] p-1.5">
                  <div className="font-bold text-[var(--brand-jade)]">{row.activeCount}</div>
                  <div className="text-[var(--text-muted)]">Chủ động</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Độ ổn định FSRS theo 8 chiều */}
      <Card className="space-y-4">
        <h2 className="text-base font-semibold">Độ ổn định trí nhớ theo 8 chiều kỹ năng</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {dimensionStats.map((d) => (
            <div
              key={d.dimension}
              className="rounded-lg border border-[var(--border-subtle)] p-3"
            >
              <div className="text-xs font-semibold">{d.labelVi}</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-lg font-bold text-[var(--brand-jade)]">
                  {d.avgStability} ngày
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">{d.cardCount} thẻ</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Lịch sử thi thử gần nhất */}
      <Card className="space-y-3">
        <h2 className="text-base font-semibold">Lịch sử bài thi thử (ước lượng luyện tập)</h2>
        {examAttempts.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Chưa có lượt thi thử nào. Em có thể làm 60 bộ đề thi tại Trung tâm luyện thi.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 pr-3">Bộ đề</th>
                  <th className="py-2 pr-3">Cấp</th>
                  <th className="py-2 pr-3">Chế độ</th>
                  <th className="py-2 pr-3">Nghe</th>
                  <th className="py-2 pr-3">Đọc</th>
                  <th className="py-2 pr-3">Viết</th>
                  <th className="py-2 pr-3">Tổng</th>
                  <th className="py-2">Ngày thi</th>
                </tr>
              </thead>
              <tbody>
                {examAttempts.slice(0, 10).map((a) => (
                  <tr key={a.id} className="border-b border-[var(--border-subtle)]">
                    <td className="py-2 pr-3 font-medium">{a.examId}</td>
                    <td className="py-2 pr-3">HSK {a.hskLevel}</td>
                    <td className="py-2 pr-3">
                      {a.mode === "computer" ? "Thi máy" : "Mô phỏng giấy"}
                    </td>
                    <td className="py-2 pr-3">{a.scores.listening}</td>
                    <td className="py-2 pr-3">{a.scores.reading}</td>
                    <td className="py-2 pr-3">{a.scores.writing}</td>
                    <td className="py-2 pr-3 font-bold text-[var(--brand-jade)]">{a.scores.total}</td>
                    <td className="py-2 text-[var(--text-muted)]">
                      {new Date(a.takenAt).toLocaleDateString("vi-VN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
