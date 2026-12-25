// Imported by the generated service worker (vite.config.ts, workbox.importScripts).
// The worker answers every page load with the index.html it precached, so a window opened after a deploy still runs
// the build the older worker installed. When this worker replaces that one, the precache of the older build is
// removed and the chunks those windows still need are gone, so each window moves to this build once. A first install
// replaces nothing and reloads nothing.
let replacing = false;
self.addEventListener("install", () => {
  replacing = Boolean(self.registration.active);
});

// A window of a build that has src/infrastructure/pwa/appUpdates.ts answers and reloads itself when nothing the
// learner typed is on screen. A window that does not answer in time (a build older than that, or a frozen tab) is
// reloaded here.
function reloadsItself(client) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const done = answered => { clearTimeout(timer); channel.port1.close(); resolve(answered); };
    const timer = setTimeout(() => done(false), 1500);
    channel.port1.onmessage = () => done(true);
    try { client.postMessage({ type: "hanpath-replaced" }, [channel.port2]); } catch { done(false); }
  });
}

self.addEventListener("activate", event => {
  if (!replacing) return;
  event.waitUntil((async () => {
    await self.clients.claim();
    const windows = await self.clients.matchAll({ type: "window" });
    const answers = await Promise.all(windows.map(reloadsItself));
    // Not awaited: the reloaded pages are answered by this worker, which handles fetches only once activation has
    // ended. Waiting here would hold activation until the browser gives up on it, about five minutes.
    windows.forEach((client, i) => { if (!answers[i]) client.navigate(client.url).catch(() => undefined); });
  })());
});
