import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Compass,
  Filter,
  Globe,
  HelpCircle,
  LayoutGrid,
  List,
  Shuffle,
  Sparkles,
  Video
} from "lucide-react";
import { db, type ContentStateRecord } from "@db/hanpathDb";
import type { CuratedVideo, KnowledgeArticle, StoryItem } from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

interface DiscoveryEntryCard {
  key: string;
  contentType: "story" | "video" | "world" | "what_if" | "culture";
  contentId: string;
  titleZh: string;
  titleVi: string;
  subVi: string;
  hskLevel: number;
  topicTag: string;
  genreOrDomain: string;
  to: string;
}

const NARROW_CLUSTERS = [
  {
    id: "programming_tech",
    titleVi: "Lập trình, AI & Đời sống sinh viên công nghệ",
    descVi: "Đọc truyện ký túc xá lập trình, xem video công nghệ và mở khung nói về dự án cá nhân để gặp lại cùng nhóm từ vựng.",
    storyTo: "/stories",
    videoTopic: "science_tech",
    playbookTo: "/playbook"
  },
  {
    id: "food_daily",
    titleVi: "Ẩm thực & Giao tiếp gọi món",
    descVi: "Kết hợp truyện quán ăn, video nấu ăn Trung Hoa, hội thoại đặt món và bài văn hóa ẩm thực vùng miền.",
    storyTo: "/stories",
    videoTopic: "food",
    playbookTo: "/playbook"
  },
  {
    id: "space_science",
    titleVi: "Vũ trụ, Vật lý & Câu hỏi What If?",
    descVi: "Từ 'Vì sao trời xanh?' đến 'Nếu Trái Đất mất ma sát?': vừa mở rộng kiến thức thật vừa tích lũy cụm giải thích nhân quả.",
    storyTo: "/what-if",
    videoTopic: "science",
    playbookTo: "/think-in-chinese"
  }
];

export const DiscoverHubPage: React.FC = () => {
  const { prefs } = useAppState();
  const navigate = useNavigate();
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [videos, setVideos] = useState<CuratedVideo[]>([]);
  const [worlds, setWorlds] = useState<KnowledgeArticle[]>([]);
  const [whatIfs, setWhatIfs] = useState<KnowledgeArticle[]>([]);
  const [states, setStates] = useState<Map<string, ContentStateRecord>>(new Map());

  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [typeFilter, setTypeFilter] = useState<"all" | "story" | "video" | "world" | "what_if">("all");
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "saved">("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/data/discovery/stories-short.json").then((r) => (r.ok ? (r.json() as Promise<StoryItem[]>) : [])),
      fetch("/data/discovery/videos.json").then((r) => (r.ok ? (r.json() as Promise<CuratedVideo[]>) : [])),
      fetch("/data/discovery/world-articles.json").then((r) => (r.ok ? (r.json() as Promise<KnowledgeArticle[]>) : [])),
      fetch("/data/discovery/what-if.json").then((r) => (r.ok ? (r.json() as Promise<KnowledgeArticle[]>) : [])),
      db.contentStates.toArray()
    ]).then(([st, vd, wd, wi, stRows]) => {
      if (!active) return;
      setStories(st);
      setVideos(vd);
      setWorlds(wd);
      setWhatIfs(wi);
      setStates(new Map(stRows.map((s) => [s.key, s])));
    });
    return () => {
      active = false;
    };
  }, []);

  const allEntries = useMemo<DiscoveryEntryCard[]>(() => {
    const out: DiscoveryEntryCard[] = [];
    for (const s of stories) {
      out.push({
        key: `story:${s.id}`,
        contentType: "story",
        contentId: s.id,
        titleZh: s.titleZh,
        titleVi: s.titleVi,
        subVi: s.introVi,
        hskLevel: s.hskLevel,
        topicTag: s.topicTag,
        genreOrDomain: s.genre,
        to: `/stories/${s.id}`
      });
    }
    for (const v of videos) {
      out.push({
        key: `video:${v.id}`,
        contentType: "video",
        contentId: v.id,
        titleZh: v.titleZh,
        titleVi: v.titleVi,
        subVi: `${v.channelName} - ${v.introVi}`,
        hskLevel: v.hskLevel,
        topicTag: v.topicTag,
        genreOrDomain: "video",
        to: `/watch/${v.id}`
      });
    }
    for (const w of worlds) {
      out.push({
        key: `world:${w.id}`,
        contentType: "world",
        contentId: w.id,
        titleZh: w.titleZh,
        titleVi: w.titleVi,
        subVi: w.premiseVi,
        hskLevel: w.hskLevel,
        topicTag: w.domainTag,
        genreOrDomain: w.domainLabelVi,
        to: `/world?id=${w.id}`
      });
    }
    for (const wi of whatIfs) {
      out.push({
        key: `what_if:${wi.id}`,
        contentType: "what_if",
        contentId: wi.id,
        titleZh: wi.titleZh,
        titleVi: wi.titleVi,
        subVi: wi.premiseVi,
        hskLevel: wi.hskLevel,
        topicTag: wi.domainTag,
        genreOrDomain: wi.domainLabelVi,
        to: `/what-if?id=${wi.id}`
      });
    }
    return out;
  }, [stories, videos, worlds, whatIfs]);

  const inProgressEntries = useMemo(() => {
    const map = new Map(allEntries.map((e) => [e.key, e]));
    return Array.from(states.values())
      .filter((s) => s.consumptionStatus === "reading" || s.consumptionStatus === "watching")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((s) => map.get(s.key))
      .filter((x): x is DiscoveryEntryCard => Boolean(x))
      .slice(0, 4);
  }, [allEntries, states]);

  const filtered = useMemo(() => {
    return allEntries.filter((e) => {
      if (typeFilter !== "all" && e.contentType !== typeFilter) return false;
      if (levelFilter > 0 && e.hskLevel !== levelFilter) return false;
      const st = states.get(e.key);
      if (statusFilter === "unread" && (st?.consumptionStatus === "read" || st?.consumptionStatus === "watched")) {
        return false;
      }
      if (statusFilter === "saved" && !st?.bookmarked) return false;
      return true;
    });
  }, [allEntries, typeFilter, levelFilter, statusFilter, states]);

  const PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openRandomUnseen = () => {
    const unseen = allEntries.filter((e) => {
      const st = states.get(e.key);
      const isDone = st?.consumptionStatus === "read" || st?.consumptionStatus === "watched";
      return !isDone && e.hskLevel <= Math.max(2, prefs.currentEstimatedLevel + 1);
    });
    const pool = unseen.length ? unseen : allEntries;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) navigate(pick.to);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Khám phá bằng tiếng Trung"
        subtitle="Đọc truyện, xem video thú vị, tìm hiểu khoa học & What If?, và hiểu trực tiếp theo ngữ cảnh (không bắt buộc làm quiz sau mỗi bài)."
        actions={
          <Button size="sm" variant="secondary" onClick={openRandomUnseen}>
            <Shuffle className="h-3.5 w-3.5" />
            Khám phá ngẫu nhiên bài chưa xem
          </Button>
        }
      />

      {/* 3 lối vào chính */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <Link
          to="/watch"
          className="flex flex-col justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--brand-jade)]"
        >
          <div className="flex items-center justify-between">
            <Video className="h-5 w-5 text-[var(--brand-jade)]" />
            <Badge tone="jade">{videos.length} video</Badge>
          </div>
          <div>
            <h2 className="text-base font-bold">Xem video (Watch & Speak)</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Khoa học, đời sống, văn hóa, công nghệ, Shadowing và tập kể lại.
            </p>
          </div>
        </Link>

        <Link
          to="/stories"
          className="flex flex-col justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--brand-jade)]"
        >
          <div className="flex items-center justify-between">
            <BookOpen className="h-5 w-5 text-[var(--brand-jade)]" />
            <Badge tone="jade">{stories.length} truyện ngắn + 18 bộ dài</Badge>
          </div>
          <div>
            <h2 className="text-base font-bold">Thư viện truyện tiếng Trung</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Chế độ Just Read, chuyển độ khó ngay trong bài, bật tắt Pinyin và nghĩa Việt độc lập.
            </p>
          </div>
        </Link>

        <Link
          to="/world"
          className="flex flex-col justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--brand-jade)]"
        >
          <div className="flex items-center justify-between">
            <Globe className="h-5 w-5 text-[var(--brand-jade)]" />
            <Badge tone="amber">{worlds.length + whatIfs.length} bài khám phá</Badge>
          </div>
          <div>
            <h2 className="text-base font-bold">Khám phá thế giới & What If?</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Vì sao bầu trời xanh? Nếu Mặt Trăng biến mất? Giải thích ngắn gọn cho HSK 2-3.
            </p>
          </div>
        </Link>
      </div>

      {/* Lối vào nhanh Think in Chinese, What If & Văn hóa */}
      <div className="flex flex-wrap gap-2">
        <Link to="/think-in-chinese">
          <Button size="sm" variant="secondary">
            <Sparkles className="h-3.5 w-3.5" />
            Think in Chinese (7 lớp & 5.000 cụm từ)
          </Button>
        </Link>
        <Link to="/what-if">
          <Button size="sm" variant="secondary">
            <HelpCircle className="h-3.5 w-3.5" />
            What If? Tiếng Trung ({whatIfs.length} bài)
          </Button>
        </Link>
        <Link to="/culture">
          <Button size="sm" variant="secondary">
            <Compass className="h-3.5 w-3.5" />
            Thư viện ảnh Văn hóa (211 bài ảnh thật)
          </Button>
        </Link>
      </div>

      {/* Tiếp tục đọc / đang xem */}
      {inProgressEntries.length > 0 && (
        <Card className="space-y-3">
          <h2 className="text-sm font-bold">Tiếp tục đọc hoặc xem dở</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {inProgressEntries.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs hover:border-[var(--brand-jade)]"
              >
                <div className="flex items-center justify-between">
                  <Badge tone="amber">Đang theo dõi</Badge>
                  <span className="text-[11px] text-[var(--text-muted)]">HSK {item.hskLevel}</span>
                </div>
                <p className="font-hanzi mt-1 text-sm font-semibold text-[var(--brand-jade)]">{item.titleZh}</p>
                <p className="font-semibold text-[var(--text-primary)]">{item.titleVi}</p>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {/* Cụm chủ đề liên thông Narrow Reading & Listening */}
      <Card className="space-y-3">
        <h2 className="text-sm font-bold">Chủ đề liên thông (Narrow Reading & Listening)</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {NARROW_CLUSTERS.map((cl) => (
            <div key={cl.id} className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <p className="font-bold text-[var(--text-primary)]">{cl.titleVi}</p>
              <p className="text-[var(--text-secondary)]">{cl.descVi}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Link to={cl.storyTo} className="font-semibold text-[var(--brand-jade)] underline">
                  Đọc truyện
                </Link>
                <span>·</span>
                <Link to={`/watch?topic=${cl.videoTopic}`} className="font-semibold text-[var(--brand-jade)] underline">
                  Xem video
                </Link>
                <span>·</span>
                <Link to={cl.playbookTo} className="font-semibold text-[var(--brand-jade)] underline">
                  Mở khung câu
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Bộ lọc thu gọn thân thiện mobile + danh sách phân trang (không infinite scroll) */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setShowFilters((s) => !s)}>
              <Filter className="h-3.5 w-3.5" />
              {showFilters ? "Thu gọn bộ lọc" : "Bộ lọc nội dung"}
            </Button>
            <span className="text-xs text-[var(--text-muted)]">{filtered.length} mục phù hợp</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Chế độ lưới"
              className={`cursor-pointer rounded p-1.5 ${viewMode === "grid" ? "bg-[var(--brand-jade)] text-white" : "text-[var(--text-secondary)]"}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="Chế độ danh sách"
              className={`cursor-pointer rounded p-1.5 ${viewMode === "list" ? "bg-[var(--brand-jade)] text-white" : "text-[var(--text-secondary)]"}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "Tất cả loại"],
                  ["story", "Truyện ngắn"],
                  ["video", "Video"],
                  ["world", "Kiến thức thế giới"],
                  ["what_if", "What If?"]
                ] as const
              ).map(([id, label]) => (
                <Button
                  key={id}
                  size="sm"
                  variant={typeFilter === id ? "primary" : "secondary"}
                  onClick={() => {
                    setTypeFilter(id);
                    setPage(1);
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={levelFilter === 0 ? "primary" : "secondary"}
                onClick={() => {
                  setLevelFilter(0);
                  setPage(1);
                }}
              >
                Mọi cấp
              </Button>
              {[1, 2, 3, 4, 5, 6].map((lv) => (
                <Button
                  key={lv}
                  size="sm"
                  variant={levelFilter === lv ? "primary" : "secondary"}
                  onClick={() => {
                    setLevelFilter(lv);
                    setPage(1);
                  }}
                >
                  HSK {lv}
                </Button>
              ))}
              <Button
                size="sm"
                variant={statusFilter === "unread" ? "primary" : "secondary"}
                onClick={() => {
                  setStatusFilter((s) => (s === "unread" ? "all" : "unread"));
                  setPage(1);
                }}
              >
                Chỉ hiện bài chưa xem/đọc
              </Button>
              <Button
                size="sm"
                variant={statusFilter === "saved" ? "primary" : "secondary"}
                onClick={() => {
                  setStatusFilter((s) => (s === "saved" ? "all" : "saved"));
                  setPage(1);
                }}
              >
                Đã lưu
              </Button>
            </div>
          </div>
        )}

        <div className={viewMode === "grid" ? "grid gap-3 sm:grid-cols-2" : "space-y-2"}>
          {paged.map((entry) => {
            const st = states.get(entry.key);
            const statusLabel =
              st?.consumptionStatus === "read"
                ? "Đã đọc"
                : st?.consumptionStatus === "watched"
                ? "Đã xem"
                : st?.consumptionStatus === "reading"
                ? "Đang đọc"
                : st?.consumptionStatus === "watching"
                ? "Đang xem"
                : entry.contentType === "video"
                ? "Chưa xem"
                : "Chưa đọc";

            return (
              <Link
                key={entry.key}
                to={entry.to}
                className="block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs transition-colors hover:border-[var(--brand-jade)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <Badge tone="jade">HSK {entry.hskLevel}</Badge>
                  <span className="text-[11px] text-[var(--text-muted)]">{statusLabel}</span>
                </div>
                <p className="font-hanzi mt-1.5 text-base font-bold text-[var(--text-primary)]">{entry.titleZh}</p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--brand-jade)]">{entry.titleVi}</p>
                <p className="mt-1 line-clamp-2 text-[var(--text-secondary)]">{entry.subVi}</p>
              </Link>
            );
          })}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Trang trước
            </Button>
            <span className="text-[var(--text-muted)]">
              Trang {page} / {totalPages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Trang sau
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};
