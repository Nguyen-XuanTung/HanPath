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

import { currentOfflineManifest, fetchPack, priorCacheNames, readyIds, type OfflinePack } from "@infra/data/offlineV3";
const manifest=currentOfflineManifest();
const OFFLINE_PACK_CATALOG=manifest.packs;

export const MyLibraryPage: React.FC = () => {
  const { prefs, updatePrefs } = useAppState();
  const [templates, setTemplates] = useState<UserTemplateRecord[]>([]);
  const [contentStates, setContentStates] = useState<ContentStateRecord[]>([]);
  const [offlinePacks, setOfflinePacks] = useState<OfflinePackRecord[]>([]);
  const [dueFsrsCount, setDueFsrsCount] = useState(0);
  const [openErrorsCount, setOpenErrorsCount] = useState(0);
  const [learnedCount, setLearnedCount] = useState(0);
  const [personalVocabCount, setPersonalVocabCount] = useState(0);
  const [packHistory,setPackHistory]=useState<OfflinePackRecord[]>([]);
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
    const ready=await readyIds(packs,manifest,window.caches).catch(()=>new Set<string>());
    setPackHistory(packs);
    setOfflinePacks(packs.filter(p=>ready.has(p.packId)));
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

  const installOfflinePack = async (pack: OfflinePack) => {
    setPackBusyId(pack.packId);
    try {
      if(!window.caches || !navigator.serviceWorker?.controller) throw new Error("Hãy mở lại ứng dụng sau khi bộ nhớ ngoại tuyến đã sẵn sàng.");
      const cache=await window.caches.open(manifest.cacheName);
      const previous:Cache[]=[];
      for(const name of priorCacheNames(pack,packHistory)){
        if(await window.caches.has(name)) previous.push(await window.caches.open(name));
      }
      const bytes=await fetchPack(pack,manifest,cache,fetch,previous);
      await db.offlinePacks.put({...pack,bytes,downloadedAt:new Date().toISOString()});
      await loadSnapshot();
      setProfileMsg("Đã kiểm tra và lưu "+bytes.toLocaleString("vi-VN")+" byte: "+pack.titleVi+".");
    } catch(e) {setProfileMsg("Chưa cài được gói. "+(e instanceof Error?e.message:"Vui lòng thử lại."));}
    finally {setPackBusyId(null);}
  };

  const removeOfflinePack = async (pack: OfflinePackRecord) => {
    setPackBusyId(pack.packId);
    try {
      const cache=await window.caches.open(manifest.cacheName);
      const installed=await db.offlinePacks.toArray();
      const keep=new Set(manifest.packs.filter(p=>p.packId!==pack.packId && installed.some(r=>r.packId===p.packId)).flatMap(p=>p.urls));
      const known=manifest.packs.find(p=>p.packId===pack.packId);
      if(!known) return;
      for(const url of known.urls) if(!keep.has(url)) await cache.delete(url);
      // Older-version records of the same pack go too: otherwise the pack would read as installed under an older
      // version, and the next start would download it again (refreshOutdatedPacks).
      const family=pack.packId.split("@")[0]!;
      await db.offlinePacks.bulkDelete(installed.map(r=>r.packId).filter(id=>id===pack.packId || new RegExp("^"+family+"@[a-f0-9]{24}$").test(id)));
      await loadSnapshot();
      setProfileMsg("Đã gỡ gói. Tiến độ học và dấu trang vẫn được giữ.");
    } catch {setProfileMsg("Chưa gỡ được gói. Vui lòng thử lại.");}
    finally {setPackBusyId(null);}
  };

  const readingStates = contentStates.filter((s) => s.contentType === "story");
  const watchingStates = contentStates.filter((s) => s.contentType === "video");
  const savedStates = contentStates.filter((s) => s.bookmarked || s.wantRevisit);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thư viện & Hồ sơ của tôi"
        subtitle="Nội dung đã lưu, gói ngoại tuyến, sổ tay ôn tập và cách hiển thị."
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
            Bộ khung câu của tôi
          </h2>
          {templates.length > 0 && <Badge tone="jade">{templates.length} khung đã lưu</Badge>}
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
            Truyện, video và gói ngoại tuyến
          </h2>
          {savedStates.length > 0 && <Badge tone="neutral">{savedStates.length} đã lưu</Badge>}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="font-semibold">Truyện đã mở / đã đọc</p>
            <p className={readingStates.length ? "mt-1 text-lg font-bold" : "mt-1 text-[var(--text-muted)]"}>{readingStates.length ? `${readingStates.length} bài` : "Chưa mở truyện nào"}</p>
            <Link to="/stories" className="text-[var(--brand-jade)] underline">
              Mở lại Thư viện truyện
            </Link>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="font-semibold">Video đã mở / đã xem</p>
            <p className={watchingStates.length ? "mt-1 text-lg font-bold" : "mt-1 text-[var(--text-muted)]"}>{watchingStates.length ? `${watchingStates.length} video` : "Chưa xem video nào"}</p>
            <Link to="/watch" className="text-[var(--brand-jade)] underline">
              Mở lại Thư viện video
            </Link>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="font-semibold">Đánh dấu & Bộ sưu tập</p>
            <p className={savedStates.length ? "mt-1 text-lg font-bold" : "mt-1 text-[var(--text-muted)]"}>{savedStates.length ? `${savedStates.length} mục` : "Chưa đánh dấu mục nào"}</p>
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
          <p className="font-semibold">Gói học ngoại tuyến <span className="font-normal text-[var(--text-muted)]">· tải khi cần, dung lượng ghi rõ trước</span></p>
          <div className="grid gap-2 lg:grid-cols-2">
          {OFFLINE_PACK_CATALOG.map((pack) => {
            const outdated=priorCacheNames(pack,packHistory).length>0;
            const installed = offlinePacks.find((p) => p.packId === pack.packId);
            return (
              <div
                key={pack.packId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{pack.titleVi}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Dung lượng: {(pack.bytes / (1024*1024)).toFixed(1)} MB ·{" "}
                    {installed ? "Đã lưu ngoại tuyến" : outdated ? "Đã tải bản cũ. Cần cập nhật gói cho phiên bản này." : "Chưa tải xuống"}
                  </p>
                </div>
                {installed ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={packBusyId !== null}
                    onClick={() => void removeOfflinePack(installed)}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Xóa gói cache (giữ tiến độ)
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={packBusyId !== null}
                    onClick={() => void installOfflinePack(pack)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {packBusyId === pack.packId ? "Đang tải..." : outdated ? "Cập nhật gói" : "Tải ngoại tuyến"}
                  </Button>
                )}
              </div>
            );
          })}
          </div>
        </div>
      </Card>

      {/* 3. Ôn tập */}
      <Card className="space-y-3">
        <h2 className="inline-flex items-center gap-2 text-base font-bold">
          <Brain className="h-4 w-4 text-[var(--brand-jade)]" />
          Ôn tập và sổ tay
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <Link to="/review" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="font-semibold">Ôn tập</p>
            <p className={dueFsrsCount ? "mt-0.5 text-[var(--brand-jade)] font-bold" : "mt-0.5 text-[var(--text-muted)]"}>{dueFsrsCount ? `${dueFsrsCount} thẻ đến hạn` : "Không có thẻ đến hạn"}</p>
          </Link>
          <Link to="/errors" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="inline-flex items-center gap-1 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--accent-seal)]" /> Sổ tay lỗi sai
            </p>
            <p className={openErrorsCount ? "mt-0.5 text-[var(--accent-seal)] font-bold" : "mt-0.5 text-[var(--text-muted)]"}>{openErrorsCount ? `${openErrorsCount} lỗi đang mở` : "Chưa có lỗi cần sửa"}</p>
          </Link>
          <Link to="/vocabulary" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="font-semibold">Sổ tay từ vựng cá nhân</p>
            <p className={personalVocabCount ? "mt-0.5 text-[var(--brand-jade)] font-bold" : "mt-0.5 text-[var(--text-muted)]"}>{personalVocabCount ? `${personalVocabCount} từ đánh dấu & mẹo riêng` : "Chưa đánh dấu từ nào"}</p>
          </Link>
          <Link to="/dictionary" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-jade)]">
            <p className="inline-flex items-center gap-1 font-semibold">
              <Search className="h-3.5 w-3.5 text-[var(--brand-jade)]" /> Từ điển cá nhân
            </p>
            <p className="mt-0.5 text-[var(--text-secondary)]">{learnedCount ? `Đã tiếp xúc ${learnedCount} mục` : "Tra mọi từ đã gặp"}</p>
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
            Mức độ và cách hiển thị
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
