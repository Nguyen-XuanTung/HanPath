import { expect, test } from "@playwright/test";
import fs from "node:fs";

test.describe("HanPath Full E2E Regression (M22)", () => {
  test("completes core zero-API-key learning flow across all key pages and captures screenshots", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Dashboard Light & Dark
    await page.goto("/");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("01-dashboard-light.png") });

    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: test.info().outputPath("02-dashboard-dark.png") });
    // Trả về nền sáng cho các ảnh tiếp theo
    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();

    // 2. Placement Test & Study Plan
    await page.goto("/placement-test");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.goto("/study-plan");
    await expect(page.getByRole("heading").first()).toBeVisible();

    // 3. HSK 2 & Lesson Player
    await page.goto("/hsk/2");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.goto("/lessons/l-2-01");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("03-lesson-player.png") });

    // 4. Vocabulary Academy & Hanzi Lab
    await page.goto("/vocabulary");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.goto("/hanzi-lab");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: test.info().outputPath("04-hanzi-lab.png") });

    // 5. Grammar, Sentence Builder & Reading Studio
    await page.goto("/grammar");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.goto("/sentence-builder");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.goto("/reading");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("05-reading-studio.png") });

    // 6. Writing Studio (submit sentence and verify Vietnamese diagnostic)
    await page.goto("/writing");
    await expect(page.getByRole("heading").first()).toBeVisible();
    const writingBox = page.locator("textarea").first();
    await writingBox.fill("我昨天看二书.");
    await page.getByRole("button", { name: /Chấm|Nộp|Kiểm tra/i }).first().click();
    await expect(page.getByRole("listitem").filter({ hasText: /Kết thúc câu bằng dấu/ })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("06-writing-studio.png") });

    // 7. AI Tutor (offline mode with zero API key)
    await page.goto("/tutor");
    await expect(page.getByRole("heading", { name: "Gia sư tiếng Trung" })).toBeVisible();
    await page.locator("#tutor-query").fill("我把门关上了。");
    await page.getByRole("button", { name: /Phân tích ngay/i }).click();
    await expect(page.getByText(/cấu trúc 把/i).first()).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("07-ai-tutor.png") });

    // 8. Error Notebook, Daily Review & Analytics
    await page.goto("/errors");
    await expect(page.getByRole("heading", { name: /Sổ tay lỗi sai/i })).toBeVisible();
    await page.goto("/review");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: /Phân tích năng lực/i })).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("10-analytics.png") });

    expect(pageErrors).toEqual([]);
  });

  test("handles microphone permission denied and missing SpeechRecognition gracefully", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"))
        }
      });
      delete (window as unknown as Record<string, unknown>).SpeechRecognition;
      delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    });

    // Pronunciation Lab khi bị từ chối micro
    await page.goto("/pronunciation-lab");
    await page.getByRole("button", { name: /Ghi âm thử/i }).click();
    await expect(page.getByRole("alert")).toContainText(/từ chối/i);

    // Speaking Studio khi bị từ chối micro & không có SpeechRecognition
    await page.goto("/speaking");
    await expect(page.getByText(/SpeechRecognition/i)).toBeVisible();
    await page.getByRole("button", { name: /Thu âm lượt nói/i }).click();
    await expect(page.getByRole("alert")).toContainText(/từ chối/i);

    await page.locator("#speaking-transcript-input").fill("我每天七点去学校学习汉语。");
    await page.getByRole("button", { name: /Gửi lượt nói/i }).click();
    await expect(page.getByText("Câu nói của em")).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("supports 60 mock exams in Exam Center and A4 duplex PDF download in Workbook", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Exam Center (60 đề thi)
    await page.goto("/exams");
    await expect(page.getByRole("heading", { name: /Trung tâm luyện thi/i })).toBeVisible();
    const startButtons = page.getByRole("button", { name: "Bắt đầu làm đề" });
    await expect(startButtons).toHaveCount(10); // 10 đề cho mỗi cấp x 6 cấp = 60 đề
    await page.screenshot({ path: test.info().outputPath("08-exam-center.png") });

    await startButtons.first().click();
    await expect(page.getByRole("button", { name: "Nộp bài và chấm điểm" })).toBeVisible();
    await page.getByRole("button", { name: "Nộp bài và chấm điểm" }).click();
    await expect(page.getByText(/Kết quả ước lượng/i)).toBeVisible();

    // Printable Workbook PDF Download
    await page.goto("/workbook");
    await expect(page.getByRole("heading", { name: /Xuất (bài tập in khổ|cẩm nang và bài tập) A4/i })).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: test.info().outputPath("09-workbook-pdf.png") });

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Tạo và tải tệp PDF khổ A4/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/hanpath-a4-.*\.pdf$/);
    const savedPath = await download.path();
    expect(savedPath).toBeTruthy();
    if (savedPath) {
      const stats = fs.statSync(savedPath);
      expect(stats.size).toBeGreaterThan(10000);
    }

    expect(pageErrors).toEqual([]);
  });

  test("supports Ctrl+K global dictionary, Settings, tablet 768px and mobile 375px viewports", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await page.keyboard.press("Control+k");
    await expect(page.getByPlaceholder(/Nhập chữ Hán/i).first()).toBeVisible();
    await page.keyboard.press("Escape");

    // Settings
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: /Cài đặt, sao lưu/i })).toBeVisible();

    // Tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");
    await expect(page.getByRole("heading").first()).toBeVisible();

    // Mobile 375px viewport & screenshot
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const menu = page.getByRole("button", { name: "Mở mục lục" });
    await menu.click();
    await expect(page.getByRole("dialog").getByRole("navigation")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(menu).toBeFocused();
    await page.waitForTimeout(250);
    await page.screenshot({ path: test.info().outputPath("11-mobile-375.png") });

    expect(pageErrors).toEqual([]);
  });
});
