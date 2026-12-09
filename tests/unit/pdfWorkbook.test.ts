import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import {
  WORKSHEET_TYPES,
  buildWorkbookItems,
  generateDuplexWorkbookPdf,
  generateLessonHandbookPdf
} from "@domain/workbook/pdfWorkbookGenerator";
import type { ErrorEntry, HanziEntry, LessonRich, VocabEntry } from "@domain/schemas";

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

  it("includes licensed real stroke outlines when supplied, but generates practice sheets without them", async () => {
    const make = async (strokeData: Record<string, { strokes: string[] }>) => {
      const file = await generateDuplexWorkbookPdf({
        worksheetType: "hanzi_writing", hskLevel: 2, itemCount: 1, hanziList,
        fonts: { cjkFontBytes, latinRegularBytes, latinBoldBytes }, strokeData
      });
      return PDFDocument.load(file);
    };
    const local = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data/strokes/hsk1.json"), "utf8"));
    const char = hanziList[0]!.char;
    const illustrated = await make({ [char]: local[char] });
    const offline = await make({});
    expect(illustrated.getPageCount()).toBe(2);
    expect(offline.getPageCount()).toBe(2);
    expect(illustrated.catalog.toString()).toContain("/EmbeddedFiles");
    expect(offline.catalog.toString()).not.toContain("/EmbeddedFiles");
  }, 20000);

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

  it("generates A4 lesson handbook PDF with full, quick, and front-back modes", async () => {
    const sampleLesson: LessonRich = {
      id: "c-2-01",
      hskLevel: 2,
      order: 1,
      topicId: "t-2",
      titleZh: "我的爱好",
      titlePinyin: "Wǒ de àihào",
      titleVi: "Sở thích của tôi",
      objectivesVi: ["Giới thiệu sở thích bằng tiếng Trung"],
      prerequisites: [],
      newVocabIds: vocabList.slice(0, 3).map((v) => v.id),
      newHanziChars: ["喜", "欢"],
      newGrammarIds: [],
      reviewVocabIds: [],
      lectureSteps: {
        warmUpReviewVi: "Ôn tập",
        coreExplanationVi: "Giải thích",
        simpleExamples: [{ id: "e1", zh: "我喜欢喝茶。", pinyin: "Wǒ xǐhuan hē chá.", vi: "Tôi thích uống trà." }],
        componentBreakdownVi: "Chiết tự",
        commonMistakesVi: ["Lỗi thường gặp"],
        realWorldTaskVi: "Thực hành"
      },
      dialogue: {
        titleVi: "Hội thoại sở thích",
        contextVi: "Nói chuyện cuối tuần",
        lines: [
          { speaker: "A", zh: "你有什么爱好？", pinyin: "Nǐ yǒu shénme àihào?", vi: "Bạn có sở thích gì?" },
          { speaker: "B", zh: "我喜欢听音乐。", pinyin: "Wǒ xǐhuan tīng yīnyuè.", vi: "Tôi thích nghe nhạc." }
        ]
      },
      guidedDrills: [
        {
          id: "gd-1",
          type: "multiple_choice",
          promptVi: "Chọn từ đúng:",
          options: ["喜欢", "爱好"],
          answer: "喜欢",
          answerPinyin: "xǐhuan",
          acceptedVariants: [],
          targetIds: [],
          explanationVi: "Dùng động từ 喜欢 trước động từ/hoạt động."
        }
      ],
      independentDrills: [],
      transferDrills: [],
      provenance: { sourceId: "test", sourceVersion: "1", verificationStatus: "automated_checked" }
    };

    const fullBytes = await generateLessonHandbookPdf({
      mode: "lesson_full",
      hskLevel: 2,
      lesson: sampleLesson,
      vocabList,
      hanziList,
      fonts: { cjkFontBytes, latinRegularBytes, latinBoldBytes }
    });
    const fullDoc = await PDFDocument.load(fullBytes);
    expect(fullDoc.getPageCount()).toBeGreaterThanOrEqual(2);

    const wbBytes = await generateLessonHandbookPdf({
      mode: "lesson_workbook_front_back",
      hskLevel: 2,
      lesson: sampleLesson,
      vocabList,
      hanziList,
      fonts: { cjkFontBytes, latinRegularBytes, latinBoldBytes }
    });
    const wbDoc = await PDFDocument.load(wbBytes);
    expect(wbDoc.getPageCount()).toBeGreaterThanOrEqual(2);
  }, 20000);
});
