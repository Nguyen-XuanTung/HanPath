import React, { useEffect, useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { db, type GrammarProgressRecord, type UserTemplateRecord } from "@db/hanpathDb";
import {
  generateGrammarHandbookPdf,
  type GrammarHandbookExportScope,
  type GrammarHandbookExportVersion
} from "@domain/grammar/grammarHandbookPdfGenerator";
import {
  GRAMMAR_FUNCTIONAL_GROUPS,
  type GrammarComparisonGroup,
  type GrammarFunctionalGroup,
  type GrammarHandbookDetail,
  type HskLevel
} from "@domain/schemas";
import { loadGrammarHandbookForLevel } from "@infra/data/grammarLoader";
import { Badge, Button, Card } from "@ui/components/Primitives";

interface GrammarExportViewProps {
  defaultHskLevel: HskLevel;
  comparisons: GrammarComparisonGroup[];
  progressMap: Map<string, GrammarProgressRecord>;
}

const SCOPE_OPTIONS: Array<{ id: GrammarHandbookExportScope; labelVi: string }> = [
  { id: "hsk_level", labelVi: "Toàn bộ ngữ pháp một cấp HSK (ví dụ HSK 2)" },
  { id: "functional_group", labelVi: "Một nhóm chức năng (Thời gian, Bổ ngữ, Trợ từ...)" },
  { id: "saved", labelVi: "Những cấu trúc đã đánh dấu Lưu" },
  { id: "needs_review", labelVi: "Những cấu trúc đang Cần ôn lại" },
  { id: "comparisons", labelVi: "Các nhóm cấu trúc dễ nhầm" },
  { id: "personal_playbook", labelVi: "Bộ khung cá nhân đã lưu từ Playbook" }
];

export const GrammarExportView: React.FC<GrammarExportViewProps> = ({
  defaultHskLevel,
  comparisons,
  progressMap
}) => {
  const [scope, setScope] = useState<GrammarHandbookExportScope>("hsk_level");
  const [version, setVersion] = useState<GrammarHandbookExportVersion>("full");
  const [hskLevel, setHskLevel] = useState<HskLevel>(defaultHskLevel);
  const [functionalGroup, setFunctionalGroup] = useState<GrammarFunctionalGroup>("time_frequency");
  const [loadedHandbooks, setLoadedHandbooks] = useState<GrammarHandbookDetail[]>([]);
  const [userTemplates, setUserTemplates] = useState<UserTemplateRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    let active = true;
    setLoadingData(true);
    const levelsToLoad: HskLevel[] =
      scope === "hsk_level" ? [hskLevel] : [1, 2, 3, 4, 5, 6];
    void Promise.all([
      Promise.all(levelsToLoad.map((lv) => loadGrammarHandbookForLevel(lv))).then((arr) =>
        arr.flat()
      ),
      db.userTemplates.filter((t) => !t.archived).toArray()
    ]).then(([hbs, tpls]) => {
      if (!active) return;
      setLoadedHandbooks(hbs);
      setUserTemplates(tpls);
      setLoadingData(false);
    });
    return () => {
      active = false;
    };
  }, [scope, hskLevel]);

  const selectedHandbooks = useMemo(() => {
    if (scope === "hsk_level") {
      return loadedHandbooks.filter((h) => h.hskLevel === hskLevel);
    }
    if (scope === "functional_group") {
      return loadedHandbooks.filter((h) => h.functionalGroup === functionalGroup);
    }
    if (scope === "saved") {
      return loadedHandbooks.filter((h) => progressMap.get(h.id)?.saved === true);
    }
    if (scope === "needs_review") {
      return loadedHandbooks.filter((h) => progressMap.get(h.id)?.status === "needs_review");
    }
    if (scope === "personal_playbook") {
      const ids = new Set(userTemplates.map((t) => t.sourceTemplateId));
      return loadedHandbooks.filter((h) => ids.has(h.id));
    }
    return [];
  }, [scope, hskLevel, functionalGroup, loadedHandbooks, progressMap, userTemplates]);

  const selectedComparisons = useMemo(() => {
    if (scope === "comparisons") {
      return comparisons.filter((c) => c.hskLevel <= hskLevel || hskLevel === 6);
    }
    if (scope === "hsk_level") {
      return comparisons.filter((c) => c.hskLevel === hskLevel);
    }
    return [];
  }, [scope, comparisons, hskLevel]);

  const exportTitle = useMemo(() => {
    if (scope === "hsk_level") return `Cẩm nang ngữ pháp HSK ${hskLevel}`;
    if (scope === "functional_group") {
      const label = GRAMMAR_FUNCTIONAL_GROUPS.find((g) => g.id === functionalGroup)?.labelVi ?? "";
      return `Cẩm nang nhóm: ${label}`;
    }
    if (scope === "saved") return "Cẩm nang ngữ pháp đã lưu";
    if (scope === "needs_review") return "Bộ ôn ngữ pháp cần ôn lại";
    if (scope === "comparisons") return `Cẩm nang phân biệt dễ nhầm (tới HSK ${hskLevel})`;
    return "Cẩm nang bộ khung cá nhân";
  }, [scope, hskLevel, functionalGroup]);

  const handleDownloadPdf = async () => {
    if (selectedHandbooks.length === 0 && selectedComparisons.length === 0) {
      setStatusMsg("Chưa có mục ngữ pháp nào khớp phạm vi đã chọn để xuất PDF.");
      return;
    }
    setExporting(true);
    setStatusMsg("Đang tạo tệp PDF khổ A4 với font chữ Hán và tiếng Việt rõ nét...");
    try {
      const [cjkBuf, regBuf, boldBuf] = await Promise.all([
        fetch("/fonts/LXGWWenKai-HSK.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/NotoSans-Static-Regular.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/NotoSans-Static-Bold.ttf").then((r) => r.arrayBuffer())
      ]);
      const pdfBytes = await generateGrammarHandbookPdf({
        scope,
        version,
        titleVi: exportTitle,
        subtitleVi: `Tài liệu học tập nguyên bản của HanPath - ${selectedHandbooks.length} điểm ngữ pháp, ${selectedComparisons.length} nhóm đối chiếu.`,
        hskLevel,
        handbooks: selectedHandbooks,
        comparisons: selectedComparisons,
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
      a.download = `hanpath-grammar-${scope}-${version}-hsk${hskLevel}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Đã tạo xong ${a.download} (khổ A4, có mục lục).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Không thể xuất tệp PDF.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print grid gap-5 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="text-base font-bold">Xuất cẩm nang ngữ pháp tùy chỉnh (A4)</h2>

          <div className="space-y-1.5 text-xs">
            <label htmlFor="gram-export-scope" className="font-semibold text-[var(--text-secondary)]">
              1. Chọn phạm vi nội dung
            </label>
            <select
              id="gram-export-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as GrammarHandbookExportScope)}
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            >
              {SCOPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.labelVi}
                </option>
              ))}
            </select>
          </div>

          {(scope === "hsk_level" || scope === "comparisons") && (
            <div className="space-y-1.5 text-xs">
              <label htmlFor="gram-export-level" className="font-semibold text-[var(--text-secondary)]">
                2. Chọn cấp độ HSK
              </label>
              <select
                id="gram-export-level"
                value={hskLevel}
                onChange={(e) => setHskLevel(Number(e.target.value) as HskLevel)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((lv) => (
                  <option key={lv} value={lv}>
                    HSK {lv}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === "functional_group" && (
            <div className="space-y-1.5 text-xs">
              <label htmlFor="gram-export-fg" className="font-semibold text-[var(--text-secondary)]">
                2. Chọn nhóm chức năng
              </label>
              <select
                id="gram-export-fg"
                value={functionalGroup}
                onChange={(e) => setFunctionalGroup(e.target.value as GrammarFunctionalGroup)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {GRAMMAR_FUNCTIONAL_GROUPS.map((fg) => (
                  <option key={fg.id} value={fg.id}>
                    {fg.labelVi}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              3. Chọn phiên bản trình bày
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVersion("full")}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left ${
                  version === "full"
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50 font-semibold text-[var(--brand-jade)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                }`}
              >
                Bản đầy đủ
                <span className="mt-0.5 block text-[11px] font-normal text-[var(--text-muted)]">
                  Đủ cách dùng, công thức, ví dụ, lưu ý và đối chiếu
                </span>
              </button>
              <button
                type="button"
                onClick={() => setVersion("quick")}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left ${
                  version === "quick"
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50 font-semibold text-[var(--brand-jade)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                }`}
              >
                Bản ôn nhanh
                <span className="mt-0.5 block text-[11px] font-normal text-[var(--text-muted)]">
                  Ý nghĩa, công thức, 2 ví dụ cốt lõi và ghi nhớ
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={exporting || loadingData}
              onClick={() => void handleDownloadPdf()}
            >
              <Download className="h-4 w-4" />
              {exporting ? "Đang tạo PDF A4..." : "Tải cẩm nang PDF (A4)"}
            </Button>
            <Button
              variant="secondary"
              disabled={loadingData}
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              In trực tiếp
            </Button>
          </div>

          {statusMsg && (
            <p className="text-xs font-medium text-[var(--brand-jade)]">{statusMsg}</p>
          )}
        </Card>

        <Card className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Xem trước mục lục sẽ xuất</h3>
            <div className="flex gap-1.5">
              <Badge tone="jade">{selectedHandbooks.length} điểm ngữ pháp</Badge>
              <Badge tone="neutral">{selectedComparisons.length} nhóm so sánh</Badge>
            </div>
          </div>

          {loadingData ? (
            <p className="text-xs text-[var(--text-secondary)]">Đang nạp dữ liệu cẩm nang...</p>
          ) : selectedHandbooks.length === 0 && selectedComparisons.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Chưa có mục nào trong phạm vi này (ví dụ: bạn có thể đánh dấu Lưu bài ngữ pháp hoặc chuyển sang phạm vi HSK {hskLevel}).
            </p>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1 text-xs">
              {selectedHandbooks.slice(0, 35).map((hb, idx) => (
                <div
                  key={hb.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hanzi font-bold text-[var(--brand-jade)]">
                      {idx + 1}. {hb.hanziHeadword}
                    </span>
                    <Badge tone="neutral">HSK {hb.hskLevel}</Badge>
                  </div>
                  <p className="mt-0.5 font-medium text-[var(--text-primary)]">{hb.titleVi}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {hb.formulas[0]?.formulaText} | {hb.usages.length} cách dùng
                  </p>
                </div>
              ))}
              {selectedComparisons.slice(0, 15).map((cmp, idx) => (
                <div
                  key={cmp.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5"
                >
                  <span className="font-hanzi font-bold text-[var(--brand-jade)]">
                    So sánh {idx + 1}. {cmp.items.join(" vs ")}
                  </span>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{cmp.titleVi}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bản in sạch sẽ khi người học bấm In trực tiếp (@media print) */}
      <div className="hidden print:block space-y-4">
        <div className="border-b pb-2">
          <h1 className="text-xl font-bold">{exportTitle}</h1>
          <p className="text-xs">
            HanPath - Cẩm nang ngữ pháp tiếng Trung HSK 3.0 ({version === "full" ? "Bản đầy đủ" : "Bản ôn nhanh"})
          </p>
        </div>
        {selectedHandbooks.map((hb, i) => (
          <div key={hb.id} className="break-inside-avoid border-b pb-3 space-y-1">
            <h2 className="font-bold text-sm">
              {i + 1}. {hb.hanziHeadword} ({hb.pinyin}) - {hb.titleVi} [HSK {hb.hskLevel}]
            </h2>
            <p className="text-xs">{hb.quickUnderstandingVi}</p>
            {(version === "quick" ? hb.usages.slice(0, 2) : hb.usages).map((u) => (
              <div key={u.id} className="pl-2 text-xs">
                <p className="font-semibold">
                  Cách dùng {u.usageNumber}: {u.titleVi} | Công thức: {u.formula.formulaText}
                </p>
                {(version === "quick" ? u.examples.slice(0, 2) : u.examples).map((ex) => (
                  <p key={ex.id}>
                    • {ex.zh} ({ex.pinyin}) - {ex.vi}
                  </p>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
