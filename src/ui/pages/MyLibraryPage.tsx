import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  Bookmark,
  Brain,
  CheckCircle2,
  Download,
  History,
  Printer,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  Video
} from "lucide-react";
import { db, type ContentStateRecord, type OfflinePackRecord, type UserTemplateRecord } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

interface OfflinePackCatalogItem {
  packId: string;
  titleVi: string;
  kind: OfflinePackRecord["kind"];
  urls: string[];
  estimatedKB: number;
}

const OFFLINE_PACK_CATALOG: OfflinePackCatalogItem[] = [
  {
    packId: "pack-grammar-handbook",
    titleVi: "Gói Cẩm nang ngữ pháp HSK 1-6 & Phân biệt (571 mục + 131 bảng so sánh)",
    kind: "grammar",
    urls: [
      "/data/grammar/hsk1-6.json",
      "/data/grammar/comparisons.json",
      "/data/grammar/word-usage-index.json",
      "/data/grammar/handbook-hsk1.json",
      "/data/grammar/handbook-hsk2.json",
      "/data/grammar/handbook-hsk3.json",
      "/data/grammar/handbook-hsk4.json",
      "/data/grammar/handbook-hsk5.json",
      "/data/grammar/handbook-hsk6.json"
    ],
    estimatedKB: 2800
  },
  {
    packId: "pack-vocab-curriculum-hsk12",
    titleVi: "Gói Giáo trình & Từ vựng HSK 1-2 (Từ vựng, Chữ Hán, Họ từ & Bài học)",
    kind: "grammar",
    urls: [
      "/data/vocab/hsk1.json",
      "/data/vocab/hsk2.json",
      "/data/lessons/hsk1.json",
      "/data/lessons/hsk2.json",
      "/data/hanzi/hsk-all.json",
      "/data/hanzi/component-families.json",
      "/data/vocab/word-families.json"
    ],
    estimatedKB: 4200
  },
  {
    packId: "pack-playbook-core",
    titleVi: "Gói Playbook cá nhân (Khung câu, Story Bank, Hội thoại, Cứu nguy)",
    kind: "playbook",
    urls: [
      "/data/playbook/sentence-playbook.json",
      "/data/playbook/grammar-playbook.json",
      "/data/playbook/personal-story-bank.json",
      "/data/playbook/conversation-playbook.json",
      "/data/playbook/speaking-writing-hskk.json"
    ],
    estimatedKB: 5140
  },
  {
    packId: "pack-stories-short-serial",
    titleVi: "Gói Thư viện truyện (120 truyện ngắn + 18 bộ nhiều chương)",
    kind: "stories",
    urls: ["/data/discovery/stories-short.json", "/data/discovery/stories-serial.json"],
    estimatedKB: 1230
  },
  {
    packId: "pack-world-whatif",
    titleVi: "Gói Kiến thức & What If? (260 bài + 200 Think in Chinese)",
    kind: "world",
    urls: [
      "/data/discovery/world-articles.json",
      "/data/discovery/what-if.json",
      "/data/discovery/culture-discovery.json",
      "/data/discovery/think-in-chinese.json"
    ],
    estimatedKB: 1600
  }
];

export const MyLibraryPage: React.FC = () => {
  const { prefs, updatePrefs } = useAppState();
  const [templates, setTemplates] = useState<UserTemplateRecord[]>([]);
  const [contentStates, setContentStates] = useState<ContentStateRecord[]>([]);
  const [offlinePacks, setOfflinePacks] = useState<OfflinePackRecord[]>([]);
  const [dueFsrsCount, setDueFsrsCount] = useState(0);
  const [openErrorsCount, setOpenErrorsCount] = useState(0);
  const [learnedCount, setLearnedCount] = useState(0);
  const [personalVocabCount, setPersonalVocabCount] = useState(0);
  const [packBusyId, setPackBusyId] = useState<string | null>(null);
  const [profileMsg, setProfileMsg] = useState("");

  const loadSnapshot = async () => {
    const nowIso = new Date().toISOString();
    const [tpls, sts, packs, cards, errs, pv] = await Promise.all([
      db.userTemplates.filter((t) => !t.archived).toArray(),
      db.contentStates.toArray(),
      db.offlinePacks.toArray(),
      db.fsrsCards.toArray(),
      db.errors.toArray(),
      db.personalVocab.toArray()
    ]);
    setTemplates(tpls);
    setContentStates(sts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    setOfflinePacks(packs);
    setDueFsrsCount(cards.filter((c) => c.dueAt <= nowIso).length);
    setLearnedCount(new Set(cards.filter((c) => c.reps >= 1).map((c) => c.entityId)).size);
    setOpenErrorsCount(errs.filter((e) => e.status !== "resolved").length);
    setPersonalVocabCount(
      pv.filter((p) => p.isHard || p.priorityLearn || p.customMnemonic || p.personalNote || p.ownSentences.length > 0).length
    );
  };

  useEffect(() => {
    void loadSnapshot();
  }, []);

  const installOfflinePack = async (pack: OfflinePackCatalogItem) => {
    setPackBusyId(pack.packId);
    try {
      let totalBytes = 0;
      if ("caches" in window) {
        const cache = await window.caches.open("hanpath-offline-packs");
        for (const url of pack.urls) {
          const res = await fetch(url);
          if (res.ok) {
            const clone = res.clone();
            const buf = await clone.arrayBuffer();
            totalBytes += buf.byteLength;
            await cache.put(url, res);
          }
        }
      }
      await db.offlinePacks.put({
        packId: pack.packId,
        titleVi: pack.titleVi,
        kind: pack.kind,
        urls: pack.urls,
        bytes: totalBytes || pack.estimatedKB * 1024,
        downloadedAt: new Date().toISOString()
      });
      await loadSnapshot();
      setProfileMsg(`Đã tải ngoại tuyến: ${pack.titleVi}.`);
    } finally {
      setPackBusyId(null);
    }
  };

  const removeOfflinePack = async (pack: OfflinePackRecord) => {
    if ("caches" in window) {
      const cache = await window.caches.open("hanpath-offline-packs");
      await Promise.all(pack.urls.map((u) => cache.delete(u)));
    }
    await db.offlinePacks.delete(pack.packId);
    await loadSnapshot();
    setProfileMsg(`Đã gỡ gói cache "${pack.titleVi}" (vẫn giữ nguyên tiến độ đọc & bookmark của bạn).`);
  };

  const readingStates = contentStates.filter((s) => s.contentType === "story");
  const watchingStates = contentStates.filter((s) => s.contentType === "video");
  const savedStates = contentStates.filter((s) => s.bookmarked || s.wantRevisit);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thư viện & Hồ sơ của tôi"
        subtitle="Quản lý bộ khung cá nhân, truyện và video đang theo dõi, lịch ôn tập FSRS và tùy chỉnh hỗ trợ trực tiếp."
      />

      {profileMsg && (
        <div className="rounded-lg border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/30 px-3 py-2 text-xs font-medium text-[var(--brand-jade)]">
          {profileMsg}
        </div>
      )}

      {/* 1. Bộ khung của tôi */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-base font-bold">
            <BookMarked className="h-4 w-4 text-[var(--brand-jade)]" />
            1. Bộ khung của tôi (My Chinese Playbook)
          </h2>
          <Badge tone="jade">{templates.length} khung đã lưu</Badge>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Link
            to="/playbook"
            className="flex min-h-[46px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
          >
            <span>Mở toàn bộ Khung câu, Story Bank & Idea Bank</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/hsk-hub"
            className="flex min-h-[46px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand-jade)]"
          >
            <span>Lộ trình Luyện HSK {prefs.currentEstimatedLevel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Card>

      {/* 2. Nội dung của tôi & Offline Packs */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-base font-bold">
            <History className="h-4 w-4 text-[var(--brand-jade)]" />
            2. Nội dung của tôi (Truyện, Video, Đã lưu & Gói ngoại tuyến)
          </h2>
          <Badge tone="neutral">{savedStates.length} đã lưu</Badge>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="font-semibold">Truyện đã mở / đã đọc</p>
            <p className="mt-1 text-lg font-bold">{readingStates.length} bài</p>
            <Link to="/stories" className="text-[var(--brand-jade)] underline">
              Mở lại Thư viện truyện
            </Link>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="font-semibold">Video đã mở / đã xem</p>
            <p className="mt-1 text-lg font-bold">{watchingStates.length} video</p>
            <Link to="/watch" className="text-[var(--brand-jade)] underline">
              Mở lại Thư viện video
            </Link>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="font-semibold">Đánh dấu & Bộ sưu tập</p>
            <p className="mt-1 text-lg font-bold">{savedStates.length} mục</p>
            <Link to="/bookmarks" className="text-[var(--brand-jade)] underline">
              Quản lý đánh dấu
            </Link>
          </div>
        </div>

        {contentStates.length > 0 && (
          <div className="space-y-1.5 text-xs">
            <p className="font-semibold text-[var(--text-muted)]">Hoạt động gần đây:</p>
            {contentStates.slice(0, 5).map((st) => (
              <Link
                key={st.key}
                to={
                  st.contentType === "video"
                    ? `/watch/${st.contentId}`
                    : st.contentType === "story"
                    ? `/stories/${st.contentId}`
                    : "/world"
                }
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 hover:border-[var(--brand-jade)]"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  {st.contentType === "video" ? <Video className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  {st.contentId}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {st.consumptionStatus} · HSK {st.hskLevel}
                </span>
              </Link>
            ))}
          </div>
        )}

        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <p className="font-semibold">Gói đọc & học ngoại tuyến (hiển thị dung lượng trước khi tải):</p>
          {OFFLINE_PACK_CATALOG.map((pack) => {
            const installed = offlinePacks.find((p) => p.packId === pack.packId);
            return (
              <div
                key={pack.packId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{pack.titleVi}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Dung lượng ước tính: {(pack.estimatedKB / 1024).toFixed(1)} MB ·{" "}
                    {installed ? "Đã lưu ngoại tuyến" : "Chưa tải xuống"}
                  </p>
                </div>
                {installed ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void removeOfflinePack(installed)}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Xóa gói cache (giữ tiến độ)
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={packBusyId === pack.packId}
                    onClick={() => void installOfflinePack(pack)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {packBusyId === pack.packId ? "Đang tải..." : "Tải ngoại tuyến"}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* 3. Ôn tập */}
      <Card className="space-y-3">
        <h2 className="inline-flex items-center gap-2 text-base font-bold">
          <Brain className="h-4 w-4 text-[var(--brand-jade)]" />
          3. Ôn tập & Công cụ ghi nhớ
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <Link to="/review" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="font-semibold">Ôn tập FSRS 8 chiều</p>
            <p className="mt-0.5 text-[var(--brand-jade)] font-bold">{dueFsrsCount} thẻ đến hạn</p>
          </Link>
          <Link to="/errors" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="inline-flex items-center gap-1 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--accent-seal)]" /> Sổ tay lỗi sai
            </p>
            <p className="mt-0.5 text-[var(--accent-seal)] font-bold">{openErrorsCount} lỗi đang mở</p>
          </Link>
          <Link to="/vocabulary" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="font-semibold">Sổ tay từ vựng cá nhân</p>
            <p className="mt-0.5 text-[var(--brand-jade)] font-bold">{personalVocabCount} từ đánh dấu & mẹo riêng</p>
          </Link>
          <Link to="/dictionary" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="inline-flex items-center gap-1 font-semibold">
              <Search className="h-3.5 w-3.5 text-[var(--brand-jade)]" /> Từ điển cá nhân
            </p>
            <p className="mt-0.5 text-[var(--text-secondary)]">Đã tiếp xúc {learnedCount} mục</p>
          </Link>
          <Link to="/workbook" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="inline-flex items-center gap-1 font-semibold">
              <Printer className="h-3.5 w-3.5 text-[var(--brand-jade)]" /> In bài tập A4
            </p>
            <p className="mt-0.5 text-[var(--text-secondary)]">Xuất PDF luyện nét & lỗi</p>
          </Link>
        </div>
      </Card>

      {/* 4. Hồ sơ cá nhân & Tùy chỉnh nhanh (Personal Chinese Profile) */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-base font-bold">
            <SlidersHorizontal className="h-4 w-4 text-[var(--brand-jade)]" />
            4. Hồ sơ cá nhân & Điều chỉnh nhanh
          </h2>
          <Link to="/settings">
            <Button size="sm" variant="secondary">
              <Settings className="h-3.5 w-3.5" /> Cài đặt, Sync & Sao lưu .hanpath.json
            </Button>
          </Link>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Điều chỉnh ngay mức độ và hỗ trợ Pinyin/Việt theo cảm giác thực tế hôm nay (không tự động tắt Pinyin hay phạt khi mở bản dịch):
        </p>

        <div className="flex flex-wrap gap-2 text-xs">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const nextLvl = Math.max(1, prefs.currentEstimatedLevel - 1) as HskLevel;
              void updatePrefs({ currentEstimatedLevel: nextLvl });
              setProfileMsg(`Đã điều chỉnh ưu tiên nội dung dễ hơn (HSK ${nextLvl}).`);
            }}
          >
            Dễ hơn (giảm xuống HSK {Math.max(1, prefs.currentEstimatedLevel - 1)})
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const nextLvl = Math.min(6, prefs.currentEstimatedLevel + 1) as HskLevel;
              void updatePrefs({ currentEstimatedLevel: nextLvl });
              setProfileMsg(`Đã nâng ưu tiên nội dung lên HSK ${nextLvl}.`);
            }}
          >
            Khó hơn (nâng lên HSK {Math.min(6, prefs.currentEstimatedLevel + 1)})
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const next = !(prefs.showPinyinDefault ?? true);
              void updatePrefs({ showPinyinDefault: next });
              setProfileMsg(next ? "Đã bật gợi ý Pinyin mặc định." : "Đã chuyển mặc định ưu tiên chữ Hán (vẫn bật lại Pinyin bất cứ lúc nào).");
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {(prefs.showPinyinDefault ?? true) ? "Mặc định đang hiện Pinyin (bấm để ẩn)" : "Thêm Pinyin mặc định"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const next = !(prefs.showViDefault ?? false);
              void updatePrefs({ showViDefault: next });
              setProfileMsg(next ? "Đã bật mặc định nghĩa Việt." : "Đã thu gọn mặc định nghĩa Việt (chỉ mở khi cần).");
            }}
          >
            {(prefs.showViDefault ?? false) ? "Đang bật nghĩa Việt mặc định" : "Thêm nghĩa Việt mặc định"}
          </Button>
        </div>
      </Card>
    </div>
  );
};
