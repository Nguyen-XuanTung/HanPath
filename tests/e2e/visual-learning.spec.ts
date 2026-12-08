import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = path.join(process.cwd(), "docs", "screenshots");

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

async function assertAssetImagesLoaded(page: Page) {
  const firstImg = page.locator('img[src*="/assets/"]').first();
  await firstImg.waitFor({ state: "visible", timeout: 20000 });
  await firstImg.scrollIntoViewIfNeeded();

  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("img"));
          const inViewport = imgs.filter((img) => {
            if (!img.src.includes("/assets/")) return false;
            const r = img.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.top < window.innerHeight + 120 && r.bottom > -120;
          });
          return {
            visibleCount: inViewport.length,
            brokenCount: inViewport.filter((img) => !img.complete || img.naturalWidth <= 0).length
          };
        }),
      { timeout: 10000 }
    )
    .toMatchObject({ brokenCount: 0 });

  const stats = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("img"));
    const inViewport = imgs.filter((img) => {
      if (!img.src.includes("/assets/")) return false;
      const r = img.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top < window.innerHeight + 120 && r.bottom > -120;
    });
    return {
      total: inViewport.length,
      broken: inViewport.filter((img) => !img.complete || img.naturalWidth <= 0).map((img) => img.src)
    };
  });
  expect(stats.total).toBeGreaterThan(0);
  expect(stats.broken).toEqual([]);
}

test.describe("Visual Learning & Rescue Tools E2E (M35)", () => {
  test("verifies visual assets, interactive workflows, and captures screenshots across desktop and mobile", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    const failedAssets: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.url().includes("/assets/") && res.status() >= 400) {
        failedAssets.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Visual Vocabulary Academy
    await page.goto("/vocabulary");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await assertAssetImagesLoaded(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "12-visual-vocab.png") });

    // 2. Illustrated Hanzi Lab
    await page.goto("/hanzi-lab");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await assertAssetImagesLoaded(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "13-illustrated-hanzi.png") });

    // 3. Visual Grammar Academy
    await page.goto("/grammar");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await assertAssetImagesLoaded(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "14-visual-grammar.png") });

    // 4. Illustrated Conversation Studio (Scenarios & Comics)
    await page.goto("/conversations");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await assertAssetImagesLoaded(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "15-conversations-comic.png") });

    // 5. Picture Speaking Lab
    await page.goto("/speaking");
    await page.getByRole("button", { name: /Luyện nói theo hình ảnh/i }).click();
    await assertAssetImagesLoaded(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "16-picture-speaking.png") });

    // 6. Picture Writing Lab (reference hidden until submit)
    await page.goto("/writing");
    await page.getByRole("button", { name: /Luyện viết theo tranh/i }).click();
    await assertAssetImagesLoaded(page);
    await expect(page.getByText("Bài mẫu tham khảo (mở khóa sau khi nộp)")).toBeHidden();
    await page.locator("textarea").first().fill("今天上午，陈明在图书馆认真学习中文。");
    await page.getByRole("button", { name: /Nộp bài để xem nhận xét và mở khóa bài mẫu/i }).click();
    await expect(page.getByText("Bài mẫu tham khảo (mở khóa sau khi nộp)")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "17-picture-writing.png") });

    // 7. Illustrated Graded Readers & 12 Series
    await page.goto("/reading");
    const seriesSelect = page.getByLabel("Chọn series truyện nhiều chương");
    await expect(seriesSelect).toBeVisible();
    await seriesSelect.selectOption({ index: 1 });
    await assertAssetImagesLoaded(page);
    await expect(page.getByRole("button", { name: "Ch.2" })).toBeVisible();
    await page.getByRole("button", { name: "Ch.2" }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "18-illustrated-readers.png") });

    // 8. Chinese Culture Explorer (Real WebP photos + attribution)
    await page.goto("/culture");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await assertAssetImagesLoaded(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "19-culture-explorer.png") });

    // 9. Lesson Player 7 Offline Rescue Buttons
    await page.goto("/lessons/l-2-01");
    await expect(page.getByRole("heading").first()).toBeVisible();
    const rescueLabels = [
      "Tôi chưa hiểu",
      "Giải thích lại",
      "Cho ví dụ dễ hơn",
      "Cho thêm hình minh họa",
      "Tại sao câu này sai?",
      "Luyện thêm",
      "Ôn kiến thức liên quan"
    ];
    for (const lbl of rescueLabels) {
      await page.getByRole("button", { name: lbl }).click();
      await expect(page.getByText(`Góc dạy lại kiến thức: ${lbl}`)).toBeVisible();
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "20-lesson-rescue-tools.png") });

    // 10. Mobile 375px layout check
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/culture");
    await assertAssetImagesLoaded(page);
    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollW).toBeLessThanOrEqual(395);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "21-visual-mobile-375.png") });

    expect(failedAssets).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("verifies Daily Chinese, 8-dimension FSRS review, Knowledge Map backtracking, and Unseen Assessment exams", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    const failedAssets: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.url().includes("/assets/") && res.status() >= 400) {
        failedAssets.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Daily Chinese 9-step thematic mode
    await page.goto("/study-plan?mode=daily");
    await expect(page.getByText(/Bước 1\/9: Ôn kiến thức cũ/i)).toBeVisible();
    await page.getByRole("button", { name: /Bước tiếp theo/i }).click();
    await expect(page.getByText(/Bước 2\/9: Từ vựng mới/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "22-daily-chinese-session.png") });

    // 2. 8-Dimension FSRS Review seeded from lesson completion
    await page.goto("/lessons/l-1-01");
    await page.getByRole("button", { name: /10\./ }).click();
    await page.getByRole("button", { name: /Hoàn thành bài học và lưu lịch ôn/i }).click();
    await expect(page.getByText(/Đã hoàn thành bài học và lên lịch ôn tập/i)).toBeVisible();

    await page.goto("/review");
    await expect(page.getByText(/Hồ sơ 8 chiều trí nhớ FSRS/i)).toBeVisible();
    await expect(page.getByText(/0\/[1-9]\d*/).first()).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Nhớ Pinyin/i }).click();
    await expect(page.getByRole("button", { name: /Kiểm tra đáp án và chấm mức nhớ/i })).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "23-fsrs-8dim-review.png") });

    // 3. Knowledge Map Prerequisite Backtracking on Reading Studio
    await page.goto("/reading");
    await page.getByRole("button", { name: /Truy ngược tiên quyết/i }).first().click();
    await expect(page.getByRole("dialog", { name: /Bản đồ kiến thức và truy ngược tiên quyết/i })).toBeVisible();
    await expect(page.getByText(/Thứ tự ưu tiên ôn lại kiến thức gốc/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "24-knowledge-map-prereq.png") });
    await page.getByRole("button", { name: /Đóng bản đồ kiến thức/i }).click();

    // 4. Unseen Assessment Exam & Retake Warning on Exam Center
    await page.goto("/exams");
    await page.getByRole("button", { name: /Làm đề đánh giá độc lập/i }).click();
    await expect(page.getByText(/Đề đánh giá độc lập HSK/i).first()).toBeVisible();
    await page.getByRole("button", { name: /Nộp bài và chấm điểm/i }).click();
    await expect(page.getByText(/Kết quả ước lượng:/i)).toBeVisible();
    await page.getByRole("button", { name: /Thoát đề/i }).click();
    await page.getByRole("button", { name: /Làm đề đánh giá độc lập/i }).click();
    await expect(page.getByText(/Cảnh báo làm lại đề đã gặp:/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "25-unseen-assessment-exam.png") });

    expect(failedAssets).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
