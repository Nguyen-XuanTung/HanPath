import React, { useEffect, useState } from "react";
import { Cloud, Download, HardDriveDownload, ShieldAlert, ShieldCheck, Trash2, Upload } from "lucide-react";
import { clearAllLocalData, exportBackup, importBackup, parseBackup } from "@db/backup";
import type { HskLevel } from "@domain/schemas";
import {
  fetchJsonSafe,
  getCloudSyncStatus,
  isLocalDevHostname,
  syncProgressWithCloud,
  type CloudSyncStatus
} from "@infra/sync/cloudSync";
import { buildInfo, checkForUpdate } from "@infra/pwa/buildInfo";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { useAppState } from "@ui/context/AppStateContext";

const updateReplies = {
  offline: "Đang ngoại tuyến. HanPath sẽ kiểm tra khi có mạng.",
  unsupported: "Trình duyệt này không cài HanPath như ứng dụng, mỗi lần mở trang là bản mới nhất.",
  current: "Bạn đang dùng bản mới nhất.",
  updating: "Đang tải bản mới. Ứng dụng sẽ tự mở lại khi tải xong.",
  failed: "Chưa kiểm tra được. Thử lại sau."
} as const;

/** Which build this device runs, and a way to look for a newer one now instead of at the next start. */
function AppVersion() {
  const [reply, setReply] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const at = buildInfo.builtAt ? new Date(buildInfo.builtAt) : null;
  const built = at && at.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) + " " + at.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  return (
    <Card className="space-y-2">
      <h2 className="text-base font-semibold">Phiên bản</h2>
      <p className="text-sm">{built ? <>Bản dựng {built}{buildInfo.commit && <> · <code className="text-xs">{buildInfo.commit}</code></>}</> : "Bản đang phát triển"}</p>
      <p className="text-xs text-[var(--text-secondary)]">HanPath tự cập nhật khi có mạng. Nếu bạn đang gõ dở, ứng dụng chờ bạn gửi hoặc xoá phần đó rồi mới tải lại.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { setBusy(true); setReply(updateReplies[await checkForUpdate()]); setBusy(false); }}>Kiểm tra bản mới</Button>
        <span role="status" className="text-xs text-[var(--text-secondary)]">{reply}</span>
      </div>
    </Card>
  );
}

interface ServerAiConfigState {
  configured: boolean;
  model: string;
  costConsent: boolean;
  dailyRequestLimit: number;
  monthlyUsdCap: number;
  usedToday: number;
  estimatedUsdThisMonth: number;
}

const PREFETCH_URLS = [
  "/data/vocab/hsk-all.json",
  "/data/hanzi/hsk-all.json",
  "/data/strokes/hsk1.json",
  "/data/strokes/hsk2.json",
  "/data/strokes/hsk3.json",
  "/data/strokes/hsk4.json",
  "/data/strokes/hsk5.json",
  "/data/strokes/hsk6.json",
  "/data/grammar/hsk1-6.json",
  "/data/confusables.json",
  "/data/lessons.json",
  "/data/readings.json",
  "/data/writings.json",
  "/data/translations.json",
  "/data/speakings.json",
  "/data/listenings.json",
  "/data/topics.json",
  "/data/visual/hanzi-illustrations.json",
  "/data/visual/grammar-diagrams.json",
  "/data/visual/conversations.json",
  "/data/visual/picture-speaking.json",
  "/data/visual/picture-writing.json",
  "/data/visual/culture.json",
  "/fonts/NotoSans-Static-Regular.ttf",
  "/fonts/NotoSans-Static-Bold.ttf",
  "/fonts/LXGWWenKai-HSK.ttf"
];

type VisualPackKey = "hsk1_2" | "hsk3_4" | "hsk5_6" | "hanzi_grammar" | "conv_sp_wr" | "culture";

const VISUAL_PACK_META: Array<{ key: VisualPackKey; label: string }> = [
  { key: "hsk1_2", label: "Gói hình ảnh HSK 1-2" },
  { key: "hsk3_4", label: "Gói hình ảnh HSK 3-4" },
  { key: "hsk5_6", label: "Gói hình ảnh HSK 5-6" },
  { key: "hanzi_grammar", label: "Chữ Hán và Ngữ pháp" },
  { key: "conv_sp_wr", label: "Hội thoại, Nói và Viết" },
  { key: "culture", label: "Khám phá văn hóa (ảnh thật)" }
];

interface AssetManifestLite {
  id: string;
  path: string;
  category: string;
  hskLevel: number;
  bytes: number;
}

export const SettingsPage: React.FC = () => {
  const { prefs, updatePrefs } = useAppState();

  // Sao lưu và khôi phục
  const [backupMessage, setBackupMessage] = useState<{ text: string; error?: boolean } | null>(null);
  // A checked file waiting for the learner to confirm: restoring replaces everything on this device.
  const [pendingRestore, setPendingRestore] = useState<{ text: string; summary: string } | null>(null);

  // Tải gói ngoại tuyến
  const [prefetchProgress, setPrefetchProgress] = useState<string | null>(null);
  const [prefetchRunning, setPrefetchRunning] = useState(false);
  const [packProgress, setPackProgress] = useState<string | null>(null);
  const [manifestAssets, setManifestAssets] = useState<AssetManifestLite[]>([]);

  // Cấu hình Gemini API phía máy chủ cục bộ (chỉ hỗ trợ trên máy tính localhost)
  const localHostAvailable = isLocalDevHostname();
  const [aiServerOnline, setAiServerOnline] = useState(false);
  const [aiConfig, setAiConfig] = useState<ServerAiConfigState | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [modelInput, setModelInput] = useState("gemini-2.5-flash");
  const [costConsent, setCostConsent] = useState(false);
  const [dailyLimit, setDailyLimit] = useState(60);
  const [monthlyCap, setMonthlyCap] = useState(5);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  // Đồng bộ Cloudflare D1 miễn phí (một cơ chế duy nhất, bảo vệ sau Cloudflare Access)
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus | null>(null);
  const [syncRunning, setSyncRunning] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Xác nhận hai bước xóa dữ liệu cục bộ trên thiết bị lạ
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);

  useEffect(() => {
    fetch("/data/asset-manifest.json")
      .then((r) => (r.ok ? (r.json() as Promise<AssetManifestLite[]>) : []))
      .then((rows) => setManifestAssets(Array.isArray(rows) ? rows : []))
      .catch(() => setManifestAssets([]));
  }, []);

  useEffect(() => {
    let active = true;
    void getCloudSyncStatus().then((st) => {
      if (active) setCloudStatus(st);
    });
    if (localHostAvailable) {
      void fetchJsonSafe<ServerAiConfigState>("/api/ai/config")
        .then((res) => {
          if (!active || !res.ok || !res.data || typeof res.data.configured !== "boolean") return;
          const cfg = res.data;
          setAiServerOnline(true);
          setAiConfig(cfg);
          setModelInput(cfg.model);
          setCostConsent(cfg.costConsent);
          setDailyLimit(cfg.dailyRequestLimit);
          setMonthlyCap(cfg.monthlyUsdCap);
        })
        .catch(() => {
          if (active) setAiServerOnline(false);
        });
    }
    return () => {
      active = false;
    };
  }, [localHostAvailable]);

  const handleExportBackup = async () => {
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hanpath-backup-${new Date().toISOString().slice(0, 10)}.hanpath.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage({ text: "Đã xuất tệp sao lưu .hanpath.json." });
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingRestore(null);
    try {
      const text = await file.text();
      const { exportedAt, data } = parseBackup(text);
      const day = new Date(exportedAt);
      const parts = [
        `${data.fsrsCards.length} thẻ ôn`,
        `${data.lessonProgress.length} bài đã mở`,
        `${data.notes.length} ghi chú`,
        `${data.personalVocab?.length ?? 0} từ của tôi`
      ];
      setBackupMessage(null);
      setPendingRestore({ text, summary: `Tệp xuất ngày ${Number.isNaN(day.getTime()) ? "không rõ" : day.toLocaleDateString("vi-VN")}: ${parts.join(", ")}.` });
    } catch (err) {
      setBackupMessage({ text: err instanceof Error ? err.message : "Tệp sao lưu không đúng định dạng .hanpath.json.", error: true });
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    try {
      const res = await importBackup(pendingRestore.text);
      setBackupMessage({ text: `Đã khôi phục ${res.importedRecords} bản ghi.` });
    } catch (err) {
      setBackupMessage({ text: err instanceof Error ? err.message : "Chưa khôi phục được. Dữ liệu trên máy chưa bị thay đổi.", error: true });
    }
    setPendingRestore(null);
  };

  const handlePrefetchOffline = async () => {
    setPrefetchRunning(true);
    let okCount = 0;
    for (let i = 0; i < PREFETCH_URLS.length; i++) {
      const url = PREFETCH_URLS[i]!;
      try {
        const res = await fetch(url);
        if (res.ok) okCount++;
      } catch {
        // Bỏ qua tệp chưa tạo hoặc lỗi mạng tạm thời
      }
      setPrefetchProgress(`Đang tải ngoại tuyến: ${i + 1}/${PREFETCH_URLS.length} tệp...`);
    }
    setPrefetchProgress(`Hoàn tất bộ nhớ đệm ngoại tuyến: ${okCount}/${PREFETCH_URLS.length} tệp sẵn sàng.`);
    setPrefetchRunning(false);
  };

  const getPackAssets = (packKey: VisualPackKey): AssetManifestLite[] => {
    switch (packKey) {
      case "hsk1_2":
        return manifestAssets.filter((a) => a.hskLevel <= 2 && (a.category === "vocab" || a.category === "reading"));
      case "hsk3_4":
        return manifestAssets.filter((a) => a.hskLevel >= 3 && a.hskLevel <= 4 && (a.category === "vocab" || a.category === "reading"));
      case "hsk5_6":
        return manifestAssets.filter((a) => a.hskLevel >= 5 && (a.category === "vocab" || a.category === "reading"));
      case "hanzi_grammar":
        return manifestAssets.filter((a) => a.category === "hanzi" || a.category === "grammar");
      case "conv_sp_wr":
        return manifestAssets.filter(
          (a) =>
            a.category === "conversation_scene" ||
            a.category === "conversation_comic" ||
            a.category === "speaking" ||
            a.category === "writing"
        );
      case "culture":
        return manifestAssets.filter((a) => a.category === "culture");
    }
  };

  const handlePrefetchVisualPack = async (packKey: VisualPackKey, label: string) => {
    const items = getPackAssets(packKey);
    if (items.length === 0) return;
    setPrefetchRunning(true);
    let ok = 0;
    const cache = "caches" in window ? await caches.open("hanpath-visual-assets") : null;
    for (let i = 0; i < items.length; i += 10) {
      const batch = items.slice(i, i + 10);
      await Promise.all(
        batch.map(async (item) => {
          try {
            const res = await fetch(item.path);
            if (res.ok) {
              if (cache) await cache.put(item.path, res.clone());
              ok++;
            }
          } catch {
            // Bỏ qua lỗi mạng cục bộ
          }
        })
      );
      setPackProgress(`Đang lưu ${label}: ${Math.min(i + 10, items.length)}/${items.length} hình...`);
    }
    setPackProgress(`Đã lưu ngoại tuyến ${label}: ${ok}/${items.length} hình ảnh sẵn sàng khi mất mạng.`);
    setPrefetchRunning(false);
  };

  const handleSaveAiConfig = async (clearApiKey = false) => {
    setAiMessage(null);
    try {
      const res = await fetchJsonSafe<ServerAiConfigState>("/api/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: clearApiKey ? undefined : apiKeyInput.trim() || undefined,
          clearApiKey,
          model: modelInput,
          costConsent,
          dailyRequestLimit: dailyLimit,
          monthlyUsdCap: monthlyCap
        })
      });
      if (!res.ok || !res.data) {
        setAiMessage("Không thể lưu cấu hình Gemini API.");
        return;
      }
      setAiConfig(res.data);
      setApiKeyInput("");
      setAiMessage(
        clearApiKey
          ? "Đã xóa API key khỏi máy chủ cục bộ."
          : "Đã lưu cấu hình vào máy chủ cục bộ (API key không lưu trên trình duyệt)."
      );
    } catch {
      setAiMessage("Máy chủ cục bộ chưa chạy (npm run dev:server).");
    }
  };

  const handleCloudSync = async () => {
    setSyncRunning(true);
    setSyncMessage(null);
    const res = await syncProgressWithCloud();
    setSyncMessage(res.messageVi);
    const refreshed = await getCloudSyncStatus();
    setCloudStatus(refreshed);
    setSyncRunning(false);
  };

  const handleClearUntrustedDevice = async () => {
    if (!confirmClearLocal) {
      setConfirmClearLocal(true);
      return;
    }
    await clearAllLocalData();
    setConfirmClearLocal(false);
    setBackupMessage({ text: "Đã xóa toàn bộ dữ liệu học tập và bộ nhớ đệm PWA trên thiết bị này." });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cài đặt, sao lưu và giấy phép dữ liệu"
        subtitle="Quản lý lộ trình học, giao diện đọc chữ, gói dữ liệu ngoại tuyến PWA, sao lưu .hanpath.json và giới hạn chi phí Gemini API."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cài đặt học tập và hiển thị */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold">Lộ trình học và hiển thị</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-cur-lvl" className="text-xs font-medium text-[var(--text-secondary)]">
                Trình độ ước lượng hiện tại
              </label>
              <select
                id="pref-cur-lvl"
                value={prefs.currentEstimatedLevel}
                onChange={(e) =>
                  void updatePrefs({ currentEstimatedLevel: Number(e.target.value) as HskLevel })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((lv) => (
                  <option key={lv} value={lv}>
                    HSK {lv}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pref-tgt-lvl" className="text-xs font-medium text-[var(--text-secondary)]">
                Mục tiêu dài hạn
              </label>
              <select
                id="pref-tgt-lvl"
                value={prefs.targetLevel}
                onChange={(e) =>
                  void updatePrefs({ targetLevel: Number(e.target.value) as HskLevel })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((lv) => (
                  <option key={lv} value={lv}>
                    HSK {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-daily-min" className="text-xs font-medium text-[var(--text-secondary)]">
                Thời lượng mỗi ngày: {prefs.dailyMinutes} phút
              </label>
              <input
                id="pref-daily-min"
                type="range"
                min={30}
                max={180}
                step={15}
                value={prefs.dailyMinutes}
                onChange={(e) => void updatePrefs({ dailyMinutes: Number(e.target.value) })}
                className="mt-2 w-full"
              />
            </div>
            <div>
              <label htmlFor="pref-months" className="text-xs font-medium text-[var(--text-secondary)]">
                Kế hoạch hoàn thành (tháng): {prefs.targetMonths} tháng
              </label>
              <input
                id="pref-months"
                type="range"
                min={12}
                max={36}
                step={1}
                value={prefs.targetMonths}
                onChange={(e) => void updatePrefs({ targetMonths: Number(e.target.value) })}
                className="mt-2 w-full"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="pref-script" className="text-xs font-medium text-[var(--text-secondary)]">
                Hệ chữ hiển thị
              </label>
              <select
                id="pref-script"
                value={prefs.scriptVariant}
                onChange={(e) =>
                  void updatePrefs({
                    scriptVariant: e.target.value as "simplified" | "traditional"
                  })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
              >
                <option value="simplified">Giản thể (chính)</option>
                <option value="traditional">Phồn thể đối chiếu</option>
              </select>
            </div>
            <div>
              <label htmlFor="pref-zh-mode" className="text-xs font-medium text-[var(--text-secondary)]">
                Chế độ học chữ Hán
              </label>
              <select
                id="pref-zh-mode"
                value={prefs.chineseTextMode ?? "full"}
                onChange={(e) =>
                  void updatePrefs({
                    chineseTextMode: e.target.value as "hanzi_only" | "hanzi_pinyin" | "hanzi_vi" | "full"
                  })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
              >
                <option value="full">Đầy đủ (Hán + Pinyin + Việt)</option>
                <option value="hanzi_pinyin">Hán + Pinyin</option>
                <option value="hanzi_vi">Hán + Nghĩa Việt</option>
                <option value="hanzi_only">Chỉ chữ Hán (khi tự luyện)</option>
              </select>
            </div>
            <div>
              <label htmlFor="pref-theme" className="text-xs font-medium text-[var(--text-secondary)]">
                Giao diện
              </label>
              <select
                id="pref-theme"
                value={prefs.themeMode}
                onChange={(e) =>
                  void updatePrefs({ themeMode: e.target.value as "light" | "dark" | "system" })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
              >
                <option value="light">Giấy sáng</option>
                <option value="dark">Mực tối</option>
                <option value="system">Theo hệ thống</option>
              </select>
            </div>
            <div>
              <label htmlFor="pref-scale" className="text-xs font-medium text-[var(--text-secondary)]">
                Cỡ chữ: {prefs.fontScale.toFixed(2)}x
              </label>
              <input
                id="pref-scale"
                type="range"
                min={0.9}
                max={1.25}
                step={0.05}
                value={prefs.fontScale}
                onChange={(e) => void updatePrefs({ fontScale: Number(e.target.value) })}
                className="mt-2 w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={prefs.includeListening}
                onChange={(e) => void updatePrefs({ includeListening: e.target.checked })}
              />
              <span>Bật kỹ năng Nghe trong lịch hằng ngày</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={prefs.reducedMotion}
                onChange={(e) => void updatePrefs({ reducedMotion: e.target.checked })}
              />
              <span>Giảm hiệu ứng chuyển động</span>
            </label>
          </div>
        </Card>

        {/* Sao lưu và ngoại tuyến */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold">Sao lưu cục bộ và bộ nhớ đệm ngoại tuyến</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Toàn bộ lịch sử FSRS, Sổ tay lỗi sai, bài viết, ghi chú và kết quả thi được lưu trực tiếp trong IndexedDB của trình duyệt. Hãy xuất tệp <code>.hanpath.json</code> định kỳ để dự phòng.
          </p>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void handleExportBackup()}>
              <Download className="h-3.5 w-3.5" />
              Xuất sao lưu .hanpath.json
            </Button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]">
              <Upload className="h-3.5 w-3.5" />
              <span>Khôi phục từ tệp .hanpath.json</span>
              <input
                type="file"
                accept=".json,.hanpath.json"
                onChange={(e) => void handleImportBackup(e)}
                className="hidden"
              />
            </label>
          </div>
          {pendingRestore && (
            <div role="alert" className="space-y-2 rounded-[var(--radius-s)] border border-[var(--accent-seal)] p-3 text-sm">
              <p><strong>Khôi phục sẽ thay toàn bộ dữ liệu học trên máy này</strong> (thẻ ôn, tiến độ, ghi chú, từ đã lưu) bằng dữ liệu trong tệp.</p>
              <p className="text-xs text-[var(--text-secondary)]">{pendingRestore.summary} Nếu chưa chắc, hãy xuất sao lưu hiện tại trước.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="danger" onClick={() => void confirmRestore()}>Thay bằng dữ liệu trong tệp</Button>
                <Button size="sm" variant="secondary" onClick={() => setPendingRestore(null)}>Huỷ</Button>
              </div>
            </div>
          )}
          {backupMessage && <p role={backupMessage.error ? "alert" : "status"} className={`text-xs ${backupMessage.error ? "text-[var(--accent-seal)]" : "text-[var(--brand-jade)]"}`}>{backupMessage.text}</p>}

          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
            <div className="text-xs font-semibold">Chuẩn bị học không cần mạng (PWA)</div>
            <Button
              size="sm"
              variant="secondary"
              disabled={prefetchRunning}
              onClick={() => void handlePrefetchOffline()}
            >
              <HardDriveDownload className="h-3.5 w-3.5" />
              Tải toàn bộ từ điển, nét chữ và bài học ngoại tuyến
            </Button>
            {prefetchProgress && (
              <p className="text-xs text-[var(--text-secondary)]">{prefetchProgress}</p>
            )}
            {manifestAssets.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Tải bộ hình ảnh học tập theo cấp độ hoặc mô-đun ({manifestAssets.length.toLocaleString("en-US")} hình, tránh tải dồn):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {VISUAL_PACK_META.map((pk) => {
                    const list = getPackAssets(pk.key);
                    const mb = (list.reduce((s, a) => s + a.bytes, 0) / (1024 * 1024)).toFixed(1);
                    return (
                      <Button
                        key={pk.key}
                        size="sm"
                        variant="secondary"
                        disabled={prefetchRunning || list.length === 0}
                        onClick={() => void handlePrefetchVisualPack(pk.key, pk.label)}
                      >
                        {pk.label} ({list.length} / {mb} MB)
                      </Button>
                    );
                  })}
                </div>
                {packProgress && <p className="text-xs text-[var(--brand-jade)]">{packProgress}</p>}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              Bảo mật khi dùng máy lạ hoặc thiết bị không đáng tin cậy
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Đăng xuất Cloudflare Access chỉ ngắt quyền truy cập phiên mới. Dữ liệu học tập đã lưu trong IndexedDB và PWA của trình duyệt vẫn nằm trên thiết bị đó cho tới khi em chủ động xóa bên dưới.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={confirmClearLocal ? "danger" : "secondary"}
                onClick={() => void handleClearUntrustedDevice()}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {confirmClearLocal
                  ? "Xác nhận xóa vĩnh viễn dữ liệu cục bộ"
                  : "Xóa dữ liệu cục bộ trên thiết bị này"}
              </Button>
              {confirmClearLocal && (
                <Button size="sm" variant="secondary" onClick={() => setConfirmClearLocal(false)}>
                  Hủy
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Gemini API Server Gateway (chỉ hỗ trợ localhost) */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Gemini API trên máy chủ cục bộ</h2>
            <Badge tone={!localHostAvailable ? "neutral" : aiServerOnline ? "jade" : "neutral"}>
              {!localHostAvailable
                ? "Chỉ chạy trên máy tính"
                : aiServerOnline
                  ? "Máy chủ sẵn sàng"
                  : "Máy chủ đang tắt"}
            </Badge>
          </div>

          {!localHostAvailable ? (
            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p>
                Cổng máy chủ Hono Gemini API chỉ hoạt động khi tự chạy trên máy tính cá nhân (<code>localhost</code>) để giữ khóa bí mật an toàn ngoài trình duyệt.
              </p>
              <p>
                Trên bản web cloud miễn phí (Workers), toàn bộ tính năng học từ vựng, viết chữ Hán, chấm bài, 60 đề thi, gia sư ngoại tuyến và Cầu nối Google AI Ultra thủ công hoạt động đầy đủ với chi phí 0 đồng.
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-[var(--text-secondary)]">
                API key chỉ gửi tới máy chủ cục bộ <code>npm run dev:server</code> để lưu vào{" "}
                <code>.data/ai-secrets.json</code>, tuyệt đối không lưu trong LocalStorage hay bundle trình duyệt.
              </p>

              <div className="space-y-2.5">
                <div>
                  <label htmlFor="ai-key-input" className="text-xs font-medium text-[var(--text-secondary)]">
                    Gemini API Key mới {aiConfig?.configured ? "(đã lưu sẵn một khóa trên máy chủ)" : ""}
                  </label>
                  <input
                    id="ai-key-input"
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Dán AIza... (để trống nếu giữ khóa hiện có)"
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <label htmlFor="ai-model" className="text-xs font-medium text-[var(--text-secondary)]">
                      Model
                    </label>
                    <input
                      id="ai-model"
                      type="text"
                      value={modelInput}
                      onChange={(e) => setModelInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-daily-cap" className="text-xs font-medium text-[var(--text-secondary)]">
                      Giới hạn lượt/ngày
                    </label>
                    <input
                      id="ai-daily-cap"
                      type="number"
                      min={1}
                      max={500}
                      value={dailyLimit}
                      onChange={(e) => setDailyLimit(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-usd-cap" className="text-xs font-medium text-[var(--text-secondary)]">
                      Trần USD/tháng
                    </label>
                    <input
                      id="ai-usd-cap"
                      type="number"
                      min={0.5}
                      max={100}
                      step={0.5}
                      value={monthlyCap}
                      onChange={(e) => setMonthlyCap(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={costConsent}
                    onChange={(e) => setCostConsent(e.target.checked)}
                  />
                  <span>
                    Tôi xác nhận cho phép gửi câu hỏi sang Gemini API theo giới hạn ngân sách đã đặt
                  </span>
                </label>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void handleSaveAiConfig(false)}>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Lưu cấu hình lên máy chủ
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => void handleSaveAiConfig(true)}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa API Key
                  </Button>
                </div>
                {aiMessage && <p className="text-xs text-[var(--text-secondary)]">{aiMessage}</p>}
              </div>
            </>
          )}
        </Card>

        {/* Đồng bộ Cloudflare D1 miễn phí & Giấy phép dữ liệu */}
        <div className="space-y-6">
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Đồng bộ đám mây (Cloudflare D1 miễn phí)</h2>
              <Badge tone={cloudStatus?.available ? "jade" : "neutral"}>
                {cloudStatus?.available ? "Đã sẵn sàng" : "Lưu cục bộ"}
              </Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {cloudStatus?.reasonVi ??
                "Dữ liệu tiến độ, FSRS, sổ lỗi sai, ghi chú, bookmark và kết quả thi luôn được lưu trước tiên trong IndexedDB. Khi bật Cloudflare D1 sau Cloudflare Access, hệ thống chỉ đồng bộ bản ghi văn bản (không tải tệp ghi âm lên đám mây) và gộp bản mới hơn theo thời gian."}
            </p>
            {cloudStatus?.authenticatedEmail && (
              <p className="text-xs text-[var(--text-secondary)]">
                Tài khoản Access đang đăng nhập: <strong>{cloudStatus.authenticatedEmail}</strong>
              </p>
            )}
            {cloudStatus?.lastSyncedAt && (
              <p className="text-xs text-[var(--text-muted)]">
                Lần đồng bộ gần nhất: {new Date(cloudStatus.lastSyncedAt).toLocaleString("vi-VN")}
              </p>
            )}
            {cloudStatus?.pendingRetry && (
              <Badge tone="amber">Đang chờ tự động đồng bộ lại khi có mạng</Badge>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={!cloudStatus?.available || syncRunning}
                onClick={() => void handleCloudSync()}
              >
                <Cloud className="h-3.5 w-3.5" />
                {syncRunning ? "Đang đồng bộ..." : "Đồng bộ tiến độ ngay"}
              </Button>
              {!cloudStatus?.available && (
                <span className="text-[11px] text-[var(--text-muted)]">
                  Dùng nút Xuất và Khôi phục .hanpath.json để chuyển giữa máy tính và điện thoại.
                </span>
              )}
            </div>
            {syncMessage && <p className="text-xs text-[var(--text-secondary)]">{syncMessage}</p>}
          </Card>

          <Card className="space-y-2">
            <h2 className="text-base font-semibold">Nguồn dữ liệu mở và giấy phép</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              HanPath công khai đầy đủ nguồn trích dẫn và văn bản giấy phép của từng bộ dữ liệu mở đã sử dụng:
            </p>
            <ul className="space-y-1 text-xs">
              <li>
                <a href="/licenses/UNICODE_LICENSE.txt" target="_blank" rel="noreferrer" className="text-[var(--brand-jade)] underline">
                  Unicode Unihan Database (Unicode License v3)
                </a>
              </li>
              <li>
                <a href="/licenses/ARPHICPL.TXT" target="_blank" rel="noreferrer" className="text-[var(--brand-jade)] underline">
                  Make Me a Hanzi / Arphic Strokes (Arphic Public License)
                </a>
              </li>
              <li>
                <a href="/licenses/LGPL-3.0.txt" target="_blank" rel="noreferrer" className="text-[var(--brand-jade)] underline">
                  Make Me a Hanzi Graphics (LGPL-3.0)
                </a>
              </li>
              <li>
                <a href="/licenses/CC-BY-SA-4.0.txt" target="_blank" rel="noreferrer" className="text-[var(--brand-jade)] underline">
                  Từ điển mở rộng CVDICT / CC-CEDICT (CC BY-SA 4.0)
                </a>
              </li>
            </ul>
          </Card>
          <AppVersion />
        </div>
      </div>
    </div>
  );
};
