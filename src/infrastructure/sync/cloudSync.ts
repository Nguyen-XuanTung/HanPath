import Dexie from "dexie";
import { db, type HanPathDatabase } from "@db/hanpathDb";
import { parseWire } from "./portableLedger";
import {
  acknowledge,
  bindAccount,
  discardConflict,
  getBinding,
  portableRecordCount,
  prepare,
  sameData,
  type Envelope,
  type Pending
} from "./syncStore";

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
export function isLocalDevHostname() {
  return (
    typeof window === "undefined" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname.toLowerCase())
  );
}
export async function fetchJsonSafe<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<{ status: number; ok: boolean; data: T | null; isJson: boolean }> {
  const r = await fetch(input, { cache: "no-store", credentials: "same-origin", ...init });
  if (!r.headers.get("content-type")?.includes("application/json"))
    return { status: r.status, ok: false, isJson: false, data: null };
  return { status: r.status, ok: r.ok, isJson: true, data: (await r.json()) as T };
}
interface Session {
  enabled?: boolean;
  accountKey?: string;
  authenticatedEmail?: string;
}
interface ResponseBody {
  accountKey?: string;
  version?: number;
  payload?: unknown;
  accountChanged?: boolean;
}
async function session() {
  return fetchJsonSafe<Session>("/api/sync/status");
}
export async function getCloudSyncStatus(): Promise<CloudSyncStatus> {
  const local = await getBinding(db).catch(() => undefined);
  const fallback: CloudSyncStatus = {
    available: false,
    provider: "local-only",
    authenticatedEmail: null,
    reasonVi: "Chưa kết nối dịch vụ đồng bộ. Bạn vẫn có thể học trên máy và xuất bản sao lưu.",
    lastSyncedAt: local?.syncedAt ?? null,
    pendingRetry: !!local?.pending
  };
  try {
    const r = await session();
    if (!r.ok || !r.data?.enabled || !r.data.accountKey) return fallback;
    if (local && local.account !== r.data.accountKey)
      return {
        ...fallback,
        reasonVi: "Hồ sơ trên máy thuộc tài khoản khác. Hãy dùng hồ sơ trình duyệt riêng."
      };
    return {
      ...fallback,
      available: true,
      provider: "cloudflare-d1",
      authenticatedEmail: r.data.authenticatedEmail ?? null,
      reasonVi: local
        ? "Hồ sơ đã liên kết. Tệp ghi âm và gói tải xuống vẫn ở trên thiết bị."
        : "Chọn đồng bộ để liên kết hồ sơ trên thiết bị với tài khoản này."
    };
  } catch {
    return fallback;
  }
}
export interface Transport {
  pull(account: string): Promise<Envelope>;
  put(account: string, p: Pending): Promise<{ version: number } | { conflict: true }>;
}
const http: Transport = {
  async pull(account) {
    const r = await fetchJsonSafe<ResponseBody>("/api/sync/snapshot", {
      headers: { "X-HanPath-Account": account }
    });
    if (r.status === 404 && r.isJson) return { version: 0 };
    if (!r.ok || r.data?.accountKey !== account || !Number.isSafeInteger(r.data?.version))
      throw Error("Không thể tải bản đồng bộ đã xác thực.");
    return { version: r.data!.version!, payload: parseWire(r.data!.payload) };
  },
  async put(account, p) {
    const r = await fetchJsonSafe<ResponseBody>("/api/sync/snapshot", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-HanPath-Account": account },
      body: JSON.stringify({ expectedVersion: p.version, payload: p.payload, operationId: p.id })
    });
    if (r.status === 409 && r.data?.accountChanged)
      throw Error("Phiên đăng nhập đã đổi. Dừng đồng bộ.");
    if (r.status === 409) return { conflict: true };
    if (!r.ok || r.data?.accountKey !== account || !Number.isSafeInteger(r.data?.version))
      throw Error("Máy chủ chưa xác nhận thao tác. Dữ liệu trên máy vẫn còn.");
    return { version: r.data!.version! };
  }
};
export async function runBoundSync(
  database: HanPathDatabase,
  account: string,
  transport: Transport = http
): Promise<CloudSyncResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const remote = await transport.pull(account);
    const op = await prepare(database, account, remote);
    const response =
      remote.payload && sameData(op.payload, remote.payload)
        ? { version: remote.version }
        : await transport.put(account, op);
    if ("conflict" in response) {
      await discardConflict(database, account, op.id);
      continue;
    }
    await acknowledge(database, account, op.id, response.version);
    return {
      ok: true,
      version: response.version,
      syncedRecords: portableRecordCount(op.payload),
      messageVi: "Đã đồng bộ tiến độ của tài khoản trên thiết bị này."
    };
  }
  throw Error("Dữ liệu đang được cập nhật trên thiết bị khác. Hãy thử lại.");
}
let active: Promise<CloudSyncResult> | undefined;
async function sync(interactive: boolean): Promise<CloudSyncResult> {
  try {
    const state = await getBinding(db);
    if (!interactive && !state) throw Error("Chưa liên kết thiết bị.");
    if (!navigator.onLine) throw Error("Đang ngoại tuyến. Tiến độ vẫn được giữ trên máy.");
    const r = await session(),
      account = r.data?.accountKey;
    if (!r.ok || !r.data?.enabled || !account)
      throw Error("Đồng bộ chưa được cấu hình hoặc phiên đăng nhập đã hết hạn.");
    const consent =
      !!state ||
      (interactive &&
        window.confirm(
          "Liên kết và đồng bộ tiến độ, sổ tay, câu đã lưu và lịch sử học trên thiết bị này với tài khoản " +
            (r.data.authenticatedEmail ?? "đang đăng nhập") +
            "? Tệp ghi âm không được tải lên."
        ));
    await bindAccount(db, account, consent);
    return await runBoundSync(db, account);
  } catch (e) {
    return {
      ok: false,
      version: 0,
      syncedRecords: 0,
      messageVi:
        e instanceof Error
          ? e.message
          : "Đồng bộ chưa hoàn tất. Tiến độ vẫn được lưu trên thiết bị."
    };
  }
}
export function syncProgressWithCloud(interactive = true): Promise<CloudSyncResult> {
  if (!active)
    active = sync(interactive).finally(() => {
      active = undefined;
    });
  return active;
}
export function registerOnlineSyncRetry(): () => void {
  if (typeof window === "undefined") return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void syncProgressWithCloud(false);
    }, 1200);
  };
  const changed = (parts: Record<string, unknown>) => {
    if (
      Object.keys(parts).some(
        (p) => p.startsWith("idb://" + db.name + "/") && !p.includes("/syncState/")
      )
    )
      schedule();
  };
  Dexie.on("storagemutated", changed);
  window.addEventListener("online", schedule);
  schedule();
  return () => {
    clearTimeout(timer);
    Dexie.on("storagemutated").unsubscribe(changed);
    window.removeEventListener("online", schedule);
  };
}
