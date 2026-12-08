// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { normalizeCurriculumV3Lesson } from "@infra/data/curriculumV3";
import { buildV3PrintBlocks } from "../../src/domain/workbook/v3PrintBlocks";
import { generateLessonHandbookPdf } from "../../src/domain/workbook/pdfWorkbookGenerator";

const lesson = normalizeCurriculumV3Lesson(JSON.parse(readFileSync("public/data/curriculum/v3/hsk1.json","utf8")).lessons[0]);
describe("V3 printed workbook", () => {
  it("separates authentic prompts from their answer key", () => {
    const blocks = buildV3PrintBlocks("lesson_workbook_front_back",[lesson],[],[],[]);
    const split = blocks.findIndex(b => b.kind === "page");
    expect(split).toBeGreaterThan(0);
    const exercises = lesson.sections.find(s=>s.kind==="practice")!.exercises;
    expect(exercises.length).toBeGreaterThan(0);
    for(const e of exercises){
      expect(blocks.slice(0,split).some(b=>b.text.includes(e.prompt))).toBe(true);
      expect(blocks.slice(split+1).some(b=>b.text.includes(e.answer))).toBe(true);
    }
  });
  it("does not invent vocabulary for incomplete grade data",()=>{
    expect(()=>buildV3PrintBlocks("lesson_quick",[lesson],[],[],[])).toThrow();
  });
  it("produces a real multi-page A4 PDF from the first authored lesson",async()=>{
    const font=(name:string)=>new Uint8Array(readFileSync("public/fonts/"+name+".ttf"));
    const bytes=await generateLessonHandbookPdf({mode:"lesson_workbook_front_back",hskLevel:1,curriculumV3Lessons:[lesson],fonts:{
      cjkFontBytes:font("LXGWWenKai-HSK"),latinRegularBytes:font("NotoSans-Static-Regular"),latinBoldBytes:font("NotoSans-Static-Bold")
    }});
    const doc=await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
    for(const page of doc.getPages()){
      expect(Math.round(page.getWidth())).toBe(595);
      expect(Math.round(page.getHeight())).toBe(842);
    }
  },60000);
});
