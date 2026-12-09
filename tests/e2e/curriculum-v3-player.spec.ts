import { expect, test } from "@playwright/test";

test("HSK 6 exposes twenty canonical lessons and remembers a word inside a session", async ({ page }) => {
  await page.goto("/hsk/6");
  const lessons = page.locator('a[href^="/lessons/hp3-h6-"]');
  await expect(lessons).toHaveCount(20);
  await lessons.first().click();
  const groups = page.getByRole("combobox", { name: "Nhóm từ" });
  await expect(page.getByRole("heading", { name: "Cấu tạo và ghi nhớ" })).toBeVisible();
  const extension = page.locator("details").filter({ has: page.locator("summary", { hasText: "Cách dùng mở rộng" }) });
  await expect(extension.locator("summary")).toBeVisible();
  await expect(extension).not.toHaveAttribute("open", "");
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

test("HSK 2 keeps the visible word across an immediate reload", async ({ page }) => {
  await page.goto("/lessons/hp3-h2-01");
  const current = page.locator(".hp-chapter-word[data-vocab-id]");
  const next = page.getByRole("button", { name: "Từ tiếp", exact: true });
  const previous = page.getByRole("button", { name: "Từ trước", exact: true });
  await expect(current).toHaveAttribute("data-vocab-id", "v-313");
  await next.click();
  await expect(current).toHaveAttribute("data-vocab-id", "v-319");
  await next.click();
  await expect(current).toHaveAttribute("data-vocab-id", "v-334");
  for (const id of ["v-393", "v-334", "v-393", "v-334", "v-393"]) {
    await (id === "v-393" ? next : previous).click();
    await expect(current).toHaveAttribute("data-vocab-id", id);
    await page.reload();
    await expect(current).toHaveAttribute("data-vocab-id", id);
  }
});
