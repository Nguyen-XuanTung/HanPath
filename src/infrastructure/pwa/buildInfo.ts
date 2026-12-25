// Written by vite.config.ts at build time: the commit (with "+" when built from uncommitted changes) and the time.
declare const __HANPATH_BUILD__: { commit: string; builtAt: string } | undefined;
export const buildInfo: { commit: string; builtAt: string } = typeof __HANPATH_BUILD__ === "undefined" ? { commit: "", builtAt: "" } : __HANPATH_BUILD__;

/** Asks the browser for a new service worker now. "updating": one is installing and the open windows will move to it. */
export async function checkForUpdate(win: Window = window): Promise<"offline" | "unsupported" | "current" | "updating" | "failed"> {
  if (!win.navigator.onLine) return "offline";
  try {
    const registration = await win.navigator.serviceWorker?.getRegistration();
    if (!registration) return "unsupported";
    await registration.update();
    return registration.installing || registration.waiting ? "updating" : "current";
  } catch { return "failed"; }
}
