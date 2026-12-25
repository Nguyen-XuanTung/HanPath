import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createHash } from "node:crypto";
import { refreshOutdatedPacks, type OfflineManifest, type OfflinePack } from "../../src/infrastructure/data/offlineV3";
import { reloadOnce } from "../../src/infrastructure/pwa/appUpdates";
import type { OfflinePackRecord } from "../../src/db/hanpathDb";

// public/sw-update.js runs inside the generated service worker: run it against a fake worker scope.
function worker(replacing: boolean) {
  const listeners: Record<string, (event: { waitUntil(p: Promise<unknown>): void }) => void> = {};
  const calls: string[] = [];
  const windows = [
    // A reloaded page is answered by this worker, which handles fetches only once activation has ended: a navigation
    // does not finish while activate waits for it.
    { url: "https://hanpath.test/hsk/3", navigate: vi.fn((url: string) => { calls.push("navigate " + url); return new Promise<void>(() => undefined); }) },
    { url: "https://hanpath.test/lessons/nhsk2026-h3-02?phan=5", navigate: vi.fn(async () => { calls.push("navigate failed"); throw new TypeError("closed"); }) }
  ];
  const self = {
    registration: { active: replacing ? { scriptURL: "https://hanpath.test/sw.js" } : null },
    clients: {
      claim: vi.fn(async () => { calls.push("claim"); }),
      matchAll: vi.fn(async (options: { type: string }) => { calls.push("matchAll " + options.type); return windows; })
    },
    addEventListener: (type: string, fn: (event: { waitUntil(p: Promise<unknown>): void }) => void) => { listeners[type] = fn; }
  };
  runInNewContext(readFileSync("public/sw-update.js", "utf8"), { self });
  const fire = async (type: string) => {
    const pending: Promise<unknown>[] = [];
    listeners[type]?.({ waitUntil: p => pending.push(p) });
    await Promise.all(pending);
  };
  return { fire, calls, windows };
}

it("a first install reloads no window", async () => {
  const w = worker(false);
  await w.fire("install");
  await w.fire("activate");
  expect(w.calls).toEqual([]);
});

it("a worker that replaces an older one takes the open windows and reloads each into the new build", async () => {
  const w = worker(true);
  await w.fire("install");
  await w.fire("activate");
  expect(w.calls.slice(0, 2)).toEqual(["claim", "matchAll window"]);
  expect(w.windows[0]!.navigate).toHaveBeenCalledWith("https://hanpath.test/hsk/3");
  expect(w.windows[1]!.navigate).toHaveBeenCalledWith("https://hanpath.test/lessons/nhsk2026-h3-02?phan=5");
});

function storageOf(names: Record<string, Map<string, Response>>) {
  const open = async (name: string) => {
    const map = names[name] ??= new Map();
    return {
      match: async (key: RequestInfo | URL) => map.get(String(key))?.clone(),
      put: async (key: RequestInfo | URL, r: Response) => { map.set(String(key), r.clone()); }
    } as unknown as Cache;
  };
  return { has: async (name: string) => name in names, open };
}
const integrity = (body: string) => "sha256-" + createHash("sha256").update(body).digest("base64");

it("after an update, installed packs move to the new version: identical files are copied, changed ones downloaded", async () => {
  const oldVersion = "a".repeat(24), newVersion = "b".repeat(24);
  const urls = ["/data/a.json", "/data/b.json"];
  const current: OfflinePack = { packId: "curriculum-3@" + newVersion, titleVi: "HSK 3", kind: "grammar", urls, bytes: 4 };
  const untouched: OfflinePack = { packId: "stories@" + newVersion, titleVi: "Truyện", kind: "stories", urls: ["/data/s.json"], bytes: 2 };
  const manifest: OfflineManifest = {
    version: newVersion, cacheName: "hanpath-optin-v3-" + newVersion,
    assets: { "/data/a.json": { bytes: 2, integrity: integrity("{}") }, "/data/b.json": { bytes: 2, integrity: integrity("[]") }, "/data/s.json": { bytes: 2, integrity: integrity("{}") } },
    packs: [current, untouched]
  };
  const oldRecord: OfflinePackRecord = { ...current, packId: "curriculum-3@" + oldVersion, downloadedAt: "2026-12-21T00:00:00.000Z" };
  const caches = { ["hanpath-optin-v3-" + oldVersion]: new Map([["/data/a.json", new Response("{}")], ["/data/b.json", new Response("{ }")]]) };
  const requested: string[] = [];
  const saved: OfflinePackRecord[] = [];
  const result = await refreshOutdatedPacks(manifest, [oldRecord], storageOf(caches), async url => { requested.push(String(url)); return new Response("[]"); }, async r => { saved.push(r); }, () => "now");
  expect(result).toEqual({ updated: 1, failed: 0 });
  expect(requested).toEqual(["/data/b.json?hanpack=" + newVersion]);
  expect(saved).toEqual([{ ...current, bytes: 4, downloadedAt: "now" }]);
  const fresh = (caches as Record<string, Map<string, Response>>)["hanpath-optin-v3-" + newVersion]!;
  expect(await fresh.get("/data/b.json")!.clone().text()).toBe("[]");
  expect(await caches["hanpath-optin-v3-" + oldVersion]!.get("/data/b.json")!.clone().text()).toBe("{ }");
  // Nothing to do once the pack is current, and a pack never installed is never downloaded.
  expect(await refreshOutdatedPacks(manifest, [oldRecord, ...saved], storageOf(caches), async () => { throw new Error("no request expected"); }, async () => undefined)).toEqual({ updated: 0, failed: 0 });
});

it("a pack that cannot be refreshed now keeps its old record and does not stop the others", async () => {
  const oldVersion = "a".repeat(24), newVersion = "b".repeat(24);
  const asset = { bytes: 2, integrity: integrity("{}") };
  const one: OfflinePack = { packId: "grammar@" + newVersion, titleVi: "Ngữ pháp", kind: "grammar", urls: ["/data/g.json"], bytes: 2 };
  const two: OfflinePack = { packId: "world@" + newVersion, titleVi: "Văn hoá", kind: "world", urls: ["/data/w.json"], bytes: 2 };
  const manifest: OfflineManifest = { version: newVersion, cacheName: "hanpath-optin-v3-" + newVersion, assets: { "/data/g.json": asset, "/data/w.json": asset }, packs: [one, two] };
  const records: OfflinePackRecord[] = [one, two].map(p => ({ ...p, packId: p.packId.replace(newVersion, oldVersion), downloadedAt: "then" }));
  const caches = { ["hanpath-optin-v3-" + oldVersion]: new Map<string, Response>() };
  const saved: string[] = [];
  const result = await refreshOutdatedPacks(manifest, records, storageOf(caches), async url => String(url).startsWith("/data/g.json") ? new Response("", { status: 503 }) : new Response("{}"), async r => { saved.push(r.packId); });
  expect(result).toEqual({ updated: 1, failed: 1 });
  expect(saved).toEqual([two.packId]);
});

function fakeWindow(online: boolean) {
  const store = new Map<string, string>();
  const reload = vi.fn();
  return {
    reload,
    win: {
      navigator: { onLine: online },
      sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } },
      location: { reload }
    } as unknown as Window
  };
}

it("a page chunk that no longer exists reloads the page once, never in a loop and never offline", () => {
  const online = fakeWindow(true);
  expect(reloadOnce(online.win, 1_000_000)).toBe(true);
  expect(reloadOnce(online.win, 1_010_000)).toBe(false);
  expect(reloadOnce(online.win, 1_100_000)).toBe(true);
  expect(online.reload).toHaveBeenCalledTimes(2);
  const offline = fakeWindow(false);
  expect(reloadOnce(offline.win, 1_000_000)).toBe(false);
  expect(offline.reload).not.toHaveBeenCalled();
});
