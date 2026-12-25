import { db, type OfflinePackRecord } from "@db/hanpathDb";
import { currentOfflineManifest, refreshOutdatedPacks, type OfflineManifest } from "@infra/data/offlineV3";

// Opening the app makes the browser look for a new service worker. When one takes over, public/sw-update.js asks each
// open window to move to the new build, and this module does it at a moment that loses nothing the learner typed.
// It also covers what the browser does not: a window left open is checked again when the learner comes back to it,
// a page chunk of a replaced build that can no longer load reloads the page once, offline packs installed under an
// older version are brought to this one, and caches older versions left behind are removed.

const CHECK_EVERY = 30 * 60 * 1000;
const RELOAD_KEY = "hanpath-chunk-reload";
const UPDATE_RELOAD_KEY = "hanpath-update-reload";
const UPDATED_KEY = "hanpath-updated";

/** "waiting": a new build has taken over and this window moves to it once nothing typed is on screen.
 *  "updated": this window has just moved to a new build. */
export type UpdateState = "none" | "waiting" | "updated";
let state: UpdateState = "none";
const listeners = new Set<(s: UpdateState) => void>();
export const updateState = () => state;
export function onUpdateState(fn: (s: UpdateState) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function setState(next: UpdateState) {
  state = next;
  for (const fn of listeners) fn(next);
}

/** Reloads the page unless it is offline or already reloaded for this in the last minute. */
export function reloadOnce(win: Window, now = Date.now()): boolean {
  if (!win.navigator.onLine) return false;
  try {
    if (now - Number(win.sessionStorage.getItem(RELOAD_KEY) ?? 0) < 60_000) return false;
    win.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch { return false; }
  win.location.reload();
  return true;
}

const TEXT_TYPES = new Set(["text", "search", "email", "url", "tel", "number", "password"]);
function textField(target: EventTarget | null): HTMLElement | null {
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement) return TEXT_TYPES.has(target.type) ? target : null;
  return target instanceof HTMLElement && target.isContentEditable ? target : null;
}

/** Returns a test for "a reload now would lose something the learner typed": a text field they typed into is still on
 *  the page and still holds text. A field that was sent, cleared or left with its page no longer counts. */
export function watchTyping(doc: Document): () => boolean {
  const typed = new Set<HTMLElement>();
  doc.addEventListener("input", event => { const field = textField(event.target); if (field) typed.add(field); }, true);
  return () => {
    for (const field of typed) {
      const text = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : field.textContent ?? "";
      if (field.isConnected && text.trim()) return true;
      typed.delete(field);
    }
    return false;
  };
}

let waiting = false;
/** Moves this window to the build that has just taken over: now, or once busy() turns false. At most one such reload
 *  in 30 seconds, so a worker replaced again right after (two deploys in a row) cannot start a loop. */
export function reloadWhenFree(win: Window, busy: () => boolean, notify: (s: UpdateState) => void = setState, now = () => Date.now()): void {
  if (waiting) return;
  waiting = true;
  const attempt = () => {
    if (busy()) return false;
    try {
      if (now() - Number(win.sessionStorage.getItem(UPDATE_RELOAD_KEY) ?? 0) < 30_000) return false;
      win.sessionStorage.setItem(UPDATE_RELOAD_KEY, String(now()));
      win.sessionStorage.setItem(UPDATED_KEY, "1");
    } catch { /* storage blocked: move without the notice */ }
    waiting = false;
    win.location.reload();
    return true;
  };
  if (attempt()) return;
  if (busy()) notify("waiting");
  const timer = win.setInterval(() => { if (attempt()) win.clearInterval(timer); }, 1500);
}

/** The learner chose to move to the new build now, typed text and all. */
export function reloadNow(win: Window = window): void {
  try { win.sessionStorage.setItem(UPDATE_RELOAD_KEY, String(Date.now())); win.sessionStorage.setItem(UPDATED_KEY, "1"); } catch { /* storage blocked */ }
  win.location.reload();
}

const PACK_VERSION = /^[a-f0-9]{24}$/;
/** Removes caches older versions left behind, once this build's own script is in the precache (its service worker is
 *  installed, so no older worker reads them any more):
 *  - data cached at run time under another version (the worker reads only this version's), and names of builds before
 *    2026-12-09 that nothing reads now;
 *  - offline-pack caches of other versions, unless a pack of this version has not moved off one yet (it is the copy
 *    source refreshOutdatedPacks uses; the worker itself reads packs from this version's cache only).
 *  Caches of other apps on the origin, Workbox's own, fonts, images and the legacy pack cache are left alone.
 *  Returns the names removed. */
export async function removeStaleCaches(
  storage: Pick<CacheStorage, "keys" | "delete" | "match">, manifest: OfflineManifest,
  records: Pick<OfflinePackRecord, "packId">[], ownScript: string
): Promise<string[]> {
  if (!(await storage.match(ownScript))) return [];
  const family = (packId: string) => packId.split("@")[0]!;
  const families = new Set(manifest.packs.map(p => family(p.packId)));
  const moved = new Set(records.filter(r => manifest.packs.some(p => p.packId === r.packId)).map(r => family(r.packId)));
  const source = new Set<string>();
  for (const { packId } of records) {
    const [name, version, ...extra] = packId.split("@");
    if (version && PACK_VERSION.test(version) && !extra.length && families.has(name!) && !moved.has(name!)) source.add("hanpath-optin-v3-" + version);
  }
  const removed: string[] = [];
  for (const name of await storage.keys()) {
    const stale = name === "hanpath-curriculum-data" || name === "hanpath-visual-assets-v1"
      || (name.startsWith("hanpath-data-runtime-") && name !== "hanpath-data-runtime-" + manifest.version)
      || (name.startsWith("hanpath-optin-v3-") && PACK_VERSION.test(name.slice(17)) && name !== manifest.cacheName && !source.has(name));
    if (stale && await storage.delete(name)) removed.push(name);
  }
  return removed;
}

export function startAppUpdates(win: Window = window): void {
  try {
    if (win.sessionStorage.getItem(UPDATED_KEY)) { win.sessionStorage.removeItem(UPDATED_KEY); setState("updated"); }
  } catch { /* storage blocked */ }
  win.addEventListener("vite:preloadError", () => { reloadOnce(win); });
  const sw = win.navigator.serviceWorker;
  if (!sw) return;

  const busy = watchTyping(win.document);
  sw.addEventListener("message", event => {
    if ((event.data as { type?: string } | null)?.type !== "hanpath-replaced") return;
    event.ports[0]?.postMessage("self");
    reloadWhenFree(win, busy);
  });
  sw.startMessages();

  const saveData = () => Boolean((win.navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  let lastCheck = Date.now();
  const check = () => {
    if (!win.navigator.onLine || saveData() || win.document.visibilityState !== "visible" || Date.now() - lastCheck < CHECK_EVERY) return;
    lastCheck = Date.now();
    sw.getRegistration().then(r => r?.update()).catch(() => undefined);
  };
  win.document.addEventListener("visibilitychange", check);

  // import.meta.url is the chunk this module is bundled into: in the precache only once this build's worker is installed.
  const ownScript = import.meta.url;
  let packsDone = false, packsBusy = false;
  const housekeeping = async () => {
    if (packsBusy || !sw.controller || !win.caches || !(await win.caches.match(ownScript).catch(() => undefined))) return;
    packsBusy = true;
    try {
      const manifest = currentOfflineManifest();
      if (!packsDone && win.navigator.onLine && !saveData()) {
        const { failed } = await refreshOutdatedPacks(manifest, await db.offlinePacks.toArray(), win.caches, win.fetch.bind(win), record => db.offlinePacks.put(record));
        packsDone = failed === 0;
      }
      await removeStaleCaches(win.caches, manifest, await db.offlinePacks.toArray(), ownScript);
    } catch { /* tried again when the connection comes back or at the next start */ }
    finally { packsBusy = false; }
  };
  win.addEventListener("online", () => { check(); void housekeeping(); });
  const later = () => win.setTimeout(() => { void housekeeping(); }, 5000);
  if (win.document.readyState === "complete") later(); else win.addEventListener("load", later, { once: true });
}
