import { test, expect } from "@playwright/test";

test("HSK4 câu ghép: bàn phím, chọn mảnh, xếp lại và đối chiếu", async ({ page }) => {
  await page.goto("/lessons/hp3-h4-01");
  await page.getByRole("navigation", {name: "Các phần của bài"}).getByRole("button", {name: /Thực hành giao tiếp/}).click();
  const exercise = page.getByRole("region", {name:"Bài tập 3"});
  const bank = exercise.getByRole("group", {name:"Mảnh câu để chọn"});
  const compare = exercise.getByRole("button", {name:"Đối chiếu đáp án"});
  await expect(compare).toBeDisabled();
  await bank.getByRole("button", {name:"不如举个例子"}).focus();
  await page.keyboard.press("Enter");
  await bank.getByRole("button", {name:"与其只说优点"}).click();
  await compare.click();
  await expect(exercise.getByRole("status")).toContainText("Chưa đúng thứ tự");
  await exercise.getByRole("button", {name:"Xếp lại từ đầu"}).click();
  await expect(compare).toBeDisabled();
  await bank.getByRole("button", {name:"与其只说优点"}).click();
  await bank.getByRole("button", {name:"不如举个例子"}).click();
  await compare.click();
  await expect(exercise.getByRole("status")).toContainText("Đúng thứ tự.");
  await expect(exercise.getByRole("status")).toContainText("与其只说优点，不如举个例子。");
});
