import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Filter, LayoutGrid, List, Shuffle } from "lucide-react";
import { db, type ContentStateRecord } from "@db/hanpathDb";
import type { CuratedVideo, HskLevel, KnowledgeArticle, StoryItem } from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

const InteractiveReader = lazy(() => import("@ui/components/reader/InteractiveReader").then(m => ({ default: m.InteractiveReader })));
const MAX_TEXT_BYTES = 96 * 1024;

function PersonalReader({ level }: { level: HskLevel }) {
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [article, setArticle] = useState<{ id: string; passages: { id: string; zh: string }[] }>();
  const [error, setError] = useState("");
  async function read() {
    setError("");
    const input = draft.trim();
    const bytes = new TextEncoder().encode(input);
    if (!input || bytes.length > MAX_TEXT_BYTES) {
      setError("Hãy nhập một đoạn văn có dung lượng tối đa 96 KB.");
      return;
    }
    try {
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const key = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      setArticle({ id: "local-text:" + key, passages: input.split(/\r?\n+/).map(t => t.trim()).filter(Boolean).map((zh, i) => ({ id: String(i + 1), zh })) });
    } catch { setError("Trình duyệt chưa thể mở văn bản này. Hãy thử trên HTTPS hoặc localhost."); }
  }
  return <section id="van-ban-ca-nhan" aria-label="Đọc văn bản của bạn" className="border-y border-[var(--border-subtle)] py-4">
    <button type="button" aria-expanded={open} aria-controls="discover-import" onClick={() => setOpen(v => !v)} className="min-h-11 text-left font-semibold text-[var(--brand-jade)] underline underline-offset-4">Đọc văn bản của bạn</button>
    {open && <div id="discover-import" className="max-w-prose space-y-3">
      <p className="text-sm text-[var(--text-secondary)]">Dán một đoạn tiếng Trung hoặc chọn tệp TXT. Văn bản chỉ được mở trên thiết bị này.</p>
      <label className="block text-sm">Đoạn văn tiếng Trung<textarea className="mt-1 block w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2" rows={4} value={draft} maxLength={MAX_TEXT_BYTES} onChange={e => setDraft(e.target.value)} /></label>
      <label className="block text-sm">Chọn tệp TXT <input type="file" accept=".txt,text/plain" onChange={async e => {
        const file = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (!file) return;
        if (file.size > MAX_TEXT_BYTES || !/\.txt$/i.test(file.name)) { setError("Hãy chọn tệp TXT tối đa 96 KB."); return; }
        try { setDraft(await file.text()); setError(""); } catch { setError("Không đọc được tệp trên thiết bị."); }
      }} /></label>
      <Button variant="secondary" onClick={() => { void read(); }}>Mở đoạn văn</Button>
      {error && <p role="alert">{error}</p>}
      {article && <Suspense fallback={<p role="status">Đang mở trang đọc…</p>}><InteractiveReader key={article.id} sourceId={article.id} sourceTitle="Văn bản của tôi" level={level} passages={article.passages} /></Suspense>}
    </div>}
  </section>;
}

const paths = [
  ["/lens", "Đọc chữ từ ảnh", "Chọn ảnh có chữ Trung để nhận dạng và tra từ."],
  ["/immersion", "Thành phố tiếng Trung", "Ghé một địa điểm, chạm vào đồ vật và thử đối thoại với người ở đó."],
  ["/knowledge-map", "Bản đồ tri thức", "Bắt đầu từ một chữ. Tìm những từ chứa chữ đó hoặc so sánh các chữ cùng thành phần."],
  ["/stories", "Thư viện truyện", "Đọc một truyện ngắn hoặc theo nhân vật qua nhiều chương."],
  ["/cinema", "HanPath Cinema", "Xem theo tập, luyện nghe từng câu hoặc mở video và phụ đề của bạn."],
  ["/what-if", "What If?", "Đọc một câu hỏi khoa học bằng tiếng Trung, chạm từ ngay trong bài."],
  ["/picture-dictionary", "Từ điển hình ảnh", "Chạm vào đồ vật trong tranh để xem chữ, cách đọc và nghĩa."],
  ["/conversations", "Hội thoại", "Luyện một tình huống giao tiếp trước khi tự trả lời."],
  ["/culture", "Văn hóa Trung Quốc", "Tìm hiểu món ăn, lễ hội và những thói quen thường ngày."],
  ["/world", "Kiến thức thường thức", "Đọc các bài giải thích về thế giới quanh mình."],
] as const;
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

  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [catalogStatus, setCatalogStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const loadCatalog = () => { setCatalogStatus("loading"); setCatalogAttempt(n => n + 1); };
  useEffect(() => {
    if (!catalogAttempt) return;
    let active = true;
    const controller = new AbortController();
    const rows = async <T,>(name: string): Promise<T[]> => {
      const res = await fetch("/data/discovery/" + name + ".json", { signal: controller.signal });
      if (!res.ok) throw new Error("Không tải được mục lục");
      const data: unknown = await res.json();
      if (!Array.isArray(data)) throw new Error("Mục lục không đúng định dạng");
      return data as T[];
    };
    void Promise.all([
      rows<StoryItem>("stories-short"), rows<CuratedVideo>("videos"),
      rows<KnowledgeArticle>("world-articles"), rows<KnowledgeArticle>("what-if"),
      db.contentStates.toArray().catch((): ContentStateRecord[] => [])
    ]).then(([st, vd, wd, wi, stRows]) => {
      if (!active) return;
      setStories(st);
      setVideos(vd);
      setWorlds(wd);
      setWhatIfs(wi);
      setStates(new Map(stRows.map((s) => [s.key, s])));
      setCatalogStatus("ready");
    }).catch(() => { if (active) setCatalogStatus("error"); });
    return () => { active = false; controller.abort(); };
  }, [catalogAttempt]);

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
      <PageHeader title="Khám phá bằng tiếng Trung" subtitle="Chọn một câu chuyện để đọc, một tập phim để nghe hoặc một bức tranh để tra từ." />
      <nav aria-label="Chuyên mục Khám phá"><ul className="grid gap-x-8 sm:grid-cols-2">
        {paths.map(([to, title, description]) => <li key={to} className="border-t border-[var(--border-subtle)]">
          <Link to={to} className="block py-3 focus-visible:outline-2 focus-visible:outline-[var(--brand-jade)]">
            <span className="font-semibold text-[var(--brand-jade)]">{title}</span>
            <span className="mt-1 block text-sm text-[var(--text-secondary)]">{description}</span>
          </Link></li>)}
      </ul></nav>
      <PersonalReader level={prefs.currentEstimatedLevel} />
      <nav aria-label="Xưởng luyện tập" className="flex flex-wrap gap-x-5 text-sm text-[var(--brand-jade)]">
        {([["/reading","Xưởng đọc hiểu"],["/hanzi-lab","Phòng chữ Hán"],["/watch","Watch & Speak"],["/think-in-chinese","Think in Chinese"]] as const).map(([to,label]) => <Link key={to} to={to} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{label}</Link>)}
      </nav>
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

      {catalogStatus !== "ready" && <section aria-label="Mục lục chung" className="space-y-2 border-t border-[var(--border-subtle)] py-4"><h2 className="text-lg font-semibold">Tìm theo cấp độ và chủ đề</h2><p className="text-sm text-[var(--text-secondary)]">Mục lục tổng hợp truyện, video và bài đọc. Chỉ tải khi bạn muốn lọc toàn bộ thư viện.</p>{catalogStatus === "error" && <p role="alert">Chưa tải được mục lục. Bạn vẫn có thể mở từng chuyên mục ở trên.</p>}<Button variant="secondary" disabled={catalogStatus === "loading"} onClick={loadCatalog}>{catalogStatus === "error" ? "Thử tải lại" : catalogStatus === "loading" ? "Đang tải mục lục…" : "Mở mục lục đầy đủ"}</Button></section>}
      {/* Bộ lọc thu gọn thân thiện mobile + danh sách phân trang (không infinite scroll) */}
      {catalogStatus === "ready" && <Card className="space-y-3">
        <Button variant="secondary" onClick={openRandomUnseen}><Shuffle aria-hidden="true" className="h-4 w-4" />Chọn ngẫu nhiên một bài chưa học</Button>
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
      </Card>}
    </div>
  );
};
