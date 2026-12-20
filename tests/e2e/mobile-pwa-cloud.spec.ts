import { expect, test } from "@playwright/test";

const MOBILE_VIEWPORTS = [
  { name: "360px", width: 360, height: 800 },
  { name: "375px", width: 375, height: 812 },
  { name: "390px", width: 390, height: 844 },
  { name: "430px", width: 430, height: 932 }
];

test.describe("Mobile Viewport & PWA Cloud Readiness", () => {
  test("renders cleanly without horizontal overflow across 360px, 375px, 390px, and 430px viewports", async ({
    page
  }) => {
    test.slow();
    const pageErrors: string[] = [];
    const forbiddenLocalRequests: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      if (req.url().includes(":8787")) {
        forbiddenLocalRequests.push(req.url());
      }
    });

    const routesToCheck = [
      "/",
      "/hsk-hub",
      "/playbook",
      "/discover",
      "/stories",
      "/watch",
      "/world",
      "/what-if",
      "/think-in-chinese",
      "/me",
      "/study-plan?mode=daily&mins=5",
      "/review",
      "/vocabulary",
      "/grammar",
      "/hanzi-lab",
      "/reading",
      "/speaking",
      "/exams",
      "/workbook",
      "/settings"
    ];

    for (const vp of MOBILE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routesToCheck) {
        await page.goto(route);
        await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
        await page.waitForTimeout(120);
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - window.innerWidth;
        });
        expect(overflow, `Overflow detected on ${route} at ${vp.name}`).toBeLessThanOrEqual(2);
      }
    }

    expect(pageErrors).toEqual([]);
    expect(forbiddenLocalRequests).toEqual([]);
  });

  test("covers mobile-first Today launch, 5m/15m Daily Chinese auto-resume, Learn Hub toggle, Vocab/Grammar/Reading/Exam flows, Backup, Dark mode and captures mobile screenshots", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Mobile Dashboard 375px -> <= 2 taps to start 5-minute Daily Chinese
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Học hôm nay" })).toBeVisible();
    // Review, practice and reading share one list beside the lesson; nothing is repeated.
    const plan = page.locator("section[aria-labelledby='today-plan']");
    await expect(plan.getByRole("link", { name: /Ôn tập/ })).toHaveAttribute("href", "/review");
    await expect(page.getByRole("link", { name: "Mở bài đầu tiên" })).toHaveAttribute("href", "/lessons/hp3-h1-01");
    await expect(page.getByRole("link", { name: "Mở giáo trình" })).toHaveAttribute("href", "/hsk/1");
    await expect(page.getByText("Phiên học đang dở", { exact: true })).toHaveCount(0);
    // A new profile has no noted errors, so the error row does not show.
    await expect(plan.getByText("Sửa lỗi đã ghi")).toHaveCount(0);
    await page.getByRole("button", { name: "5 phút", exact: true }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: test.info().outputPath("26-mobile-today-375.png") });
    await page.getByRole("link", { name: /Bắt đầu học ngay/i }).click();

    // 2. Daily Chinese 5m session & auto-resume after reload at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText(/Bước 1\/3: Ôn kiến thức cũ/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Bước tiếp theo/i }).click();
    await expect(page.getByText(/Bước 2\/3: Từ vựng mới/i)).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: test.info().outputPath("27-mobile-daily-5min-390.png") });

    await page.reload();
    await expect(page.getByText(/Bước 2\/3: Từ vựng mới/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Đã khôi phục tiến độ hôm nay")).toBeVisible();

    await page.goto("/");
    await expect(page.getByText("Phiên học đang dở", { exact: true })).toBeVisible();
    await expect(page.getByText("Phiên 5 phút, bước 2 trong 3.")).toBeVisible();
    const resume = page.getByRole("link", { name: "Tiếp tục học", exact: true });
    await expect(resume).toHaveAttribute("href", "/study-plan?mode=daily&mins=5");
    await resume.click();
    await expect(page.getByText(/Bước 2\/3: Từ vựng mới/i)).toBeVisible();

    // Switch cleanly to 15-minute preset (5 steps)
    await page.getByRole("button", { name: "15 phút", exact: true }).click();
    await expect(page.getByText(/Bước 1\/5: Ôn kiến thức cũ/i)).toBeVisible({ timeout: 15000 });

    // 3. Mobile 5-tab bottom nav & HSK Hub Listening toggle at 360px
    await page.setViewportSize({ width: 360, height: 800 });
    const mobileBottomNav = page.getByRole("navigation", { name: "Điều hướng chính trên điện thoại" });
    await expect(mobileBottomNav).toBeVisible();
    for (const tabLabel of ["Hôm nay", "Học", "Luyện", "Khám phá", "Ôn tập"]) {
      await expect(mobileBottomNav.getByRole("link", { name: tabLabel, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("link", { name: "Cá nhân" })).toBeVisible();
    await mobileBottomNav.getByRole("link", { name: "Học", exact: true }).click();
    await expect(page.getByRole("heading", { name: /^Học HSK$/ })).toBeVisible({ timeout: 15000 });
    await page.getByText("Luyện riêng từng kỹ năng", { exact: true }).click();
    await expect(page.getByRole("link", { name: /^Luyện nghe(?: hiểu)?$/i })).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: test.info().outputPath("28-mobile-learn-hub-360.png") });

    // Toggle Listening off from header & verify /hsk-hub hides Luyện nghe hiểu link
    await page.getByRole("button", { name: "Nghe: Bật" }).click();
    await expect(page.getByRole("button", { name: "Nghe: Tắt" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Luyện nghe(?: hiểu)?$/i })).toHaveCount(0);
    await expect(page.getByText(/Luyện nghe đang tắt/i)).toBeVisible();
    await page.getByRole("button", { name: "Nghe: Tắt" }).click();

    // 4. Vocabulary progressive disclosure & Grammar example-first + "Giải thích thêm" at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/vocabulary");
    const firstDetailBtn = page.getByRole("button", { name: "Xem thêm chi tiết" }).first();
    await expect(firstDetailBtn).toBeVisible({ timeout: 15000 });
    await firstDetailBtn.click();
    await expect(page.getByRole("button", { name: "Thu gọn chi tiết" }).first()).toBeVisible();

    await page.goto("/grammar");
    await expect(page.getByPlaceholder(/Viết 1 câu tiếng Trung/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Giải thích thêm/i }).click();
    await expect(page.getByText("Khi nào sử dụng")).toBeVisible();

    // 5. Reading tap-word-to-lookup & save word
    await page.goto("/reading");
    const firstWordToken = page.locator("main button.font-hanzi").first();
    await expect(firstWordToken).toBeVisible({ timeout: 15000 });
    await firstWordToken.click();
    await expect(page.getByRole("button", { name: "Lưu vào sổ từ" })).toBeVisible();

    // 6. Lesson save/resume + Flashcard 8-dimension mobile screenshot at 390px
    await page.goto("/lessons/l-1-01");
    await expect(page.getByRole("button", { name: /10\./ })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /^2\./ }).click();
    await expect(page.getByText(/Bước 2\/10/i)).toBeVisible();
    await page.waitForTimeout(250);
    await page.reload();
    await expect(page.getByText(/Bước 2\/10/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /10\./ }).click();
    await page.getByRole("button", { name: /Hoàn thành bài học và lưu lịch ôn/i }).click();
    await expect(page.getByText(/Đã hoàn thành bài học và lên lịch ôn tập/i)).toBeVisible();

    await page.goto("/review");
    await expect(page.getByRole("button", { name: /Kiểm tra đáp án và chấm mức nhớ/i })).toBeVisible({
      timeout: 15000
    });
    await page.getByRole("button", { name: /Kiểm tra đáp án và chấm mức nhớ/i }).click();
    await expect(page.getByRole("button", { name: /Nhớ tốt/i })).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: test.info().outputPath("29-mobile-flashcard-390.png") });

    // 7. Exam quick 10-question type drill & remediation links
    await page.goto("/exams");
    const quickDrillBtn = page.getByRole("button", { name: "Luyện nhanh 10 câu" });
    await expect(quickDrillBtn).toBeEnabled({ timeout: 15000 });
    await quickDrillBtn.click();
    await expect(page.getByRole("button", { name: "Nộp bài và chấm điểm" })).toBeVisible();
    await page.getByRole("button", { name: "Nộp bài và chấm điểm" }).click();
    await expect(page.getByText("Ôn từ liên quan").first()).toBeVisible();

    // 8. Backup download + Dark mode at 430px
    await page.setViewportSize({ width: 430, height: 932 });
    await page.goto("/settings");
    const dlPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Xuất sao lưu \.hanpath\.json/i }).click();
    const backupDl = await dlPromise;
    expect(backupDl.suggestedFilename()).toMatch(/\.hanpath\.json$/);
    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: test.info().outputPath("30-mobile-dark-430.png") });
    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();

    expect(pageErrors).toEqual([]);
  });

  test("serves valid PWA manifest, raster icons, Service Worker, SPA direct reloads, and IndexedDB persistence", async ({
    page,
    request
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      name: string;
      icons: Array<{ src: string; sizes: string; type: string }>;
    };
    expect(manifest.name).toContain("HanPath");
    expect(manifest.icons.some((i) => i.src.includes("icon-192.png"))).toBe(true);
    expect(manifest.icons.some((i) => i.src.includes("icon-512.png"))).toBe(true);

    for (const iconPath of [
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/apple-touch-icon.png",
      "/sw.js"
    ]) {
      const res = await request.get(iconPath);
      expect(res.status(), `Asset missing: ${iconPath}`).toBe(200);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/lessons/l-2-01");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await page.reload();
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });

    await page.goto("/settings");
    const listeningCheckbox = page.getByLabel("Bật kỹ năng Nghe trong lịch hằng ngày");
    const initialChecked = await listeningCheckbox.isChecked();
    await listeningCheckbox.setChecked(!initialChecked);
    await page.waitForTimeout(250);
    await page.reload();
    await expect(page.getByLabel("Bật kỹ năng Nghe trong lịch hằng ngày")).toBeChecked({
      checked: !initialChecked
    });
  });
});
