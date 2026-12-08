import { expect, test } from "@playwright/test";

test("HSK 6 exposes twenty canonical lessons and remembers a word inside a session", async ({ page }) => {
  await page.goto("/hsk/6");
  const lessons = page.locator('a[href^="/lessons/hp3-h6-"]');
  await expect(lessons).toHaveCount(20);
  await lessons.first().click();
  const groups = page.getByRole("combobox", { name: "Nhóm từ" });
  await groups.selectOption("1");
  await expect(groups).toHaveValue("1");
  await page.getByRole("button", { name: "Từ tiếp" }).click();
  await expect(page.getByText(/^Từ 2 trong /)).toBeVisible();
  await page.reload();
  await expect(groups).toHaveValue("1");
  await expect(page.getByText(/^Từ 2 trong /)).toBeVisible();
});

test("old lesson deep links stay available and expose an explicit migration choice", async ({ page }) => {
  await page.goto("/lessons/c-1-01");
  const legacy = page.locator("details").filter({ has: page.locator("summary", { hasText: "Bài này thuộc giáo trình cũ" }) });
  await legacy.locator("summary").click();
  await expect(legacy.locator('a[href^="/lessons/hp3-"]').first()).toBeVisible();
  await expect(page).toHaveURL(/\/lessons\/c-1-01$/);
});
