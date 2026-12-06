import React, { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  BookMarked,
  Bookmark,
  BookOpen,
  BookText,
  Brain,
  Calendar,
  Compass,
  FileText,
  Globe,
  GraduationCap,
  Headphones,
  HelpCircle,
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
  User,
  Video,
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
    label: "Hôm nay",
    items: [
      { to: "/", label: "Hôm nay", icon: Home },
      { to: "/study-plan", label: "Kế hoạch học", icon: Calendar },
      { to: "/review", label: "Ôn tập FSRS 8 chiều", icon: Brain },
      { to: "/errors", label: "Sổ tay lỗi sai", icon: AlertTriangle }
    ]
  },
  {
    label: "Luyện HSK & Bộ khung",
    items: [
      { to: "/hsk-hub", label: "Trung tâm Luyện HSK", icon: GraduationCap },
      { to: "/playbook", label: "My Chinese Playbook", icon: BookMarked },
      { to: "/hsk/2", label: "Giáo trình HSK 1-6", icon: Layers },
      { to: "/vocabulary", label: "Từ vựng & Dễ nhầm", icon: Layers },
      { to: "/hanzi-lab", label: "Luyện chữ Hán", icon: PenTool },
      { to: "/grammar", label: "Ngữ pháp", icon: BookText },
      { to: "/sentence-builder", label: "Ghép câu", icon: Keyboard },
      { to: "/reading", label: "Đọc hiểu HSK", icon: BookOpen },
      { to: "/writing", label: "Luyện viết & Dịch", icon: FileText },
      { to: "/speaking", label: "Luyện nói & HSKK", icon: MessageSquare },
      { to: "/pronunciation-lab", label: "Phát âm & Thanh điệu", icon: Mic },
      { to: "/conversations", label: "Hội thoại tình huống", icon: MessagesSquare },
      { to: "/listening", label: "Luyện nghe", icon: Headphones },
      { to: "/exams", label: "Thi thử 60 đề", icon: GraduationCap },
      { to: "/placement-test", label: "Kiểm tra đầu vào", icon: SlidersHorizontal }
    ]
  },
  {
    label: "Khám phá bằng tiếng Trung",
    items: [
      { to: "/discover", label: "Thư viện Khám phá", icon: Compass },
      { to: "/watch", label: "Xem video (Watch & Speak)", icon: Video },
      { to: "/stories", label: "Thư viện truyện", icon: BookOpen },
      { to: "/world", label: "Khám phá thế giới", icon: Globe },
      { to: "/what-if", label: "What If? Tiếng Trung", icon: HelpCircle },
      { to: "/think-in-chinese", label: "Hiểu theo ngữ cảnh", icon: Sparkles },
      { to: "/culture", label: "Khám phá văn hóa", icon: Globe },
      { to: "/topics", label: "Bách khoa chủ đề", icon: Compass }
    ]
  },
  {
    label: "Của tôi & Công cụ",
    items: [
      { to: "/me", label: "Thư viện của tôi", icon: User },
      { to: "/dictionary", label: "Từ điển cá nhân", icon: Search },
      { to: "/notes", label: "Ghi chú", icon: StickyNote },
      { to: "/bookmarks", label: "Đánh dấu", icon: Bookmark },
      { to: "/workbook", label: "In bài tập A4", icon: Printer },
      { to: "/tutor", label: "Trợ lý phân tích", icon: Sparkles },
      { to: "/analytics", label: "Phân tích tiến độ", icon: BarChart3 },
      { to: "/settings", label: "Cài đặt & Sao lưu", icon: Settings }
    ]
  }
];

const HSK_ROUTES = [
  "/hsk-hub",
  "/playbook",
  "/study-plan",
  "/hsk",
  "/vocabulary",
  "/hanzi-lab",
  "/grammar",
  "/sentence-builder",
  "/reading",
  "/writing",
  "/speaking",
  "/pronunciation-lab",
  "/conversations",
  "/listening",
  "/exams",
  "/placement-test"
];

const DISCOVER_ROUTES = [
  "/discover",
  "/watch",
  "/stories",
  "/world",
  "/what-if",
  "/think-in-chinese",
  "/culture",
  "/topics"
];

const ME_ROUTES = [
  "/me",
  "/review",
  "/errors",
  "/dictionary",
  "/notes",
  "/bookmarks",
  "/workbook",
  "/analytics",
  "/settings",
  "/tutor"
];

export const AppShell: React.FC = () => {
  const { prefs, updatePrefs, setDictOpen, setQuickSessionOpen } = useAppState();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();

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
    <nav className="space-y-4 px-3 py-4" aria-label="Điều hướng chính">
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
                      `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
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

  const isHskActive = HSK_ROUTES.some((p) => location.pathname.startsWith(p));
  const isDiscoverActive = DISCOVER_ROUTES.some((p) => location.pathname.startsWith(p));
  const isMeActive = ME_ROUTES.some((p) => location.pathname.startsWith(p));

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
              onClick={() => setMobileNavOpen(true)}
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
              <span className="truncate">Tìm & Từ điển</span>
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
              <span className="hidden sm:inline">Học nhanh 5-15 phút</span>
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

      {/* Thanh điều hướng 4 tab chính trên điện thoại */}
      <nav
        aria-label="Điều hướng chính trên điện thoại"
        className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 lg:hidden"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive ? "font-semibold text-[var(--brand-jade)]" : "text-[var(--text-secondary)]"
            }`
          }
        >
          <Home className="h-4 w-4" />
          <span>Hôm nay</span>
        </NavLink>

        <NavLink
          to="/hsk-hub"
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            isHskActive ? "font-semibold text-[var(--brand-jade)]" : "text-[var(--text-secondary)]"
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          <span>Luyện HSK</span>
        </NavLink>

        <NavLink
          to="/discover"
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            isDiscoverActive ? "font-semibold text-[var(--brand-jade)]" : "text-[var(--text-secondary)]"
          }`}
        >
          <Compass className="h-4 w-4" />
          <span>Khám phá</span>
        </NavLink>

        <NavLink
          to="/me"
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            isMeActive ? "font-semibold text-[var(--brand-jade)]" : "text-[var(--text-secondary)]"
          }`}
        >
          <User className="h-4 w-4" />
          <span>Của tôi</span>
        </NavLink>
      </nav>

      <GlobalDictionaryDrawer />
      <QuickStudyModal />
    </div>
  );
};
