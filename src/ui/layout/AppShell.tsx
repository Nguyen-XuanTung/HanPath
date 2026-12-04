import React, { useState } from "react";
import { Globe } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  BookOpen,
  BookText,
  Brain,
  Calendar,
  Compass,
  FileText,
  GraduationCap,
  Headphones,
  Home,
  Keyboard,
  Languages,
  Layers,
  Menu,
  MessageSquare,
  MessagesSquare,
  Mic,
  Moon,
  PenTool,
  Printer,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Sun,
  Timer,
  X
} from "lucide-react";
import { useAppState } from "@ui/context/AppStateContext";
import { GlobalDictionaryDrawer } from "@ui/components/GlobalDictionaryDrawer";
import { QuickStudyModal } from "@ui/components/QuickStudyModal";

interface NavGroup {
  label: string;
  items: Array<{ to: string; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Học tập hằng ngày",
    items: [
      { to: "/", label: "Bảng điều khiển", icon: Home },
      { to: "/study-plan", label: "Kế hoạch học", icon: Calendar },
      { to: "/review", label: "Ôn tập hằng ngày", icon: Brain },
      { to: "/errors", label: "Sổ tay lỗi sai", icon: AlertTriangle },
      { to: "/placement-test", label: "Kiểm tra đầu vào", icon: SlidersHorizontal }
    ]
  },
  {
    label: "Lộ trình HSK 1 đến 6",
    items: [
      { to: "/hsk/1", label: "HSK 1", icon: GraduationCap },
      { to: "/hsk/2", label: "HSK 2", icon: GraduationCap },
      { to: "/hsk/3", label: "HSK 3", icon: GraduationCap },
      { to: "/hsk/4", label: "HSK 4", icon: GraduationCap },
      { to: "/hsk/5", label: "HSK 5", icon: GraduationCap },
      { to: "/hsk/6", label: "HSK 6", icon: GraduationCap }
    ]
  },
  {
    label: "Ngôn ngữ và kỹ năng",
    items: [
      { to: "/vocabulary", label: "Từ vựng", icon: Layers },
      { to: "/hanzi-lab", label: "Luyện chữ Hán", icon: PenTool },
      { to: "/pronunciation-lab", label: "Phát âm và thanh điệu", icon: Mic },
      { to: "/grammar", label: "Ngữ pháp", icon: BookText },
      { to: "/sentence-builder", label: "Ghép câu", icon: Keyboard },
      { to: "/reading", label: "Đọc hiểu", icon: BookOpen },
      { to: "/writing", label: "Luyện viết", icon: FileText },
      { to: "/speaking", label: "Luyện nói", icon: MessageSquare },
      { to: "/conversations", label: "Hội thoại truyện tranh", icon: MessagesSquare },
      { to: "/listening", label: "Luyện nghe", icon: Headphones }
    ]
  },
  {
    label: "Chủ đề, gia sư và thi thử",
    items: [
      { to: "/topics", label: "Bách khoa chủ đề", icon: Compass },
      { to: "/culture", label: "Khám phá văn hóa", icon: Globe },
      { to: "/tutor", label: "Gia sư AI", icon: Sparkles },
      { to: "/dictionary", label: "Từ điển cá nhân", icon: Search },
      { to: "/exams", label: "Trung tâm luyện thi", icon: GraduationCap },
      { to: "/workbook", label: "In bài tập A4", icon: Printer }
    ]
  },
  {
    label: "Cá nhân và hệ thống",
    items: [
      { to: "/notes", label: "Ghi chú cá nhân", icon: StickyNote },
      { to: "/bookmarks", label: "Đánh dấu", icon: Bookmark },
      { to: "/analytics", label: "Phân tích tiến độ", icon: BarChart3 },
      { to: "/settings", label: "Cài đặt", icon: Settings }
    ]
  }
];

export const AppShell: React.FC = () => {
  const { prefs, updatePrefs, setDictOpen, setQuickSessionOpen } = useAppState();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [learnSheetOpen, setLearnSheetOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const toggleTheme = () => {
    const next = prefs.themeMode === "dark" ? "light" : "dark";
    void updatePrefs({ themeMode: next });
  };

  const toggleScript = () => {
    const next = prefs.scriptVariant === "simplified" ? "traditional" : "simplified";
    void updatePrefs({ scriptVariant: next });
  };

  const toggleListening = () => {
    void updatePrefs({ includeListening: !prefs.includeListening });
  };

  const renderNavLinks = (onSelect?: () => void) => (
    <nav className="space-y-5 px-3 py-4" aria-label="Điều hướng chính">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-2.5 text-xs font-semibold text-[var(--text-muted)]">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={onSelect}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                        isActive
                          ? "bg-[var(--brand-jade-soft)] font-semibold text-[var(--brand-jade)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sidebar desktop */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex lg:flex-col">
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <img src="/icons/hanpath-icon.svg" alt="Biểu trưng HanPath" className="h-8 w-8" />
          <div>
            <p className="text-sm font-bold tracking-tight">HanPath</p>
            <p className="font-hanzi text-xs text-[var(--text-muted)]">汉语之路 · HSK 3.0</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
              <span className="text-sm font-bold">HanPath</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="cursor-pointer rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                aria-label="Đóng thanh điều hướng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileNavOpen(false))}
            </div>
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print pt-safe sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 py-2 backdrop-blur-sm sm:px-4 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setLearnSheetOpen(false);
                setMobileNavOpen(true);
              }}
              className="min-h-[38px] cursor-pointer rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDictOpen(true)}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--brand-jade)] sm:gap-2 sm:px-3"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Tra từ điển nhanh</span>
              <kbd className="hidden rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] sm:inline">Ctrl+K</kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setQuickSessionOpen(true)}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--brand-jade)]"
              aria-label="Mở phiên học nhanh 5 đến 15 phút"
            >
              <Timer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Học nhanh 5 đến 15 phút</span>
            </button>

            <button
              type="button"
              onClick={toggleListening}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                prefs.includeListening
                  ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  : "border-[var(--accent-seal)] bg-[var(--accent-seal-soft)] text-[var(--accent-seal)]"
              }`}
              title="Bật hoặc tắt phần Nghe trong kế hoạch học hằng ngày"
              aria-label={prefs.includeListening ? "Nghe: Bật" : "Nghe: Tắt"}
            >
              <Headphones className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {prefs.includeListening ? "Nghe: Bật" : "Nghe: Tắt"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleScript}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] sm:px-2.5"
              title="Chuyển đổi giữa chữ Giản thể và Phồn thể"
            >
              <Languages className="h-3.5 w-3.5" />
              <span className="hidden xs:inline sm:inline">
                {prefs.scriptVariant === "simplified" ? "Giản thể" : "Phồn thể"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[38px] cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Chuyển giao diện sáng hoặc tối"
            >
              {prefs.themeMode === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-3.5 pb-24 sm:p-4 md:p-6 lg:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Bảng chọn nhanh khu vực Học trên điện thoại */}
      {learnSheetOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex items-end bg-black/45 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Khu vực học nhanh"
        >
          <div className="fixed inset-0" onClick={() => setLearnSheetOpen(false)} aria-hidden="true" />
          <div className="pb-safe relative z-10 w-full rounded-t-2xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Khu vực Học (HSK {prefs.currentEstimatedLevel})</h2>
              <button
                type="button"
                onClick={() => setLearnSheetOpen(false)}
                className="cursor-pointer rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                aria-label="Đóng khu vực học"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-left">
              {(
                [
                  { to: "/study-plan?mode=daily", label: "Daily Chinese", hint: "Phiên 5 đến 90 phút", icon: Sparkles },
                  { to: `/hsk/${prefs.currentEstimatedLevel}`, label: `Giáo trình HSK ${prefs.currentEstimatedLevel}`, hint: "Bài học theo cấp", icon: Calendar },
                  { to: "/vocabulary", label: "Từ vựng", hint: "Thẻ, cụm từ, gần nghĩa", icon: Layers },
                  { to: "/hanzi-lab", label: "Chữ Hán", hint: "Viết nét cảm ứng", icon: PenTool },
                  { to: "/grammar", label: "Ngữ pháp", hint: "Ví dụ và đặt câu", icon: BookText },
                  { to: "/reading", label: "Đọc", hint: "Chạm từ tra nghĩa", icon: BookOpen },
                  { to: "/writing", label: "Viết", hint: "Dịch câu và đoạn văn", icon: FileText },
                  { to: "/speaking", label: "Nói", hint: "Hội thoại và thu âm", icon: MessageSquare },
                  ...(prefs.includeListening
                    ? [{ to: "/listening", label: "Nghe", hint: "Theo cấu hình cá nhân", icon: Headphones }]
                    : [])
                ] as Array<{
                  to: string;
                  label: string;
                  hint: string;
                  icon: React.ComponentType<{ className?: string }>;
                }>
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      setLearnSheetOpen(false);
                      navigate(item.to);
                    }}
                    className="flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left hover:border-[var(--brand-jade)]"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{item.label}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{item.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 pb-1">
              <span className="text-[11px] text-[var(--text-muted)]">
                Thống kê, lỗi sai, văn hóa, PDF, cài đặt
              </span>
              <button
                type="button"
                onClick={() => {
                  setLearnSheetOpen(false);
                  setMobileNavOpen(true);
                }}
                className="cursor-pointer text-xs font-semibold text-[var(--brand-jade)] hover:underline"
              >
                Mở menu phụ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thanh điều hướng dưới cùng cho điện thoại (4 khu vực chính) */}
      <nav
        aria-label="Điều hướng chính trên điện thoại"
        className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 lg:hidden"
      >
        <NavLink
          to="/"
          end
          onClick={() => setLearnSheetOpen(false)}
          className={({ isActive }) =>
            `flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive && !learnSheetOpen ? "text-[var(--brand-jade)] font-semibold" : "text-[var(--text-secondary)]"
            }`
          }
        >
          <Home className="h-4 w-4" />
          <span>Hôm nay</span>
        </NavLink>

        <button
          type="button"
          onClick={() => setLearnSheetOpen((open) => !open)}
          aria-expanded={learnSheetOpen}
          className={`flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            learnSheetOpen ||
            [
              "/study-plan",
              "/vocabulary",
              "/hanzi-lab",
              "/grammar",
              "/reading",
              "/writing",
              "/speaking",
              "/listening",
              "/hsk"
            ].some((p) => location.pathname.startsWith(p))
              ? "text-[var(--brand-jade)] font-semibold"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Học</span>
        </button>

        <NavLink
          to="/review"
          onClick={() => setLearnSheetOpen(false)}
          className={({ isActive }) =>
            `flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive && !learnSheetOpen ? "text-[var(--brand-jade)] font-semibold" : "text-[var(--text-secondary)]"
            }`
          }
        >
          <Brain className="h-4 w-4" />
          <span>Ôn từ</span>
        </NavLink>

        <NavLink
          to="/exams"
          onClick={() => setLearnSheetOpen(false)}
          className={({ isActive }) =>
            `flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive && !learnSheetOpen ? "text-[var(--brand-jade)] font-semibold" : "text-[var(--text-secondary)]"
            }`
          }
        >
          <GraduationCap className="h-4 w-4" />
          <span>Luyện thi</span>
        </NavLink>
      </nav>

      <GlobalDictionaryDrawer />
      <QuickStudyModal />
    </div>
  );
};
