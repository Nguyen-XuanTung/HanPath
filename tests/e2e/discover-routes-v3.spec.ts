import { expect, test } from "@playwright/test";

test("Discover opens Cinema and Picture Dictionary; Back preserves the hub", async ({ page }) => {
  const largeCatalog: string[] = [];
  page.on("request", request => {
    if (/\/discovery\/(stories-short|videos|world-articles|what-if)\.json/.test(new URL(request.url()).pathname)) largeCatalog.push(request.url());
  });
  await page.goto("/discover");
  const sections = page.getByRole("navigation", { name: "Chuyên mục Khám phá" });
  // 7 original sections + Lens, Immersion city and Knowledge map added in 4.0.
  await expect(sections.getByRole("link")).toHaveCount(10);
  for (const name of [/Đọc chữ từ ảnh/, /Thành phố tiếng Trung/, /Bản đồ tri thức/]) await expect(sections.getByRole("link", { name })).toBeVisible();
  expect(largeCatalog).toEqual([]);
  await sections.getByRole("link", { name: /HanPath Cinema/ }).click();
  await expect(page.getByRole("heading", { name: "HanPath Cinema" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "HanPath Cinema" })).toBeVisible();
  await page.goBack();
  await sections.getByRole("link", { name: /Từ điển hình ảnh/ }).click();
  await expect(page.getByRole("heading", { name: "Học từ qua hình" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Từ điển hình ảnh" })).toBeVisible();
});

test("Discover accepts private text without an upload", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", req => { if (req.method() === "POST" && req.postData()?.includes("图书馆")) posts.push(req.url()); });
  await page.goto("/discover");
  await page.getByRole("button", {name:"Đọc văn bản của bạn"}).click();
  await page.getByLabel("Đoạn văn tiếng Trung").fill("我今天去图书馆。");
  await page.getByRole("button", {name:"Mở đoạn văn"}).click();
  await expect(page.getByRole("button", { name: /图书馆/ }).first()).toBeVisible();
  expect(posts).toEqual([]);
});
