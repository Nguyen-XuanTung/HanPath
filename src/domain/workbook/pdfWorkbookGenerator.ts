import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { ConfusableGroup, ErrorEntry, HanziEntry, HskLevel, ReadingPassage, TranslationItem, VocabEntry } from "@domain/schemas";

export const WORKSHEET_TYPES = [
  { id: "hanzi_writing", labelVi: "1. Tập viết chữ Hán trên ô chữ điền (田字格)" },
  { id: "vocab_matching", labelVi: "2. Nối từ tiếng Trung với nghĩa tiếng Việt" },
  { id: "pinyin_tone", labelVi: "3. Điền Pinyin và thanh điệu" },
  { id: "fill_in_blank", labelVi: "4. Điền từ vào chỗ trống" },
  { id: "word_order", labelVi: "5. Sắp xếp trật tự câu" },
  { id: "error_correction", labelVi: "6. Tìm và sửa lỗi trong câu" },
  { id: "vi_to_zh_translation", labelVi: "7. Dịch câu Việt sang Trung" },
  { id: "reading_comprehension", labelVi: "8. Đọc hiểu ngắn" },
  { id: "guided_writing", labelVi: "9. Viết đoạn theo từ gợi ý" },
  { id: "confusable_words", labelVi: "10. Phân biệt từ dễ nhầm" },
  { id: "mixed_level_review", labelVi: "11. Ôn tập tổng hợp đa kỹ năng" },
  { id: "personal_error_notebook", labelVi: "12. Phiếu luyện từ Sổ tay lỗi sai cá nhân" }
] as const;

export type WorksheetType = (typeof WORKSHEET_TYPES)[number]["id"];

export interface WorkbookItem {
  number: number;
  promptLine: string;
  zhSubLine?: string;
  mode: "tianzige" | "lines" | "mcq";
  hanziChar?: string;
  tianzigeMeta?: string;
  answerText: string;
  explanationVi: string;
}

export interface WorkbookFontsInput {
  cjkFontBytes: Uint8Array;
  latinRegularBytes: Uint8Array;
  latinBoldBytes: Uint8Array;
}

export interface GenerateWorkbookParams {
  worksheetType: WorksheetType;
  hskLevel: HskLevel;
  itemCount: number;
  fonts: WorkbookFontsInput;
  vocabList?: VocabEntry[];
  hanziList?: HanziEntry[];
  confusables?: ConfusableGroup[];
  translations?: TranslationItem[];
  readings?: ReadingPassage[];
  errors?: ErrorEntry[];
  learnerTag?: string;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_X = 42;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2;

const COLOR_INK = rgb(0.09, 0.11, 0.1);
const COLOR_MUTED = rgb(0.42, 0.45, 0.43);
const COLOR_JADE = rgb(0.11, 0.37, 0.33);
const COLOR_BORDER = rgb(0.75, 0.77, 0.74);
const COLOR_GUIDE = rgb(0.86, 0.87, 0.85);
const COLOR_TRACE = rgb(0.76, 0.78, 0.76);

function isCjkOrFullwidth(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x3000 && code <= 0x303f) ||
    (code >= 0xff00 && code <= 0xffef)
  );
}

interface TextSegment {
  text: string;
  isCjk: boolean;
}

function splitMixedSegments(text: string): TextSegment[] {
  const segs: TextSegment[] = [];
  let cur = "";
  let curCjk = false;
  for (const ch of text) {
    const cjk = isCjkOrFullwidth(ch);
    if (cur.length === 0) {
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
    const f = seg.isCjk ? cjkFont : latinFont;
    try {
      width += f.widthOfTextAtSize(seg.text, size);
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
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    let current = "";
    const tokens = para.split(/(\s+)/);
    for (const tok of tokens) {
      if (!tok) continue;
      const candidate = current + tok;
      if (measureMixedWidth(candidate, size, latinFont, cjkFont) <= maxWidth) {
        current = candidate;
      } else {
        if (current.trim()) lines.push(current.trimEnd());
        if (measureMixedWidth(tok, size, latinFont, cjkFont) <= maxWidth) {
          current = tok.trimStart();
        } else {
          // Bẻ ký tự dài (ví dụ chuỗi chữ Hán liền không khoảng trắng)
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
      // Ký tự ngoài font subset: bỏ qua an toàn không sập PDF
      cursorX += seg.text.length * size * 0.5;
    }
  }
}

function drawTianzigeBox(
  page: PDFPage,
  x: number,
  yBottom: number,
  size: number,
  traceChar: string | undefined,
  cjkFont: PDFFont
): void {
  page.drawRectangle({
    x,
    y: yBottom,
    width: size,
    height: size,
    borderWidth: 0.9,
    borderColor: COLOR_BORDER
  });

  // Đường gióng ngang và dọc ở tâm ô chữ điền
  page.drawLine({
    start: { x: x + size / 2, y: yBottom },
    end: { x: x + size / 2, y: yBottom + size },
    thickness: 0.45,
    color: COLOR_GUIDE,
    dashArray: [2, 2]
  });
  page.drawLine({
    start: { x, y: yBottom + size / 2 },
    end: { x: x + size, y: yBottom + size / 2 },
    thickness: 0.45,
    color: COLOR_GUIDE,
    dashArray: [2, 2]
  });

  if (traceChar) {
    const fontSize = size * 0.68;
    try {
      const charW = cjkFont.widthOfTextAtSize(traceChar, fontSize);
      page.drawText(traceChar, {
        x: x + (size - charW) / 2,
        y: yBottom + size * 0.24,
        size: fontSize,
        font: cjkFont,
        color: COLOR_TRACE
      });
    } catch {
      // Ký tự không có trong font CJK
    }
  }
}

export function buildWorkbookItems(params: GenerateWorkbookParams): WorkbookItem[] {
  const count = Math.max(1, Math.min(30, params.itemCount));
  const lv = params.hskLevel;
  const vocab = (params.vocabList ?? []).filter((v) => v.hskLevel === lv);
  const fallbackVocab = params.vocabList ?? [];
  const activeVocab = vocab.length > 0 ? vocab : fallbackVocab;

  const hanzi = (params.hanziList ?? []).filter(
    (h) => (h.writingLevel ?? h.recognitionLevel) <= lv
  );
  const activeHanzi = hanzi.length > 0 ? hanzi : (params.hanziList ?? []);

  const items: WorkbookItem[] = [];

  if (params.worksheetType === "hanzi_writing") {
    for (let i = 0; i < count; i++) {
      const hz = activeHanzi[i % Math.max(1, activeHanzi.length)];
      if (hz) {
        items.push({
          number: i + 1,
          promptLine: `${i + 1}. Chữ "${hz.char}" (${hz.pinyin.join(", ")}): ${hz.viMeaning}`,
          tianzigeMeta: `Bộ ${hz.radical} | ${hz.strokeCount} nét | ${hz.decomposition || "cơ bản"}`,
          mode: "tianzige",
          hanziChar: hz.char,
          answerText: `${hz.char} (${hz.pinyin[0] ?? ""}): ${hz.viMeaning}`,
          explanationVi: hz.attestedAnalysis || `Viết theo quy tắc trên trước dưới sau, trái trước phải sau.`
        });
      } else {
        items.push({
          number: i + 1,
          promptLine: `${i + 1}. Chữ "人" (rén): người`,
          tianzigeMeta: "Bộ 人 | 2 nét",
          mode: "tianzige",
          hanziChar: "人",
          answerText: "人 (rén): người",
          explanationVi: "Nét phẩy trước, nét mác sau."
        });
      }
    }
    return items;
  }

  if (params.worksheetType === "personal_error_notebook") {
    const errs = params.errors ?? [];
    if (errs.length > 0) {
      for (let i = 0; i < Math.min(count, errs.length); i++) {
        const e = errs[i]!;
        items.push({
          number: i + 1,
          promptLine: `${i + 1}. Sửa lại câu lỗi (${e.relatedKnowledgeLabel || e.category}):`,
          zhSubLine: `Câu cần sửa: ${e.originalInput}`,
          mode: "lines",
          answerText: e.correctedAnswer,
          explanationVi: e.explanationVi
        });
      }
      return items;
    }
  }

  if (params.worksheetType === "confusable_words") {
    const confs = (params.confusables ?? []).filter((c) => c.hskLevel <= lv);
    const pool = confs.length > 0 ? confs : (params.confusables ?? []);
    for (let i = 0; i < count && i < pool.length; i++) {
      const c = pool[i]!;
      const drill = c.drills[0];
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Chọn từ đúng giữa (${c.items.join(" / ")}):`,
        zhSubLine: drill ? drill.sentenceWithBlank : c.correctSentences[0]?.zh ?? c.items.join(" vs "),
        mode: "lines",
        answerText: drill ? drill.answer : c.items[0] ?? "",
        explanationVi: drill ? drill.explanationVi : c.differencesVi
      });
    }
    if (items.length > 0) return items;
  }

  if (params.worksheetType === "vi_to_zh_translation") {
    const trans = (params.translations ?? []).filter((t) => t.hskLevel <= lv);
    const pool = trans.length > 0 ? trans : (params.translations ?? []);
    for (let i = 0; i < count && i < pool.length; i++) {
      const t = pool[i]!;
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Dịch sang tiếng Trung: "${t.vi}"`,
        mode: "lines",
        answerText: `${t.zh} (${t.pinyin})`,
        explanationVi: t.explanationVi
      });
    }
    if (items.length > 0) return items;
  }

  if (params.worksheetType === "reading_comprehension") {
    const reads = (params.readings ?? []).filter((r) => r.hskLevel <= lv);
    const pool = reads.length > 0 ? reads : (params.readings ?? []);
    for (let i = 0; i < count && i < pool.length; i++) {
      const r = pool[i]!;
      const q = r.questions[0];
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Đọc đoạn "${r.titleVi}" và trả lời: ${q?.promptVi ?? "Tóm tắt ý chính."}`,
        zhSubLine: r.sentences.slice(0, 3).map((s) => s.zh).join(""),
        mode: "lines",
        answerText: q ? (q.options[q.correctIndex] ?? "") : r.titleZh,
        explanationVi: q?.explanationVi ?? "Xem lại câu trọng tâm trong bài đọc."
      });
    }
    if (items.length > 0) return items;
  }

  // Các dạng từ vựng, pinyin, điền từ, trật tự từ, sửa lỗi, ôn tổng hợp
  for (let i = 0; i < count; i++) {
    const v = activeVocab[i % Math.max(1, activeVocab.length)];
    const word = v?.simplified ?? "学习";
    const py = v?.pinyinDisplay ?? "xuéxí";
    const vi = v?.viMeaning ?? "học tập";
    const ex = v?.basicExample?.zh ?? `我每天都在用功${word}。`;

    if (params.worksheetType === "pinyin_tone") {
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Viết Pinyin có dấu thanh và nghĩa tiếng Việt cho từ:`,
        zhSubLine: word,
        mode: "lines",
        answerText: `${py} : ${vi}`,
        explanationVi: v?.hanVietWarning || `Chú ý thanh điệu khi ghép với âm tiết kế tiếp.`
      });
    } else if (params.worksheetType === "vocab_matching") {
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Viết chữ Hán và ví dụ ngắn cho nghĩa: "${vi}"`,
        mode: "lines",
        answerText: `${word} (${py})`,
        explanationVi: `Ví dụ: ${ex}`
      });
    } else if (params.worksheetType === "fill_in_blank") {
      const blanked = ex.includes(word) ? ex.replace(word, "_______") : `请用“___”造一个句子（gợi ý nghĩa: ${vi}）。`;
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Điền từ phù hợp vào chỗ trống (nghĩa: ${vi}):`,
        zhSubLine: blanked,
        mode: "lines",
        answerText: `${word} (${py})`,
        explanationVi: `Câu hoàn chỉnh: ${ex}`
      });
    } else if (params.worksheetType === "word_order") {
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Đặt câu hoàn chỉnh có chứa từ "${word}" (${vi}):`,
        zhSubLine: `Gợi ý thành phần: 我 / 今天 / ${word}`,
        mode: "lines",
        answerText: ex,
        explanationVi: `Giữ khung Chủ ngữ + Thời gian/Địa điểm + Động từ + Tân ngữ.`
      });
    } else if (params.worksheetType === "error_correction") {
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Kiểm tra và viết lại câu đúng dấu câu, lượng từ hoặc trợ từ:`,
        zhSubLine: `他昨天买二本${word}的书.`,
        mode: "lines",
        answerText: `他昨天买了两本关于${word}的书。`,
        explanationVi: "Dùng 两 trước lượng từ 本 và kết thúc câu bằng dấu 。."
      });
    } else if (params.worksheetType === "guided_writing") {
      const v2 = activeVocab[(i + 5) % Math.max(1, activeVocab.length)]?.simplified ?? "明天";
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Viết 2 đến 3 câu liên kết các từ: ${word} và ${v2}`,
        mode: "lines",
        answerText: `Gợi ý: 我今天学习了${word}，希望${v2}能用得更自然。`,
        explanationVi: `Đảm bảo đủ chủ ngữ, trạng ngữ và dùng đúng nghĩa của ${word} (${vi}).`
      });
    } else {
      items.push({
        number: i + 1,
        promptLine: `${i + 1}. Ôn tập từ "${word}" (${py}): viết nghĩa tiếng Việt và 1 cụm từ đi kèm:`,
        mode: "lines",
        answerText: `${word} (${py}) = ${vi}`,
        explanationVi: `Cụm quen dùng: ${v?.collocations.join(", ") || ex}`
      });
    }
  }

  return items;
}

export async function generateDuplexWorkbookPdf(
  params: GenerateWorkbookParams
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  const latinRegular = await doc.embedFont(params.fonts.latinRegularBytes);
  const latinBold = await doc.embedFont(params.fonts.latinBoldBytes);
  const cjkFont = await doc.embedFont(params.fonts.cjkFontBytes);

  const items = buildWorkbookItems(params);
  const typeMeta =
    WORKSHEET_TYPES.find((t) => t.id === params.worksheetType)?.labelVi ??
    "Phiếu luyện tập tiếng Trung";

  const itemsPerPage =
    params.worksheetType === "hanzi_writing"
      ? 5
      : params.worksheetType === "reading_comprehension" ||
          params.worksheetType === "guided_writing"
        ? 4
        : 6;

  // Chia trang theo từng tờ 2 mặt (mặt trước lẻ = đề bài, mặt sau chẵn = đáp án)
  const sheets: WorkbookItem[][] = [];
  for (let i = 0; i < items.length; i += itemsPerPage) {
    sheets.push(items.slice(i, i + itemsPerPage));
  }
  if (sheets.length === 0) sheets.push([]);

  for (let sheetIdx = 0; sheetIdx < sheets.length; sheetIdx++) {
    const sheetItems = sheets[sheetIdx]!;
    const frontPageNum = sheetIdx * 2 + 1;
    const backPageNum = sheetIdx * 2 + 2;

    // 1. MẶT TRƯỚC (TRANG LẺ): CHỈ CÓ BÀI TẬP VÀ Ô CHỮ ĐIỀN, KHÔNG CÓ ĐÁP ÁN
    const front = doc.addPage([A4_WIDTH, A4_HEIGHT]);
    let y = A4_HEIGHT - 44;

    drawMixedLine(front, `HANPATH | ${typeMeta}`, MARGIN_X, y, 13, latinBold, cjkFont, COLOR_JADE);
    y -= 18;
    drawMixedLine(
      front,
      `Cấp độ HSK ${params.hskLevel} (chuẩn 3.0) | Phiếu học sinh (Mặt trước - Trang ${frontPageNum})`,
      MARGIN_X,
      y,
      9.5,
      latinRegular,
      cjkFont,
      COLOR_MUTED
    );
    y -= 14;
    drawMixedLine(
      front,
      `Họ tên / Ngày làm: ${params.learnerTag || "______________________"}   Điểm tự chấm: _____ / ${sheetItems.length}`,
      MARGIN_X,
      y,
      9,
      latinRegular,
      cjkFont,
      COLOR_MUTED
    );
    y -= 10;
    front.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: A4_WIDTH - MARGIN_X, y },
      thickness: 0.8,
      color: COLOR_BORDER
    });
    y -= 20;

    for (const item of sheetItems) {
      const promptLines = wrapMixedText(item.promptLine, CONTENT_WIDTH, 10.5, latinBold, cjkFont);
      for (const line of promptLines) {
        drawMixedLine(front, line, MARGIN_X, y, 10.5, latinBold, cjkFont, COLOR_INK);
        y -= 14;
      }

      if (item.mode === "tianzige") {
        if (item.tianzigeMeta) {
          drawMixedLine(front, item.tianzigeMeta, MARGIN_X, y, 8.5, latinRegular, cjkFont, COLOR_MUTED);
          y -= 12;
        }
        const boxSize = 44;
        const boxGap = 6;
        const boxCount = 10;
        const rowBottom = y - boxSize + 4;
        for (let b = 0; b < boxCount; b++) {
          drawTianzigeBox(
            front,
            MARGIN_X + b * (boxSize + boxGap),
            rowBottom,
            boxSize,
            b === 0 ? item.hanziChar : undefined,
            cjkFont
          );
        }
        y = rowBottom - 20;
      } else {
        if (item.zhSubLine) {
          const subLines = wrapMixedText(item.zhSubLine, CONTENT_WIDTH - 10, 12, latinRegular, cjkFont);
          for (const sl of subLines) {
            drawMixedLine(front, sl, MARGIN_X + 8, y, 12, latinRegular, cjkFont, COLOR_INK);
            y -= 16;
          }
        }
        // Vẽ 2 dòng kẻ viết bài cho học viên
        const lineCount = params.worksheetType === "guided_writing" ? 3 : 2;
        for (let ln = 0; ln < lineCount; ln++) {
          y -= 16;
          front.drawLine({
            start: { x: MARGIN_X + 8, y },
            end: { x: A4_WIDTH - MARGIN_X, y },
            thickness: 0.6,
            color: COLOR_BORDER
          });
        }
        y -= 16;
      }
    }

    drawMixedLine(
      front,
      "In 2 mặt lật cạnh dài để đối chiếu đáp án ở mặt sau.",
      MARGIN_X,
      26,
      8.5,
      latinRegular,
      cjkFont,
      COLOR_MUTED
    );

    // 2. MẶT SAU (TRANG CHẴN): ĐÁP ÁN VÀ GIẢI THÍCH NGẮN GỌN
    const back = doc.addPage([A4_WIDTH, A4_HEIGHT]);
    let by = A4_HEIGHT - 44;

    drawMixedLine(
      back,
      `ĐÁP ÁN VÀ GIẢI THÍCH (Mặt sau cho trang ${frontPageNum})`,
      MARGIN_X,
      by,
      13,
      latinBold,
      cjkFont,
      COLOR_JADE
    );
    by -= 18;
    drawMixedLine(
      back,
      `${typeMeta} | HSK ${params.hskLevel} | Trang ${backPageNum}`,
      MARGIN_X,
      by,
      9.5,
      latinRegular,
      cjkFont,
      COLOR_MUTED
    );
    by -= 12;
    back.drawLine({
      start: { x: MARGIN_X, y: by },
      end: { x: A4_WIDTH - MARGIN_X, y: by },
      thickness: 0.8,
      color: COLOR_BORDER
    });
    by -= 22;

    for (const item of sheetItems) {
      const ansLines = wrapMixedText(
        `Câu ${item.number}: ${item.answerText}`,
        CONTENT_WIDTH,
        10.5,
        latinBold,
        cjkFont
      );
      for (const al of ansLines) {
        drawMixedLine(back, al, MARGIN_X, by, 10.5, latinBold, cjkFont, COLOR_JADE);
        by -= 14;
      }
      const expLines = wrapMixedText(
        `Giải thích: ${item.explanationVi}`,
        CONTENT_WIDTH - 10,
        9.5,
        latinRegular,
        cjkFont
      );
      for (const el of expLines) {
        drawMixedLine(back, el, MARGIN_X + 8, by, 9.5, latinRegular, cjkFont, COLOR_INK);
        by -= 13;
      }
      by -= 10;
    }

    drawMixedLine(
      back,
      "HanPath | Dữ liệu học tập theo chuẩn HSK 3.0 (11/2025)",
      MARGIN_X,
      26,
      8.5,
      latinRegular,
      cjkFont,
      COLOR_MUTED
    );
  }

  return doc.save();
}
