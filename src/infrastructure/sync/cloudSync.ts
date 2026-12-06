import { exportBackup, importBackup, type BackupPayload } from "@db/backup";
import { mergeBackups } from "@domain/sync/backupMerge";

const PENDING_KEY = "hanpath_sync_pending";
const LAST_SYNC_KEY = "hanpath_last_sync_at";
const SYNC_VERSION_KEY = "hanpath_sync_version";

export interface CloudSyncStatus {
  available: boolean;
  provider: "cloudflare-d1" | "local-only";
  authenticatedEmail: string | null;
  reasonVi: string;
  lastSyncedAt: string | null;
  pendingRetry: boolean;
}

export interface CloudSyncResult {
  ok: boolean;
  version: number;
  syncedRecords: number;
  messageVi: string;
}

export function isLocalDevHostname(): boolean {
  if (typeof window === "undefined") return true;
  const host = window.location.hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

export async function fetchJsonSafe<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<{ status: number; ok: boolean; data: T | null; isJson: boolean }> {
  const res = await fetch(input, init);
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  if (!ct.includes("application/json")) {
    return { status: res.status, ok: false, data: null, isJson: false };
  }
  const data = (await res.json()) as T;
  return { status: res.status, ok: res.ok, data, isJson: true };
}

function readLocalSyncMeta(): { lastSyncedAt: string | null; pendingRetry: boolean } {
  if (typeof window === "undefined") return { lastSyncedAt: null, pendingRetry: false };
  try {
    return {
      lastSyncedAt: window.localStorage.getItem(LAST_SYNC_KEY),
      pendingRetry: window.localStorage.getItem(PENDING_KEY) === "1"
    };
  } catch {
    return { lastSyncedAt: null, pendingRetry: false };
  }
}

function markPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_KEY, "1");
  } catch {
    // Bỏ qua nếu môi trường chặn localStorage
  }
}

function markSynced(version: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_KEY);
    window.localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString());
    window.localStorage.setItem(SYNC_VERSION_KEY, String(version));
  } catch {
    // Bỏ qua nếu môi trường chặn localStorage
  }
}

export async function getCloudSyncStatus(): Promise<CloudSyncStatus> {
  const meta = readLocalSyncMeta();
  if (isLocalDevHostname()) {
    return {
      available: false,
      provider: "local-only",
      authenticatedEmail: null,
      reasonVi:
        "Đang chạy trên máy cục bộ. Dữ liệu lưu trực tiếp trong IndexedDB và có thể xuất tệp .hanpath.json.",
      ...meta
    };
  }

  try {
    const res = await fetchJsonSafe<{
      enabled: boolean;
      provider: string;
      authenticatedEmail: string | null;
      error?: string;
    }>("/api/sync/status");

    if (!res.isJson) {
      return {
        available: false,
        provider: "local-only",
        authenticatedEmail: null,
        reasonVi:
          "Bản phát hành tĩnh chưa bật API đồng bộ. Tiến độ vẫn lưu an toàn trong IndexedDB và xuất nhập .hanpath.json.",
        ...meta
      };
    }

    if (res.status === 401 || res.status === 403) {
      return {
        available: false,
        provider: "cloudflare-d1",
        authenticatedEmail: null,
        reasonVi:
          "Chưa xác thực phiên Cloudflare Access. Vui lòng đăng nhập lại bằng email cá nhân.",
        ...meta
      };
    }

    if (!res.ok || !res.data?.enabled) {
      return {
        available: false,
        provider: "local-only",
        authenticatedEmail: res.data?.authenticatedEmail ?? null,
        reasonVi:
          "Đã đăng nhập nhưng cơ sở dữ liệu Cloudflare D1 chưa được gắn trên Worker. Dùng xuất/nhập .hanpath.json để chuyển thiết bị.",
        ...meta
      };
    }

    return {
      available: true,
      provider: "cloudflare-d1",
      authenticatedEmail: res.data.authenticatedEmail,
      reasonVi: "Sẵn sàng đồng bộ qua Cloudflare D1 miễn phí (có gộp xung đột theo thời gian).",
      ...meta
    };
  } catch {
    return {
      available: false,
      provider: "cloudflare-d1",
      authenticatedEmail: null,
      reasonVi:
        "Đang ngoại tuyến hoặc chưa kết nối được API đồng bộ. Tiến độ tiếp tục lưu trong IndexedDB.",
      ...meta
    };
  }
}

function countPayloadRecords(payload: BackupPayload): number {
  const d = payload.data;
  return (
    d.preferences.length +
    d.fsrsCards.length +
    d.errors.length +
    d.placements.length +
    d.lessonProgress.length +
    d.hanziPractice.length +
    d.writingSubmissions.length +
    d.readingHistory.length +
    d.examAttempts.length +
    d.externalListening.length +
    d.customDictionary.length +
    d.notes.length +
    d.bookmarks.length +
    d.studyLogs.length +
    (d.speakingSessions?.length ?? 0) +
    (d.userTemplates?.length ?? 0) +
    (d.contentStates?.length ?? 0) +
    (d.offlinePacks?.length ?? 0)
  );
}

const RETRY_DELAYS_MS = [300, 900, 1800];

export async function syncProgressWithCloud(): Promise<CloudSyncResult> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    markPending();
    return {
      ok: false,
      version: 0,
      syncedRecords: 0,
      messageVi:
        "Thiết bị đang ngoại tuyến. Đã đánh dấu chờ đồng bộ tự động ngay khi có mạng trở lại."
    };
  }

  try {
    const localSnapshot = await exportBackup();
    const pullRes = await fetchJsonSafe<{
      version: number;
      updatedAt: string;
      payload: BackupPayload;
      error?: string;
    }>("/api/sync/snapshot");

    if (!pullRes.isJson) {
      return {
        ok: false,
        version: 0,
        syncedRecords: 0,
        messageVi: "Máy chủ hiện tại không hỗ trợ API đồng bộ đám mây."
      };
    }

    if (pullRes.status === 401 || pullRes.status === 403 || pullRes.status === 503) {
      return {
        ok: false,
        version: 0,
        syncedRecords: 0,
        messageVi: pullRes.data?.error ?? "Chưa đủ quyền hoặc chưa gắn Cloudflare D1."
      };
    }

    let expectedVersion = 0;
    let payloadToSave = localSnapshot;

    if (pullRes.ok && pullRes.data?.payload) {
      expectedVersion = pullRes.data.version;
      payloadToSave = mergeBackups(localSnapshot, pullRes.data.payload);
      await importBackup(payloadToSave);
    } else if (pullRes.status !== 404) {
      markPending();
      return {
        ok: false,
        version: 0,
        syncedRecords: 0,
        messageVi: pullRes.data?.error ?? `Lỗi tải dữ liệu đồng bộ (${pullRes.status}).`
      };
    }

    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt++) {
      const pushRes = await fetchJsonSafe<{
        ok?: boolean;
        version?: number;
        conflict?: boolean;
        currentVersion?: number;
        currentPayload?: BackupPayload;
        error?: string;
      }>("/api/sync/snapshot", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedVersion,
          payload: payloadToSave
        })
      });

      if (pushRes.ok && typeof pushRes.data?.version === "number") {
        markSynced(pushRes.data.version);
        return {
          ok: true,
          version: pushRes.data.version,
          syncedRecords: countPayloadRecords(payloadToSave),
          messageVi: `Đã đồng bộ an toàn ${countPayloadRecords(payloadToSave)} bản ghi lên Cloudflare D1 (phiên bản ${pushRes.data.version}).`
        };
      }

      if (pushRes.status === 409 && pushRes.data?.currentPayload) {
        expectedVersion = pushRes.data.currentVersion ?? expectedVersion + 1;
        payloadToSave = mergeBackups(payloadToSave, pushRes.data.currentPayload);
        await importBackup(payloadToSave);
        const delay = RETRY_DELAYS_MS[attempt] ?? 300;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      markPending();
      return {
        ok: false,
        version: expectedVersion,
        syncedRecords: 0,
        messageVi: pushRes.data?.error ?? `Không thể lưu đồng bộ (${pushRes.status}).`
      };
    }

    markPending();
    return {
      ok: false,
      version: expectedVersion,
      syncedRecords: 0,
      messageVi: "Xung đột cập nhật liên tiếp từ thiết bị khác. Hãy thử bấm đồng bộ lại."
    };
  } catch {
    markPending();
    return {
      ok: false,
      version: 0,
      syncedRecords: 0,
      messageVi:
        "Mất kết nối mạng khi đồng bộ. Đã xếp hàng tự động thử lại khi trực tuyến."
    };
  }
}

export function registerOnlineSyncRetry(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onOnline = () => {
    try {
      if (window.localStorage.getItem(PENDING_KEY) === "1" && !isLocalDevHostname()) {
        void syncProgressWithCloud();
      }
    } catch {
      // Bỏ qua nếu môi trường chặn localStorage
    }
  };
  window.addEventListener("online", onOnline);
  return () => window.removeEventListener("online", onOnline);
}
