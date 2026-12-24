import { expect, test, type Page } from "@playwright/test";

async function rows(page: Page, store: string) {
  return page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((ok, bad) => { const r = indexedDB.open("hanpath_db"); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
    try { return await new Promise<Record<string, unknown>[]>((ok, bad) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); }); } finally { db.close(); }
  }, store);
}

test("old HSK 2 learner starts at HSK 3; marking a background word known creates no review card", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Đã học HSK 2 cũ" }).click();
  await expect(page.locator(".hp-folio-kicker").first()).toContainText("HSK 3");
  await expect(page.getByText(/Còn 225 từ chưa xem, học song song với HSK 3/)).toBeVisible();

  await page.goto("/lessons/hp3-h3-01");
  const summary = page.locator("details.hp-bg > summary");
  await expect(summary).toContainText(/\d+ từ/);
  const before = Number((await summary.textContent())!.match(/(\d+) từ/)![1]);
  await summary.click();
  await page.locator("details.hp-bg .hp-chip").first().click();
  await page.locator(".hp-bg-card").getByRole("button", { name: "Biết rồi" }).click();
  await expect(summary).toContainText(`${before - 1} từ`);
  const marked = (await rows(page, "personalVocab")).filter((r) => (r.customTags as string[]).includes("known"));
  expect(marked).toHaveLength(1);
  expect(await rows(page, "fsrsCards")).toHaveLength(0);
});

test("word page groups related words by the character's meaning and opens one in place", async ({ page }) => {
  await page.goto("/word/v-617");
  const fam = page.locator("section.hp-fam");
  await expect(fam).toContainText("Cùng chữ 发 fā");
  await expect(fam).toContainText("Khác âm, khác nghĩa: 发 fà");
  await expect(fam.locator(".hp-chip", { hasText: "头发" })).toHaveCount(0);
  await fam.locator(".hp-chip", { hasText: "出发" }).click();
  const peek = fam.locator(".hp-bg-card");
  await expect(peek).toContainText("chūfā");
  await peek.getByRole("button", { name: "Học từ này" }).click();
  await expect(fam.getByRole("status")).toContainText("Đã thêm 出发 vào lịch ôn.");
  const cards = await rows(page, "fsrsCards");
  expect(cards.map((c) => c.entityId)).toEqual(["v-562"]);
  await expect(page).toHaveURL(/\/word\/v-617$/);

  await page.goto("/word/v-822");
  await expect(page.locator("section.hp-fam")).toContainText("là từ phiên âm");
});
