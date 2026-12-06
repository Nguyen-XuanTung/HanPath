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
}

interface AccessJwk extends JsonWebKey {
  kid?: string;
}

const MAX_SYNC_BYTES = 5 * 1024 * 1024;
const jwksCache = new Map<string, { fetchedAt: number; keys: AccessJwk[] }>();

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    const decoded = new TextDecoder().decode(bytes);
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}

async function fetchAccessJwks(teamDomain: string): Promise<AccessJwk[]> {
  const now = Date.now();
  const cached = jwksCache.get(teamDomain);
  if (cached && now - cached.fetchedAt < 300_000) {
    return cached.keys;
  }
  const cleanDomain = teamDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const res = await fetch(`https://${cleanDomain}/cdn-cgi/access/certs`);
  if (!res.ok) {
    throw new Error(`Không tải được JWKS của Cloudflare Access (${res.status})`);
  }
  const body = (await res.json()) as { keys?: AccessJwk[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  jwksCache.set(teamDomain, { fetchedAt: now, keys });
  return keys;
}

async function verifyAccessJwt(
  jwtToken: string,
  expectedEmail: string,
  env: WorkerEnv
): Promise<boolean> {
  const parts = jwtToken.split(".");
  if (parts.length !== 3) return false;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return false;

  const header = decodeBase64UrlJson<{ kid?: string; alg?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string | string[];
    exp?: number;
    email?: string;
  }>(payloadB64);
  if (!header || !payload || header.alg !== "RS256" || !header.kid) {
    return false;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    return false;
  }

  const expectedAud = env.CF_ACCESS_AUD?.trim();
  if (expectedAud) {
    const audList = Array.isArray(payload.aud)
      ? payload.aud
      : typeof payload.aud === "string"
        ? [payload.aud]
        : [];
    if (!audList.includes(expectedAud)) {
      return false;
    }
  }

  if (payload.email && payload.email.trim().toLowerCase() !== expectedEmail.toLowerCase()) {
    return false;
  }

  const teamDomain = env.CF_ACCESS_TEAM_DOMAIN?.trim();
  if (!teamDomain) return false;

  const keys = await fetchAccessJwks(teamDomain);
  const matched = keys.find((k) => k.kid === header.kid);
  if (!matched) return false;

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    matched,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const signature = base64UrlToUint8Array(sigB64);
  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  return crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signature.buffer as ArrayBuffer,
    signedData.buffer as ArrayBuffer
  );
}

async function authenticateAccess(
  request: Request,
  env: WorkerEnv
): Promise<{ ok: true; email: string } | { ok: false; response: Response }> {
  const email = request.headers.get("Cf-Access-Authenticated-User-Email")?.trim().toLowerCase();
  const jwt = request.headers.get("Cf-Access-Jwt-Assertion")?.trim();

  if (!email || !jwt) {
    return {
      ok: false,
      response: jsonResponse(
        { error: "Yêu cầu xác thực qua Cloudflare Access trước khi truy cập API đồng bộ." },
        401
      )
    };
  }

  const allowedEmail = env.ALLOWED_EMAIL?.trim().toLowerCase();
  if (allowedEmail && email !== allowedEmail) {
    return {
      ok: false,
      response: jsonResponse(
        { error: "Tài khoản này không nằm trong danh sách được phép sử dụng HanPath." },
        403
      )
    };
  }

  if (env.CF_ACCESS_TEAM_DOMAIN && env.CF_ACCESS_AUD) {
    try {
      const valid = await verifyAccessJwt(jwt, email, env);
      if (!valid) {
        return {
          ok: false,
          response: jsonResponse(
            { error: "Chữ ký hoặc phiên Cloudflare Access không hợp lệ." },
            403
          )
        };
      }
    } catch {
      return {
        ok: false,
        response: jsonResponse(
          { error: "Không xác minh được chứng chỉ Cloudflare Access." },
          403
        )
      };
    }
  }

  return { ok: true, email };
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
    Boolean(obj.data) &&
    typeof obj.data === "object"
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
      cloudSyncConfigured: Boolean(env.DB)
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
    const auth = await authenticateAccess(request, env);
    if (!auth.ok) return auth.response;
    return jsonResponse({
      enabled: Boolean(env.DB),
      provider: "cloudflare-d1",
      authenticatedEmail: auth.email
    });
  }

  if (pathname === "/api/sync/snapshot") {
    const auth = await authenticateAccess(request, env);
    if (!auth.ok) return auth.response;

    if (!env.DB) {
      return jsonResponse(
        {
          error:
            "Cơ sở dữ liệu Cloudflare D1 chưa được gắn vào Worker. Sử dụng xuất/nhập .hanpath.json để chuyển thiết bị."
        },
        503
      );
    }

    if (request.method === "GET") {
      const row = await env.DB.prepare(
        "SELECT user_email, version, updated_at, payload_json FROM sync_snapshots WHERE user_email = ?"
      )
        .bind(auth.email)
        .first<SnapshotRow>();

      if (!row) {
        return jsonResponse({ error: "Chưa có bản sao lưu đám mây nào cho tài khoản này." }, 404);
      }

      return jsonResponse({
        version: row.version,
        updatedAt: row.updated_at,
        payload: JSON.parse(row.payload_json) as unknown
      });
    }

    if (request.method === "PUT") {
      const rawText = await request.text();
      if (new TextEncoder().encode(rawText).byteLength > MAX_SYNC_BYTES) {
        return jsonResponse({ error: "Kích thước bản sao lưu vượt giới hạn 5 MB." }, 413);
      }
      if (rawText.includes('"audioBlob"')) {
        return jsonResponse(
          { error: "Không được phép tải tệp ghi âm (audioBlob) lên đồng bộ đám mây." },
          400
        );
      }

      let parsedBody: { expectedVersion?: unknown; payload?: unknown };
      try {
        parsedBody = JSON.parse(rawText) as { expectedVersion?: unknown; payload?: unknown };
      } catch {
        return jsonResponse({ error: "Dữ liệu JSON đồng bộ không hợp lệ." }, 400);
      }

      if (
        typeof parsedBody.expectedVersion !== "number" ||
        !Number.isInteger(parsedBody.expectedVersion) ||
        parsedBody.expectedVersion < 0 ||
        !isValidBackupObject(parsedBody.payload)
      ) {
        return jsonResponse({ error: "Cấu trúc bản sao lưu HanPath không hợp lệ." }, 400);
      }

      const serializedPayload = JSON.stringify(parsedBody.payload);
      const nowIso = new Date().toISOString();

      if (parsedBody.expectedVersion === 0) {
        const insertRes = await env.DB.prepare(
          "INSERT OR IGNORE INTO sync_snapshots (user_email, version, updated_at, payload_json) VALUES (?, 1, ?, ?)"
        )
          .bind(auth.email, nowIso, serializedPayload)
          .run();

        if ((insertRes.meta.changes ?? 0) === 1) {
          return jsonResponse({ ok: true, version: 1, updatedAt: nowIso }, 200);
        }
      } else {
        const nextVersion = parsedBody.expectedVersion + 1;
        const updateRes = await env.DB.prepare(
          "UPDATE sync_snapshots SET version = ?, updated_at = ?, payload_json = ? WHERE user_email = ? AND version = ?"
        )
          .bind(nextVersion, nowIso, serializedPayload, auth.email, parsedBody.expectedVersion)
          .run();

        if ((updateRes.meta.changes ?? 0) === 1) {
          return jsonResponse({ ok: true, version: nextVersion, updatedAt: nowIso }, 200);
        }
      }

      const currentRow = await env.DB.prepare(
        "SELECT user_email, version, updated_at, payload_json FROM sync_snapshots WHERE user_email = ?"
      )
        .bind(auth.email)
        .first<SnapshotRow>();

      return jsonResponse(
        {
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
