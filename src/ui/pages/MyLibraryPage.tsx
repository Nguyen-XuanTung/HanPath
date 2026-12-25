import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  Bookmark,
  BookOpen,
  Brain,
  Check,
  Download,
  Headphones,
  NotebookPen,
  PenLine,
  Printer,
  Star,
  Trash2,
  Type,
  type LucideIcon
} from "lucide-react";
import { db, type ContentStateRecord, type OfflinePackRecord, type UserTemplateRecord } from "@db/hanpathDb";
import type { HskLevel } from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { loadStoryCatalogue } from "@infra/data/storyV3";
import { catalogueReadingHref, watchingHref } from "./notebookResume";
import "@ui/components/learn/learn.css";
import "./pages.css";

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


  // Counts and titles for the page only; the snapshot above stays as the offline-pack code expects it.
  const [extra, setExtra] = useState<{ notes: number; bookmarks: number; titles: Map<string, { vi: string; zh: string }> }>({ notes: 0, bookmarks: 0, titles: new Map() });
  const hasStories = contentStates.some((s) => s.contentType === "story" || s.contentType === "serial");
  useEffect(() => {
    let live = true;
    void Promise.all([db.notes.count(), db.bookmarks.count()]).then(([notes, bookmarks]) => {
      if (live) setExtra((e) => ({ ...e, notes, bookmarks }));
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!hasStories) return;
    let live = true;
    void loadStoryCatalogue().then((c) => {
      if (live) setExtra((e) => ({ ...e, titles: new Map(c.entries.map((s) => [s.id, { vi: s.titleVi, zh: s.titleZh }])) }));
    }).catch(() => undefined);
    return () => { live = false; };
  }, [hasStories]);

  const savedStates = contentStates.filter((s) => s.bookmarked || s.wantRevisit);
  const recent = contentStates.filter((s) => s.consumptionStatus === "reading" || s.consumptionStatus === "watching").slice(0, 4);
  const statusVi: Partial<Record<ContentStateRecord["consumptionStatus"], string>> = { reading: "Đang đọc", read: "Đã đọc", watching: "Đang xem", watched: "Đã xem" };
  const kindVi: Record<ContentStateRecord["contentType"], string> = { story: "Truyện", serial: "Truyện", video: "Video", world: "Bài khám phá", what_if: "What If", culture: "Văn hóa", playbook: "Khung câu" };
  const href = (s: ContentStateRecord) => s.contentType === "video" ? watchingHref(s.contentId) ?? `/watch/${s.contentId}`
    : s.contentType === "story" ? `/stories/${s.contentId}` : catalogueReadingHref(s.contentType, s.contentId) ?? "/world";
  const installedBytes = offlinePacks.reduce((n, p) => n + (p.bytes ?? 0), 0);
  const level = prefs.currentEstimatedLevel;
  const pinyinOn = prefs.showPinyinDefault ?? true;
  const viOn = prefs.showViDefault ?? false;
  const marked = extra.bookmarks + savedStates.length;

  return (
    <div className="hp-page hp-me">
      <header className="hp-page-head">
        <div>
          <h1>Cá nhân</h1>
          <p className="hp-page-meta">{learnedCount ? `Đã ôn ${learnedCount} mục ít nhất một lần.` : "Sổ tay, bài đang đọc, gói ngoại tuyến và cách hiển thị."}</p>
        </div>
        <div className="hp-page-actions"><Link className="hp-link" to="/settings">Cài đặt và sao lưu</Link></div>
      </header>

      {profileMsg && <p className="hp-status" role="status">{profileMsg}</p>}

      <div className="hp-me-grid">
        <section aria-labelledby="me-books">
          <h2 className="hp-section-title" id="me-books">Sổ tay</h2>
          <ul className="hp-rows">
            <Row to="/review" icon={Brain} title="Ôn tập" detail={dueFsrsCount ? `${dueFsrsCount} thẻ đến hạn` : "Không có thẻ đến hạn"} due={dueFsrsCount > 0} />
            <Row to="/errors" icon={PenLine} title="Sổ tay lỗi sai" detail={openErrorsCount ? `${openErrorsCount} lỗi chưa sửa` : "Chưa có lỗi cần sửa"} />
            <Row to="/practice?set=saved" icon={Star} title="Câu đã lưu" detail="Câu bạn gắn sao khi đọc và nghe" />
            <Row to="/bookmarks" icon={Bookmark} title="Đánh dấu" detail={marked ? `${marked} mục` : "Chưa đánh dấu mục nào"} />
            <Row to="/notes" icon={NotebookPen} title="Ghi chú" detail={extra.notes ? `${extra.notes} ghi chú` : "Chưa có ghi chú"} />
            <Row to="/vocabulary" icon={Type} title="Từ của tôi" detail={personalVocabCount ? `${personalVocabCount} từ có đánh dấu hoặc mẹo riêng` : "Chưa đánh dấu từ nào"} />
            <Row to="/playbook" icon={BookMarked} title="Khung câu" detail={templates.length ? `${templates.length} khung đã lưu` : "Khung câu, Story Bank và Idea Bank"} />
            <Row to="/workbook" icon={Printer} title="In bài tập A4" detail="Luyện nét và lỗi đã ghi, xuất PDF" />
          </ul>
        </section>

        <div>
          {recent.length > 0 && <section aria-labelledby="me-recent">
            <h2 className="hp-section-title" id="me-recent">Đang đọc và xem</h2>
            <ul className="hp-rows">
              {recent.map((s) => {
                const t = extra.titles.get(s.contentId);
                return <li key={s.key}><Link className="hp-item" to={href(s)}>
                  {s.contentType === "video" ? <Headphones size={18} aria-hidden="true" /> : <BookOpen size={18} aria-hidden="true" />}
                  <span className="hp-item-text"><b>{t ? t.vi : kindVi[s.contentType]}{t && <span lang="zh-Hans"> {t.zh}</span>}</b>
                    <small>{[statusVi[s.consumptionStatus], `HSK ${s.hskLevel}`, s.bookmarked ? "đã lưu" : ""].filter(Boolean).join(" · ")}</small></span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link></li>;
              })}
            </ul>
          </section>}

          <section className={recent.length ? "hp-section" : undefined} aria-labelledby="me-display">
            <h2 className="hp-section-title" id="me-display">Cách hiển thị</h2>
            <div className="hp-sheet-quiet hp-me-display">
              <div className="hp-me-setting">
                <span><b>Cấp nội dung gợi ý</b><small>Truyện, bài đọc và đề luyện ưu tiên cấp này.</small></span>
                <div className="hp-me-stepper" role="group" aria-label="Cấp nội dung gợi ý">
                  <button type="button" className="hp-btn-ghost" disabled={level <= 1} aria-label={`Dễ hơn: HSK ${Math.max(1, level - 1)}`}
                    onClick={() => {
                      const nextLvl = Math.max(1, prefs.currentEstimatedLevel - 1) as HskLevel;
                      void updatePrefs({ currentEstimatedLevel: nextLvl });
                      setProfileMsg(`Đã chuyển nội dung gợi ý xuống HSK ${nextLvl}.`);
                    }}>Dễ hơn</button>
                  <output aria-live="polite">HSK {level}</output>
                  <button type="button" className="hp-btn-ghost" disabled={level >= 6} aria-label={`Khó hơn: HSK ${Math.min(6, level + 1)}`}
                    onClick={() => {
                      const nextLvl = Math.min(6, prefs.currentEstimatedLevel + 1) as HskLevel;
                      void updatePrefs({ currentEstimatedLevel: nextLvl });
                      setProfileMsg(`Đã nâng nội dung gợi ý lên HSK ${nextLvl}.`);
                    }}>Khó hơn</button>
                </div>
              </div>
              <div className="hp-me-setting">
                <span><b>Khi mở bài đọc</b><small>Bật lại được trong từng bài; mở bản dịch không bị tính là sai.</small></span>
                <div className="hp-chips" role="group" aria-label="Hiện sẵn khi mở bài đọc">
                  <button type="button" className="hp-chip" aria-pressed={pinyinOn}
                    onClick={() => {
                      const next = !pinyinOn;
                      void updatePrefs({ showPinyinDefault: next });
                      setProfileMsg(next ? "Bài đọc sẽ hiện sẵn pinyin." : "Bài đọc sẽ chỉ hiện chữ Hán; vẫn bật pinyin được trong bài.");
                    }}>{pinyinOn && <Check size={15} aria-hidden="true" />}Pinyin</button>
                  <button type="button" className="hp-chip" aria-pressed={viOn}
                    onClick={() => {
                      const next = !viOn;
                      void updatePrefs({ showViDefault: next });
                      setProfileMsg(next ? "Bài đọc sẽ hiện sẵn nghĩa Việt." : "Nghĩa Việt sẽ ẩn, chỉ mở khi cần.");
                    }}>{viOn && <Check size={15} aria-hidden="true" />}Nghĩa Việt</button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section className="hp-section" aria-labelledby="me-offline">
        <h2 className="hp-section-title" id="me-offline">Gói ngoại tuyến</h2>
        <p className="hp-meta mb-2">
          {offlinePacks.length ? `Đã lưu ${offlinePacks.length} gói, ${(installedBytes / (1024 * 1024)).toFixed(1)} MB. ` : "Tải gói khi cần học không có mạng. "}
          Gỡ gói chỉ xoá bản lưu ngoại tuyến; tiến độ học và dấu trang vẫn giữ.
        </p>
        <ul className="hp-rows hp-me-packs">
          {OFFLINE_PACK_CATALOG.map((pack) => {
            const outdated = priorCacheNames(pack, packHistory).length > 0;
            const installed = offlinePacks.find((p) => p.packId === pack.packId);
            return (
              <li key={pack.packId} className="hp-me-pack">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{pack.titleVi}</p>
                  <p className={"hp-meta" + (installed ? " hp-me-ready" : "")}>
                    {(pack.bytes / (1024 * 1024)).toFixed(1)} MB ·{" "}
                    {installed ? "Đã lưu ngoại tuyến" : outdated ? "Đã tải bản cũ, cần cập nhật" : "Chưa tải"}
                  </p>
                </div>
                {installed ? (
                  <button type="button" className="hp-btn-ghost" disabled={packBusyId !== null} aria-label={`Gỡ gói ${pack.titleVi}`} onClick={() => void removeOfflinePack(installed)}>
                    <Trash2 size={16} aria-hidden="true" /> Gỡ gói
                  </button>
                ) : (
                  <button type="button" className={outdated ? "hp-btn" : "hp-btn-ghost"} disabled={packBusyId !== null} onClick={() => void installOfflinePack(pack)}>
                    <Download size={16} aria-hidden="true" />
                    {packBusyId === pack.packId ? "Đang tải..." : outdated ? "Cập nhật gói" : "Tải ngoại tuyến"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};

/** One notebook: what it is, one line of real data, an arrow. */
function Row({ to, icon: Icon, title, detail, due }: { to: string; icon: LucideIcon; title: string; detail: string; due?: boolean }) {
  return <li><Link className="hp-item" to={to}>
    <Icon size={18} aria-hidden="true" />
    <span className="hp-item-text"><b>{title}</b><small className={due ? "is-due" : undefined}>{detail}</small></span>
    <ArrowRight size={16} aria-hidden="true" />
  </Link></li>;
}
