import React, { useEffect, useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { db, type PersonalVocabRecord } from "@db/hanpathDb";
import type {
  ConfusableGroup,
  ErrorEntry,
  GrammarPoint,
  HanziEntry,
  HskLevel,
  ReadingPassage,
  TranslationItem,
  VocabEntry
} from "@domain/schemas";
import {
  HANDBOOK_EXPORT_MODES,
  WORKSHEET_TYPES,
  buildWorkbookItems,
  generateDuplexWorkbookPdf,
  generateLessonHandbookPdf,
  type HandbookExportMode,
  type WorksheetType
} from "@domain/workbook/pdfWorkbookGenerator";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { loadCurriculumV3Level, type CurriculumV3Lesson } from "@infra/data/curriculumV3";
import { loadVocabForLevel } from "@infra/data/vocabLoader";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { useAppState } from "@ui/context/AppStateContext";

export const PrintableWorkbookPage: React.FC = () => {
  const { prefs } = useAppState();
  const [exportTab, setExportTab] = useState<"worksheet" | "handbook">("worksheet");
  const [worksheetType, setWorksheetType] = useState<WorksheetType>("hanzi_writing");
  const [handbookMode, setHandbookMode] = useState<HandbookExportMode>("lesson_full");
  const [hskLevel, setHskLevel] = useState<HskLevel>(prefs.currentEstimatedLevel);
  const [itemCount, setItemCount] = useState<number>(10);
  const [learnerTag, setLearnerTag] = useState("");
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [vocabList, setVocabList] = useState<VocabEntry[]>([]);
  const [hanziList, setHanziList] = useState<HanziEntry[]>([]);
  const [confusables, setConfusables] = useState<ConfusableGroup[]>([]);
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [readings, setReadings] = useState<ReadingPassage[]>([]);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [levelLessons, setLevelLessons] = useState<CurriculumV3Lesson[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [grammarList, setGrammarList] = useState<GrammarPoint[]>([]);
  const [personalVocab, setPersonalVocab] = useState<PersonalVocabRecord[]>([]);

  useEffect(() => {
    let active = true;
    setLevelLessons([]);
    setSelectedLessonId("");
    setStatusMessage(null);
    void Promise.all([
      loadVocabForLevel(hskLevel),
      fetch("/data/hanzi/hsk-all.json")
        .then((r) => (r.ok ? (r.json() as Promise<HanziEntry[]>) : []))
        .catch(() => [] as HanziEntry[]),
      exportTab !== "worksheet" ? Promise.resolve([] as ConfusableGroup[]) : fetch("/data/confusables.json")
        .then((r) => (r.ok ? (r.json() as Promise<ConfusableGroup[]>) : []))
        .catch(() => [] as ConfusableGroup[]),
      exportTab !== "worksheet" ? Promise.resolve([] as TranslationItem[]) : fetch("/data/translations.json")
        .then((r) => (r.ok ? (r.json() as Promise<TranslationItem[]>) : []))
        .catch(() => [] as TranslationItem[]),
      exportTab !== "worksheet" ? Promise.resolve([] as ReadingPassage[]) : fetch("/data/readings.json")
        .then((r) => (r.ok ? (r.json() as Promise<ReadingPassage[]>) : []))
        .catch(() => [] as ReadingPassage[]),
      exportTab === "worksheet" ? db.errors.where("status").notEqual("resolved").toArray().catch(() => [] as ErrorEntry[]) : Promise.resolve([] as ErrorEntry[]),
      exportTab === "handbook" ? loadCurriculumV3Level(hskLevel).then(row => row.lessons) : Promise.resolve([] as CurriculumV3Lesson[]),
      loadGrammarIndex().catch(() => [] as GrammarPoint[]),
      exportTab === "handbook" ? db.personalVocab.toArray() : Promise.resolve([] as PersonalVocabRecord[])
    ]).then(([v, h, c, t, r, e, ls, gr, pv]) => {
      if (!active) return;
      setVocabList(v);
      setHanziList(h);
      setConfusables(c);
      setTranslations(t);
      setReadings(r);
      setErrors(e);
      setLevelLessons(ls);
      if (ls.length > 0) setSelectedLessonId(ls[0]!.id);
      setGrammarList(gr);
      setPersonalVocab(pv);
    }).catch(() => {
      if (active) setStatusMessage("Không tải được học liệu đã chọn. Kiểm tra kết nối hoặc gói ngoại tuyến.");
    });
    return () => {
      active = false;
    };
  }, [hskLevel, exportTab]);

  const previewItems = useMemo(
    () =>
      buildWorkbookItems({
        worksheetType,
        hskLevel,
        itemCount,
        fonts: {
          cjkFontBytes: new Uint8Array(),
          latinRegularBytes: new Uint8Array(),
          latinBoldBytes: new Uint8Array()
        },
        vocabList,
        hanziList,
        confusables,
        translations,
        readings,
        errors
      }),
    [worksheetType, hskLevel, itemCount, vocabList, hanziList, confusables, translations, readings, errors]
  );

  const handleDownloadPdf = async () => {
    setGenerating(true);
    setStatusMessage("Đang nhúng font chữ Hán và tiếng Việt để xuất tệp PDF khổ A4...");
    try {
      const [cjkBuf, regBuf, boldBuf] = await Promise.all([
        fetch("/fonts/LXGWWenKai-HSK.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/NotoSans-Static-Regular.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/NotoSans-Static-Bold.ttf").then((r) => r.arrayBuffer())
      ]);

      const pdfBytes = await generateDuplexWorkbookPdf({
        worksheetType,
        hskLevel,
        itemCount,
        learnerTag: learnerTag.trim() || undefined,
        fonts: {
          cjkFontBytes: new Uint8Array(cjkBuf),
          latinRegularBytes: new Uint8Array(regBuf),
          latinBoldBytes: new Uint8Array(boldBuf)
        },
        vocabList,
        hanziList,
        confusables,
        translations,
        readings,
        errors
      });

      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hanpath-a4-hsk${hskLevel}-${worksheetType}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage("Đã tạo xong tệp PDF 2 mặt khổ A4 (trang lẻ: đề bài, trang chẵn: đáp án).");
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Không thể xuất tệp PDF.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadHandbookPdf = async () => {
    setGenerating(true);
    setStatusMessage("Đang tạo cẩm nang bài học A4 từ dữ liệu cục bộ...");
    try {
      const [cjkBuf, regBuf, boldBuf] = await Promise.all([
        fetch("/fonts/LXGWWenKai-HSK.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/NotoSans-Static-Regular.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/NotoSans-Static-Bold.ttf").then((r) => r.arrayBuffer())
      ]);
      const chosenLesson = levelLessons.find((l) => l.id === selectedLessonId) ?? levelLessons[0];
      const pdfBytes = await generateLessonHandbookPdf({
        mode: handbookMode,
        hskLevel,
        curriculumV3Lessons: handbookMode === "level_handbook" ? levelLessons : chosenLesson ? [chosenLesson] : [],
        vocabList,
        hanziList,
        grammarList,
        personalVocab,
        learnerTag: learnerTag.trim() || undefined,
        fonts: {
          cjkFontBytes: new Uint8Array(cjkBuf),
          latinRegularBytes: new Uint8Array(regBuf),
          latinBoldBytes: new Uint8Array(boldBuf)
        }
      });
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hanpath-handbook-hsk${hskLevel}-${handbookMode}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage("Đã xuất xong Cẩm nang A4 dễ in.");
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Không thể xuất Cẩm nang PDF.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Xuất cẩm nang và bài tập A4"
        subtitle="Tạo tại chỗ PDF A4 cho từng bài học (đầy đủ hoặc ôn nhanh), phiếu bài tập hai mặt (đề mặt trước, đáp án mặt sau), cẩm nang cấp HSK và danh sách từ khó nhớ."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={exportTab === "worksheet" ? "primary" : "secondary"}
              onClick={() => setExportTab("worksheet")}
            >
              Phiếu bài tập 2 mặt (12 dạng)
            </Button>
            <Button
              size="sm"
              variant={exportTab === "handbook" ? "primary" : "secondary"}
              onClick={() => setExportTab("handbook")}
            >
              Cẩm nang bài học & cấp HSK
            </Button>
            <a
              href="/grammar?tab=export"
              className="rounded-lg border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/30 px-2.5 py-1 text-xs font-semibold text-[var(--brand-jade)]"
            >
              Cẩm nang Ngữ pháp A4
            </a>
          </div>
        }
      />

      {exportTab === "handbook" && (
        <Card className="space-y-4">
          <h2 className="text-base font-semibold">Xuất Cẩm nang học tập theo bài hoặc cấp độ</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="hb-mode" className="text-xs font-medium text-[var(--text-secondary)]">
                Loại cẩm nang
              </label>
              <select
                id="hb-mode"
                value={handbookMode}
                onChange={(e) => setHandbookMode(e.target.value as HandbookExportMode)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {HANDBOOK_EXPORT_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.labelVi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="hb-level" className="text-xs font-medium text-[var(--text-secondary)]">
                Cấp độ HSK
              </label>
              <select
                id="hb-level"
                value={hskLevel}
                onChange={(e) => setHskLevel(Number(e.target.value) as HskLevel)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((lv) => (
                  <option key={lv} value={lv}>
                    HSK {lv}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="hb-lesson" className="text-xs font-medium text-[var(--text-secondary)]">
                Bài học (nếu xuất theo bài)
              </label>
              <select
                id="hb-lesson"
                value={selectedLessonId}
                onChange={(e) => setSelectedLessonId(e.target.value)}
                disabled={handbookMode === "level_handbook" || handbookMode === "personal_hard_vocab" || handbookMode === "personal_notebook"}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs disabled:opacity-50"
              >
                {levelLessons.map((ls) => (
                  <option key={ls.id} value={ls.id}>
                    {ls.ordinal}. {ls.titleVi} ({ls.titleZh})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={generating || !levelLessons.length} onClick={() => void handleDownloadHandbookPdf()}>
              <Download className="h-4 w-4" />
              {generating ? "Đang tạo cẩm nang PDF..." : "Tải Cẩm nang A4 PDF"}
            </Button>
            {statusMessage && <p className="text-xs text-[var(--brand-jade)]">{statusMessage}</p>}
          </div>
        </Card>
      )}

      {exportTab === "worksheet" && (

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="h-fit space-y-4">
          <h2 className="text-base font-semibold">Cấu hình phiếu bài tập</h2>

          <div>
            <label htmlFor="wb-type" className="text-xs font-medium text-[var(--text-secondary)]">
              Dạng bài tập (12 dạng)
            </label>
            <select
              id="wb-type"
              value={worksheetType}
              onChange={(e) => setWorksheetType(e.target.value as WorksheetType)}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            >
              {WORKSHEET_TYPES.map((wt) => (
                <option key={wt.id} value={wt.id}>
                  {wt.labelVi}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="wb-level" className="text-xs font-medium text-[var(--text-secondary)]">
                Cấp độ HSK 3.0
              </label>
              <select
                id="wb-level"
                value={hskLevel}
                onChange={(e) => setHskLevel(Number(e.target.value) as HskLevel)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((lv) => (
                  <option key={lv} value={lv}>
                    HSK {lv}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="wb-count" className="text-xs font-medium text-[var(--text-secondary)]">
                Số câu trên phiếu
              </label>
              <select
                id="wb-count"
                value={itemCount}
                onChange={(e) => setItemCount(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {[5, 10, 15, 20].map((c) => (
                  <option key={c} value={c}>
                    {c} câu
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="wb-tag" className="text-xs font-medium text-[var(--text-secondary)]">
              Tên người học / Tiêu đề ghi trên đầu trang (tùy chọn)
            </label>
            <input
              id="wb-tag"
              type="text"
              value={learnerTag}
              onChange={(e) => setLearnerTag(e.target.value)}
              placeholder="Ví dụ: Tuần 3 - Ôn tập HSK 2"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Printer className="h-3.5 w-3.5 text-[var(--brand-jade)]" />
              <span>Quy chuẩn in hai mặt (Duplex A4)</span>
            </div>
            <p className="mt-1">
              Trang 1, 3, 5...: Đề bài và ô chữ điền (hoặc dòng viết). Trang 2, 4, 6...: Đáp án và giải thích khớp đúng từng câu ở mặt trước.
            </p>
          </div>

          <Button disabled={generating} onClick={() => void handleDownloadPdf()}>
            <Download className="h-4 w-4" />
            {generating ? "Đang tạo tệp PDF..." : "Tạo và tải tệp PDF khổ A4"}
          </Button>

          {statusMessage && <p className="text-xs text-[var(--brand-jade)]">{statusMessage}</p>}
        </Card>

        {/* Xem trước cấu trúc câu sẽ in */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              Xem trước nội dung mặt trước ({previewItems.length} câu)
            </h2>
            <Badge tone="neutral">
              Ước tính {Math.max(2, Math.ceil(previewItems.length / 5) * 2)} trang A4
            </Badge>
          </div>

          {worksheetType === "personal_error_notebook" && errors.length === 0 && (
            <p className="text-xs text-[var(--text-muted)]">
              Sổ tay lỗi sai hiện chưa có lỗi mở, phiếu sẽ dùng bài ôn tổng hợp thay thế.
            </p>
          )}

          <div className="space-y-3">
            {previewItems.slice(0, 6).map((item) => (
              <div
                key={item.number}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs"
              >
                <div className="font-semibold text-[var(--text-primary)]">{item.promptLine}</div>
                {item.zhSubLine && <div className="mt-1 font-zh text-base">{item.zhSubLine}</div>}
                {item.mode === "tianzige" && (
                  <div className="mt-2 flex gap-1.5">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="flex h-10 w-10 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] font-zh text-lg text-[var(--text-muted)]/40"
                      >
                        {idx === 0 ? item.hanziChar : "+"}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
      )}
    </div>
  );
};
