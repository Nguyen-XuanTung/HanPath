import { expect, test, type Page } from "@playwright/test";

/**
 * HanPath 4.0 learning prototype: word study inside a lesson, resume, review cards without
 * duplicates, dialogue lookup, continuous reading, saved sentences, fallbacks and layout.
 * Speech uses a fake engine so the test does not depend on the voices of the machine.
 */
async function fakeSpeech(page: Page, withVoice = true) {
  await page.addInitScript((hasVoice: boolean) => {
    const log = { spoken: [] as string[], cancels: 0 };
    (window as unknown as { __speech: typeof log }).__speech = log;
    let timers: number[] = [];
    class FakeUtterance { text: string; lang = ""; rate = 1; voice: unknown = null; onend: (() => void) | null = null; onerror: ((e: { error: string }) => void) | null = null; constructor(t: string) { this.text = t; } }
    const voices = hasVoice ? [{ lang: "zh-CN", name: "Fake Mandarin", voiceURI: "fake", localService: true, default: false }] : [];
    const engine = {
      speaking: false, pending: false, paused: false,
      getVoices: () => voices,
      speak(u: FakeUtterance) { log.spoken.push(u.text); this.speaking = true; timers.push(window.setTimeout(() => { this.speaking = false; u.onend?.(); }, 250)); },
      cancel() { log.cancels++; this.speaking = false; timers.forEach((t) => clearTimeout(t)); timers = []; },
      pause() {}, resume() {}, addEventListener() {}, removeEventListener() {}, onvoiceschanged: null
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: engine });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: FakeUtterance });
  }, withVoice);
}

const countCards = (page: Page) => page.evaluate(() => new Promise<number>((resolve, reject) => {
  const open = indexedDB.open("hanpath_db");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => { const db = open.result; const req = db.transaction("fsrsCards").objectStore("fsrsCards").count(); req.onsuccess = () => { resolve(req.result); db.close(); }; req.onerror = () => reject(req.error); };
}));
const putRow = (page: Page, store: string, row: Record<string, unknown>) => page.evaluate(([s, r]) => new Promise<void>((resolve, reject) => {
  const open = indexedDB.open("hanpath_db");
  open.onsuccess = () => { const db = open.result; const tx = db.transaction(s as string, "readwrite"); tx.objectStore(s as string).put(r); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error); };
}), [store, row] as const);
const getRow = (page: Page, store: string, key: string) => page.evaluate(([s, k]) => new Promise<Record<string, unknown> | undefined>((resolve) => {
  const open = indexedDB.open("hanpath_db");
  open.onsuccess = () => { const db = open.result; const req = db.transaction(s as string).objectStore(s as string).get(k as string); req.onsuccess = () => { resolve(req.result); db.close(); }; };
}), [store, key] as const);

async function finishGroup1(page: Page) {
  await page.getByRole("group", { name: "Nhóm từ" }).getByRole("button", { name: /Chào hỏi/ }).click();
  await page.getByRole("button", { name: "呢, từ 7" }).click();
  await expect(page.locator(".hp-word")).toHaveAttribute("data-vocab-id", "v-144");
  await page.getByRole("button", { name: "Xong nhóm này" }).click();
}

test("a lesson shows word study, resumes after reload and schedules each word once", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/lessons/hp3-h1-01");
  const word = page.locator(".hp-word");
  await expect(word).toHaveAttribute("data-vocab-id", "v-147");
  await expect(page.locator(".hp-word-zh")).toHaveText("你好");
  await expect(page.getByRole("group", { name: "Nhóm từ" }).getByRole("button", { name: /Chào hỏi/ })).toHaveAttribute("aria-pressed", "true");
  await expect(word.locator(".hp-sent").first()).toBeVisible();
  expect(await word.locator(".hp-sent").count()).toBeGreaterThanOrEqual(3);
  await page.getByRole("button", { name: "Từ tiếp" }).click();
  await expect(word).toHaveAttribute("data-vocab-id", "v-146");
  await page.reload();
  await expect(word).toHaveAttribute("data-vocab-id", "v-146");
  expect(await countCards(page)).toBe(0);

  await finishGroup1(page);
  await expect(page.getByRole("status").filter({ hasText: "Đã thêm 7 từ vào lịch ôn." })).toBeVisible();
  await expect(page.getByRole("group", { name: "Nhóm từ" }).getByRole("button", { name: /Người quanh mình/ })).toHaveAttribute("aria-pressed", "true");
  expect(await countCards(page)).toBe(7);

  await finishGroup1(page);
  await expect(page.getByRole("status").filter({ hasText: "đã có trong lịch ôn" })).toBeVisible();
  expect(await countCards(page)).toBe(7);
  await page.getByRole("link", { name: "Đọc liền các câu của nhóm vừa học" }).click();
  await expect(page).toHaveURL(/\/practice\?set=group:hp3-h1-01:0$/);
  await expect(page.locator(".hp-ra .hp-sent").first()).toBeVisible();
});

test("old progress and an existing review card survive the new lesson screen", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Học hôm nay" })).toBeVisible();
  const card = { key: "vocab:v-147:meaning_recall", entityType: "vocab", entityId: "v-147", dimension: "meaning_recall", hskLevel: 1, stability: 21, difficulty: 4.2,
    elapsedDays: 9, scheduledDays: 21, reps: 5, lapses: 1, state: "review", dueAt: "2027-01-09T00:00:00Z", lastReviewAt: "2026-12-10T00:00:00Z" };
  await putRow(page, "fsrsCards", card);
  await putRow(page, "lessonProgress", { lessonId: "hp3-h1-01", hskLevel: 1, currentStep: 3, completedSteps: [], completedSections: ["hp3-h1-01-s1"], completedAt: null,
    lastStudiedAt: "2026-12-18T10:00:00Z", score: 0, studyMode: "full", sectionPositions: { vocabSession: 0, vocabWord: 2 } });
  await page.goto("/lessons/hp3-h1-01");
  await expect(page.getByRole("navigation", { name: "Các phần của bài" }).getByRole("button", { name: /Hội thoại/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("navigation", { name: "Các phần của bài" }).getByRole("button", { name: /Từ mới/ }).click();
  await expect(page.locator(".hp-word")).toHaveAttribute("data-vocab-id", "v-150");
  await finishGroup1(page);
  await expect(page.getByRole("status").filter({ hasText: "Đã thêm 6 từ vào lịch ôn." })).toBeVisible();
  expect(await getRow(page, "fsrsCards", card.key)).toEqual(card);
  const progress = await getRow(page, "lessonProgress", "hp3-h1-01");
  expect(progress?.completedSections).toEqual(expect.arrayContaining(["hp3-h1-01-s1", "hp3-h1-01-v4-g1"]));
});

test("dialogue shows speakers, looks up a tapped word and plays every line in order", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/lessons/hp3-h1-01");
  await page.getByRole("navigation", { name: "Các phần của bài" }).getByRole("button", { name: /Hội thoại/ }).click();
  await expect(page.getByRole("heading", { name: "Đầu giờ học" })).toBeVisible();
  await expect(page.locator(".hp-reader-speaker").first()).toHaveText("小安");
  await expect(page.locator(".hp-reader-py").first()).toHaveText("Wáng lǎoshī, nín hǎo!");
  await page.locator(".hp-reader-paragraph").first().getByRole("button", { name: "老师", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Tra từ trong bài" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await page.getByRole("button", { name: /Nghe liên tục/ }).click();
  const rows = page.locator(".hp-ra .hp-sent");
  await expect(rows.first().locator(".hp-sent-speaker")).toHaveText("小安");
  await page.getByRole("button", { name: "Phát từ câu đang chọn" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __speech: { spoken: string[] } }).__speech.spoken.length), { timeout: 15000 }).toBeGreaterThanOrEqual(2);
  const spoken = await page.evaluate(() => (window as unknown as { __speech: { spoken: string[] } }).__speech.spoken.slice(0, 2));
  expect(spoken).toEqual(["王老师，您好！", "你好！"]);
});

test("continuous reading: toggles, speed, saving, stop on navigation and resume", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/practice?set=word:v-82");
  const rows = page.locator(".hp-ra .hp-sent");
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThanOrEqual(10);
  await expect(rows.first()).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".hp-ra .hp-sent-py").first()).toBeVisible();
  await page.getByRole("button", { name: "Pinyin", exact: true }).click();
  await expect(page.locator(".hp-ra .hp-sent-py")).toHaveCount(0);
  await page.getByRole("button", { name: "Pinyin", exact: true }).click();
  await page.getByRole("button", { name: "Nghĩa", exact: true }).click();
  await expect(page.locator(".hp-ra .hp-sent-vi")).toHaveCount(0);
  await page.getByRole("button", { name: "Nghĩa", exact: true }).click();
  await page.getByLabel("Tốc độ đọc").selectOption("0.6");
  await page.getByLabel("Khoảng nghỉ sau mỗi câu").selectOption("flow");
  expect(await page.evaluate(() => [localStorage.getItem("hanpath.ra.rate"), localStorage.getItem("hanpath.ra.pace")])).toEqual(["0.6", "flow"]);

  await rows.first().getByRole("button", { name: "Lưu câu để ôn" }).click();
  await expect(rows.first().getByRole("button", { name: "Bỏ lưu câu" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Phát từ câu đang chọn" }).click();
  await expect(rows.nth(2)).toHaveAttribute("aria-current", "true", { timeout: 15000 });
  const before = await page.evaluate(() => (window as unknown as { __speech: { spoken: string[]; cancels: number } }).__speech);
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Hôm nay" }).click();
  await expect(page.getByRole("heading", { name: "Học hôm nay" })).toBeVisible();
  const after = await page.evaluate(() => (window as unknown as { __speech: { spoken: string[]; cancels: number } }).__speech);
  expect(after.cancels).toBeGreaterThan(before.cancels);
  await page.waitForTimeout(1500);
  const later = await page.evaluate(() => (window as unknown as { __speech: { spoken: string[] } }).__speech.spoken.length);
  expect(later).toBe(after.spoken.length);

  const pos = Number(await page.evaluate(() => localStorage.getItem("hanpath.practice.pos.word:v-82")));
  expect(pos).toBeGreaterThanOrEqual(2);
  await page.goto("/practice?set=word:v-82");
  await expect(page.locator(".hp-ra .hp-sent").nth(pos)).toHaveAttribute("aria-current", "true");
  await page.goto("/practice?set=saved");
  await expect(page.locator(".hp-ra .hp-sent")).toHaveCount(1);
});

test("without a Chinese voice the list keeps a reading rhythm and says why", async ({ page }) => {
  await fakeSpeech(page, false);
  await page.goto("/practice?set=word:v-82");
  await expect(page.getByText("Thiết bị chưa có giọng đọc tiếng Trung", { exact: false })).toBeVisible({ timeout: 5000 });
  await page.getByRole("button", { name: "Phát từ câu đang chọn" }).click();
  await expect(page.locator(".hp-ra .hp-sent").nth(1)).toHaveAttribute("aria-current", "true", { timeout: 15000 });
});

test("a missing sentence file shows a clear message instead of an empty page", async ({ page }) => {
  await page.route("**/data/sentences/**", (route) => route.abort());
  await page.goto("/word/v-82");
  await expect(page.locator(".hp-word-zh")).toHaveText("会");
  await expect(page.getByText("Không tải được câu ví dụ.", { exact: false })).toBeVisible();
});

test("word set, honest notes and the comparison grammar step", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/words/tu-de-hieu-sai");
  await page.getByRole("button", { name: /^生气/ }).click();
  await expect(page.locator(".hp-trap")).toContainText("sinh khí");
  await page.getByRole("button", { name: /^会/ }).click();
  await expect(page.locator(".hp-contrast")).toContainText("我能游一公里。");
  await page.getByRole("button", { name: /^沙发/ }).click();
  // A loanword says so under its meaning and gets no character-based memory aid.
  await expect(page.locator(".hp-memory")).toContainText("Từ phiên âm: phần ghi âm không mang nghĩa của từng chữ.");
  await expect(page.locator(".hp-memory .hp-mnemonic")).toHaveCount(0);

  await page.goto("/lessons/hp3-h2-05");
  await page.getByRole("navigation", { name: "Các phần của bài" }).getByRole("button", { name: /Ngữ pháp/ }).click();
  await expect(page.getByRole("heading", { name: "So sánh hơn với 比" })).toBeVisible();
  await page.getByRole("button", { name: "长多了", exact: true }).click();
  await expect(page.locator(".hp-frame .hp-sent-zh").first()).toContainText("这条裤子比那条长多了。");
  await expect(page.locator(".hp-errors li").first()).toBeVisible();
});

test("word page: structure and memory aid under the meaning, usual phrases before the sentences", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/word/v-52");
  const head = page.locator(".hp-word-head");
  await expect(head.locator(".hp-memory")).toContainText("房");
  await expect(head.locator(".hp-memory")).toContainText("间");
  await expect(head.locator(".hp-memory .hp-mnemonic")).toContainText("Mẹo nhớ");
  await expect(page.locator(".hp-use")).toContainText("打扫房间");
  await expect(page.locator(".hp-use .hp-mistake")).toBeVisible();
  await expect(page.locator(".hp-word .hp-sent").first()).toBeVisible();
  // Order on the page: meaning, memory, phrases, then the sentences.
  const top = async (sel: string) => (await page.locator(sel).first().boundingBox())!.y;
  expect(await top(".hp-word-vi")).toBeLessThan(await top(".hp-memory"));
  expect(await top(".hp-memory")).toBeLessThan(await top(".hp-use"));
  expect(await top(".hp-use")).toBeLessThan(await top(".hp-word .hp-sent"));
});

for (const width of [360, 1280]) {
  test(`no horizontal overflow at ${width}px in light and dark`, async ({ page }) => {
    await fakeSpeech(page);
    await page.setViewportSize({ width, height: 860 });
    const pages: Array<[string, string]> = [["/", "#today-plan"], ["/lessons/hp3-h2-05", ".hp-word .hp-sent"], ["/practice?set=lesson:hp3-h2-05", ".hp-ra .hp-sent"],
      ["/word/v-82", ".hp-word .hp-sent"], ["/words/tu-de-hieu-sai", ".hp-group-list"], ["/practice", ".hp-list"]];
    for (const theme of ["light", "dark"]) {
      if (theme === "dark") { await page.goto("/"); await page.getByRole("button", { name: "Chuyển giao diện sáng hoặc tối" }).click(); await expect(page.locator("html")).toHaveAttribute("data-theme", "dark"); }
      for (const [url, ready] of pages) {
        await page.goto(url);
        await expect(page.locator(ready).first()).toBeVisible({ timeout: 15000 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${url} ${theme}`).toBeLessThanOrEqual(0);
      }
    }
    if (width === 360) {
      await page.goto("/practice?set=lesson:hp3-h2-05");
      await expect(page.locator(".hp-ra .hp-sent").first()).toBeVisible();
      await page.screenshot({ path: test.info().outputPath("practice-360-dark.png") });
    }
  });
}
