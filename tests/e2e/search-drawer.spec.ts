import { expect, test } from "@playwright/test";

// A fresh profile sits at HSK 1. Words of other levels must still be found: the drawer used to
// drop the full word list right after downloading it and searched only the learner's level.
test("the search drawer finds a word above the learner's level, first", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Học hôm nay" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: /Tìm & Từ điển/i }).click();
  const dialog = page.getByRole("dialog", { name: /Tìm kiếm toàn cục/i });
  await page.getByPlaceholder(/Nhập chữ Hán/i).fill("以为");
  const first = dialog.locator(".hp-find-list > li").first();
  await expect(first.locator(".hp-find-kind")).toHaveText(/Từ vựng · HSK 3/, { timeout: 20000 });
  await expect(first).toContainText("以为");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
