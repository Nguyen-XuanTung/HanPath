import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import {
  WORKSHEET_TYPES,
  buildWorkbookItems,
  generateDuplexWorkbookPdf
} from "@domain/workbook/pdfWorkbookGenerator";
import type { ErrorEntry, HanziEntry, VocabEntry } from "@domain/schemas";

const FONTS_DIR = path.join(process.cwd(), "public", "fonts");
const cjkFontBytes = new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, "LXGWWenKai-HSK.ttf")));
const latinRegularBytes = new Uint8Array(
  fs.readFileSync(path.join(FONTS_DIR, "NotoSans-Static-Regular.ttf"))
);
const latinBoldBytes = new Uint8Array(
  fs.readFileSync(path.join(FONTS_DIR, "NotoSans-Static-Bold.ttf"))
);

const vocabList = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "public", "data", "vocab", "hsk-all.json"), "utf8")
) as VocabEntry[];
const hanziList = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "public", "data", "hanzi", "hsk-all.json"), "utf8")
) as HanziEntry[];

const SAMPLE_ERRORS: ErrorEntry[] = [
  {
    id: "err-pdf-1",
    module: "writing",
    category: "measure_word",
    hskLevel: 2,
    originalInput: "我买二书。",
    correctedAnswer: "我买两本书。",
    explanationVi: "Trước lượng từ dùng 两 và danh từ 书 đi với lượng từ 本.",
    relatedKnowledgeId: "gr-2",
    relatedKnowledgeLabel: "Lượng từ và số đếm",
    occurrences: 2,
    detectedAt: "2026-12-04T00:00:00.000Z",
    nextReviewAt: "2026-12-05T00:00:00.000Z",
    status: "open"
  }
];

describe("Printable Duplex A4 PDF Workbook (M20)", () => {
  it("supports all 12 worksheet types", () => {
    expect(WORKSHEET_TYPES.length).toBe(12);
    const items = buildWorkbookItems({
      worksheetType: "hanzi_writing",
      hskLevel: 2,
      itemCount: 8,
      fonts: { cjkFontBytes, latinRegularBytes, latinBoldBytes },
      vocabList,
      hanziList
    });
    expect(items.length).toBe(8);
    expect(items[0]?.mode).toBe("tianzige");
  });

  it("generates valid duplex A4 PDF with even page count for Hanzi Tianzige and Error Notebook", async () => {
    const hanziPdfBytes = await generateDuplexWorkbookPdf({
      worksheetType: "hanzi_writing",
      hskLevel: 2,
      itemCount: 7, // 7 chữ -> 2 tờ (4 trang chẵn)
      fonts: { cjkFontBytes, latinRegularBytes, latinBoldBytes },
      vocabList,
      hanziList,
      learnerTag: "Học viên HanPath"
    });

    const header = Buffer.from(hanziPdfBytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");

    const loaded = await PDFDocument.load(hanziPdfBytes);
    expect(loaded.getPageCount()).toBe(4);
    expect(loaded.getPageCount() % 2).toBe(0);
    const p0 = loaded.getPage(0);
    expect(p0.getWidth()).toBeCloseTo(595.28, 1);
    expect(p0.getHeight()).toBeCloseTo(841.89, 1);

    const errPdfBytes = await generateDuplexWorkbookPdf({
      worksheetType: "personal_error_notebook",
      hskLevel: 2,
      itemCount: 5,
      fonts: { cjkFontBytes, latinRegularBytes, latinBoldBytes },
      errors: SAMPLE_ERRORS,
      vocabList,
      hanziList
    });
    const loadedErr = await PDFDocument.load(errPdfBytes);
    expect(loadedErr.getPageCount()).toBe(2);
    expect(loadedErr.getPageCount() % 2).toBe(0);
  }, 20000);
});
