import {expect,test} from "@playwright/test";

test("Lens reads a private synthetic Chinese image on demand and opens the corrected text",async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,serviceWorkers:"block"});
  try {
    const page=await context.newPage();
    const calls:{url:string;method:string}[]=[];
    context.on("request",r=>calls.push({url:r.url(),method:r.method()}));
    await page.goto("/lens");
    const draft=page.getByLabel("Sửa kết quả hoặc tự nhập chữ");
    await expect(draft).toBeVisible();
    expect(calls.filter(x=>x.url.includes("/ocr/v1/"))).toHaveLength(0);
    const png=await page.evaluate(async()=>{
      const face=await new FontFace("LensFixture","url(/fonts/LXGWWenKai-HSK.ttf)").load();
      document.fonts.add(face);
      const canvas=document.createElement("canvas");canvas.width=560;canvas.height=160;
      const ctx=canvas.getContext("2d"); if(!ctx)throw new Error("No canvas");
      ctx.fillStyle="white";ctx.fillRect(0,0,560,160);ctx.fillStyle="black";ctx.font="76px LensFixture";ctx.fillText("中国文化",55,110);
      return canvas.toDataURL("image/png").split(",")[1]!;
    });
    await page.locator('input[type="file"]').setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await page.getByRole("button",{name:"Nhận diện chữ",exact:true}).click();
    await expect(draft).toHaveValue(/中\s*国\s*文\s*化/,{timeout:30000});
    await draft.fill("中国文化。");
    await page.getByRole("button",{name:"Mở đoạn đã kiểm tra"}).click();
    await expect(page.getByRole("button",{name:"中国",exact:true}).first()).toBeVisible();
    const origin=new URL(page.url()).origin;
    expect(calls.filter(x=>/^https?:/.test(x.url)&&new URL(x.url).origin!==origin)).toEqual([]);
    expect(calls.filter(x=>!["GET","HEAD"].includes(x.method))).toEqual([]);
    expect(calls.some(x=>x.url.endsWith("/ocr/v1/chi_sim.traineddata"))).toBe(true);
  } finally {await context.close();}
});
