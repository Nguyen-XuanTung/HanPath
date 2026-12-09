import { expect, test } from "@playwright/test";

test("a deep-linked chapter opens in the shared reader without either old full corpus", async ({page}) => {
  const urls:string[]=[];
  page.on("request",request=>urls.push(new URL(request.url()).pathname));
  await page.goto("/stories/pilot-ser-04-ch1");
  await expect(page.getByRole("button",{name:/Chương tiếp theo/i})).toBeVisible();
  await page.getByRole("button",{name:/Chương tiếp theo/i}).click();
  await expect(page).toHaveURL(/\/stories\/pilot-ser-04-ch2$/);
  await page.reload();
  await expect(page.getByRole("button",{name:/Chương trước/i})).toBeEnabled();
  expect(urls.some(u=>u.endsWith("/stories-serial.json")||u.endsWith("/stories-short.json"))).toBe(false);
});

test("an unknown story ID has a useful exit", async ({page}) => {
  await page.goto("/stories/inexistent-hanpath-story");
  await expect(page.getByRole("alert")).toContainText("Không tìm thấy truyện");
  await page.getByRole("link",{name:"Về thư viện truyện"}).click();
  await expect(page.getByRole("heading",{name:"Thư viện truyện tiếng Trung"})).toBeVisible();
});
