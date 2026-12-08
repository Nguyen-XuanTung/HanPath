import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  BookText,
  FileText,
  GraduationCap,
  Headphones,
  Keyboard,
  Layers,
  MessageSquare,
  MessagesSquare,
  Mic,
  PenTool,
  SlidersHorizontal
} from "lucide-react";
import { db } from "@db/hanpathDb";
import type { HskLevel, Lesson } from "@domain/schemas";
import { HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import { loadLessonIndex } from "@infra/data/lessonLoader";
import { useAppState } from "@ui/context/AppStateContext";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

export const HskHubPage: React.FC = () => {
  const { prefs, updatePrefs } = useAppState();
  const navigate = useNavigate();
  const [selectedLevel, setSelectedLevel] = useState<HskLevel>(prefs.currentEstimatedLevel);
  const [doneLessons, setDoneLessons] = useState<number>(0);
  const [levelLessons, setLevelLessons] = useState<Lesson[]>([]);

  useEffect(() => {
    setSelectedLevel(prefs.currentEstimatedLevel);
  }, [prefs.currentEstimatedLevel]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      db.lessonProgress
        .where("hskLevel")
        .equals(selectedLevel)
        .filter((p) => p.completedAt !== null && !p.lessonId.startsWith("l-"))
        .count(),
      loadLessonIndex()
    ]).then(([count, allLessons]) => {
      if (!active) return;
      setDoneLessons(count);
      setLevelLessons(allLessons.filter((l) => l.hskLevel === selectedLevel));
    });
    return () => {
      active = false;
    };
  }, [selectedLevel]);

  const spec = HSK_3_0_SPEC.levels[selectedLevel];
  const coreCount = levelLessons.filter((l) => (l.unitKind ?? "core") === "core").length;
  const reviewCount = levelLessons.filter((l) => l.unitKind && l.unitKind !== "core").length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Luyện HSK ${selectedLevel}`}
        subtitle={`Mục tiêu HSK ${selectedLevel}: ${spec.cumulativeVocab} từ tích lũy (+${spec.newVocab} từ cấp này), ${spec.cumulativeRecognitionChars} chữ nhận diện, ${spec.cumulativeWritingChars} chữ viết tay. Đã hoàn thành ${doneLessons}/${levelLessons.length || "?"} đơn vị bài học.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => navigate(`/hsk/${selectedLevel}`)}>
              Mở lộ trình {coreCount || levelLessons.length} bài{reviewCount > 0 ? ` + ${reviewCount} ôn tập` : ""} HSK {selectedLevel}
            </Button>
          </div>
        }
      />

      {/* Bộ chọn cấp độ gọn 1 hàng */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn cấp độ HSK">
        {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
          <button
            key={lv}
            type="button"
            onClick={() => {
              setSelectedLevel(lv);
              void updatePrefs({ currentEstimatedLevel: lv });
            }}
            className={`min-h-[40px] cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              selectedLevel === lv
                ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-jade)]"
            }`}
          >
            HSK {lv}
          </button>
        ))}
      </div>

      {/* 4 khu vực chính của Luyện HSK */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1. Kiến thức */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">1. Kiến thức cốt lõi</h2>
            <Badge tone="jade">HSK {selectedLevel}</Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Học đúng từ vựng, chữ Hán và cấu trúc câu của HSK {selectedLevel}, tránh ôm đồm hàng nghìn từ ngoài cấp độ.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to={`/hsk/${selectedLevel}`}
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <GraduationCap className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Bài học HSK {selectedLevel}</span>
            </Link>
            <Link
              to="/vocabulary"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <Layers className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Từ vựng & Dễ nhầm</span>
            </Link>
            <Link
              to="/hanzi-lab"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <PenTool className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Chữ Hán & Nét viết</span>
            </Link>
            <Link
              to={`/grammar?level=${selectedLevel}`}
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <BookText className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Cẩm nang ngữ pháp HSK {selectedLevel}</span>
            </Link>
            <Link
              to="/sentence-builder"
              className="col-span-2 flex min-h-[44px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <span className="inline-flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[var(--brand-jade)]" />
                Xưởng ghép câu (trật tự Thời gian / Nơi chốn / Động từ)
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>

        {/* 2. Luyện kỹ năng */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">2. Luyện kỹ năng</h2>
            <Badge tone="neutral">Thực hành ngay</Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Kết hợp Đọc hiểu, Viết & Dịch, Nói & HSKK, Thanh điệu và Nghe theo đúng cấu hình cá nhân.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/reading"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Đọc hiểu HSK</span>
            </Link>
            <Link
              to="/writing"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <FileText className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Viết & Luyện dịch</span>
            </Link>
            <Link
              to="/speaking"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <MessageSquare className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Nói & HSKK</span>
            </Link>
            <Link
              to="/pronunciation-lab"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <Mic className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Thanh điệu & Âm đầu</span>
            </Link>
            <Link
              to="/conversations"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <MessagesSquare className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Hội thoại tình huống</span>
            </Link>
            {prefs.includeListening ? (
              <Link
                to="/listening"
                className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
              >
                <Headphones className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
                <span>Luyện nghe hiểu</span>
              </Link>
            ) : (
              <div className="flex min-h-[46px] items-center rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                Luyện nghe đang tắt (bật lại ở thanh trên)
              </div>
            )}
          </div>
        </Card>

        {/* 3. Bộ khung cá nhân */}
        <Card className="space-y-3 border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/25">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">3. Bộ khung (My Chinese Playbook)</h2>
            <Badge tone="jade">Dự phòng khi bí ý</Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            300 nhóm khung câu 3 cấp độ, Xưởng tạo câu, Story Bank 42 câu chuyện cá nhân, Hội thoại & Emergency Kit.
          </p>
          <Link to="/playbook">
            <Button className="min-h-[44px] w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <BookMarked className="h-4 w-4" />
                Mở My Chinese Playbook
              </span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>

        {/* 4. Luyện thi & Chữa lỗi */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">4. Luyện thi & Chữa lỗi</h2>
            <Badge tone="amber">60 đề + Đánh giá</Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Luyện nhanh 10 câu theo dạng bài, làm đề 0% trùng lặp với chấm chữa song ngữ chi tiết, và Sổ tay lỗi sai.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/exams"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <GraduationCap className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
              <span>Trung tâm Luyện thi</span>
            </Link>
            <Link
              to="/errors"
              className="flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--accent-seal)]" />
              <span>Sổ tay lỗi sai</span>
            </Link>
            <Link
              to="/placement-test"
              className="col-span-2 flex min-h-[44px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--brand-jade)]" />
                Kiểm tra đầu vào để định vị HSK & lỗ hổng nền tảng
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};
