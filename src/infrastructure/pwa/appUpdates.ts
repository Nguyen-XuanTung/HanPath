import { db } from "@db/hanpathDb";
import { currentOfflineManifest, refreshOutdatedPacks } from "@infra/data/offlineV3";

// Opening the app makes the browser look for a new service worker, and public/sw-update.js reloads the open windows
// when one takes over. This module covers what the browser does not: a window left open is checked again when the
// learner comes back to it, a page chunk of a replaced build that can no longer load reloads the page once, and
// offline packs installed under an older version are brought to this one.

const CHECK_EVERY = 30 * 60 * 1000;
const RELOAD_KEY = "hanpath-chunk-reload";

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

export function startAppUpdates(win: Window = window): void {
  win.addEventListener("vite:preloadError", () => { reloadOnce(win); });
  const sw = win.navigator.serviceWorker;
  if (!sw) return;

  let lastCheck = Date.now();
  const check = () => {
    if (!win.navigator.onLine || win.document.visibilityState !== "visible" || Date.now() - lastCheck < CHECK_EVERY) return;
    lastCheck = Date.now();
    sw.getRegistration().then(r => r?.update()).catch(() => undefined);
  };
  win.document.addEventListener("visibilitychange", check);

  let packsDone = false, packsBusy = false;
  const refreshPacks = async () => {
    const saveData = (win.navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (packsDone || packsBusy || !win.navigator.onLine || saveData || !sw.controller || !win.caches) return;
    packsBusy = true;
    try {
      const records = await db.offlinePacks.toArray();
      const { failed } = await refreshOutdatedPacks(currentOfflineManifest(), records, win.caches, win.fetch.bind(win), record => db.offlinePacks.put(record));
      packsDone = failed === 0;
    } catch { /* tried again when the connection comes back or at the next start */ }
    finally { packsBusy = false; }
  };
  win.addEventListener("online", () => { check(); void refreshPacks(); });
  const later = () => win.setTimeout(() => { void refreshPacks(); }, 5000);
  if (win.document.readyState === "complete") later(); else win.addEventListener("load", later, { once: true });
}
