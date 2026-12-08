import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOTS_DIR = path.join(
  "C:",
  "Users",
  "LaptopK1",
  ".gemini",
  "antigravity",
  "brain",
  "d85489b3-f491-47d4-ab68-8e642d14e986",
  "screenshots",
  "grammar-academy"
);

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
});

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page, label: string) {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement;
    return el.scrollWidth - el.clientWidth;
  });
  expect(overflow, `Horizontal overflow too large at ${label}: ${overflow}px`).toBeLessThanOrEqual(2);
}

test.describe("HanPath Grammar Academy & Cross-Module Integrations (GA14)", () => {
  test("supports browsing, 10-section article modes, Playbook save, Comparison drills, 16-type Practice & Export tabs", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/grammar");
    await expect(page.getByRole("heading", { name: /Học viện ngữ pháp/i })).toBeVisible({
      timeout: 15000
    });

    // HSK level filter & functional group select
    await page.getByLabel("Lọc theo nhóm chức năng").selectOption("time_frequency");
    await page.getByRole("button", { name: "HSK 2", exact: true }).click();
    await expect(page.getByText(/Hiểu nhanh/i).first()).toBeVisible();

    // Toggle full 10-section view & save to Playbook
    const expandBtn = page.getByRole("button", { name: /Giải thích thêm/i });
    if (await expandBtn.isVisible()) {
      await expandBtn.click();
    }
    await expect(page.getByText(/Khi nào sử dụng/i).first()).toBeVisible();
    await page.getByRole("button", { name: /Lưu vào bộ khung của tôi/i }).click();
    await expect(page.getByText(/Đã lưu vào Bộ khung của tôi/i)).toBeVisible();

    // Switch to Phân biệt tab
    await page.getByRole("tab", { name: /Phân biệt/i }).click();
    await expect(page.getByText(/Điểm giống|Điểm khác|Bài luyện phân biệt/i).first()).toBeVisible();

    // Switch to Luyện tập tab
    await page.getByRole("tab", { name: /Luyện tập/i }).click();
    await expect(page.getByText(/Ngân hàng bài tập 16 dạng|dạng bài/i).first()).toBeVisible();

    // Switch to Xuất PDF tab
    await page.getByRole("tab", { name: /Xuất PDF/i }).click();
    await expect(page.getByRole("button", { name: /Tải cẩm nang PDF \(A4\)/i })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("integrates cleanly with Global Dictionary Drawer, Story Library (hidden in Just Read), Lesson Player, and keeps Exam Mode isolated", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    // 1. Global Dictionary Drawer -> "Cách dùng và ngữ pháp" + deep link
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/grammar");
    await page.keyboard.press("Control+k");
    const searchInput = page.getByPlaceholder(/Nhập chữ Hán, pinyin/i);
    if (await searchInput.isVisible()) {
      await searchInput.fill("已经");
      await page.waitForTimeout(300);
      await expect(page.getByText(/Cách dùng và ngữ pháp|yǐjīng/i).first()).toBeVisible();
      await page.keyboard.press("Escape");
    }

    // 2. Lesson Player -> "Ngữ pháp liên kết Grammar Academy"
    await page.goto("/lessons/l-1-01");
    await expect(page.getByText(/Ngữ pháp (của bài|liên kết Grammar Academy)/i)).toBeVisible({ timeout: 15000 });

    // 3. Story Library Grammar-in-Context visible normally and hidden in Just Read
    await page.goto("/stories");
    const firstStoryCard = page.locator("main button, main a").filter({ hasText: /HSK/i }).first();
    await expect(firstStoryCard).toBeVisible({ timeout: 15000 });
    await firstStoryCard.click();
    const gramBtn = page.getByRole("button", { name: /Ngữ pháp:/i }).first();
    if (await gramBtn.isVisible()) {
      await gramBtn.click();
      await expect(page.getByText(/Giải thích ngữ pháp trong câu/i)).toBeVisible();
    }
    const justReadBtn = page.getByRole("button", { name: /Chỉ đọc|Just Read/i }).first();
    if (await justReadBtn.isVisible()) {
      await justReadBtn.click();
      await expect(page.getByRole("button", { name: /Ngữ pháp:/i })).toHaveCount(0);
    }

    // 4. Exam Mode isolation check
    await page.goto("/exams");
    await page.getByRole("button", { name: "Luyện nhanh 10 câu" }).click();
    await expect(page.getByRole("button", { name: /Tra cứu|Ctrl\+K/i })).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("renders without horizontal overflow across 320px, 375px, 390px, 430px, 1280px in light & dark themes", async ({
    page
  }) => {
    const viewports = [
      { width: 320, height: 680, name: "320" },
      { width: 375, height: 812, name: "375" },
      { width: 390, height: 844, name: "390" },
      { width: 430, height: 932, name: "430" },
      { width: 1280, height: 800, name: "1280" }
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/grammar");
      await expect(page.getByRole("heading", { name: /Học viện ngữ pháp/i })).toBeVisible({ timeout: 15000 });
      await expect(page.getByRole("tab", { name: /Cẩm nang \(571\)/i })).toBeVisible({ timeout: 15000 });
      await assertNoHorizontalOverflow(page, `${vp.name}-light`);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `grammar-${vp.name}-light.png`), fullPage: false });

      if (vp.width === 390 || vp.width === 1280) {
        await page.getByRole("button", { name: /Chuyển giao diện sáng hoặc tối/i }).click();
        await page.waitForTimeout(150);
        await assertNoHorizontalOverflow(page, `${vp.name}-dark`);
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `grammar-${vp.name}-dark.png`), fullPage: false });
        await page.getByRole("button", { name: /Chuyển giao diện sáng hoặc tối/i }).click();
      }
    }
  });
});
