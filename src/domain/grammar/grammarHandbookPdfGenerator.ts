import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type {
  GrammarComparisonGroup,
  GrammarHandbookDetail,
  HskLevel
} from "@domain/schemas";
import type { WorkbookFontsInput } from "@domain/workbook/pdfWorkbookGenerator";

export type GrammarHandbookExportScope =
  | "hsk_level"
  | "functional_group"
  | "saved"
  | "needs_review"
  | "comparisons"
  | "personal_playbook";

export type GrammarHandbookExportVersion = "full" | "quick";

export interface GenerateGrammarHandbookPdfParams {
  scope: GrammarHandbookExportScope;
  version: GrammarHandbookExportVersion;
  titleVi: string;
  subtitleVi: string;
  hskLevel?: HskLevel;
  handbooks: GrammarHandbookDetail[];
  comparisons?: GrammarComparisonGroup[];
  fonts: WorkbookFontsInput;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_X = 42;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2;
const MIN_Y = 54;

const COLOR_INK = rgb(0.1, 0.12, 0.11);
const COLOR_MUTED = rgb(0.4, 0.44, 0.42);
const COLOR_JADE = rgb(0.11, 0.37, 0.33);
const COLOR_SEAL = rgb(0.71, 0.23, 0.18);
const COLOR_BORDER = rgb(0.8, 0.81, 0.78);
const COLOR_CARD_BG = rgb(0.97, 0.96, 0.94);

function isCjkOrFullwidth(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x3000 && code <= 0x303f) ||
    (code >= 0xff00 && code <= 0xffef)
  );
}

function splitMixedSegments(text: string): Array<{ text: string; isCjk: boolean }> {
  const segs: Array<{ text: string; isCjk: boolean }> = [];
  let cur = "";
  let curCjk = false;
  for (const ch of text) {
    const cjk = isCjkOrFullwidth(ch);
    if (!cur) {
      cur = ch;
      curCjk = cjk;
    } else if (cjk === curCjk) {
      cur += ch;
    } else {
      segs.push({ text: cur, isCjk: curCjk });
      cur = ch;
      curCjk = cjk;
    }
  }
  if (cur) segs.push({ text: cur, isCjk: curCjk });
  return segs;
}

function measureMixedWidth(
  text: string,
  size: number,
  latinFont: PDFFont,
  cjkFont: PDFFont
): number {
  let width = 0;
  for (const seg of splitMixedSegments(text)) {
    const font = seg.isCjk ? cjkFont : latinFont;
    try {
      width += font.widthOfTextAtSize(seg.text, size);
    } catch {
      width += seg.text.length * size * 0.55;
    }
  }
  return width;
}

function wrapMixedText(
  text: string,
  maxWidth: number,
  size: number,
  latinFont: PDFFont,
  cjkFont: PDFFont
): string[] {
  const paragraphs = (text || "").split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) continue;
    let current = "";
    const tokens = para.split(/(\s+)/);
    for (const tok of tokens) {
      if (!tok) continue;
      const cand = current + tok;
      if (measureMixedWidth(cand, size, latinFont, cjkFont) <= maxWidth) {
        current = cand;
      } else {
        if (current.trim()) lines.push(current.trimEnd());
        if (measureMixedWidth(tok, size, latinFont, cjkFont) <= maxWidth) {
          current = tok.trimStart();
        } else {
          let chunk = "";
          for (const ch of tok) {
            if (measureMixedWidth(chunk + ch, size, latinFont, cjkFont) > maxWidth) {
              if (chunk) lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current.trim()) lines.push(current.trimEnd());
  }
  return lines.length > 0 ? lines : [""];
}

function drawMixedLine(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  size: number,
  latinFont: PDFFont,
  cjkFont: PDFFont,
  color = COLOR_INK
): void {
  let cursorX = x;
  for (const seg of splitMixedSegments(text)) {
    const font = seg.isCjk ? cjkFont : latinFont;
    try {
      page.drawText(seg.text, { x: cursorX, y, size, font, color });
      cursorX += font.widthOfTextAtSize(seg.text, size);
    } catch {
      cursorX += seg.text.length * size * 0.5;
    }
  }
}

/**
 * Tạo tệp PDF Cẩm nang ngữ pháp khổ A4 có mục lục, hỗ trợ 2 chế độ Đầy đủ và Ôn nhanh,
 * trình bày rõ chữ Hán, Pinyin, nghĩa Việt và công thức (không watermark, thuần túy HanPath).
 */
export async function generateGrammarHandbookPdf(
  params: GenerateGrammarHandbookPdfParams
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  const latinRegular = await doc.embedFont(params.fonts.latinRegularBytes);
  const latinBold = await doc.embedFont(params.fonts.latinBoldBytes);
  const cjkFont = await doc.embedFont(params.fonts.cjkFontBytes);

  const pages: PDFPage[] = [];
  let page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
  pages.push(page);
  let y = A4_HEIGHT - 46;

  const newPage = (headerLabel?: string) => {
    page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
    pages.push(page);
    y = A4_HEIGHT - 44;
    drawMixedLine(
      page,
      headerLabel || `HANPATH | ${params.titleVi}`,
      MARGIN_X,
      y,
      8.5,
      latinBold,
      cjkFont,
      COLOR_MUTED
    );
    y -= 10;
    page.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: A4_WIDTH - MARGIN_X, y },
      thickness: 0.5,
      color: COLOR_BORDER
    });
    y -= 18;
  };

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < MIN_Y) {
      newPage();
    }
  };

  const drawWrapped = (
    text: string,
    x: number,
    maxW: number,
    size: number,
    lineHeight: number,
    latin: PDFFont,
    color = COLOR_INK
  ) => {
    const lines = wrapMixedText(text, maxW, size, latin, cjkFont);
    for (const ln of lines) {
      ensureSpace(lineHeight + 4);
      drawMixedLine(page, ln, x, y, size, latin, cjkFont, color);
      y -= lineHeight;
    }
  };

  // Cover & Table of Contents Header
  drawMixedLine(page, "HANPATH | CẨM NANG NGỮ PHÁP TIẾNG TRUNG", MARGIN_X, y, 13, latinBold, cjkFont, COLOR_JADE);
  y -= 20;
  drawWrapped(params.titleVi, MARGIN_X, CONTENT_WIDTH, 16, 20, latinBold, COLOR_INK);
  drawWrapped(params.subtitleVi, MARGIN_X, CONTENT_WIDTH, 9.5, 13, latinRegular, COLOR_MUTED);
  y -= 4;
  drawMixedLine(
    page,
    `Phiên bản: ${params.version === "full" ? "Bản đầy đủ (lý thuyết, nhiều cách dùng, ví dụ, lưu ý, phân biệt)" : "Bản ôn nhanh (ý nghĩa, công thức, ví dụ trọng tâm, ghi nhớ nhanh)"}`,
    MARGIN_X,
    y,
    9,
    latinBold,
    cjkFont,
    COLOR_JADE
  );
  y -= 12;
  page.drawLine({
    start: { x: MARGIN_X, y },
    end: { x: A4_WIDTH - MARGIN_X, y },
    thickness: 1,
    color: COLOR_JADE
  });
  y -= 18;

  // Table of Contents
  const handbooks = params.handbooks;
  const comparisons = params.comparisons ?? [];
  drawMixedLine(page, "MỤC LỤC NHANH", MARGIN_X, y, 11, latinBold, cjkFont, COLOR_JADE);
  y -= 15;

  const tocEntries: string[] = [];
  handbooks.forEach((hb, idx) => {
    tocEntries.push(`${idx + 1}. [HSK ${hb.hskLevel}] ${hb.hanziHeadword} - ${hb.titleVi}`);
  });
  comparisons.forEach((cmp, idx) => {
    tocEntries.push(`So sánh ${idx + 1}. [HSK ${cmp.hskLevel}] ${cmp.items.join(" / ")} - ${cmp.titleVi}`);
  });

  for (const tocLine of tocEntries.slice(0, 80)) {
    drawWrapped(tocLine, MARGIN_X + 4, CONTENT_WIDTH - 8, 8.8, 12, latinRegular, COLOR_INK);
  }
  if (tocEntries.length > 80) {
    drawWrapped(
      `... và ${tocEntries.length - 80} mục tiếp theo trong tài liệu.`,
      MARGIN_X + 4,
      CONTENT_WIDTH - 8,
      8.8,
      12,
      latinRegular,
      COLOR_MUTED
    );
  }

  // Body: Grammar Handbook Articles
  if (handbooks.length > 0) {
    newPage();
    handbooks.forEach((hb, idx) => {
      ensureSpace(88);
      page.drawRectangle({
        x: MARGIN_X,
        y: y - 22,
        width: CONTENT_WIDTH,
        height: 24,
        color: COLOR_CARD_BG,
        borderColor: COLOR_BORDER,
        borderWidth: 0.6
      });
      drawMixedLine(
        page,
        `${idx + 1}. ${hb.hanziHeadword} (${hb.pinyin || hb.pattern}) | HSK ${hb.hskLevel} | ${hb.functionalGroupLabelVi}`,
        MARGIN_X + 8,
        y - 14,
        10.5,
        latinBold,
        cjkFont,
        COLOR_JADE
      );
      y -= 32;

      drawWrapped(`Hiểu nhanh: ${hb.quickUnderstandingVi}`, MARGIN_X, CONTENT_WIDTH, 9.5, 13, latinRegular, COLOR_INK);
      y -= 2;

      const usagesToShow = params.version === "quick" ? hb.usages.slice(0, 2) : hb.usages;
      usagesToShow.forEach((u) => {
        ensureSpace(46);
        drawWrapped(
          `Cách dùng ${u.usageNumber}: ${u.titleVi} (HSK ${u.hskLevel})`,
          MARGIN_X + 4,
          CONTENT_WIDTH - 4,
          9.5,
          13,
          latinBold,
          COLOR_JADE
        );
        drawWrapped(
          `Công thức: ${u.formula.formulaText}`,
          MARGIN_X + 10,
          CONTENT_WIDTH - 10,
          9.2,
          12.5,
          latinBold,
          COLOR_INK
        );
        if (params.version === "full") {
          drawWrapped(`Ý nghĩa & tình huống: ${u.meaningVi} ${u.situationVi}`, MARGIN_X + 10, CONTENT_WIDTH - 10, 9, 12.5, latinRegular, COLOR_MUTED);
          if (u.conditionsVi) {
            drawWrapped(`Điều kiện sử dụng: ${u.conditionsVi}`, MARGIN_X + 10, CONTENT_WIDTH - 10, 8.8, 12, latinRegular, COLOR_MUTED);
          }
        }
        const exList = params.version === "quick" ? u.examples.slice(0, 2) : u.examples.slice(0, 5);
        exList.forEach((ex) => {
          ensureSpace(32);
          drawWrapped(`• ${ex.zh}`, MARGIN_X + 12, CONTENT_WIDTH - 12, 10, 13.5, latinRegular, COLOR_INK);
          drawWrapped(`  ${ex.pinyin}`, MARGIN_X + 14, CONTENT_WIDTH - 14, 8.5, 11.5, latinRegular, COLOR_JADE);
          drawWrapped(`  ${ex.vi}`, MARGIN_X + 14, CONTENT_WIDTH - 14, 8.8, 12, latinRegular, COLOR_MUTED);
        });
        y -= 3;
      });

      if (params.version === "full") {
        if (hb.notes.vietnameseTrapsVi.length > 0) {
          drawWrapped(
            `Lỗi người Việt hay mắc: ${hb.notes.vietnameseTrapsVi.join(" ")}`,
            MARGIN_X + 4,
            CONTENT_WIDTH - 4,
            8.8,
            12,
            latinRegular,
            COLOR_SEAL
          );
        }
        if (hb.notes.importantExceptionsVi.length > 0) {
          drawWrapped(
            `Lưu ý & ngoại lệ: ${hb.notes.importantExceptionsVi.join(" ")}`,
            MARGIN_X + 4,
            CONTENT_WIDTH - 4,
            8.8,
            12,
            latinRegular,
            COLOR_MUTED
          );
        }
      }

      if (hb.quickMemoryVi.length > 0) {
        drawWrapped(
          `Ghi nhớ nhanh: ${hb.quickMemoryVi.join(" | ")}`,
          MARGIN_X + 4,
          CONTENT_WIDTH - 4,
          8.8,
          12,
          latinBold,
          COLOR_JADE
        );
      }

      y -= 8;
    });
  }

  // Body: Comparison Groups
  if (comparisons.length > 0) {
    newPage(`HANPATH | PHÂN BIỆT CẤU TRÚC DỄ NHẦM`);
    comparisons.forEach((cmp, idx) => {
      ensureSpace(75);
      drawWrapped(
        `${idx + 1}. [HSK ${cmp.hskLevel}] ${cmp.items.join(" vs ")}: ${cmp.titleVi}`,
        MARGIN_X,
        CONTENT_WIDTH,
        10.5,
        14,
        latinBold,
        COLOR_JADE
      );
      drawWrapped(`Điểm giống: ${cmp.similarityVi}`, MARGIN_X + 6, CONTENT_WIDTH - 6, 9, 12.5, latinRegular, COLOR_INK);
      drawWrapped(`Điểm khác: ${cmp.differencesVi}`, MARGIN_X + 6, CONTENT_WIDTH - 6, 9, 12.5, latinRegular, COLOR_INK);
      if (params.version === "full") {
        drawWrapped(`Có thể thay thế: ${cmp.interchangeableCasesVi}`, MARGIN_X + 6, CONTENT_WIDTH - 6, 8.8, 12, latinRegular, COLOR_MUTED);
        drawWrapped(`Không thể thay thế: ${cmp.nonInterchangeableCasesVi}`, MARGIN_X + 6, CONTENT_WIDTH - 6, 8.8, 12, latinRegular, COLOR_SEAL);
      }
      cmp.contrastPairs.slice(0, params.version === "quick" ? 1 : 2).forEach((cp) => {
        drawWrapped(`Ngữ cảnh (${cp.contextVi}):`, MARGIN_X + 6, CONTENT_WIDTH - 6, 8.8, 12, latinBold, COLOR_INK);
        cp.sentences.forEach((s) => {
          drawWrapped(`  • ${s.zh} (${s.pinyin}) - ${s.vi}`, MARGIN_X + 10, CONTENT_WIDTH - 10, 8.8, 12, latinRegular, COLOR_INK);
        });
      });
      y -= 8;
    });
  }

  // Page numbers & clean HanPath footer on every page
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: MARGIN_X, y: 36 },
      end: { x: A4_WIDTH - MARGIN_X, y: 36 },
      thickness: 0.5,
      color: COLOR_BORDER
    });
    drawMixedLine(
      p,
      `HanPath | Cẩm nang ngữ pháp HSK 1-6 (HSK 3.0) | Trang ${idx + 1}/${totalPages}`,
      MARGIN_X,
      23,
      8,
      latinRegular,
      cjkFont,
      COLOR_MUTED
    );
  });

  return doc.save();
}
