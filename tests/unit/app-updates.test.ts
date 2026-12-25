import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createHash } from "node:crypto";
import { refreshOutdatedPacks, type OfflineManifest, type OfflinePack } from "../../src/infrastructure/data/offlineV3";
import { reloadOnce, reloadWhenFree, removeStaleCaches, watchTyping } from "../../src/infrastructure/pwa/appUpdates";
import type { OfflinePackRecord } from "../../src/db/hanpathDb";

// public/sw-update.js runs inside the generated service worker: run it against a fake worker scope.
function worker(replacing: boolean, answering: [boolean, boolean] = [false, false]) {
  const listeners: Record<string, (event: { waitUntil(p: Promise<unknown>): void }) => void> = {};
  const calls: string[] = [];
  // A window of this build or later answers on the port it is sent and reloads itself; an older build does not answer.
  const asked = (answers: boolean) => vi.fn((message: unknown, ports: MessagePort[]) => {
    calls.push("ask " + JSON.stringify(message));
    if (answers) ports[0]!.postMessage("self");
  });
  const windows = [
    // A reloaded page is answered by this worker, which handles fetches only once activation has ended: a navigation
    // does not finish while activate waits for it.
    { url: "https://hanpath.test/hsk/3", postMessage: asked(answering[0]), navigate: vi.fn((url: string) => { calls.push("navigate " + url); return new Promise<void>(() => undefined); }) },
    { url: "https://hanpath.test/lessons/nhsk2026-h3-02?phan=5", postMessage: asked(answering[1]), navigate: vi.fn(async () => { calls.push("navigate failed"); throw new TypeError("closed"); }) }
  ];
  const self = {
    registration: { active: replacing ? { scriptURL: "https://hanpath.test/sw.js" } : null },
    clients: {
      claim: vi.fn(async () => { calls.push("claim"); }),
      matchAll: vi.fn(async (options: { type: string }) => { calls.push("matchAll " + options.type); return windows; })
    },
    addEventListener: (type: string, fn: (event: { waitUntil(p: Promise<unknown>): void }) => void) => { listeners[type] = fn; }
  };
  runInNewContext(readFileSync("public/sw-update.js", "utf8"), { self, MessageChannel, clearTimeout, setTimeout: (fn: () => void) => setTimeout(fn, 60) });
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
  expect(w.calls.slice(0, 4)).toEqual(["claim", "matchAll window", 'ask {"type":"hanpath-replaced"}', 'ask {"type":"hanpath-replaced"}']);
  expect(w.windows[0]!.navigate).toHaveBeenCalledWith("https://hanpath.test/hsk/3");
  expect(w.windows[1]!.navigate).toHaveBeenCalledWith("https://hanpath.test/lessons/nhsk2026-h3-02?phan=5");
});

it("a window that answers reloads itself when nothing typed would be lost; the worker reloads only the silent one", async () => {
  const w = worker(true, [true, false]);
  await w.fire("install");
  await w.fire("activate");
  expect(w.windows[0]!.navigate).not.toHaveBeenCalled();
  expect(w.windows[1]!.navigate).toHaveBeenCalledTimes(1);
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

function updatingWindow() {
  const store = new Map<string, string>();
  const reload = vi.fn();
  const win = {
    document,
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } },
    location: { reload },
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
    clearInterval: (id: number) => clearInterval(id)
  } as unknown as Window;
  return { win, reload, store };
}

it("an update waits while something the learner typed is on screen, then reloads once and says so after", () => {
  vi.useFakeTimers();
  try {
    const busy = watchTyping(document);
    const note = document.createElement("textarea");
    const search = document.createElement("input");
    const box = document.createElement("input"); box.type = "checkbox";
    document.body.append(note, search, box);
    box.checked = true; box.dispatchEvent(new Event("input", { bubbles: true }));
    expect(busy()).toBe(false);
    note.value = "我想去"; note.dispatchEvent(new Event("input", { bubbles: true }));
    expect(busy()).toBe(true);

    const { win, reload, store } = updatingWindow();
    const states: string[] = [];
    reloadWhenFree(win, busy, s => states.push(s), () => 1_000_000);
    reloadWhenFree(win, busy, s => states.push(s), () => 1_000_000);
    vi.advanceTimersByTime(10_000);
    expect(reload).not.toHaveBeenCalled();
    expect(states).toEqual(["waiting"]);

    note.value = ""; note.dispatchEvent(new Event("input", { bubbles: true }));
    vi.advanceTimersByTime(3000);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(store.get("hanpath-updated")).toBe("1");
    vi.advanceTimersByTime(10_000);
    expect(reload).toHaveBeenCalledTimes(1);
    note.remove(); search.remove(); box.remove();
  } finally { vi.useRealTimers(); }
});

it("an update reload happens at most once in 30 seconds, and a field that left the page no longer holds it back", () => {
  vi.useFakeTimers();
  try {
    const busy = watchTyping(document);
    const field = document.createElement("input");
    document.body.append(field);
    field.value = "老师"; field.dispatchEvent(new Event("input", { bubbles: true }));
    field.remove();
    expect(busy()).toBe(false);

    const { win, reload, store } = updatingWindow();
    store.set("hanpath-update-reload", "990000");
    let now = 1_000_000;
    reloadWhenFree(win, busy, () => undefined, () => now);
    expect(reload).not.toHaveBeenCalled();
    now = 1_021_000; vi.advanceTimersByTime(2000);
    expect(reload).toHaveBeenCalledTimes(1);
  } finally { vi.useRealTimers(); }
});

function cacheStorage(names: string[], precached: string[]) {
  const live = new Set(names);
  return {
    live,
    storage: {
      keys: async () => [...live],
      delete: async (name: string) => live.delete(name),
      match: async (url: RequestInfo | URL) => precached.includes(String(url)) ? new Response("") : undefined
    }
  };
}

it("old caches go once this build is installed; a pack that has not moved yet keeps its old cache", async () => {
  const v1 = "1".repeat(24), v2 = "2".repeat(24), v3 = "3".repeat(24);
  const pack = (id: string): OfflinePack => ({ packId: id + "@" + v3, titleVi: id, kind: "grammar", urls: [], bytes: 0 });
  const manifest: OfflineManifest = { version: v3, cacheName: "hanpath-optin-v3-" + v3, assets: {}, packs: [pack("grammar"), pack("curriculum-3"), pack("stories")] };
  const records = [
    { packId: "grammar@" + v1 }, { packId: "grammar@" + v3 },   // moved: the v1 copy is no longer needed
    { packId: "curriculum-3@" + v2 },                           // not moved yet (offline, Save-Data): v2 stays as its source
    { packId: "world@" + v1 }                                   // a pack this version no longer has
  ];
  const all = ["hanpath-optin-v3-" + v1, "hanpath-optin-v3-" + v2, "hanpath-optin-v3-" + v3,
    "hanpath-data-runtime-" + v1, "hanpath-data-runtime-" + v3, "hanpath-curriculum-data", "hanpath-visual-assets-v1",
    "hanpath-visual-assets", "hanpath-fonts", "hanpath-offline-packs", "workbox-precache-v2-https://hanpath.test/", "other-app-cache"];
  const own = "https://hanpath.test/assets/index-abc.js";

  const before = cacheStorage(all, []);
  expect(await removeStaleCaches(before.storage, manifest, records, own)).toEqual([]);
  expect(before.live.size).toBe(all.length);

  const after = cacheStorage(all, [own]);
  expect((await removeStaleCaches(after.storage, manifest, records, own)).sort()).toEqual(
    ["hanpath-curriculum-data", "hanpath-data-runtime-" + v1, "hanpath-optin-v3-" + v1, "hanpath-visual-assets-v1"]);
  expect([...after.live].sort()).toEqual(["hanpath-data-runtime-" + v3, "hanpath-fonts", "hanpath-offline-packs", "hanpath-optin-v3-" + v2,
    "hanpath-optin-v3-" + v3, "hanpath-visual-assets", "other-app-cache", "workbox-precache-v2-https://hanpath.test/"]);
});
