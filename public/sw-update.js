// Imported by the generated service worker (vite.config.ts, workbox.importScripts).
// The worker answers every page load with the index.html it precached, so a window opened after a deploy still runs
// the build the older worker installed. When this worker replaces that one, the precache of the older build is
// removed and the chunks those windows still need are gone. Reload them once into this build. A first install
// replaces nothing and reloads nothing.
let replacing = false;
self.addEventListener("install", () => {
  replacing = Boolean(self.registration.active);
});
self.addEventListener("activate", event => {
  if (!replacing) return;
  event.waitUntil((async () => {
    await self.clients.claim();
    const windows = await self.clients.matchAll({ type: "window" });
    // Not awaited: the reloaded pages are answered by this worker, which handles fetches only once activation has
    // ended. Waiting here would hold activation until the browser gives up on it, about five minutes.
    for (const client of windows) client.navigate(client.url).catch(() => undefined);
  })());
});
