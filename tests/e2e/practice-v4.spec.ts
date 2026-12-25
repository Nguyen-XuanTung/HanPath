import { expect, test } from "@playwright/test";

// Two-person practice of the HSK 3.0 track (levels 1, 2, 4, 5, 6) and the catalog note for levels without a textbook.
test("HSK 4 catalog says its lessons follow the HSK 3.0 syllabus, not a book", async ({ page }) => {
  await page.goto("/hsk/4");
  await expect(page.locator(".hp-catalog-intro").first()).toContainText("Theo đề cương HSK 3.0");
  await expect(page.locator(".hp-catalog-intro").first()).toContainText("chưa có trang danh sách từ");
});

test("Thực hành giao tiếp, lộ trình 3.0: an HSK 4 lesson opens its scenes and a tapped word reads its own line", async ({ page }) => {
  await page.goto("/lessons/hp3-h4-07");
  await page.getByRole("navigation", { name: "Các phần của bài" }).getByRole("button", { name: /Thực hành giao tiếp/ }).click();
  await expect(page.getByRole("heading", { name: "Luyện nói với bạn học" })).toBeVisible();
  const scenes = page.getByRole("group", { name: "Tình huống" }).getByRole("button");
  await expect(scenes).toHaveCount(3);
  await scenes.nth(1).click();
  const turn = page.locator(".hp-pair-turn").filter({ hasText: "二十分钟左右。" }).first();
  await turn.locator("button.hp-pair-tok", { hasText: /^左右$/ }).click();
  const card = turn.locator(".hp-pair-peek");
  await expect(card).toContainText("zuǒyòu");
  await expect(card).toContainText("khoảng");
  await expect(card).not.toContainText("bên trái");
});

test("Thực hành giao tiếp, lộ trình 3.0: an HSK 6 lesson has two scenes and guides with a model", async ({ page }) => {
  await page.goto("/lessons/hp3-h6-20");
  await page.getByRole("navigation", { name: "Các phần của bài" }).getByRole("button", { name: /Thực hành giao tiếp/ }).click();
  await expect(page.getByRole("group", { name: "Tình huống" }).getByRole("button")).toHaveCount(2);
  const guide = page.locator("details.hp-pair-guide").first();
  await guide.locator("> summary").click();
  await guide.getByRole("button", { name: "Xem bài mẫu" }).click();
  await expect(guide.getByText("Vì sao nói như vậy.")).toBeVisible();
});
