/// <reference types="vite/client" />
import { buildV3PrintBlocks } from "./v3PrintBlocks";
import type { CurriculumV3Lesson } from "@infra/data/curriculumV3";
import { PDFDocument, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import strokeLicense from "../../../public/licenses/ARPHICPL.TXT?raw";
import type { ConfusableGroup, ErrorEntry, GrammarPoint, HanziEntry, HskLevel, LessonRich, ReadingPassage, TranslationItem, VocabEntry } from "@domain/schemas";
import type { PersonalVocabRecord } from "@db/hanpathDb";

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
  /** Optional local outlines, e.g. for exporting without a browser. */
  strokeData?: Record<string, { strokes: string[] }>;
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
    (code >= 0x2e80 && code <= 0x2fff) ||
    (code >= 0x3000 && code <= 0x303f) ||
    (code >= 0xff00 && code <= 0xffef)
  );
}

interface TextSegment {
  text: string;
  isCjk: boolean;
}

// Keep Vietnamese accents precomposed. PDF text operators cannot place the
// detached marks that OpenType ccmp emits for some Noto Sans glyphs.
function splitMixedSegments(text: string): TextSegment[] {
  const segs: TextSegment[] = [];
  let cur = "";
  let curCjk = false;
  for (const ch of text.normalize("NFC")) {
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
  cjkFont: PDFFont,
  model = false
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
        color: model ? COLOR_INK : COLOR_TRACE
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

type StrokeMap = Record<string, { strokes: string[] }>;

async function localWorkbookStrokes(params: GenerateWorkbookParams, items: WorkbookItem[]): Promise<StrokeMap> {
  if (params.strokeData) return params.strokeData;
  if (typeof window === "undefined" || params.worksheetType !== "hanzi_writing") return {};
  const needed = new Set(items.map(item => item.hanziChar));
  const levels = new Set(params.hanziList?.filter(entry => needed.has(entry.char)).map(entry => entry.recognitionLevel));
  const result: StrokeMap = {};
  await Promise.all([...levels].map(async level => {
    try {
      const response = await fetch(`/data/strokes/hsk${level}.json`);
      if (!response.ok) return;
      const pack = await response.json() as StrokeMap;
      for (const char of needed) if (char && pack[char]) result[char] = pack[char];
    } catch { /* Offline without a downloaded pack: keep the model and ghost letters. */ }
  }));
  return result;
}

function drawOpeningStrokes(page: PDFPage, paths: string[], stage: number, x: number, bottom: number, box: number) {
  // Source uses Hanzi Writer's 1024-unit canvas, with a descending origin at 900.
  // pdf-lib flips SVG y internally; invert it once more to keep Chinese glyphs upright.
  const scale = box * 0.87 / 1024;
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(scale, 0, 0, -scale,
    x + box * 0.065, bottom + box * 0.065 + 124 * scale));
  for (let i = 0; i <= stage; i++) {
    page.drawSvgPath(paths[i]!, { color: i === stage ? COLOR_INK : COLOR_TRACE });
  }
  page.pushOperators(popGraphicsState());
}

export async function generateDuplexWorkbookPdf(
  params: GenerateWorkbookParams
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  const latinRegular = await doc.embedFont(params.fonts.latinRegularBytes, { features: { ccmp: false } });
  const latinBold = await doc.embedFont(params.fonts.latinBoldBytes, { features: { ccmp: false } });
  const cjkFont = await doc.embedFont(params.fonts.cjkFontBytes);

  const items = buildWorkbookItems(params);
  const strokes = await localWorkbookStrokes(params, items);
  const charCounts = new Map(params.hanziList?.map(entry => [entry.char, entry.strokeCount]));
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

  const hasOutlines = Object.keys(strokes).length > 0;
  if (hasOutlines) {
    await doc.attach(Uint8Array.from(new TextEncoder().encode(strokeLicense)), "ARPHICPL.TXT", {
      mimeType: "text/plain", description: "Arphic Public License for the stroke outlines"
    });
  }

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
        const char = item.hanziChar;
        const paths = char ? strokes[char]?.strokes : undefined;
        const verified = paths?.length && paths.length === charCounts.get(char!) &&
          paths.every(p => typeof p === "string" && /^M[\s\d-]/.test(p)) ? paths : [];
        const stages = Math.min(3, verified.length);
        const instructions = stages
          ? `Mẫu đậm · ${stages} ô kế: nét mới tô đậm · 2 ô tô theo · tự viết`
          : "Mẫu đậm · 2 ô tô theo · tự viết (không có mẫu thứ tự nét)";
        drawMixedLine(front, instructions, MARGIN_X, y, 8, latinRegular, cjkFont, COLOR_MUTED);
        y -= 7;
        const box = 39, columns = 12, gap = (CONTENT_WIDTH - columns * box) / (columns - 1);
        const first = y - box;
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < columns; col++) {
            const x = MARGIN_X + col * (box + gap), bottom = first - row * (box + 3);
            const model = row === 0 && col === 0;
            const ghost = row === 0 && col > stages && col <= stages + 2;
            drawTianzigeBox(front, x, bottom, box, model || ghost ? char : undefined, cjkFont, model);
            if (row === 0 && col > 0 && col <= stages) drawOpeningStrokes(front, verified, col - 1, x, bottom, box);
          }
        }
        y = first - (box + 3) - 14;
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

    if (hasOutlines) {
      drawMixedLine(front, "Nét mẫu: Make Me a Hanzi / Arphic Technology Co., Ltd. (1999). Giấy phép trong PDF: ARPHICPL.TXT.",
        MARGIN_X, 38, 7, latinRegular, cjkFont, COLOR_MUTED);
    }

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

export const HANDBOOK_EXPORT_MODES = [
  { id: "lesson_full", labelVi: "Cẩm nang bài học đầy đủ (Từ vựng, Chữ Hán, Ngữ pháp, Hội thoại, Nói, Đọc, Bài tập & Đáp án)" },
  { id: "lesson_quick", labelVi: "Cẩm nang ôn nhanh bài học (Từ mới, Mẹo nhớ, Ví dụ trọng tâm)" },
  { id: "lesson_workbook_front_back", labelVi: "Workbook bài học (Bài tập mặt trước, Đáp án mặt sau)" },
  { id: "level_handbook", labelVi: "Cẩm nang tóm tắt cấp độ HSK (Lộ trình bài, Từ vựng & Ngữ pháp cốt lõi)" },
  { id: "personal_notebook", labelVi: "Sổ tay cá nhân theo cấp HSK" },
  { id: "personal_hard_vocab", labelVi: "Danh sách từ khó nhớ & mẹo cá nhân" }
] as const;

export type HandbookExportMode = (typeof HANDBOOK_EXPORT_MODES)[number]["id"];

export interface GenerateHandbookPdfParams {
  mode: HandbookExportMode;
  hskLevel: HskLevel;
  fonts: WorkbookFontsInput;
  curriculumV3Lessons?: CurriculumV3Lesson[];
  lesson?: LessonRich;
  lessonsInLevel?: LessonRich[];
  vocabList?: VocabEntry[];
  hanziList?: HanziEntry[];
  grammarList?: GrammarPoint[];
  personalVocab?: PersonalVocabRecord[];
  learnerTag?: string;
}

class A4FlowWriter {
  private page: PDFPage;
  private y: number;
  private pageNum = 1;

  constructor(
    private readonly doc: PDFDocument,
    private readonly latinRegular: PDFFont,
    private readonly latinBold: PDFFont,
    private readonly cjkFont: PDFFont,
    private readonly headerTitle: string,
    private readonly footerText: string
  ) {
    this.page = this.doc.addPage([A4_WIDTH, A4_HEIGHT]);
    this.y = this.drawPageHeader(this.page, this.pageNum);
  }

  private drawPageHeader(page: PDFPage, num: number): number {
    drawMixedLine(page, this.headerTitle, MARGIN_X, A4_HEIGHT - 38, 11, this.latinBold, this.cjkFont, COLOR_JADE);
    drawMixedLine(page, `Trang ${num}`, A4_WIDTH - MARGIN_X - 48, A4_HEIGHT - 38, 8.5, this.latinRegular, this.cjkFont, COLOR_MUTED);
    page.drawLine({
      start: { x: MARGIN_X, y: A4_HEIGHT - 46 },
      end: { x: A4_WIDTH - MARGIN_X, y: A4_HEIGHT - 46 },
      thickness: 0.7,
      color: COLOR_BORDER
    });
    drawMixedLine(page, this.footerText, MARGIN_X, 24, 8, this.latinRegular, this.cjkFont, COLOR_MUTED);
    return A4_HEIGHT - 64;
  }

  newPage(): void {
    this.page = this.doc.addPage([A4_WIDTH, A4_HEIGHT]);
    this.pageNum += 1;
    this.y = this.drawPageHeader(this.page, this.pageNum);
  }

  ensureSpace(needed: number): void {
    if (this.y - needed < 42) {
      this.newPage();
    }
  }

  heading(text: string): void {
    this.ensureSpace(28);
    this.y -= 6;
    drawMixedLine(this.page, text, MARGIN_X, this.y, 12, this.latinBold, this.cjkFont, COLOR_JADE);
    this.y -= 16;
  }

  para(text: string, size = 9.5, bold = false, indent = 0, color = COLOR_INK): void {
    if (!text.trim()) return;
    const font = bold ? this.latinBold : this.latinRegular;
    const lines = wrapMixedText(text, CONTENT_WIDTH - indent, size, font, this.cjkFont);
    for (const line of lines) {
      this.ensureSpace(size + 5);
      drawMixedLine(this.page, line, MARGIN_X + indent, this.y, size, font, this.cjkFont, color);
      this.y -= size + 4;
    }
  }

  gap(px = 6): void {
    this.y -= px;
  }
}

/**
 * Tạo cẩm nang học tập khổ A4 theo từng bài học, từng cấp độ hoặc danh sách từ khó cá nhân.
 */
export async function generateLessonHandbookPdf(
  params: GenerateHandbookPdfParams
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const latinRegular = await doc.embedFont(params.fonts.latinRegularBytes, { features: { ccmp: false } });
  const latinBold = await doc.embedFont(params.fonts.latinBoldBytes, { features: { ccmp: false } });
  const cjkFont = await doc.embedFont(params.fonts.cjkFontBytes);

  const vocabById = new Map((params.vocabList ?? []).map((v) => [v.id, v]));
  const hanziByChar = new Map((params.hanziList ?? []).map((h) => [h.char, h]));
  const grammarById = new Map((params.grammarList ?? []).map((g) => [g.id, g]));
  const personalByKey = new Map((params.personalVocab ?? []).map((p) => [p.entityKey, p]));

  const selected = params.lesson ?? (params.curriculumV3Lessons?.length === 1 ? params.curriculumV3Lessons[0] : undefined);
  const headerTitle = selected ? "HanPath | HSK " + params.hskLevel + " | " + selected.titleVi : "HanPath | Cẩm nang HSK " + params.hskLevel;
  const footerText = `HanPath HSK 3.0 | ${params.learnerTag ? params.learnerTag + " | " : ""}Khổ A4 dễ in`;
  const w = new A4FlowWriter(doc, latinRegular, latinBold, cjkFont, headerTitle, footerText);

  if (params.curriculumV3Lessons && params.mode !== "personal_hard_vocab" && params.mode !== "personal_notebook") {
    const blocks = buildV3PrintBlocks(params.mode, params.curriculumV3Lessons, params.vocabList ?? [], params.grammarList ?? [], params.hanziList ?? []);
    for (const block of blocks) {
      if (block.kind === "page") w.newPage();
      else if (block.kind === "heading") { w.gap(4); w.para(block.text, 12, true, 0, COLOR_JADE); }
      else w.para(block.text);
    }
    return doc.save();
  }
  if (params.mode === "personal_hard_vocab" || params.mode === "personal_notebook") {
    w.heading(params.mode === "personal_notebook" ? `Sổ tay cá nhân HSK ${params.hskLevel}` : `Từ khó và mẹo nhớ HSK ${params.hskLevel}`);
    const hardRecords = (params.personalVocab ?? []).filter(
      (r) => (params.mode === "personal_notebook" || r.isHard || r.priorityLearn || r.customMnemonic.trim().length > 0) && r.hskLevel === params.hskLevel
    );
    if (params.mode === "personal_notebook" && !hardRecords.length) {
      w.para("Chưa có mục sổ tay nào ở cấp đã chọn.");
    } else if (hardRecords.length === 0) {
      w.para("Chưa có từ được đánh dấu khó nhớ hoặc mẹo cá nhân ở cấp độ này. Bạn có thể đánh dấu trong Học viện Từ vựng hoặc Phòng luyện chữ Hán.");
    } else {
      for (const rec of hardRecords) {
        if (rec.entityType === "vocab") {
          const v = vocabById.get(rec.entityId);
          if (!v) continue;
          w.para(`${v.simplified} (${v.pinyinDisplay}) - ${v.viMeaning}`, 10.5, true);
          if (rec.customMnemonic) w.para(`Mẹo riêng: ${rec.customMnemonic}`, 9.5, false, 10, COLOR_JADE);
          if (rec.personalNote) w.para(`Ghi chú: ${rec.personalNote}`, 9, false, 10, COLOR_MUTED);
        } else {
          const h = hanziByChar.get(rec.entityId);
          w.para(`Chữ ${rec.entityId}${h ? ` (${h.pinyin.join(", ")}) - ${h.viMeaning}` : ""}`, 10.5, true);
          if (rec.customMnemonic) w.para(`Mẹo riêng: ${rec.customMnemonic}`, 9.5, false, 10, COLOR_JADE);
        }
        w.gap(4);
      }
    }
    return doc.save();
  }

  if (params.mode === "level_handbook") {
    w.heading(`Cẩm nang tổng hợp HSK ${params.hskLevel} (Chuẩn HSK 3.0)`);
    const levelLessons = (params.lessonsInLevel ?? []).filter((l) => l.hskLevel === params.hskLevel);
    w.para(`Tổng số bài học: ${levelLessons.length} đơn vị. Bảng tóm tắt chủ đề, từ mới chính và ngữ pháp trọng tâm:`);
    w.gap(6);
    for (const ls of levelLessons) {
      w.para(`${ls.order}. ${ls.titleVi} (${ls.titleZh})`, 10, true);
      const wordsPreview = ls.newVocabIds
        .map((id) => vocabById.get(id)?.simplified)
        .filter(Boolean)
        .slice(0, 12)
        .join(" · ");
      if (wordsPreview) w.para(`Từ vựng (${ls.newVocabIds.length} từ): ${wordsPreview}`, 9, false, 8);
      const gramPreview = ls.newGrammarIds
        .map((gid) => grammarById.get(gid)?.pattern)
        .filter(Boolean)
        .join(" | ");
      if (gramPreview) w.para(`Ngữ pháp: ${gramPreview}`, 8.5, false, 8, COLOR_MUTED);
      w.gap(3);
    }
    return doc.save();
  }

  const lesson = params.lesson;
  if (!lesson) {
    w.para("Chưa chọn bài học để xuất cẩm nang.");
    return doc.save();
  }

  const lessonVocabs = lesson.newVocabIds.map((id) => vocabById.get(id)).filter((x): x is VocabEntry => Boolean(x));
  const lessonHanzi = lesson.newHanziChars.map((ch) => hanziByChar.get(ch)).filter((x): x is HanziEntry => Boolean(x));
  const lessonGrams = lesson.newGrammarIds.map((id) => grammarById.get(id)).filter((x): x is GrammarPoint => Boolean(x));

  if (params.mode !== "lesson_workbook_front_back") {
    w.heading(`1. Giới thiệu bài học: ${lesson.titleZh}`);
    if (lesson.titlePinyin) w.para(`Pinyin: ${lesson.titlePinyin}`, 9.5, false, 0, COLOR_MUTED);
    if (lesson.situationVi) w.para(`Tình huống: ${lesson.situationVi}`, 9.5);
    for (const obj of lesson.objectivesVi) {
      w.para(`- Mục tiêu: ${obj}`, 9.5, false, 6);
    }

    w.heading(`2. Từ vựng trọng tâm (${lessonVocabs.length} từ)`);
    for (const v of lessonVocabs) {
      const pv = personalByKey.get(`vocab:${v.id}`);
      w.para(`${v.simplified} (${v.pinyinDisplay}) [${v.posVi}]: ${v.viMeaning}`, 10.5, true);
      if (v.compoundAnalysis?.summaryVi) {
        w.para(`Cấu tạo từ: ${v.compoundAnalysis.summaryVi}`, 9, false, 8);
      }
      const tip = pv?.customMnemonic || v.memoryTipVi;
      if (tip) {
        w.para(`Mẹo nhớ: ${tip}`, 9, false, 8, COLOR_JADE);
      }
      const exList = (v.examples && v.examples.length > 0 ? v.examples : [v.basicExample, v.advancedExample].filter(Boolean));
      const maxEx = params.mode === "lesson_quick" ? 1 : 3;
      for (const ex of exList.slice(0, maxEx)) {
        if (!ex) continue;
        w.para(`VD: ${ex.zh} (${ex.pinyin}) -> ${ex.vi}`, 9, false, 10);
      }
      w.gap(4);
    }

    if (params.mode === "lesson_full" && lessonHanzi.length > 0) {
      w.heading(`3. Phân tích chữ Hán mới (${lessonHanzi.length} chữ)`);
      for (const h of lessonHanzi) {
        w.para(`${h.char} (${h.pinyin.join(", ")}) | Bộ ${h.radical} (${h.radicalMeaningVi}) | ${h.strokeCount} nét: ${h.viMeaning}`, 9.5, true);
        if (h.attestedAnalysis) w.para(`Cấu tạo: ${h.attestedAnalysis}`, 9, false, 8);
        const hPv = personalByKey.get(`hanzi:${h.char}`);
        const hMnem = hPv?.customMnemonic || h.pedagogicalMnemonic;
        if (hMnem) w.para(`Mẹo nhớ: ${hMnem}`, 9, false, 8, COLOR_JADE);
        w.gap(3);
      }
    }

    if (lessonGrams.length > 0) {
      w.heading("4. Ngữ pháp liên quan");
      for (const g of lessonGrams) {
        w.para(`${g.title} (${g.pattern})`, 9.5, true);
        w.para(`Ý nghĩa & cách dùng: ${g.simpleMeaningVi} (${g.structureFormula})`, 9, false, 8);
        if (g.easyExamples[0]) {
          w.para(`Ví dụ: ${g.easyExamples[0].zh} (${g.easyExamples[0].pinyin}) -> ${g.easyExamples[0].vi}`, 9, false, 8);
        }
        w.gap(3);
      }
    }

    if (params.mode === "lesson_full") {
      const dlgs = lesson.dialogues && lesson.dialogues.length > 0 ? lesson.dialogues : [{ ...lesson.dialogue, id: "d1", roles: [] }];
      w.heading("5. Hội thoại thực tế");
      for (const d of dlgs) {
        w.para(d.titleVi, 10, true);
        for (const ln of d.lines) {
          w.para(`${ln.speaker}: ${ln.zh}`, 9.5, true, 8);
          w.para(`${ln.pinyin} | ${ln.vi}`, 8.5, false, 16, COLOR_MUTED);
        }
        w.gap(4);
      }

      if (lesson.speakingSection?.prompts?.length) {
        w.heading("6. Câu hỏi Speaking & Gợi ý trả lời");
        for (const sp of lesson.speakingSection.prompts) {
          w.para(`Hỏi: ${sp.zh} (${sp.pinyin}) - ${sp.vi}`, 9.5, true);
          w.para(`Gợi ý mẫu: ${sp.simpleModel.zh} (${sp.simpleModel.pinyin}) -> ${sp.simpleModel.vi}`, 9, false, 8);
          w.gap(3);
        }
      }

      if (lesson.readingSection) {
        const rd = lesson.readingSection;
        w.heading(`7. Bài đọc: ${rd.titleZh} (${rd.titleVi})`);
        for (const s of rd.sentences) {
          w.para(`${s.zh}`, 9.5, false, 6);
          w.para(`${s.pinyin} | ${s.vi}`, 8.5, false, 12, COLOR_MUTED);
        }
      }
    }
  }

  // Bài tập mặt trước và đáp án mặt sau (cho cả lesson_full và lesson_workbook_front_back)
  const drills = [...lesson.guidedDrills, ...lesson.independentDrills, ...lesson.transferDrills];
  if (drills.length > 0 && params.mode !== "lesson_quick") {
    if (params.mode === "lesson_workbook_front_back") {
      w.heading(`Bài tập thực hành - ${lesson.titleVi}`);
    } else {
      w.newPage();
      w.heading(`8. Bài tập luyện tập - ${lesson.titleVi}`);
    }
    drills.forEach((dr, idx) => {
      w.para(`${idx + 1}. ${dr.promptVi}`, 9.5, true);
      if (dr.promptZh) w.para(dr.promptZh, 10, false, 10);
      if (dr.options && dr.options.length > 0) {
        w.para(`Lựa chọn: ${dr.options.join("  |  ")}`, 9, false, 10, COLOR_MUTED);
      }
      w.gap(4);
    });

    w.newPage();
    w.heading(`Đáp án và giải thích - ${lesson.titleVi}`);
    drills.forEach((dr, idx) => {
      const ans = Array.isArray(dr.answer) ? dr.answer.join(" / ") : dr.answer;
      w.para(`Câu ${idx + 1}: ${ans}${dr.answerPinyin ? ` (${dr.answerPinyin})` : ""}`, 9.5, true, 0, COLOR_JADE);
      if (dr.explanationVi) w.para(`Giải thích: ${dr.explanationVi}`, 9, false, 8);
      w.gap(3);
    });
  }

  return doc.save();
}
