import { describe, expect, it } from "vitest";
import {
  handleWorkerRequest,
  type D1Database,
  type D1PreparedStatement,
  type D1RunResult,
  type WorkerEnv
} from "../../worker/index";

interface MemoryRow {
  user_email: string;
  version: number;
  updated_at: string;
  payload_json: string;
}

function createMockD1(): D1Database {
  const rows = new Map<string, MemoryRow>();

  return {
    prepare(query: string): D1PreparedStatement {
      let args: unknown[] = [];
      const stmt: D1PreparedStatement = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          if (query.includes("FROM sync_snapshots WHERE user_email")) {
            const email = String(args[0] ?? "");
            const row = rows.get(email);
            return (row ? { ...row } : null) as T | null;
          }
          return null;
        },
        async run(): Promise<D1RunResult> {
          if (query.startsWith("INSERT OR IGNORE INTO sync_snapshots")) {
            const [email, updatedAt, payloadJson] = args as [string, string, string];
            if (rows.has(email)) {
              return { success: true, meta: { changes: 0 } };
            }
            rows.set(email, {
              user_email: email,
              version: 1,
              updated_at: updatedAt,
              payload_json: payloadJson
            });
            return { success: true, meta: { changes: 1 } };
          }
          if (query.startsWith("UPDATE sync_snapshots SET version")) {
            const [nextVersion, updatedAt, payloadJson, email, expectedVersion] = args as [
              number,
              string,
              string,
              string,
              number
            ];
            const current = rows.get(email);
            if (!current || current.version !== expectedVersion) {
              return { success: true, meta: { changes: 0 } };
            }
            rows.set(email, {
              user_email: email,
              version: nextVersion,
              updated_at: updatedAt,
              payload_json: payloadJson
            });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        }
      };
      return stmt;
    }
  };
}

const SAMPLE_PAYLOAD = {
  schemaVersion: 1,
  exportedAt: "2026-12-04T10:00:00Z",
  appName: "HanPath",
  data: {
    preferences: [],
    fsrsCards: []
  }
};

describe("Cloudflare Worker API & Access Security", () => {
  it("reports worker health and blocks local-only AI gateway routes with 501 JSON", async () => {
    const resHealth = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/health"),
      {}
    );
    expect(resHealth.status).toBe(200);
    expect(resHealth.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(resHealth.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(resHealth.headers.get("Content-Security-Policy")).toContain("frame-src https://www.youtube.com");
    const healthJson = (await resHealth.json()) as { ok: boolean; localAiGateway: boolean };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.localAiGateway).toBe(false);

    const resAi = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/ai/config"),
      {}
    );
    expect(resAi.status).toBe(501);
    const aiJson = (await resAi.json()) as { localOnly: boolean };
    expect(aiJson.localOnly).toBe(true);
  });

  it("blocks unauthenticated requests (401) and non-owner emails (403) on sync endpoints", async () => {
    const db = createMockD1();
    const env: WorkerEnv = { DB: db, ALLOWED_EMAIL: "owner@example.com" };

    const unauth = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/sync/snapshot"),
      env
    );
    expect(unauth.status).toBe(401);

    const wrongEmail = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/sync/snapshot", {
        headers: {
          "Cf-Access-Authenticated-User-Email": "stranger@example.com",
          "Cf-Access-Jwt-Assertion": "mock.jwt.token"
        }
      }),
      env
    );
    expect(wrongEmail.status).toBe(403);
  });

  it("enforces optimistic version locking (409 conflict) and rejects audioBlob uploads on D1 sync", async () => {
    const db = createMockD1();
    const env: WorkerEnv = { DB: db, ALLOWED_EMAIL: "owner@example.com" };
    const authHeaders = {
      "Content-Type": "application/json",
      "Cf-Access-Authenticated-User-Email": "owner@example.com",
      "Cf-Access-Jwt-Assertion": "mock.jwt.token"
    };

    const audioRes = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/sync/snapshot", {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          expectedVersion: 0,
          payload: {
            ...SAMPLE_PAYLOAD,
            data: { speakingSessions: [{ id: "1", audioBlob: "data:audio" }] }
          }
        })
      }),
      env
    );
    expect(audioRes.status).toBe(400);

    const put1 = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/sync/snapshot", {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ expectedVersion: 0, payload: SAMPLE_PAYLOAD })
      }),
      env
    );
    expect(put1.status).toBe(200);
    const put1Body = (await put1.json()) as { version: number };
    expect(put1Body.version).toBe(1);

    const stalePut = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/sync/snapshot", {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ expectedVersion: 0, payload: SAMPLE_PAYLOAD })
      }),
      env
    );
    expect(stalePut.status).toBe(409);

    const put2 = await handleWorkerRequest(
      new Request("https://hanpath.workers.dev/api/sync/snapshot", {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ expectedVersion: 1, payload: SAMPLE_PAYLOAD })
      }),
      env
    );
    expect(put2.status).toBe(200);
    const put2Body = (await put2.json()) as { version: number };
    expect(put2Body.version).toBe(2);
  });
});
