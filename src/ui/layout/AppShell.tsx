import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  AlertTriangle,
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
  X
} from "lucide-react";
import { useAppState } from "@ui/context/AppStateContext";
import { GlobalDictionaryDrawer } from "@ui/components/GlobalDictionaryDrawer";
import { QuickStudyModal } from "@ui/components/QuickStudyModal";
import { stopAllSpeech } from "@ui/components/learn/speech";
import { UpdateNotice } from "./UpdateNotice";

interface NavGroup {
  label: string;
  items: Array<{ to: string; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

// Pages that stay reachable by URL but are kept out of the menu while they are reworked:
// /reading, /topics, /analytics, /watch, /lens, /immersion, /knowledge-map, /cinema.
const navGroups = (level: number): NavGroup[] => [
  {
    label: "Học",
    items: [
      { to: "/", label: "Hôm nay", icon: Home },
      { to: "/hsk/" + level, label: "Giáo trình HSK " + level, icon: Layers },
      { to: "/hsk-hub", label: "Tất cả cấp HSK", icon: GraduationCap },
      { to: "/vocabulary", label: "Từ vựng & Dễ nhầm", icon: Layers },
      { to: "/words/tu-de-hieu-sai", label: "Từ người Việt hay hiểu sai", icon: Sparkles },
      { to: "/grammar", label: "Ngữ pháp", icon: BookText },
      { to: "/hanzi-lab", label: "Luyện chữ Hán", icon: PenTool },
      { to: "/playbook", label: "My Chinese Playbook", icon: BookMarked },
      { to: "/study-plan", label: "Kế hoạch học", icon: Calendar }
    ]
  },
  {
    label: "Luyện",
    items: [
      { to: "/practice", label: "Luyện đọc theo câu", icon: Headphones },
      { to: "/pronunciation-lab", label: "Phát âm & Thanh điệu", icon: Mic },
      { to: "/conversations", label: "Hội thoại tình huống", icon: MessagesSquare },
      { to: "/speaking", label: "Luyện nói & HSKK", icon: MessageSquare },
      { to: "/listening", label: "Luyện nghe", icon: Headphones },
      { to: "/sentence-builder", label: "Ghép câu", icon: Keyboard },
      { to: "/writing", label: "Luyện viết & Dịch", icon: FileText },
      { to: "/exams", label: "Thi thử", icon: GraduationCap },
      { to: "/placement-test", label: "Kiểm tra đầu vào (không bắt buộc)", icon: SlidersHorizontal }
    ]
  },
  {
    label: "Khám phá",
    items: [
      { to: "/discover", label: "Thư viện Khám phá", icon: Compass },
      { to: "/stories", label: "Thư viện truyện", icon: BookOpen },
      { to: "/world", label: "Khám phá thế giới", icon: Globe },
      { to: "/what-if", label: "What If? Tiếng Trung", icon: HelpCircle },
      { to: "/think-in-chinese", label: "Hiểu theo ngữ cảnh", icon: Sparkles },
      { to: "/culture", label: "Khám phá văn hóa", icon: Globe }
    ]
  },
  {
    label: "Ôn tập & Của tôi",
    items: [
      { to: "/review", label: "Ôn tập", icon: Brain },
      { to: "/practice?set=saved", label: "Câu đã lưu", icon: Bookmark },
      { to: "/errors", label: "Sổ tay lỗi sai", icon: AlertTriangle },
      { to: "/me", label: "Thư viện của tôi", icon: User },
      { to: "/dictionary", label: "Từ điển cá nhân", icon: Search },
      { to: "/notes", label: "Ghi chú", icon: StickyNote },
      { to: "/bookmarks", label: "Đánh dấu", icon: Bookmark },
      { to: "/workbook", label: "In bài tập A4", icon: Printer },
      { to: "/tutor", label: "Trợ lý phân tích", icon: Sparkles },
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
  "/lens",
  "/immersion",
  "/knowledge-map",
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


const PRIMARY = [
  { to: "/", label: "Hôm nay", icon: Home, paths: ["/", "/study-plan"] },
  { to: "/hsk-hub", label: "Học", icon: GraduationCap, paths: HSK_ROUTES.filter((p) => p !== "/study-plan" && p !== "/pronunciation-lab" && p !== "/speaking" && p !== "/listening").concat("/lessons", "/word", "/words") },
  { to: "/practice", label: "Luyện", icon: Headphones, paths: ["/practice", "/pronunciation-lab", "/speaking", "/listening"] },
  { to: "/discover", label: "Khám phá", icon: Compass, paths: DISCOVER_ROUTES },
  { to: "/review", label: "Ôn tập", icon: Brain, paths: ["/review", "/errors"] }
];

function MainNavigation({ mobile, path }: { mobile?: boolean; path: string }) {
  return (
    <nav aria-label={mobile ? "Điều hướng chính trên điện thoại" : "Điều hướng chính"}
      className={mobile ? "no-print pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:hidden" : "hidden items-center gap-1 lg:flex"}>
      {PRIMARY.map(({ to, label, icon: Icon, paths }) => {
        const active = paths.some((p) => path === p || (p !== "/" && path.startsWith(p + "/")));
        return <Link key={to} to={to} aria-current={active ? "page" : undefined}
          className={`flex min-h-[48px] items-center justify-center gap-1 text-center font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${mobile ? "min-w-0 flex-col py-1 text-[11px]" : "px-3 text-sm"} ${active ? "text-[var(--brand-jade)] underline decoration-2 underline-offset-4" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}>
          <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />{label}
        </Link>;
      })}
    </nav>
  );
}

const toolButton = "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--brand-jade)]";
export const AppShell: React.FC = () => {
  const { prefs, updatePrefs, setDictOpen, setQuickSessionOpen } = useAppState();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => dialog.current?.close();
  // Leaving a page must never leave a voice talking or a reading queue running.
  useEffect(() => { stopAllSpeech(); }, [pathname]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a href="#hanpath-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-1 focus:z-50 focus:bg-[var(--bg-surface)] focus:p-3">Đến nội dung chính</a>
      <header className="no-print pt-safe sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-1 px-2 sm:px-4 lg:px-6">
          <div className="flex shrink-0 items-center">
            <button type="button" ref={opener} className={toolButton} aria-label="Mở mục lục" title="Mục lục" aria-expanded={open} aria-controls="hanpath-menu" aria-haspopup="dialog"
              onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Link to="/" aria-label="HanPath, trang chủ" className="hp-wordmark inline-flex min-h-11 items-center gap-2 px-1 text-xl font-semibold">
              <img alt="" src="/icons/hanpath-icon.svg" className="hidden h-7 w-7 sm:block" />HanPath
            </Link>
          </div>
          <MainNavigation path={pathname} />
          <div className="flex items-center">
            <Link to="/me" className={toolButton.replace("inline-flex", "hidden min-[360px]:inline-flex")} title="Cá nhân" aria-label="Cá nhân" aria-current={ME_ROUTES.filter((p) => p !== "/review" && p !== "/errors").some((p) => pathname === p || pathname.startsWith(p + "/")) ? "page" : undefined}><User className="h-5 w-5" /></Link>
            <button type="button" className={toolButton} title="Tìm & Từ điển" aria-label="Tìm & Từ điển" onClick={() => setDictOpen(true)}><Search className="h-5 w-5" /></button>
            <button type="button" className={toolButton} aria-pressed={prefs.includeListening} aria-label={prefs.includeListening ? "Nghe: Bật" : "Nghe: Tắt"} title="Bật hoặc tắt phần nghe" onClick={() => void updatePrefs({ includeListening: !prefs.includeListening })}><Headphones className="h-5 w-5" /></button>
            <button type="button" className={toolButton} aria-label="Chuyển giao diện sáng hoặc tối" title="Đổi giao diện sáng, tối" onClick={() => void updatePrefs({ themeMode: document.documentElement.classList.contains("dark") || (document.documentElement.dataset.theme ?? prefs.themeMode) === "dark" ? "light" : "dark" })}>{prefs.themeMode === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</button>
          </div>
        </div>
      </header>
      <dialog id="hanpath-menu" ref={dialog} aria-labelledby="hanpath-menu-title"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-80 max-w-[92vw] border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] backdrop:bg-black/40"
        onClose={() => { setOpen(false); opener.current?.focus(); }}
        onClick={(e) => { if (e.target === e.currentTarget) { const b = e.currentTarget.getBoundingClientRect(); if (e.clientX < b.left || e.clientX >= b.right || e.clientY < b.top || e.clientY >= b.bottom) close(); } }}>
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2"><h2 id="hanpath-menu-title" className="font-serif text-xl">Mục lục</h2>
            <button type="button" className={toolButton} aria-label="Đóng mục lục" onClick={close}><X className="h-5 w-5" /></button>
          </div>
          <nav aria-label="Tất cả công cụ" className="overflow-y-auto overscroll-contain px-4 pb-10">
            <div className="flex flex-wrap gap-2 border-b border-[var(--rule)] py-2"><button type="button" className="inline-flex min-h-11 items-center gap-2 px-2" title="Học nhanh" aria-label="Mở phiên học nhanh" onClick={() => { close(); setQuickSessionOpen(true); }}><Timer className="h-5 w-5" /> Học nhanh</button><button type="button" className="inline-flex min-h-11 items-center gap-2 px-2" title="Đổi hệ chữ" aria-label={prefs.scriptVariant === "simplified" ? "Chuyển sang chữ phồn thể" : "Chuyển sang chữ giản thể"} onClick={() => void updatePrefs({ scriptVariant: prefs.scriptVariant === "simplified" ? "traditional" : "simplified" })}><Languages className="h-5 w-5" /> Đổi hệ chữ</button></div>
            {navGroups(prefs.currentEstimatedLevel).map((group) => <section key={group.label} className="border-b border-[var(--border-subtle)] py-4">
              <h3 className="mb-2 font-serif text-lg">{group.label}</h3>
              <ul>{group.items.map(({ to, label, icon: Icon }) => <li key={to}><NavLink end={to === "/"} to={to} onClick={close} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-md px-2 text-sm hover:bg-[var(--bg-subtle)] ${isActive ? "font-semibold text-[var(--brand-jade)]" : "text-[var(--text-secondary)]"}`}><Icon className="h-4 w-4" aria-hidden="true" />{label}</NavLink></li>)}</ul>
            </section>)}
          </nav>
        </div>
      </dialog>
      <main id="hanpath-main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-8"><Outlet /></main>
      <MainNavigation mobile path={pathname} />
      <GlobalDictionaryDrawer /><QuickStudyModal /><UpdateNotice />
    </div>
  );
};
