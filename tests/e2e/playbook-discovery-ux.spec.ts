import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR =
  "C:\\Users\\LaptopK1\\.gemini\\antigravity\\brain\\b7a94428-63e4-43f5-ac72-7bd1e4367bae\\screenshots";

test.describe("Playbook, Story/Watch Discovery, Think in Chinese & UX E2E", () => {
  test("verifies Playbook builder + My Templates versioning, PlaybookQuickDrawer exam lock, Stories, Watch & Speak iframe safety, Think in Chinese, What If?, and Global Search", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Mobile Dashboard (390x844) + Search "ba3" / "truyen de doc HSK 2"
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Học hôm nay" })).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "hc-01-today-mobile-390.png") });

    // Global Search Ctrl+K / button
    await page.getByRole("button", { name: /Tìm & Từ điển/i }).click();
    const searchDialog = page.getByRole("dialog", { name: /Tìm kiếm toàn cục/i });
    const searchInput = page.getByPlaceholder(/Nhập chữ Hán/i);
    await expect(searchInput).toBeVisible();
    await searchInput.fill("ba3");
    await expect(searchDialog.getByText("把").first()).toBeVisible({ timeout: 10000 });
    await searchInput.fill("truyen de doc HSK 2");
    await expect(searchDialog.getByText(/Truyện ngắn|Truyện dài/i).first()).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Đóng bảng tra cứu" }).click();

    // 2. My Chinese Playbook (/playbook): Sentence 3 tiers -> Builder slot trap -> Save & Edit & Restore My Templates
    await page.goto("/playbook");
    await expect(page.getByRole("heading", { name: /My Chinese Playbook/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: /Đặt làm khung chính/i }).first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "hc-02-playbook-mobile-390.png") });

    await page.getByRole("button", { name: "Lộ trình cốt lõi HSK 2-3 (80 khung)" }).click();
    await expect(page.getByRole("button", { name: /Đặt làm khung chính/i }).first()).toBeVisible();

    await page.getByRole("tab", { name: /Xưởng tạo câu/i }).click();
    await page.locator("#tb-custom-input").fill("我买了二本书。");
    await page.getByRole("button", { name: /8\. Kiểm tra tương thích slot & lỗi/i }).click();
    await expect(page.getByText(/dùng 两 \(liǎng\) thay cho 二/i).first()).toBeVisible();

    await page.getByRole("button", { name: "Lưu vào Khung của tôi" }).click();
    await page.getByRole("tab", { name: /Của tôi.*Luyện nhớ/i }).click();
    await expect(page.getByText("我买了二本书。").first()).toBeVisible();
    await page.getByRole("button", { name: "Sửa khung" }).first().click();
    await page.locator('input[type="text"]').first().fill("我买了两本中文书。");
    await page.getByRole("button", { name: /Lưu phiên bản mới/i }).first().click();
    await expect(page.getByText("我买了两本中文书。").first()).toBeVisible();
    await page.getByRole("button", { name: /Khôi phục bản trước/i }).first().click();
    await expect(page.getByText("我买了二本书。").first()).toBeVisible();

    // 3. PlaybookQuickDrawer in Writing Studio (visible in guided mode, STRICTLY HIDDEN in Exam Mode & /exams)
    await page.goto("/writing");
    const openPlaybookBtn = page.getByRole("button", { name: "Mở Playbook hỗ trợ" });
    await expect(openPlaybookBtn).toBeVisible({ timeout: 15000 });
    await openPlaybookBtn.click();
    await expect(page.getByRole("dialog", { name: "Mở nhanh My Chinese Playbook" })).toBeVisible();
    await page.getByRole("button", { name: "Đóng Playbook hỗ trợ" }).click();

    await page.getByLabel(/Chế độ thi/i).setChecked(true);
    await expect(page.getByRole("button", { name: "Mở Playbook hỗ trợ" })).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Mở nhanh My Chinese Playbook" })).toHaveCount(0);

    await page.goto("/exams");
    const quickDrillBtn = page.getByRole("button", { name: "Luyện nhanh 10 câu" });
    await expect(quickDrillBtn).toBeEnabled({ timeout: 15000 });
    await quickDrillBtn.click();
    await expect(page.getByRole("button", { name: /Mở Playbook/i })).toHaveCount(0);

    // 4. Story Library (/stories): Serial + Graded + Independent toggles + Mark read
    await page.goto("/stories");
    await expect(page.getByRole("heading", { name: /Thư viện truyện tiếng Trung/i })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Truyện nhiều chương/i }).click();
    await expect(page.getByText("来自未来的手机").first()).toBeVisible();
    await page.getByRole("button", { name: /Truyện đa cấp độ/i }).click();
    await page.getByRole("button", { name: "Đọc truyện" }).first().click();

    await expect(page.getByRole("button", { name: /Just Read/i })).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "hc-03-story-reader-mobile-390.png") });

    // Switch graded band + mark read
    await page.getByRole("button", { name: "HSK3-4" }).first().click();
    await page.getByRole("button", { name: /Đánh dấu đã đọc/i }).click();
    await expect(page.getByRole("button", { name: "Đã đọc" })).toBeVisible();

    // 5. Watch & Speak (/watch): filter content_verified (170), NO iframe before click, click -> official youtube.com/embed with Referrer-Policy, plus honest oembed_only badge
    await page.goto("/watch");
    await expect(page.getByRole("heading", { name: /Watch & Speak/i })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Bài học đã kiểm định nội dung \(170\)/i }).click();
    await page.getByRole("button", { name: /Xem & Luyện nói/i }).first().click();
    await expect(page.getByText("Đã kiểm định nội dung bài học").first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator("iframe")).toHaveCount(0);
    await page.getByRole("button", { name: "Mở trình phát YouTube" }).click();
    const ytIframe = page.locator("iframe");
    await expect(ytIframe).toHaveCount(1);
    await expect(ytIframe).toHaveAttribute("src", /^https:\/\/www\.youtube\.com\/embed\/[A-Za-z0-9_-]{11}/);
    await expect(ytIframe).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "hc-04-watch-mobile-390.png") });

    await page.goto("/watch/vid-0097");
    await expect(page.getByText("Chỉ xác minh oEmbed · Xem giải trí").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Tốc độ: chưa xác minh").first()).toBeVisible();

    // 6. Think in Chinese (/think-in-chinese): 7-layer + contrastPair cards + Chunk FSRS + Meaning Drill feedback
    await page.goto("/think-in-chinese");
    await expect(page.getByRole("heading", { name: /Think in Chinese/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Tình huống A:/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Tình huống B:/i).first()).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "hc-06-think-mobile-390.png") });
    await page.getByRole("button", { name: /Kho cụm từ theo ngữ cảnh/i }).click();
    await page.getByRole("button", { name: /Lưu cả cụm vào FSRS/i }).first().click();
    await expect(page.getByText(/Đã lưu cả cụm/i)).toBeVisible();
    await page.getByRole("button", { name: /Bài luyện hiểu ý 15 dạng/i }).click();
    // Answer the active drill option button (inside card border)
    await page.locator("button.w-full.rounded-xl.border").first().click();
    await expect(page.getByRole("button", { name: "Luyện lại câu này" })).toBeVisible({ timeout: 5000 });

    // 7. What If? + Discover Hub + Của tôi at 320px & Dark Mode
    await page.setViewportSize({ width: 320, height: 568 });
    for (const route of ["/discover", "/what-if", "/me", "/hsk-hub"]) {
      await page.goto(route);
      await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
      await page.waitForTimeout(120);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Overflow at 320px on ${route}`).toBeLessThanOrEqual(2);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/discover");
    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "hc-05-discover-dark-390.png") });
    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();

    expect(pageErrors).toEqual([]);
  });
});
