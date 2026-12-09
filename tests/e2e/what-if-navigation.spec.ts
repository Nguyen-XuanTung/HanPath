import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("article selection survives sharing, reload and browser back", async ({ page }) => {
  await page.goto("/what-if?ref=book&id=whatif-001");
  const first = page.locator('button[data-article-id="whatif-001"]');
  const second = page.locator('button[data-article-id="whatif-002"]');
  const firstTitle = await first.locator("p").first().innerText();
  const secondTitle = await second.locator("p").first().innerText();
  await expect(page.getByRole("heading", { name: firstTitle, exact: true })).toBeVisible();
  const aided = page.getByRole("button", {name:"Bản có trợ giúp"});
  await aided.click();
  await expect(aided).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-reader-passage="intro-2"]')).toContainText("阳光更强");
  await page.getByRole("button", {name:"Bản đầy đủ"}).click();
  await expect(page.locator('[data-reader-passage="intro-2"]')).toHaveCount(0);
  await expect(page.getByRole("link", {name:"Cân bằng năng lượng"})).toHaveAttribute("href", /^https:\/\/science\.nasa\.gov\//);
  await second.click();
  await expect(page).toHaveURL((url) => url.searchParams.get("id") === "whatif-002" && url.searchParams.get("ref") === "book");
  await expect(page.getByRole("heading", { name: secondTitle, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: secondTitle, exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: firstTitle, exact: true })).toBeVisible();
  await expect(first).toHaveAttribute("aria-current", "true");
});

test("invalid article has a recovery path and articles beyond the old cap remain reachable", async ({ page }) => {
  await page.goto("/what-if?id=does-not-exist");
  await expect(page.getByText("Không tìm thấy bài đọc này.")).toBeVisible();
  await page.getByRole("button", { name: "Về danh sách bài" }).click();
  await expect(page).toHaveURL((url) => !url.searchParams.has("id"));
  await expect(page.locator('button[data-article-id="whatif-061"]')).toBeAttached();
  await page.getByRole("button", { name: "HSK 6", exact: true }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("level") === "6");
  await expect(page.locator("button[data-article-id]").first()).toBeVisible();
});

test("a failed article request can be retried", async ({ page }) => {
  await page.route("**/data/discovery/what-if.json", (route) => route.fulfill({ status: 503, body: "" }), { times: 1 });
  await page.goto("/what-if?id=whatif-001");
  await expect(page.getByRole("alert").filter({ hasText: "Chưa tải được bài đọc" })).toBeVisible();
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.locator('button[data-article-id="whatif-001"]')).toHaveAttribute("aria-current", "true");
});
