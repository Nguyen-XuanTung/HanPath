import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

/** Word order of a lesson as the learner sees it: the 4.0 overlay groups, in order. */
const lessonOrder = (id: string): string[] =>
  (JSON.parse(readFileSync(path.join(process.cwd(), "public/data/curriculum/v4/lessons", id + ".json"), "utf8")) as { sessions: Array<{ vocabIds: string[] }> })
    .sessions.flatMap((s) => s.vocabIds);

test("HSK 6 exposes twenty canonical lessons and remembers a word inside a session", async ({ page }) => {
  await page.goto("/hsk/6");
  const lessons = page.locator('a[href^="/lessons/hp3-h6-"]');
  await expect(lessons).toHaveCount(20);
  await lessons.first().click();
  const groups = page.getByRole("group", { name: "Nhóm từ" }).getByRole("button");
  // How the word is built shows under the meaning; the character layers stay closed until asked for.
  await expect(page.locator(".hp-word-head .hp-memory")).toBeVisible();
  const extension = page.locator(".hp-depth details").filter({ has: page.locator("summary", { hasText: /^Chữ Hán trong từ$/ }) });
  await expect(extension.locator("summary")).toBeVisible();
  await expect(extension).not.toHaveAttribute("open", "");
  await groups.nth(1).click();
  await expect(groups.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Từ tiếp" }).click();
  await expect(page.getByText(/^Từ 2 trong /)).toBeVisible();
  await page.reload();
  await expect(groups.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/^Từ 2 trong /)).toBeVisible();
});

test("old lesson deep links stay available and expose an explicit migration choice", async ({ page }) => {
  await page.goto("/lessons/c-1-01");
  const legacy = page.locator("details").filter({ has: page.locator("summary", { hasText: "Bài này thuộc giáo trình cũ" }) });
  await legacy.locator("summary").click();
  await expect(legacy.locator('a[href^="/lessons/hp3-"]').first()).toBeVisible();
  await expect(page).toHaveURL(/\/lessons\/c-1-01$/);
});

test("HSK 2 keeps the visible word across an immediate reload", async ({ page }) => {
  await page.goto("/lessons/hp3-h2-01");
  const current = page.locator(".hp-word[data-vocab-id]");
  const next = page.getByRole("button", { name: "Từ tiếp", exact: true });
  const previous = page.getByRole("button", { name: "Từ trước", exact: true });
  const [w0, w1, w2, w3] = lessonOrder("hp3-h2-01");
  await expect(current).toHaveAttribute("data-vocab-id", w0!);
  await next.click();
  await expect(current).toHaveAttribute("data-vocab-id", w1!);
  await next.click();
  await expect(current).toHaveAttribute("data-vocab-id", w2!);
  for (const id of [w3!, w2!, w3!, w2!, w3!]) {
    await (id === w3 ? next : previous).click();
    await expect(current).toHaveAttribute("data-vocab-id", id);
    await page.reload();
    await expect(current).toHaveAttribute("data-vocab-id", id);
  }
});
