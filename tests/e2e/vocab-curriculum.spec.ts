import { expect, test } from "@playwright/test";

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page, label: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `Horizontal overflow at ${label}: ${overflow}px`).toBeLessThanOrEqual(2);
}

test.describe("HanPath HSK 1-6 Vocabulary & Curriculum Reconstruction (VC19)", () => {
  test("displays accurate HSK 1-6 roadmap unit counts (95 v3 lessons; 295 legacy units)", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    const expected: Array<[number, number, number, number, number]> = [
      [1, 300, 30, 25, 5],
      [2, 200, 19, 15, 4],
      [3, 500, 33, 28, 5],
      [4, 1000, 55, 48, 7],
      [5, 1600, 78, 70, 8],
      [6, 1800, 80, 72, 8]
    ];

    await page.setViewportSize({ width: 1280, height: 860 });
    const response = await page.request.get("/data/lessons.json");
    expect(response.ok()).toBe(true);
    const legacy: { hskLevel: number; unitKind: string }[] = await response.json();
    expect(legacy).toHaveLength(295);
    for (const [lv, vocabCount, totalUnits, coreCount, revCount] of expected) {
      await page.goto(`/hsk/${lv}`);
      // HSK 3 follows 新HSK教程3 (18 lessons); its 15 HanPath 3.0 lessons stay in a folded list below.
      if (lv === 3) {
        await expect(page.getByRole("region", { name: "新HSK教程3, 18 bài" }).getByRole("link")).toHaveCount(18);
        await page.locator("details.hp-catalog-more > summary", { hasText: "Lộ trình trước đây" }).click();
      }
      const catalog = page.getByRole("region", { name: lv === 3 ? "HanPath 3.0, HSK 3" : `Giáo trình HSK ${lv}` });
      const count = lv === 6 ? 20 : 15;
      await expect(catalog.getByText(`${count} bài · ${vocabCount.toLocaleString("vi-VN")} từ mới`)).toBeVisible();
      const links = catalog.getByRole("link");
      await expect(links).toHaveCount(count);
      expect(await links.evaluateAll(items => items.map(item => item.getAttribute("href")))).toEqual(
        Array.from({ length: count }, (_, i) => `/lessons/hp3-h${lv}-${String(i+1).padStart(2,"0")}`));
      const oldUnits = legacy.filter(unit => unit.hskLevel === lv);
      expect(oldUnits).toHaveLength(totalUnits);
      expect(oldUnits.filter(unit => unit.unitKind === "core")).toHaveLength(coreCount);
      expect(oldUnits.filter(unit => ["cumulative_review", "level_bridge"].includes(unit.unitKind))).toHaveLength(revCount);
    }

    await page.screenshot({ path: test.info().outputPath("01-hsk6-roadmap-desktop.png") });
    expect(errors).toEqual([]);
  });

  test("preserves legacy l-* routes and safely migrates IndexedDB lessonProgress without deleting legacy data", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });

    // Seed legacy l-2-01 progress directly in IndexedDB before reload
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("hanpath_db");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("lessonProgress", "readwrite");
          tx.objectStore("lessonProgress").put({
            lessonId: "l-2-01",
            hskLevel: 2,
            currentStep: 10,
            completedSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
            completedAt: "2026-01-15T10:00:00.000Z",
            lastStudiedAt: "2026-01-15T10:00:00.000Z",
            score: 92
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    });

    await page.goto("/hsk/2");
    await expect(page.getByRole("heading", { name: "Giáo trình HSK 2" })).toBeVisible({ timeout: 15000 });

    // Wait briefly for AppStateProvider safe migration to populate canonical c-* progress
    await expect
      .poll(
        async () =>
          await page.evaluate(async () => {
            return await new Promise<{ hasLegacy: boolean; falseCompletions: number; migratedFrom: string[] }>((resolve, reject) => {
              const req = indexedDB.open("hanpath_db");
              req.onerror = () => reject(req.error);
              req.onsuccess = () => {
                const db = req.result;
                const tx = db.transaction("lessonProgress", "readonly");
                const store = tx.objectStore("lessonProgress");
                const allReq = store.getAll();
                allReq.onsuccess = () => {
                  const rows = allReq.result as Array<{ lessonId: string; completedAt?: string; score?: number; migratedFromLegacyIds?: string[] }>;
                  const hasLegacy = rows.some((r) => r.lessonId === "l-2-01" && r.score === 92);
                  const migrated = rows.find((r) => (r.migratedFromLegacyIds ?? []).includes("l-2-01"));
                  db.close();
                  resolve({ hasLegacy, falseCompletions: rows.filter(r => r.lessonId.startsWith("hp3-") && r.completedAt).length, migratedFrom: migrated?.migratedFromLegacyIds ?? [] });
                };
              };
            });
          }),
        { timeout: 10000 }
      )
      .toEqual({ hasLegacy: true, falseCompletions: 0, migratedFrom: ["l-2-01"] });

    // Verify legacy /lessons/l-1-01 & /lessons/l-2-01 resolve seamlessly
    await page.goto("/lessons/l-1-01");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await page.goto("/lessons/l-2-01");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    expect(errors).toEqual([]);
  });

  test("Lesson Player supports 3 Study Modes, 10-section free jump, interactive Listening/Speaking/Reading/Drills (HSK 2 & HSK 6)", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/lessons/c-2-06");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Bước 1/10")).toBeVisible();

    // Verify 3 Study Modes
    await expect(page.getByRole("button", { name: "Học đầy đủ (10 phần)", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Học nhanh", exact: true }).click();
    await page.getByRole("button", { name: "Ôn tập kiến thức yếu", exact: true }).click();
    await page.getByRole("button", { name: "Học đầy đủ (10 phần)", exact: true }).click();

    // Free jump to Section 2 (Từ vựng) & verify anchor Bước 2/10
    await page.getByRole("button", { name: /^2\./ }).click();
    await expect(page.getByText("Bước 2/10")).toBeVisible();

    // Section 5 (Hội thoại)
    await page.getByRole("button", { name: /^5\./ }).click();
    await expect(page.getByText("Bước 5/10")).toBeVisible();

    // Section 6 (Luyện nghe)
    await page.getByRole("button", { name: /^6\./ }).click();
    await expect(page.getByText("Bước 6/10")).toBeVisible();

    // Section 7 (Luyện nói) -> Xem câu mẫu
    await page.getByRole("button", { name: /^7\./ }).click();
    await expect(page.getByRole("heading", { name: /Câu hỏi Speaking/i })).toBeVisible();
    await page.getByRole("button", { name: "Xem câu mẫu" }).first().click();
    await expect(page.getByRole("button", { name: "Ẩn câu mẫu" }).first()).toBeVisible();

    // Section 8 (Đọc đoạn văn) + Reading comprehension click
    await page.getByRole("button", { name: /^8\./ }).click();
    await expect(page.getByRole("heading", { name: /Câu hỏi đọc hiểu nội dung/i })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("02-lesson-reading-hsk2.png") });

    // Section 9 (Viết câu) & Section 10 (Bài tập)
    await page.getByRole("button", { name: /^9\./ }).click();
    await expect(page.getByText("Bước 9/10")).toBeVisible();
    await page.getByRole("button", { name: /^10\./ }).click();
    await expect(page.getByRole("button", { name: "Hoàn thành bài học và lưu lịch ôn" })).toBeVisible();

    // Verify HSK 6 core lesson also loads cleanly
    await page.goto("/lessons/c-6-06");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /^8\./ }).click();
    await expect(page.getByText("Bước 8/10")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Hanzi Lab separates verified structure from creative mnemonic, shows 青 family, and persists custom mnemonic", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/hanzi-lab?char=%E5%A6%88");
    await expect(page.getByRole("heading", { name: "Phòng luyện chữ Hán" })).toBeVisible({ timeout: 15000 });

    // CharacterBreakdownView structural vs mnemonic separation
    await expect(page.getByText("Phân tích cấu tạo").first()).toBeVisible();
    await expect(page.getByText("Mẹo liên tưởng ghi nhớ").first()).toBeVisible();
    await expect(page.getByText("Liên tưởng học tập (phi lịch sử)").first()).toBeVisible();

    // Save custom mnemonic & verify persistence across reload
    const customStory = "Mẹ (女) làm việc chăm chỉ không ngừng nghỉ như chú ngựa (马) [E2E]";
    await page.getByRole("button", { name: /Tạo mẹo nhớ của riêng tôi|Sửa mẹo nhớ của tôi/i }).click();
    await page.getByPlaceholder("Viết câu chuyện hoặc hình ảnh liên tưởng riêng của bạn...").fill(customStory);
    await page.getByRole("button", { name: "Lưu mẹo riêng" }).click();
    await expect(page.getByText(customStory)).toBeVisible();

    await page.reload();
    await expect(page.getByText("Mẹo riêng của bạn:").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(customStory)).toBeVisible();

    await page.screenshot({ path: test.info().outputPath("03-hanzi-lab-breakdown.png") });

    // Switch to Nhóm chữ hình thanh & check 青 family
    await page.getByRole("button", { name: "Nhóm chữ hình thanh" }).click();
    await expect(page.getByText("青").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Vocabulary Academy 5-tab Deep Analysis, Word Families, Personal Notebook persistence, and Exam Hint Isolation", async ({
    page
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/vocabulary");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });

    // Expand first vocab card ("Xem thêm chi tiết") & switch through all 5 deep analysis tabs
    const firstCard = page
      .locator("div.grid > div")
      .filter({ has: page.getByRole("button", { name: /Xem thêm chi tiết|Thu gọn chi tiết/i }) })
      .first();
    await firstCard.getByRole("button", { name: "Xem thêm chi tiết" }).click();
    await expect(firstCard.getByRole("button", { name: "Thu gọn chi tiết" })).toBeVisible();
    await firstCard.getByRole("button", { name: "Cách dùng" }).click();
    await firstCard.getByRole("button", { name: /Ví dụ \(/ }).click();
    await firstCard.getByRole("button", { name: "Họ từ & Liên quan" }).click();
    await firstCard.getByRole("button", { name: "Sổ tay cá nhân" }).click();

    // Save personal mnemonic & mark hard, verify in Notebook after reload
    const personalTip = "Ghi chú từ vựng cá nhân VC19 persist check";
    await firstCard.getByRole("button", { name: "Đánh dấu khó nhớ" }).click();
    await firstCard.getByPlaceholder("Nhập mẹo liên tưởng riêng...").fill(personalTip);
    await firstCard.getByRole("button", { name: "Lưu mẹo & ghi chú" }).click();
    await expect(firstCard.getByText(personalTip).first()).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: "Sổ tay cá nhân" }).first().click();
    await expect(page.getByText(personalTip)).toBeVisible({ timeout: 15000 });

    // Word Families tab (239 families)
    await page.getByRole("button", { name: /Họ từ \(239\)/ }).click();
    await expect(page.getByRole("button", { name: /Họ từ \(239\)/ })).toBeVisible();

    // Exam Mode Hint Isolation
    await page.goto("/exams");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Bắt đầu làm đề/i }).first().click();
    await expect(page.getByRole("button", { name: "Nộp bài và chấm điểm" })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Liên tưởng học tập \(phi lịch sử\)|Mẹo ghi nhớ:|Mẹo riêng của bạn:/i)).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("checks mobile & desktop viewports (320px, 375px, 390px, 430px, 1280px) in light & dark modes without overflow", async ({
    page
  }) => {
    test.slow();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    const viewports = [
      { name: "320px", width: 320, height: 640 },
      { name: "375px", width: 375, height: 812 },
      { name: "390px", width: 390, height: 844 },
      { name: "430px", width: 430, height: 932 },
      { name: "1280px", width: 1280, height: 860 }
    ];
    const routes = ["/hsk/2", "/lessons/c-2-06", "/vocabulary", "/hanzi-lab?char=%E5%A6%88"];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routes) {
        await page.goto(route);
        await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
        await page.waitForTimeout(150);
        await assertNoHorizontalOverflow(page, `light ${vp.name} ${route}`);
      }
    }

    // Mobile Light screenshot at 375px on Lesson Player & Vocabulary
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/vocabulary");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: test.info().outputPath("04-vocab-mobile-light-375.png") });

    // Toggle Dark Theme via UI header button and capture mobile 390px + desktop 1280px dark screenshots
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/hanzi-lab?char=%E5%A6%88");
    await expect(page.getByRole("heading", { name: "Phòng luyện chữ Hán" })).toBeVisible({ timeout: 15000 });
    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await assertNoHorizontalOverflow(page, "dark 390px /hanzi-lab");
    await page.screenshot({ path: test.info().outputPath("05-hanzi-lab-dark-390.png") });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/lessons/c-6-06");
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await assertNoHorizontalOverflow(page, "dark 1280px /lessons/c-6-06");
    await page.screenshot({ path: test.info().outputPath("06-lesson-hsk6-dark-1280.png") });

    // Toggle back to light cleanly
    await page.getByLabel("Chuyển giao diện sáng hoặc tối").click();
    expect(errors).toEqual([]);
  });
});
