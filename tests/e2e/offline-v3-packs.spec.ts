import { expect, test } from "@playwright/test";
test("an opt-in story pack serves a previously unopened deep link while offline",async({page,context})=>{
  test.slow();
  await page.goto("/me");
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await page.reload();
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  const row=page.getByText("Thư viện truyện HanPath 3.0",{exact:true}).locator("../..");
  await row.getByRole("button",{name:"Tải ngoại tuyến"}).click();
  await expect(row.getByText(/Đã lưu ngoại tuyến/)).toBeVisible({timeout:60000});
  await context.setOffline(true);
  await page.goto("/stories/pilot-ser-04-ch1");
  await expect(page.getByRole("button",{name:/Chương tiếp theo/i})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button",{name:/Chương tiếp theo/i})).toBeVisible();
});
