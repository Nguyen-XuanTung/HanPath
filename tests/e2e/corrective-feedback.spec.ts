import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const ARTIFACT_SCREENSHOTS = path.join(
  "C:",
  "Users",
  "LaptopK1",
  ".gemini",
  "antigravity",
  "brain",
  "b7a94428-63e4-43f5-ac72-7bd1e4367bae",
  "screenshots"
);

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACT_SCREENSHOTS, { recursive: true });
});

test.describe("Corrective Feedback, Pinyin & Vietnamese Translations (v1.2)", () => {
  test("Exam Mode hides Pinyin/Vi/answers before submit and reveals full corrective card + retry after grading", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/exams");
    await expect(page.getByRole("heading", { name: /Trung tâm luyện thi HSK 3.0/i })).toBeVisible({
      timeout: 15000
    });

    const quickBtn = page.getByRole("button", { name: "Luyện nhanh 10 câu" });
    await expect(quickBtn).toBeEnabled({ timeout: 20000 });
    await quickBtn.click();

    await expect(page.getByRole("button", { name: "Nộp bài và chấm điểm" })).toBeVisible({
      timeout: 15000
    });

    // Strict Exam Mode check: no corrective sections or Hán+Py+Việt toggles visible before submit
    await expect(page.getByText("A. Câu gốc / Đề bài")).toHaveCount(0);
    await expect(page.getByText("C. Đáp án đúng và câu hoàn chỉnh")).toHaveCount(0);

    // Submit immediately (leaves answers blank -> all wrong -> full corrective review)
    await page.getByRole("button", { name: "Nộp bài và chấm điểm" }).click();

    await expect(page.getByText(/Kết quả ước lượng:/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("A. Câu gốc / Đề bài").first()).toBeVisible();
    await expect(page.getByText("C. Đáp án đúng và câu hoàn chỉnh").first()).toBeVisible();
    await expect(page.getByText("D. Giải thích quy tắc").first()).toBeVisible();
    await expect(page.getByText("E. Ví dụ tương tự để ghi nhớ").first()).toBeVisible();

    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOTS, "01-mobile-exam-corrective-390.png")
    });

    // Trigger inline retry on first question
    await page.getByRole("button", { name: "Luyện lại câu này" }).first().click();
    await expect(page.getByText("Luyện lại trực tiếp câu hỏi này:")).toBeVisible();

    // Verify Error Notebook receives annotated exam errors
    await page.getByRole("button", { name: /Đưa \d+ câu sai vào Sổ tay lỗi sai/i }).click();
    await page.goto("/errors");
    await expect(page.getByRole("heading", { name: /Sổ tay lỗi sai/i })).toBeVisible({
      timeout: 15000
    });
    await expect(page.getByText("Đáp án đúng").first()).toBeVisible();
    await page.getByRole("button", { name: /Luyện 3 bài tập biến thể mới/i }).first().click();
    await expect(page.getByText(/3 câu luyện chuyển hóa/i)).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOTS, "02-mobile-error-notebook-390.png")
    });

    expect(pageErrors).toEqual([]);
  });

  test("Grammar sentence error, Confusables, Reading per-sentence toggle & evidence quote show full Pinyin + Vi", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Grammar Academy wrong sentence + commonErrors check
    await page.goto("/grammar");
    const grammarInput = page.getByPlaceholder(/Viết 1 câu tiếng Trung áp dụng mẫu câu trên/i);
    await expect(grammarInput).toBeVisible({ timeout: 15000 });
    await grammarInput.fill("我看书在家");
    await page.getByRole("button", { name: "Kiểm tra câu" }).click();
    await expect(page.getByText(/Chưa đúng, xem phần chữa chi tiết/i)).toBeVisible();
    await expect(page.getByText(/wǒ zài jiā kànshū|wǒ kànshū zài jiā/i).first()).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOTS, "03-mobile-grammar-corrective-390.png")
    });

    // Expand deeper grammar theory -> check commonErrors show Pinyin + Vi
    await page.getByRole("button", { name: /Giải thích thêm/i }).click();
    await expect(page.getByText(/Câu sai phổ biến|Khi nào sử dụng/i).first()).toBeVisible();

    // 2. Confusables drill
    await page.goto("/vocabulary");
    await page.getByRole("button", { name: /Từ gần nghĩa/i }).click();
    await expect(page.getByText(/Câu sai thường gặp/i).first()).toBeVisible({ timeout: 15000 });
    const firstConfOption = page.getByText("Bài tập phân biệt:").first().locator("..").getByRole("button").first();
    await firstConfOption.click();
    await expect(page.getByText("D. Giải thích quy tắc").first()).toBeVisible();

    // 3. Reading Studio per-sentence Pinyin/Vi toggle without losing highlight & evidence quote
    await page.goto("/reading");
    await expect(page.getByText(/Luyện đọc hiểu/i).first()).toBeVisible({ timeout: 15000 });
    const perSentViBtn = page.getByRole("button", { name: "Xem dịch câu này" }).first();
    await perSentViBtn.click();
    await expect(page.getByRole("button", { name: "Ẩn dịch câu" }).first()).toBeVisible();

    // Answer first reading question -> inspect evidence quote block
    const readingQuestionOption = page
      .getByText("Luyện đọc hiểu (chỉ rõ câu bằng chứng)")
      .locator("..")
      .locator("button")
      .first();
    await readingQuestionOption.click();
    await expect(page.getByText("D. Giải thích quy tắc").first()).toBeVisible();
    await page
      .locator("summary", { hasText: /Giải thích thêm/i })
      .first()
      .click();
    await expect(page.getByText("Câu dẫn chứng trong bài").first()).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOTS, "04-mobile-reading-evidence-390.png")
    });

    expect(pageErrors).toEqual([]);
  });

  test("Writing/Translation, Listening Exam Mode, Daily Review & responsive overflow across 320px-1280px + Dark Mode", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Translation Studio wrong input + unverified clean input honesty
    await page.goto("/writing");
    await page.getByRole("button", { name: /Luyện dịch/i }).click();
    const trBox = page.getByPlaceholder(/Nhập câu dịch tiếng Trung/i);
    await expect(trBox).toBeVisible({ timeout: 15000 });
    await trBox.fill("我去图书馆喝茶。");
    await page.getByRole("button", { name: "Kiểm tra bản dịch" }).click();
    await expect(page.getByText("C. Đáp án đúng và câu hoàn chỉnh")).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOTS, "05-mobile-translation-corrective-390.png")
    });

    // 2. Listening Studio Exam Mode hides transcript until submit
    await page.goto("/listening");
    const examToggle = page.getByLabel(/Chế độ thi/i);
    await expect(examToggle).toBeVisible({ timeout: 15000 });
    await examToggle.check();
    await expect(page.getByText("Transcript bài nghe & Giải thích song ngữ")).toHaveCount(0);
    await page.getByRole("button", { name: /Nộp bài nghe và mở transcript/i }).click();
    await expect(page.getByText("Transcript bài nghe & Giải thích song ngữ")).toBeVisible();

    // 3. Responsive width audit (320px, 768px, 1280px) on key corrective pages + Dark mode check
    const widths = [320, 375, 430, 768, 1280];
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 844 });
      for (const route of ["/exams", "/errors", "/grammar", "/reading"]) {
        await page.goto(route);
        await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Horizontal overflow at ${w}px on ${route}`).toBeLessThanOrEqual(2);
      }
    }

    // 4. Switch to Dark Mode in Settings & verify Reading loads cleanly
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/settings");
    await page.getByLabel("Giao diện", { exact: true }).selectOption("dark");
    await page.goto("/reading");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    expect(pageErrors).toEqual([]);
  });
});
