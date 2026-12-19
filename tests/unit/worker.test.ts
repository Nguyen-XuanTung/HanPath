import { afterEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
afterEach(() => vi.unstubAllGlobals());
import {
  handleWorkerRequest,
  type D1Database,
  type D1PreparedStatement,
  type D1RunResult,
  type WorkerEnv
} from "../../worker/index";

const fixtures: DatabaseSync[] = [];
afterEach(() => { while (fixtures.length) fixtures.pop()?.close(); });
function createMockD1(): D1Database {
  const sqlite = new DatabaseSync(":memory:");
  fixtures.push(sqlite);
  for (const file of ["0001_sync_snapshots.sql", "0002_sync_receipt.sql"]) sqlite.exec(readFileSync(resolve("worker/migrations", file), "utf8"));
  return {prepare(query: string): D1PreparedStatement {
    const stmt = sqlite.prepare(query); let params: SQLInputValue[] = [];
    return {bind(...values: unknown[]) {params = values as SQLInputValue[];return this;},
      async first<T>():Promise<T|null> {return (stmt.get(...params) as T | undefined) ?? null;},
      async run():Promise<D1RunResult> {return {success:true,meta:{changes:Number(stmt.run(...params).changes)}};}
    };
  }};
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

async function signedFixture(DB: D1Database) {
  vi.stubGlobal("crypto", webcrypto);
  const pair = await webcrypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"}, true, ["sign","verify"]);
  const host = "fixture-" + webcrypto.randomUUID() + ".cloudflareaccess.com";
  const key = {...await webcrypto.subtle.exportKey("jwk",pair.publicKey),kid:"test-key"};
  vi.stubGlobal("fetch",vi.fn(async(url: string) => { if(url!=="https://"+host+"/cdn-cgi/access/certs") throw Error("Unexpected fixture network"); return Response.json({keys:[key]}); }));
  const env:WorkerEnv={DB,CF_ACCESS_TEAM_DOMAIN:host,CF_ACCESS_AUD:"fixture-audience"};
  const encode=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString("base64url");
  return {env,headersFor:async(sub:string,email:string, override:Record<string,unknown>={})=>{
    const claims={sub,email,iss:"https://"+host,aud:["fixture-audience"],exp:Math.floor(Date.now()/1000)+60,...override};
    const message=encode({alg:"RS256",kid:"test-key"})+"."+encode(claims);
    const sig=await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,Buffer.from(message));
    return {"Content-Type":"application/json",Origin:"https://hanpath.workers.dev","X-HanPath-Account":"https://"+host+"|"+sub,"Cf-Access-Jwt-Assertion":message+"."+Buffer.from(sig).toString("base64url")};
  }};
}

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
    expect(wrongEmail.status).toBe(503); // No configured verifier; never trust an identity header alone.
  });

  it("enforces optimistic version locking (409 conflict) and rejects audioBlob uploads on D1 sync", async () => {
    const db = createMockD1();
    const { env, headersFor } = await signedFixture(db);
    const authHeaders = await headersFor("owner", "owner@example.com");
    const denied = await handleWorkerRequest(new Request("https://hanpath.workers.dev/api/sync/status", {headers: await headersFor("other", "stranger@example.com")}), {...env, ALLOWED_EMAIL:"owner@example.com"});
    expect(denied.status).toBe(403);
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

describe("portable cloud identity and receipts",()=>{
  it("requires configured identity, pins the local account, isolates two verified subjects and acknowledges a repeated operation",async()=>{
    const db=createMockD1(),{env,headersFor}=await signedFixture(db);
    const a=await headersFor("a","one@example.com"),b=await headersFor("b","two@example.com");
    const call=(path:string,headers:Record<string,string>,body?:unknown)=>handleWorkerRequest(new Request("https://hanpath.workers.dev/api/sync/"+path,{method:body?"PUT":"GET",headers,...(body?{body:JSON.stringify(body)}:{})}),env);
    const data={expectedVersion:0,operationId:"local-op-01",payload:{...SAMPLE_PAYLOAD,syncV4:{deleted:{notes:["abc"]}}}};
    const status=await call("status",a);expect((await status.json()).accountKey).toBe(a["X-HanPath-Account"]);
    for (const claims of [{iss:"https://not-our-issuer.invalid"},{aud:"wrong-audience"},{exp:1}]) expect((await call("status",await headersFor("a","one@example.com",claims))).status).toBe(403);
    expect((await call("snapshot",{...a,Origin:"https://unrelated.invalid"},data)).status).toBe(403);
    expect((await call("snapshot",a,data)).status).toBe(200);
    expect(await (await call("snapshot",a,data)).json()).toMatchObject({replayed:true,version:1});
    expect(await (await call("snapshot",a)).json()).toMatchObject({version:1,payload:{syncV4:{deleted:{notes:["abc"]}}}});
    expect((await call("snapshot",b)).status).toBe(404);
    const changed=await call("snapshot",{...b,"X-HanPath-Account":a["X-HanPath-Account"]},data);
    expect(changed.status).toBe(409);expect(await changed.json()).toMatchObject({accountChanged:true});
  });
});
