import { expect, test } from "@playwright/test";

const MOBILE_VIEWPORTS = [
  { name: "360px", width: 360, height: 800 },
  { name: "375px", width: 375, height: 812 },
  { name: "390px", width: 390, height: 844 },
  { name: "430px", width: 430, height: 932 }
];

test.describe("Mobile Viewport & PWA Cloud Readiness", () => {
  test("renders cleanly without horizontal overflow across 360px, 375px, 390px, and 430px viewports", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    const forbiddenLocalRequests: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      if (req.url().includes(":8787")) {
        forbiddenLocalRequests.push(req.url());
      }
    });

    const routesToCheck = [
      "/",
      "/study-plan?mode=daily",
      "/review",
      "/hanzi-lab",
      "/reading",
      "/speaking",
      "/workbook",
      "/settings"
    ];

    for (const vp of MOBILE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routesToCheck) {
        await page.goto(route);
        await expect(page.getByRole("heading").first()).toBeVisible();
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - window.innerWidth;
        });
        expect(overflow, `Overflow detected on ${route} at ${vp.name}`).toBeLessThanOrEqual(2);
      }
    }

    expect(pageErrors).toEqual([]);
    expect(forbiddenLocalRequests).toEqual([]);
  });

  test("serves valid PWA manifest, raster icons, Service Worker, SPA direct reloads, and IndexedDB persistence", async ({
    page,
    request
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      name: string;
      icons: Array<{ src: string; sizes: string; type: string }>;
    };
    expect(manifest.name).toContain("HanPath");
    expect(manifest.icons.some((i) => i.src.includes("icon-192.png"))).toBe(true);
    expect(manifest.icons.some((i) => i.src.includes("icon-512.png"))).toBe(true);

    for (const iconPath of [
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/apple-touch-icon.png",
      "/sw.js"
    ]) {
      const res = await request.get(iconPath);
      expect(res.status(), `Asset missing: ${iconPath}`).toBe(200);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/lessons/l-2-01");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await page.reload();
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });

    await page.goto("/settings");
    const listeningCheckbox = page.getByLabel("Bật kỹ năng Nghe trong lịch hằng ngày");
    const initialChecked = await listeningCheckbox.isChecked();
    await listeningCheckbox.setChecked(!initialChecked);
    await page.waitForTimeout(250);
    await page.reload();
    await expect(page.getByLabel("Bật kỹ năng Nghe trong lịch hằng ngày")).toBeChecked({
      checked: !initialChecked
    });
  });
});
