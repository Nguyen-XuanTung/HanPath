import { expect, test } from "@playwright/test";

test("city hotspot saves canonical menu vocabulary; restaurant choices branch and resume", async ({ page }) => {
  await page.goto("/immersion");
  await page.getByRole("group", { name: /Bản đồ thành phố/ }).getByRole("button", { name: "Nhà hàng", exact: true }).press("Enter");
  await page.getByRole("group", { name: /chạm vào một đồ vật/ }).getByRole("button", { name: "菜单", exact: true }).click();
  const note = page.getByRole("region", {name:"Học từ 菜单"});
  await expect(note).toHaveAttribute("data-vocab-id","v-545");
  await note.getByRole("button",{name:"Lưu để ôn"}).click();
  await expect(note.getByRole("status")).toContainText("Đã lưu");
  const cards = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, bad) => {const r=indexedDB.open("hanpath_db"); r.onsuccess=()=>ok(r.result); r.onerror=()=>bad(r.error);});
    try { return await new Promise<number>((ok,bad)=>{const r=db.transaction("fsrsCards").objectStore("fsrsCards").getAll();r.onsuccess=()=>ok(r.result.filter(c=>c.entityId==="v-545").length); r.onerror=()=>bad(r.error);}); } finally {db.close();}
  });
  expect(cards).toBeGreaterThan(0);
  const mission = page.locator(".imm-mission");
  const start = mission.getByRole("button",{name:/Chọn món vừa ý/});
  await start.click();
  await mission.getByRole("button",{name:/Tôi uống nước/}).click();
  await expect(mission.getByRole("status")).toContainText("chưa gọi mì");
  await mission.getByRole("button",{name:/bát mì mang đi/}).click();
  const finish = mission.getByRole("button",{name:/Không cần, tôi có đũa/});
  await expect(finish).toBeVisible(); await page.reload(); await finish.click();
  await expect(mission.getByText("Đã hoàn thành tình huống.")).toBeVisible();
  await start.click();
  await mission.getByRole("button",{name:/ăn tại đây/}).click();
  await expect(mission.getByRole("button",{name:/Tôi ngồi đây/})).toBeVisible();
});

test("knowledge map separates morphological relatives of 学 and phonetic relatives of 青", async ({page}) => {
  await page.goto("/knowledge-map");
  await page.getByRole("button",{name:"Họ từ",exact:true}).click();
  await page.locator(".km-edges").getByRole("button",{name:/同学/}).click();
  const detail = page.locator(".km-detail");
  await expect(detail).toContainText("wf-morph-5b66");
  await detail.getByRole("button",{name:"Lấy làm trung tâm"}).click();
  await expect(page).toHaveURL(/word=v-211/);
  await page.getByRole("navigation",{name:"Điểm xuất phát"}).getByRole("button",{name:"青"}).click();
  await page.getByRole("button",{name:"Họ chữ",exact:true}).click();
  await page.locator(".km-edges").getByRole("button",{name:/晴/}).click();
  await expect(detail).toContainText("Họ chữ gợi âm");
  await expect(detail).toContainText("cf-phon-9752");
});

test("story coverage does not claim mastery; shelf resumes the chapter actually opened", async ({page})=>{
  await page.goto("/stories/hp4-blue-bowl-1");
  await page.getByText("Vốn từ và thời gian đọc",{exact:true}).click();
  await expect(page.getByText(/Chưa có đủ bằng chứng ôn tập/)).toBeVisible();
  await page.getByRole("button",{name:"Chương tiếp theo"}).click();
  await expect(page).toHaveURL(/hp4-blue-bowl-2$/);
  await expect(page.locator("main .hp-reader-token").first()).toBeVisible();
  await page.goto("/stories");
  const resume=page.locator("a.story-resume");
  await expect(resume).toHaveAttribute("href","/stories/hp4-blue-bowl-2");
  await resume.click(); await expect(page).toHaveURL(/hp4-blue-bowl-2$/);
});

function wave(hz:number) {
  const rate=16000, data=Buffer.alloc(44+rate*2);
  data.write("RIFF",0);data.writeUInt32LE(data.length-8,4);data.write("WAVEfmt ",8);
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);
  data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);
  data.writeUInt16LE(16,34);data.write("data",36);data.writeUInt32LE(rate*2,40);
  for(let i=0;i<rate;i++) data.writeInt16LE(Math.round(11000*Math.sin(i*2*Math.PI*hz/rate)),44+i*2);
  return data;
}
test("local WAV shows measured frequency, rejects silence as unvoiced, never scores pronunciation",async({page})=>{
  await page.goto("/pronunciation-lab");
  const section=page.getByRole("region",{name:"Ghi âm và luyện nhắc lại"});
  const input=section.getByLabel(/Hoặc chọn tệp WAV/);
  for(const hz of [180,250]) {
    await input.setInputFiles({name:"tone-"+hz+".wav",mimeType:"audio/wav",buffer:wave(hz)});
    await expect.poll(async()=>Math.abs(Number((await section.locator("figure").innerText()).match(/trung vị (\d+) Hz/)?.[1])-hz)).toBeLessThan(5);
    await expect(section.getByRole("img",{name:/Đường cao độ/})).toBeVisible();
  }
  await expect(section.locator("figure")).toContainText("không phải nhận dạng từ hay chấm điểm phát âm");
  await input.setInputFiles({name:"silence.wav",mimeType:"audio/wav",buffer:wave(0)});
  await expect(section.locator("figure")).toContainText("Không đủ đoạn hữu thanh");
  await expect(section.getByRole("img",{name:/Đường cao độ/})).toHaveCount(0);
});

test("Daily Discovery changes the actual edition and keeps its deep link",async({page})=>{
  await page.goto("/what-if");
  await page.getByRole("region",{name:"Sổ khám phá"}).getByRole("button",{name:/Ai đã lấy mất một mảnh trăng/}).click();
  const issue=page.locator(".wi-issue-read");
  const bands=issue.getByRole("group",{name:"Chọn bản đọc theo cấp độ"});
  await bands.getByRole("button",{name:"HSK 1, 2"}).click();
  await expect(issue.locator(":scope > details > summary")).toHaveText("Trăng có thật sự nhỏ đi không?");
  await bands.getByRole("button",{name:"HSK 5, 6"}).click();
  await expect(page).toHaveURL(/edition=6/); await page.reload();
  await expect(bands.getByRole("button",{name:"HSK 5, 6"})).toHaveAttribute("aria-pressed","true");
  await expect(issue.locator(":scope > details > summary")).toContainText("nguyệt thực");
  await issue.locator(":scope > details > summary").click();
  await expect(issue.locator(":scope > details > p")).toBeVisible();
});

test("Today opens practice for an error genuinely entered in the notebook",async({page})=>{
  await page.goto("/errors");
  await page.getByPlaceholder("Câu hoặc từ em viết nhầm").fill("一个书");
  await page.getByPlaceholder("Cách sửa đúng").fill("一本书");
  await page.getByRole("button",{name:"Lưu vào Sổ tay lỗi sai"}).click();
  await expect(page.getByPlaceholder("Câu hoặc từ em viết nhầm")).toHaveValue("");
  await page.goto("/");
  const repair=page.locator('a[href^="/errors?entry="]');
  await expect(repair).toHaveCount(1); const link=await repair.getAttribute("href");
  await repair.click(); expect(new URL(page.url()).pathname+new URL(page.url()).search).toBe(link);
  await expect(page.getByText("Chống học vẹt",{exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Kiểm tra bài chuyển hóa"})).toBeVisible();
});
