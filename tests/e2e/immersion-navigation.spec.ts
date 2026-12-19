import { expect, test } from "@playwright/test";

test("Khám phá links to the city and knowledge map without replacing the world library", async ({ page }) => {
  await page.goto("/discover");
  const sections = page.getByRole("navigation", { name: "Chuyên mục Khám phá" });
  await expect(sections.locator('a[href="/world"]')).toBeVisible();
  for (const route of ["/immersion", "/knowledge-map", "/lens"]) {
    await sections.locator('a[href="'+route+'"]').click();
    await expect(page).toHaveURL(new RegExp(route+"$"));
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.goBack();
  }
});

test("a lesson opens the knowledge map at its actual vocabulary ID", async ({ page }) => {
  await page.goto("/lessons/hp3-h2-01");
  const word = page.locator(".hp-chapter-word[data-vocab-id]");
  await expect(word).toHaveAttribute("data-vocab-id", "v-313");
  const link = page.getByRole("link", { name: "Xem trong bản đồ tri thức" });
  await expect(link).toHaveAttribute("href", "/knowledge-map?word=v-313");
  await link.click();
  await expect(page).toHaveURL(/knowledge-map\?word=v-313$/);
  await expect(page.locator("main h1").first()).toBeVisible();
});
test("dictionary links select the canonical entry, not the first HSK record", async ({ page }) => {
  await page.goto("/dictionary?word=v-313");
  const link = page.locator('a[href="/knowledge-map?word=v-313"]');
  await expect(link).toBeVisible();
  await page.goto("/dictionary?q="+encodeURIComponent("水壶"));
  await expect(page.locator('main input:visible').first()).toHaveValue("水壶");
  await expect(page.locator('a[href="/knowledge-map?word=v-1"]')).toHaveCount(0);
});
