import { accessConfig, verifyAccess } from "./access";
export interface D1Meta {
  changes?: number;
}

export interface D1RunResult {
  success: boolean;
  meta: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<D1RunResult>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface AssetFetcher {
  fetch(request: Request | string, init?: RequestInit): Promise<Response>;
}

export interface WorkerEnv {
  ASSETS?: AssetFetcher;
  DB?: D1Database;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ALLOWED_EMAIL?: string;
}

interface SnapshotRow {
  user_email: string;
  version: number;
  updated_at: string;
  payload_json: string;
  last_operation_id: string | null;
}

const MAX_SYNC_BYTES = 5 * 1024 * 1024;

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

async function readBounded(request: Request): Promise<string> {
  if (Number(request.headers.get("Content-Length") ?? 0) > MAX_SYNC_BYTES) throw new RangeError();
  const reader = request.body?.getReader();
  if (!reader) throw new Error();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0, result = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return result + decoder.decode();
    bytes += value.byteLength;
    if (bytes > MAX_SYNC_BYTES) { await reader.cancel(); throw new RangeError(); }
    result += decoder.decode(value, { stream: true });
  }
}

function containsPrivateMedia(root: unknown): boolean {
  const pending: unknown[] = [root];
  const keys = new Set(["audioblob", "imageblob", "apikey", "accesstoken", "refreshtoken", "password"]);
  while (pending.length) {
    const obj = pending.pop();
    if (!obj || typeof obj !== "object") continue;
    for (const [key, value] of Object.entries(obj)) {
      if (keys.has(key.toLowerCase())) return true;
      if (typeof value === "object" && value !== null) pending.push(value);
    }
  }
  return false;
}

function isValidBackupObject(candidate: unknown): candidate is {
  schemaVersion: 1;
  appName: "HanPath";
  exportedAt: string;
  data: Record<string, unknown>;
} {
  if (!candidate || typeof candidate !== "object") return false;
  const obj = candidate as Record<string, unknown>;
  return (
    obj.schemaVersion === 1 &&
    obj.appName === "HanPath" &&
    typeof obj.exportedAt === "string" &&
    obj.data !== null &&
    typeof obj.data === "object" && !Array.isArray(obj.data) &&
    Object.values(obj.data).every(rows => Array.isArray(rows))
  );
}

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  if (!headers.has("X-Content-Type-Options")) {
    headers.set("X-Content-Type-Options", "nosniff");
  }
  if (!headers.has("Permissions-Policy")) {
    headers.set("Permissions-Policy", "microphone=(self), camera=(), geolocation=()");
  }
  if (!headers.has("Content-Security-Policy")) {
    headers.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com; img-src 'self' data: blob: https://i.ytimg.com https://yt3.ggpht.com; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://*.cloudflareaccess.com https://*.supabase.co;"
    );
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export async function handleWorkerRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const res = await handleWorkerRequestInner(request, env);
  return withSecurityHeaders(res);
}

async function handleWorkerRequestInner(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === "/api/health") {
    return jsonResponse({
      ok: true,
      runtime: "cloudflare-workers",
      localAiGateway: false,
      cloudSyncConfigured: Boolean(env.DB && accessConfig(env))
    });
  }

  if (pathname.startsWith("/api/ai/")) {
    return jsonResponse(
      {
        error:
          "Máy chủ Gemini API chỉ hỗ trợ chạy cục bộ trên máy tính cá nhân. Bản cloud dùng chế độ Ngoại tuyến và Cầu nối Google AI Ultra thủ công.",
        localOnly: true
      },
      501
    );
  }

  if (pathname === "/api/sync/status") {
    const auth = await verifyAccess(request, env);
    if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);
    return jsonResponse({
      enabled: Boolean(env.DB),
      provider: "cloudflare-d1",
      authenticatedEmail: auth.email,
      accountKey: auth.accountKey
    });
  }

  if (pathname === "/api/sync/snapshot") {
    const auth = await verifyAccess(request, env);
    if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);

    if (!env.DB) {
      return jsonResponse(
        {
          error:
            "Cơ sở dữ liệu Cloudflare D1 chưa được gắn vào Worker. Sử dụng xuất/nhập .hanpath.json để chuyển thiết bị."
        },
        503
      );
    }

    if (request.headers.get("X-HanPath-Account") !== auth.accountKey) {
      return jsonResponse({ accountChanged: true, error: "Tài khoản đã thay đổi. Hãy xác nhận lại trước khi đồng bộ." }, 409);
    }
    if (request.method === "GET") {
      const row = await env.DB.prepare(
        "SELECT user_email, version, updated_at, payload_json, last_operation_id FROM sync_snapshots WHERE user_email = ?"
      )
        .bind(auth.accountKey)
        .first<SnapshotRow>();

      if (!row) {
        return jsonResponse({ error: "Chưa có bản sao lưu đám mây nào cho tài khoản này." }, 404);
      }

      return jsonResponse({
        accountKey: auth.accountKey,
        version: row.version,
        updatedAt: row.updated_at,
        payload: JSON.parse(row.payload_json) as unknown
      });
    }

    if (request.method === "PUT") {
      if (request.headers.get("Origin") !== url.origin) return jsonResponse({ error: "Yêu cầu ghi phải đến từ HanPath." }, 403);
      if (request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return jsonResponse({ error: "Cần dữ liệu JSON." }, 415);
      let rawText: string;
      try { rawText = await readBounded(request); } catch (e) { return jsonResponse({ error: "Dữ liệu vượt giới hạn hoặc không đọc được." }, e instanceof RangeError ? 413 : 400); }

      let parsedBody: { expectedVersion?: unknown; operationId?: unknown; payload?: unknown };
      try {
        parsedBody = JSON.parse(rawText) as { expectedVersion?: unknown; operationId?: unknown; payload?: unknown };
      } catch {
        return jsonResponse({ error: "Dữ liệu JSON đồng bộ không hợp lệ." }, 400);
      }

      if (
        !parsedBody || typeof parsedBody !== "object" || typeof parsedBody.expectedVersion !== "number" ||
        !Number.isInteger(parsedBody.expectedVersion) ||
        parsedBody.expectedVersion < 0 ||
        !isValidBackupObject(parsedBody.payload)
      ) {
        return jsonResponse({ error: "Cấu trúc bản sao lưu HanPath không hợp lệ." }, 400);
      }

      if (containsPrivateMedia(parsedBody.payload)) return jsonResponse({ error: "Không đồng bộ bản ghi âm, ảnh hoặc khóa truy cập." }, 400);
      const op = parsedBody.operationId ?? null;
      if (op !== null && (typeof op !== "string" || !/^[A-Za-z0-9:._-]{8,96}$/.test(op))) return jsonResponse({ error: "Mã thao tác không hợp lệ." }, 400);
      const serializedPayload = JSON.stringify(parsedBody.payload);
      const nowIso = new Date().toISOString();

      if (parsedBody.expectedVersion === 0) {
        const insertRes = await env.DB.prepare(
          "INSERT OR IGNORE INTO sync_snapshots (user_email, version, updated_at, payload_json, last_operation_id) VALUES (?, 1, ?, ?, ?)"
        )
          .bind(auth.accountKey, nowIso, serializedPayload, op)
          .run();

        if ((insertRes.meta.changes ?? 0) === 1) {
          return jsonResponse({ ok: true, accountKey: auth.accountKey, version: 1, updatedAt: nowIso }, 200);
        }
      } else {
        const nextVersion = parsedBody.expectedVersion + 1;
        const updateRes = await env.DB.prepare(
          "UPDATE sync_snapshots SET version = ?, updated_at = ?, payload_json = ?, last_operation_id = ? WHERE user_email = ? AND version = ?"
        )
          .bind(nextVersion, nowIso, serializedPayload, op, auth.accountKey, parsedBody.expectedVersion)
          .run();

        if ((updateRes.meta.changes ?? 0) === 1) {
          return jsonResponse({ ok: true, accountKey: auth.accountKey, version: nextVersion, updatedAt: nowIso }, 200);
        }
      }

      const currentRow = await env.DB.prepare(
        "SELECT user_email, version, updated_at, payload_json, last_operation_id FROM sync_snapshots WHERE user_email = ?"
      )
        .bind(auth.accountKey)
        .first<SnapshotRow>();

      if (op && currentRow?.last_operation_id === op && currentRow.version === parsedBody.expectedVersion + 1 && currentRow.payload_json === serializedPayload) {
        return jsonResponse({ ok: true, replayed: true, accountKey: auth.accountKey, version: currentRow.version, updatedAt: currentRow.updated_at });
      }
      return jsonResponse(
        {
          accountKey: auth.accountKey,
          conflict: true,
          error: "Phiên bản trên đám mây mới hơn dữ liệu vừa gửi.",
          currentVersion: currentRow?.version ?? 0,
          currentUpdatedAt: currentRow?.updated_at ?? nowIso,
          currentPayload: currentRow ? (JSON.parse(currentRow.payload_json) as unknown) : null
        },
        409
      );
    }

    return jsonResponse({ error: "Phương thức không được hỗ trợ." }, 405);
  }

  if (pathname.startsWith("/api/")) {
    return jsonResponse({ error: "Không tìm thấy đường dẫn API." }, 404);
  }

  if (env.ASSETS) {
    return env.ASSETS.fetch(request);
  }

  return new Response("Asset binding not configured", { status: 404 });
}

export default {
  fetch: handleWorkerRequest
};
