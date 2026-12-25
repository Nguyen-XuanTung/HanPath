import { expect, test, type Page } from "@playwright/test";

// HSK 3 following 新HSK教程3 (2026): catalog, a lesson's grammar and practice, and Bù HSK 1-2.
async function rows(page: Page, store: string) {
  return page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((ok, bad) => { const r = indexedDB.open("hanpath_db"); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
    try { return await new Promise<Record<string, unknown>[]>((ok, bad) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); }); } finally { db.close(); }
  }, store);
}

test("HSK 3 lists the book's 18 lessons; the 15 earlier lessons stay open in a folded list", async ({ page }) => {
  await page.goto("/hsk/3");
  const book = page.locator("section.hp-catalog").first();
  await expect(book.locator(".hp-catalog-list > li")).toHaveCount(18);
  await expect(book).toContainText("这个小区挺好的");
  await expect(book).toContainText("我学会了包饺子");
  const old = page.locator("details.hp-catalog-more", { hasText: "Lộ trình trước đây" });
  await old.locator("summary").click();
  await expect(old.locator(".hp-catalog-list > li")).toHaveCount(15);
  await page.locator("details.hp-catalog-more > summary", { hasText: "Nguồn và mức đối chiếu" }).click();
  await expect(page.getByRole("link", { name: /Từ HSK 3 sách không dạy \(48 từ\)/ })).toBeVisible();
});

test("a textbook lesson teaches every point of the book and its exercises check the answer", async ({ page }) => {
  await page.goto("/lessons/nhsk2026-h3-05");
  await expect(page.getByText(/新HSK教程3 · Bài 5/)).toBeVisible();
  await page.locator(".hp-chapter-toc button").nth(1).click();
  const points = page.getByRole("group", { name: "Điểm ngữ pháp" }).getByRole("button");
  await expect(points).toHaveCount(4);
  await points.nth(3).click();
  await expect(page.locator("article.hp-grammar")).toContainText("Điểm 4 trong sách");
  await expect(page.locator("article.hp-grammar")).toContainText("我下了课就去找你。");

  await page.locator(".hp-chapter-toc button").nth(4).click();
  const ex = page.getByRole("region", { name: "Bài tập 3" });
  await ex.getByRole("button", { name: "得很" }).click();
  await expect(ex.getByText("Đúng.", { exact: true })).toBeVisible();
});

test("Bù HSK 1-2: knowing or putting off a word adds a tag and no review card", async ({ page }) => {
  await page.goto("/words/background");
  const prior = page.getByRole("button", { name: "Tôi đã học HSK 2 cũ" });
  if (await prior.count()) await prior.click();
  await expect(page.getByRole("heading", { name: "Bù HSK 1-2" })).toBeVisible();
  const group = page.locator("details[open]").first();
  await group.locator(".hp-chip").first().click();
  await group.locator(".hp-bg-card").getByRole("button", { name: "Để sau" }).click();
  await group.locator(".hp-chip").nth(1).click();
  await group.locator(".hp-bg-card").getByRole("button", { name: "Biết rồi" }).click();
  await expect.poll(async () => (await rows(page, "personalVocab")).length).toBe(2);
  const tags = (await rows(page, "personalVocab")).flatMap((r) => r.customTags as string[]).sort();
  expect(tags).toEqual(["known", "later"]);
  expect(await rows(page, "fsrsCards")).toHaveLength(0);
});

test("Thực hành giao tiếp: speak one role with a classmate, the turn count is saved; a guide opens its model", async ({ page }) => {
  await page.goto("/lessons/nhsk2026-h3-02");
  await page.locator(".hp-chapter-toc button").nth(4).click();
  await expect(page.getByRole("heading", { name: "Luyện nói với bạn học" })).toBeVisible();
  const scenes = page.getByRole("group", { name: "Tình huống" }).getByRole("button");
  await expect(scenes).toHaveCount(4);
  await scenes.nth(1).click();
  await page.getByRole("button", { name: "Tôi nói vai A" }).click();
  await page.getByRole("combobox", { name: "Ai đọc vai kia" }).selectOption("friend");
  const done = page.getByText(/Xong vai A\./);
  for (let i = 0; i < 14 && !(await done.isVisible()); i++) {
    const next = page.getByRole("button", { name: /^(Nói xong|Tiếp)$/ }).first();
    await next.click();
  }
  await expect(done).toBeVisible();
  await expect.poll(async () => {
    const row = (await rows(page, "lessonProgress")).find((r) => r.lessonId === "nhsk2026-h3-02");
    return (row?.sectionPositions as Record<string, number> | undefined)?.pair2A;
  }).toBe(1);

  const guide = page.locator("details.hp-pair-guide").filter({ has: page.locator("summary", { hasText: "trả lời bằng 又……又" }) });
  await guide.locator("> summary").click();
  await expect(guide.getByText("Lượt của bạn: tự nói câu trả lời.").first()).toBeVisible();
  await guide.getByRole("button", { name: "Xem bài mẫu" }).click();
  await expect(guide.getByText("Vì sao nói như vậy.")).toBeVisible();
  await expect(guide.getByText("Lượt của bạn: tự nói câu trả lời.")).toHaveCount(0);
});

test("Thực hành giao tiếp: a tapped word means what it means in its own line", async ({ page }) => {
  await page.goto("/lessons/nhsk2026-h3-01");
  await page.locator(".hp-chapter-toc button").nth(4).click();
  const turn = page.locator(".hp-pair-turn").filter({ hasText: "是的，我来接你。" }).first();
  await turn.locator("button.hp-pair-tok", { hasText: /^接$/ }).click();
  const card = turn.locator(".hp-pair-peek");
  await expect(card).toContainText("jiē");
  await expect(card).toContainText("đón");
  await expect(card).not.toContainText("nghe");
});
