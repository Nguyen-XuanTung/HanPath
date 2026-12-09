import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });

test("mobile opens on the article and can jump to another from the index", async ({ page }) => {
  await page.goto("/what-if?id=whatif-001");
  const reading = page.locator("#knowledge-reading");
  const heading = reading.getByRole("heading", { level: 2 }).first();
  await expect(heading).toBeVisible();
  const box = await heading.boundingBox();
  expect(box!.y).toBeLessThan(550);
  const image = reading.locator('img[src$="whatif-001.svg"]');
  await expect(image).toHaveAttribute("alt", /công suất gấp bốn/);
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: /Chọn bài khác/ }).click();
  await expect(page.locator("#knowledge-index")).toBeFocused();
  await page.locator('button[data-article-id="whatif-002"]').click();
  await expect(page).toHaveURL(/id=whatif-002/);
  await expect(reading).toBeFocused();
  await expect(reading.locator("figcaption")).toContainText("Ong mang phấn");
});