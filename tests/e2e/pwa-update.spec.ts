import { expect, test } from "@playwright/test";

// The upgrade itself (an older build's worker replaced by this one) was tested against real older builds; see
// tests/unit/app-updates.test.ts for the worker script. Here: the built worker carries it, and a first visit is
// taken over without a reload.
test("the built service worker reloads windows of a replaced build, and a first visit is not reloaded", async ({ page, request }) => {
  const sw = await (await request.get("/sw.js")).text();
  expect(sw).toContain('importScripts("/sw-update.js")');
  const script = await request.get("/sw-update.js");
  expect(script.headers()["content-type"]).toMatch(/javascript/);
  expect(await script.text()).toContain("client.navigate(client.url)");
  let loads = 0;
  page.on("load", () => { loads++; });
  await page.goto("/hsk/3");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  expect(loads).toBe(1);
  await expect(page.locator(".hp-catalog-meta").first()).toContainText("18 bài · 483 từ mới");
});
