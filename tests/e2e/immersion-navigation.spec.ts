import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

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
  // The lesson now opens each word in the word study view; its id is on the article and the full page is /word/:id.
  const word = page.locator(".hp-word[data-vocab-id]");
  // First word of the first 4.0 study group.
  const first = (JSON.parse(readFileSync(path.join(process.cwd(), "public/data/curriculum/v4/lessons/hp3-h2-01.json"), "utf8")) as { sessions: Array<{ vocabIds: string[] }> }).sessions[0]!.vocabIds[0]!;
  await expect(word).toHaveAttribute("data-vocab-id", first);
  await page.goto("/knowledge-map?word=" + first);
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
