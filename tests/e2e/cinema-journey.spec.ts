import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

test("original local WebM with genuine SRT and VTT: cue clock, replay, lookup, save and resume", async ({ page }) => {
  await page.goto("/cinema");
  const media = page.getByLabel("Tệp video trên thiết bị");
  const sub = page.getByLabel("Chọn phụ đề bạn có quyền sử dụng");
  const fixture = (ext: string) => resolve("tests/fixtures/cinema-rail." + ext);
  await media.setInputFiles(fixture("webm"));
  const video = page.locator("video");
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).duration)).toBeCloseTo(8, 1);
  await sub.setInputFiles(fixture("srt"));
  const panel = page.getByRole("region", { name: "Lời thoại", exact: true });
  const selected = panel.locator("ol button[aria-current=true]");
  await expect(selected).toContainText("我去车站");
  await panel.getByRole("button", { name: /Nghe lại từ/ }).click();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).paused)).toBe(false);
  await expect(selected).toContainText("中国文化");
  await video.evaluate(v => (v as HTMLVideoElement).pause());
  await panel.getByRole("button", { name: "0:00 我去车站。" }).click();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime)).toBeLessThan(0.25);
  const reader = panel.getByRole("region", {name:"Đọc và tra từ"});
  const word = reader.getByRole("button",{name:"车站",exact:true});
  await expect(word).toBeVisible();
  await panel.getByRole("button", { name: /Nghe lại từ/ }).click();
  await word.click();
  const popup = page.getByRole("dialog",{name:"Tra từ trong bài"});
  await expect(popup).toBeVisible();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).paused)).toBe(true);
  if(await popup.getByRole("radio").count()) await popup.getByRole("radio").first().check();
  await popup.getByRole("button",{name:"Lưu vào sổ tay"}).click();
  await expect(popup.getByRole("button",{name:"Đã lưu"})).toBeVisible();
  await popup.getByRole("button",{name:"Đóng"}).click();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).paused)).toBe(false);
  await video.evaluate(v => (v as HTMLVideoElement).pause());
  const counts=await page.evaluate(async()=> {
    const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open("hanpath_db");r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});
    try { return await Promise.all(["bookmarks","fsrsCards"].map(s=>new Promise<number>((ok,bad)=>{const r=db.transaction(s).objectStore(s).count();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);}))); } finally {db.close();}
  });
  expect(counts[0]).toBeGreaterThan(0);expect(counts[1]).toBeGreaterThan(0);
  await sub.setInputFiles(fixture("vtt"));
  await expect(page.getByText("Phụ đề đã chọn: cinema-rail.vtt")).toBeVisible();
  await panel.getByLabel("Theo lời đang phát").check();
  await video.evaluate(v=>{(v as HTMLVideoElement).currentTime=2.2;});
  await expect(panel.getByText("Không có lời thoại ở thời điểm này.")).toBeVisible();
  await expect(selected).toHaveCount(0);
  await expect(panel.getByRole("button",{name:"0:05 我们到了。"})).toBeVisible();
  await panel.getByRole("button",{name:"0:05 我们到了。"}).click();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime)).toBeCloseTo(5, 1);
  await panel.getByRole("button",{name:"0:02 我对中国文化很感兴趣。"}).click();
  await reader.getByRole("button",{name:"Chọn cụm từ"}).click();
  const tokens=reader.locator(".hp-reader-token");
  const labels=await tokens.allTextContents();
  const start=labels.findIndex(w=>w.includes("中"));
  const end=labels.findIndex(w=>w.includes("化"));
  expect(start).toBeGreaterThanOrEqual(0); expect(end).toBeGreaterThanOrEqual(start);
  await tokens.nth(start).click(); await tokens.nth(end).click();
  await expect(popup.locator("strong").first()).toHaveText("中国文化");
  await popup.getByRole("button",{name:"Đóng"}).click();
  await panel.getByLabel("Chế độ").selectOption("listen");
  await expect(reader).toHaveCount(0);
  await panel.getByRole("button",{name:"Hiện câu đang nghe"}).click();
  await expect(reader).toBeVisible();
  await panel.getByLabel("Chế độ").selectOption("learn");
  await panel.getByRole("button",{name:"Lặp câu này"}).click();
  // Observe the HTMLMediaElement's own clock crossing the cue twice; no mocked timer or playback.
  await expect.poll(()=>video.evaluate(v=>(v as HTMLVideoElement).currentTime)).toBeGreaterThan(4.3);
  await expect.poll(()=>video.evaluate(v=>(v as HTMLVideoElement).currentTime)).toBeLessThan(3);
  await panel.getByRole("button",{name:"Dừng lặp câu"}).click();
  await video.evaluate(v=>(v as HTMLVideoElement).pause());
  await panel.getByRole("button",{name:"0:05 我们到了。"}).click();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime)).toBeCloseTo(5, 1);
  await page.reload(); await media.setInputFiles(fixture("webm"));
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime)).toBeCloseTo(5,1);
  await page.goto("/review");
  await expect(page.getByRole("heading",{name:/Ôn tập thông minh FSRS/})).toBeVisible();
  const entry=page.getByPlaceholder("Gõ nghĩa, chữ Hán hoặc câu đặt thử...");
  await entry.fill("bến xe");
  await page.getByRole("button",{name:/Kiểm tra đáp án và chấm mức nhớ/}).click();
  await expect(page.getByText("车站",{exact:true}).first()).toBeVisible();
  await page.getByRole("button",{name:/Nhớ tốt/}).click();
  await expect.poll(()=>page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open("hanpath_db");r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});
    try {return await new Promise<number>((ok,bad)=>{const r=db.transaction("studyLogs").objectStore("studyLogs").count();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});}finally{db.close();}
  })).toBeGreaterThan(0);
});

test("only original Studio sentences become gradeable FSRS cards; local subtitles stay in the notebook", async ({page}) => {
  const zh = "这座桥怎么没有名字？", vi = "Sao cây cầu này không có tên nhỉ?";
  const privateZh = "这条试验路线叫青叶路。", privateVi = "Tuyến thử nghiệm này tên là đường Lá Xanh.";
  const state = () => page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok,bad) => { const req = indexedDB.open("hanpath_db"); req.onsuccess = () => ok(req.result); req.onerror = () => bad(req.error); });
    try {
      const all = <T,>(name:string) => new Promise<T[]>((ok,bad) => {const req = db.transaction(name).objectStore(name).getAll();req.onsuccess=()=>ok(req.result);req.onerror=()=>bad(req.error);});
      const [cards,notes] = await Promise.all([all<{entityId:string;reps:number;dueAt:string}>("fsrsCards"),all<{title:string;content:string}>("notes")]);
      return {cards,notes};
    } finally { db.close(); }
  });
  const save = async () => {
    await page.getByRole("button",{name:"Tra cả câu"}).click();
    const popup=page.getByRole("dialog",{name:"Tra từ trong bài"});
    await popup.getByRole("button",{name:"Lưu vào sổ tay"}).click();
    await expect(popup.getByRole("button",{name:"Đã lưu"})).toBeVisible();
    await popup.getByRole("button",{name:"Đóng"}).click();
  };
  await page.goto("/cinema?episode=studio-photo");
  await expect(page.getByRole("heading",{name:"Cây cầu trong ảnh"})).toBeVisible();
  await save();
  const cardId="reader:"+JSON.stringify([zh,vi]);
  const original=await state();
  expect(original.cards.filter(c=>c.entityId===cardId)).toHaveLength(1);
  expect(original.notes.some(n=>n.title===zh && n.content.includes(vi))).toBe(true);
  await page.goto("/review");
  await expect(page.getByText(zh,{exact:true})).toBeVisible();
  await expect(page.getByText(vi,{exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:/Kiểm tra đáp án và chấm mức nhớ/}).click();
  await expect(page.getByText(vi,{exact:true})).toBeVisible();
  await page.getByRole("button",{name:/Nhớ tốt/}).click();
  await expect.poll(async()=>(await state()).cards.find(c=>c.entityId===cardId)?.reps).toBe(1);
  await page.goto("/cinema");
  await page.getByLabel("Tệp video trên thiết bị").setInputFiles(resolve("tests/fixtures/cinema-rail.webm"));
  await page.getByLabel("Chọn phụ đề bạn có quyền sử dụng").setInputFiles({name:"local-authored.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify([{start:0,end:8,zh:privateZh,vi:privateVi}]))});
  await expect(page.getByText("Phụ đề đã chọn: local-authored.json")).toBeVisible();
  await save();
  const after=await state();
  expect(after.notes.some(n=>n.title===privateZh && n.content.includes(privateVi))).toBe(true);
  expect(after.cards.map(c=>c.entityId)).toEqual(original.cards.map(c=>c.entityId));
});

test("illustrated seasons with independent subtitle layers",async({page})=>{
  await page.goto("/cinema");
  await page.getByRole("button",{name:/Cây cầu trong ảnh/}).click();
  const panel=page.getByRole("region",{name:"Lời thoại",exact:true});
  await expect(panel.locator('[lang="vi"]').first()).toContainText("cầu");
  await panel.getByLabel("Tiếng Trung",{exact:true}).uncheck();
  await expect(panel.locator(".hp-reader-zh")).toHaveCount(0);
  await expect(panel.locator('[lang="vi"]')).toBeVisible();
  await expect(panel.locator('[lang="zh-Latn"]')).toBeVisible();
  await panel.getByLabel("Pinyin",{exact:true}).uncheck();
  await expect(panel.locator('[lang="zh-Latn"]')).toHaveCount(0);
  await panel.getByLabel("Bản dịch",{exact:true}).uncheck();
  await expect(panel.locator('[lang="vi"]')).toHaveCount(0);
  await page.getByRole("button",{name:"Phần tiếp"}).click();
  await expect(page.getByRole("heading",{name:"Cầu ở phía nào?"})).toBeVisible();
});

test("unverified publisher is outbound-only, including on direct entry", async ({page}) => {
  const providerRequests: string[] = [];
  page.on("request", r => { if (/(youtube|ytimg|googlevideo)/i.test(new URL(r.url()).hostname)) providerRequests.push(r.url()); });
  await page.goto("/cinema?episode=fox-journey-1-4");
  const outbound = page.getByRole("link", {name:"Mở tại nhà phát hành", exact:true});
  await expect(outbound).toHaveAttribute("href", "https://www.youtube.com/watch?v=vhsG3GQSPCs");
  await expect(outbound).toHaveAttribute("rel", /noopener/);
  await expect(page.locator("iframe,video")).toHaveCount(0);
  expect(providerRequests).toEqual([]);
});

test("Studio remembers a particular cue and continues into the next season", async ({page}) => {
  await page.goto("/cinema?episode=studio-ticket");
  const panel = page.getByRole("region", {name:"Lời thoại", exact:true});
  const clue = panel.getByRole("button", {name:/海报上也有这三扇窗/});
  await clue.click();
  await expect(clue).toHaveAttribute("aria-current", "true");
  await page.reload();
  await expect(clue).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", {name:"Phần tiếp", exact:true}).click();
  await expect(page).toHaveURL(/episode=studio-photo/);
  await expect(page.getByRole("heading", {name:"Cây cầu trong ảnh"})).toBeVisible();
});
