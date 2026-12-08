import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Info } from "lucide-react";
import { db, type HanziPracticeRecord } from "@db/hanpathDb";
import { createInitialCard, scheduleFSRSReview, seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import type { ComponentFamily, HanziEntry, HskLevel, IllustratedHanzi, VocabEntry } from "@domain/schemas";
import { loadComponentFamilies, loadHanziAll } from "@infra/data/hanziLoader";
import { CharacterBreakdownView } from "@ui/components/CharacterBreakdownView";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { HanziStrokePad, type HanziPadMode } from "@ui/components/HanziStrokePad";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

const PAD_MODES: Array<{ id: HanziPadMode; labelVi: string }> = [
  { id: "animation", labelVi: "Xem animation nét" },
  { id: "trace", labelVi: "Viết theo mẫu" },
  { id: "faded", labelVi: "Viết nét mờ" },
  { id: "step", labelVi: "Viết từng nét" },
  { id: "blind", labelVi: "Viết không gợi ý" }
];

const PHONETIC_FAMILIES: Array<{
  phonetic: string;
  baseReading: string;
  noteVi: string;
  members: Array<{ char: string; pinyin: string; radicalNoteVi: string; exampleVi: string }>;
}> = [
  {
    phonetic: "青",
    baseReading: "qīng",
    noteVi: "Nhóm chữ dùng thành phần 青 gợi âm đọc (vần ing/qing), bộ thủ bên trái phân biệt ý nghĩa.",
    members: [
      { char: "清", pinyin: "qīng", radicalNoteVi: "Bộ 氵(nước): nước trong veo", exampleVi: "清楚 (rõ ràng)" },
      { char: "晴", pinyin: "qíng", radicalNoteVi: "Bộ 日 (mặt trời): trời nắng đẹp", exampleVi: "晴天 (ngày nắng)" },
      { char: "请", pinyin: "qǐng", radicalNoteVi: "Bộ 讠(lời nói): mời, xin phép", exampleVi: "请问 (xin hỏi)" },
      { char: "情", pinyin: "qíng", radicalNoteVi: "Bộ 忄(tâm): tình cảm, tâm trạng", exampleVi: "事情 (sự việc)" },
      { char: "睛", pinyin: "jīng", radicalNoteVi: "Bộ 目 (mắt): con ngươi, mắt", exampleVi: "眼睛 (đôi mắt)" },
      { char: "精", pinyin: "jīng", radicalNoteVi: "Bộ 米 (gạo tuyển chọn): tinh tế, tinh thần", exampleVi: "精神 (tinh thần)" }
    ]
  },
  {
    phonetic: "马",
    baseReading: "mǎ",
    noteVi: "Nhóm chữ dùng thành phần 马 gợi âm (ma), kết hợp bộ thủ để phân nghĩa.",
    members: [
      { char: "妈", pinyin: "mā", radicalNoteVi: "Bộ 女 (phụ nữ): mẹ", exampleVi: "妈妈 (mẹ)" },
      { char: "吗", pinyin: "ma", radicalNoteVi: "Bộ 口 (miệng): trợ từ nghi vấn cuối câu", exampleVi: "好吗？ (được không?)" },
      { char: "码", pinyin: "mǎ", radicalNoteVi: "Bộ 石 (đá/con số): mã số, kích cỡ", exampleVi: "号码 (số hiệu)" }
    ]
  },
  {
    phonetic: "包",
    baseReading: "bāo",
    noteVi: "Nhóm chữ dùng thành phần 包 gợi âm (bao/pao), phân biệt nghĩa nhờ bộ thủ.",
    members: [
      { char: "抱", pinyin: "bào", radicalNoteVi: "Bộ 扌(tay): ôm, bế", exampleVi: "抱歉 (xin lỗi)" },
      { char: "饱", pinyin: "bǎo", radicalNoteVi: "Bộ 饣(ăn uống): no bụng", exampleVi: "吃饱 (ăn no)" },
      { char: "跑", pinyin: "pǎo", radicalNoteVi: "Bộ ⻊(chân): chạy", exampleVi: "跑步 (chạy bộ)" }
    ]
  }
];

export const HanziLabPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [hanziList, setHanziList] = useState<HanziEntry[]>([]);
  const [vocabMap, setVocabMap] = useState<Map<string, VocabEntry>>(new Map());
  const [levelFilter, setLevelFilter] = useState<number>(0); // 0 = tat ca
  const [onlyWriting, setOnlyWriting] = useState<boolean>(false);
  const [query, setQuery] = useState("");
  const [selectedChar, setSelectedChar] = useState<string>(searchParams.get("char") || "好");
  const [padMode, setPadMode] = useState<HanziPadMode>("trace");
  const [history, setHistory] = useState<HanziPracticeRecord[]>([]);
  const [lastResult, setLastResult] = useState<{
    char: string;
    mode: HanziPadMode;
    mistakes: number;
    strokeCount: number;
  } | null>(null);
  const [tab, setTab] = useState<"lab" | "families" | "illustrations">("lab");
  const [componentFamilies, setComponentFamilies] = useState<ComponentFamily[]>([]);
  const [familyKindFilter, setFamilyKindFilter] = useState<"all" | "phonetic" | "semantic">("all");
  const [familyQuery, setFamilyQuery] = useState("");
  const [illustrations, setIllustrations] = useState<IllustratedHanzi[]>([]);
  const [illKindFilter, setIllKindFilter] = useState<"all" | IllustratedHanzi["illustrationKind"]>("all");
  const strokePadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void Promise.all([
      loadHanziAll(),
      fetch("/data/vocab/hsk-all.json").then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : [])).catch(() => [] as VocabEntry[]),
      loadComponentFamilies(),
      fetch("/data/visual/hanzi-illustrations.json")
        .then((r) => (r.ok ? (r.json() as Promise<IllustratedHanzi[]>) : []))
        .catch(() => [] as IllustratedHanzi[]),
      db.hanziPractice.orderBy("practicedAt").reverse().limit(25).toArray()
    ]).then(([hz, vb, fams, ills, hist]) => {
      setHanziList(hz);
      setVocabMap(new Map(vb.map((v) => [v.id, v])));
      setComponentFamilies(fams);
      setIllustrations(ills);
      setHistory(hist);
      const paramChar = searchParams.get("char");
      if (paramChar && hz.some((x) => x.char === paramChar)) {
        setSelectedChar(paramChar);
      } else if (!hz.some((x) => x.char === selectedChar) && hz[0]) {
        setSelectedChar(hz[0].char);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredChars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hanziList
      .filter((h) => {
        if (levelFilter > 0 && h.recognitionLevel !== levelFilter) return false;
        if (onlyWriting && h.writingLevel === null) return false;
        if (!q) return true;
        return (
          h.char === q ||
          h.pinyin.some((p) => p.toLowerCase().includes(q)) ||
          h.viMeaning.toLowerCase().includes(q) ||
          (h.hanViet ? h.hanViet.toLowerCase().includes(q) : false) ||
          h.radical === q
        );
      })
      .slice(0, 120);
  }, [hanziList, levelFilter, onlyWriting, query]);

  const currentHanzi = useMemo(
    () => hanziList.find((h) => h.char === selectedChar) ?? hanziList[0] ?? null,
    [hanziList, selectedChar]
  );

  const currentIllustration = useMemo(
    () => illustrations.find((x) => x.char === currentHanzi?.char) ?? null,
    [illustrations, currentHanzi]
  );

  const filteredIllustrations = useMemo(
    () =>
      illustrations
        .filter((x) => illKindFilter === "all" || x.illustrationKind === illKindFilter)
        .slice(0, 60),
    [illustrations, illKindFilter]
  );

  const selectChar = (ch: string) => {
    setSelectedChar(ch);
    setLastResult(null);
    setSearchParams({ char: ch });
  };

  const handlePracticeComplete = async (res: {
    char: string;
    mode: HanziPadMode;
    mistakes: number;
    strokeCount: number;
  }) => {
    setLastResult(res);
    const now = new Date();
    const rec: HanziPracticeRecord = {
      char: res.char,
      mode: res.mode,
      mistakes: res.mistakes,
      strokeCount: res.strokeCount,
      completed: true,
      practicedAt: now.toISOString()
    };
    const id = await db.hanziPractice.add(rec);
    setHistory((prev) => [{ ...rec, id }, ...prev].slice(0, 25));

    if (currentHanzi) {
      const key = `hanzi:${currentHanzi.char}:hanzi_writing`;
      const existing =
        (await db.fsrsCards.get(key)) ??
        createInitialCard({
          entityType: "hanzi",
          entityId: currentHanzi.char,
          dimension: "hanzi_writing",
          hskLevel: currentHanzi.writingLevel ?? currentHanzi.recognitionLevel,
          nowIso: now.toISOString()
        });
      const grade = res.mistakes === 0 ? 4 : res.mistakes <= 2 ? 3 : 1;
      await db.fsrsCards.put(scheduleFSRSReview(existing, grade, now));
      const relatedSeeds = seedEntityDimensions({
        entityType: "hanzi",
        entityId: currentHanzi.char,
        hskLevel: currentHanzi.recognitionLevel,
        includeListening: false,
        includeWriting: true,
        nowIso: now.toISOString()
      });
      for (const sc of relatedSeeds) {
        const has = await db.fsrsCards.get(sc.key);
        if (!has) await db.fsrsCards.put(sc);
      }

      if (res.mistakes >= 3) {
        await db.errors.put({
          id: `err-hanzi-${currentHanzi.char}`,
          module: "hanzi",
          category: "hanzi_mistake",
          hskLevel: currentHanzi.writingLevel ?? currentHanzi.recognitionLevel,
          originalInput: `Viết chữ ${currentHanzi.char} (nhầm ${res.mistakes} nét)`,
          correctedAnswer: currentHanzi.char,
          correctedPinyin: currentHanzi.pinyin.join(", "),
          correctedVi: currentHanzi.viMeaning,
          explanationVi: `${currentHanzi.attestedAnalysis} Cần ôn lại thứ tự nét ở chế độ Từng nét.`,
          relatedKnowledgeId: currentHanzi.char,
          relatedKnowledgeLabel: `Chữ ${currentHanzi.char}`,
          occurrences: 1,
          detectedAt: now.toISOString(),
          nextReviewAt: now.toISOString(),
          status: "open"
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phòng luyện chữ Hán"
        subtitle="Đủ 1.940 chữ nhận diện và 700 chữ viết tay HSK 1 đến 6, dữ liệu nét offline và phân tích thành phần biểu nghĩa, biểu âm."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={tab === "lab" ? "primary" : "secondary"}
              onClick={() => setTab("lab")}
            >
              Ô chữ điền & Chiết tự
            </Button>
            <Button
              size="sm"
              variant={tab === "families" ? "primary" : "secondary"}
              onClick={() => setTab("families")}
            >
              Nhóm chữ hình thanh
            </Button>
            <Button
              size="sm"
              variant={tab === "illustrations" ? "primary" : "secondary"}
              onClick={() => setTab("illustrations")}
            >
              Minh họa cấu tạo ({illustrations.length})
            </Button>
          </div>
        }
      />

      {tab === "lab" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Danh sách chọn chữ */}
          <Card className="min-w-0 space-y-3 lg:col-span-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant={levelFilter === 0 ? "primary" : "secondary"}
                onClick={() => setLevelFilter(0)}
              >
                Tất cả
              </Button>
              {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
                <Button
                  key={lv}
                  size="sm"
                  variant={levelFilter === lv ? "primary" : "secondary"}
                  onClick={() => setLevelFilter(lv)}
                >
                  HSK {lv}
                </Button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm chữ, pinyin, Hán Việt, bộ thủ..."
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
              />
              <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={onlyWriting}
                  onChange={(e) => setOnlyWriting(e.target.checked)}
                  className="accent-[var(--brand-jade)]"
                />
                Chỉ 700 chữ viết tay
              </label>
            </div>

            <div className="grid max-h-[340px] grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8">
              {filteredChars.map((h) => (
                <button
                  key={h.char}
                  type="button"
                  onClick={() => selectChar(h.char)}
                  className={`font-hanzi flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border text-xl transition-colors ${
                    selectedChar === h.char
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-bold text-[var(--brand-jade)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span>{h.char}</span>
                  <span className="text-[9px] font-sans text-[var(--text-muted)]">
                    {h.writingLevel ? `V${h.writingLevel}` : `Đ${h.recognitionLevel}`}
                  </span>
                </button>
              ))}
            </div>
          </Card>

          {/* Khu vực luyện viết + phân tích */}
          <div className="min-w-0 space-y-4 lg:col-span-7">
            {currentHanzi ? (
              <>
                <CharacterBreakdownView
                  hanzi={currentHanzi}
                  onSelectRelatedChar={selectChar}
                  onOpenStrokePad={() => strokePadRef.current?.scrollIntoView({ behavior: "smooth" })}
                />

                <div ref={strokePadRef}>
                  <Card className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                      <div>
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <span className="font-hanzi text-4xl font-bold">{currentHanzi.char}</span>
                          <span className="text-base font-semibold text-[var(--brand-jade)]">
                            {currentHanzi.pinyin.join(", ")}
                          </span>
                          <Badge tone="jade">Nhận diện HSK {currentHanzi.recognitionLevel}</Badge>
                          {currentHanzi.writingLevel ? (
                            <Badge tone="seal">Viết tay HSK {currentHanzi.writingLevel}</Badge>
                          ) : (
                            <Badge tone="neutral">Luyện bổ trợ</Badge>
                          )}
                        </div>
                        <p className="mt-1 text-sm">{currentHanzi.viMeaning}</p>
                      </div>
                      <AudioButton textZh={currentHanzi.char} label="Nghe" />
                    </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PAD_MODES.map((m) => (
                      <Button
                        key={m.id}
                        size="sm"
                        variant={padMode === m.id ? "primary" : "secondary"}
                        onClick={() => setPadMode(m.id)}
                      >
                        {m.labelVi}
                      </Button>
                    ))}
                  </div>

                  <HanziStrokePad
                    char={currentHanzi.char}
                    levelHint={currentHanzi.recognitionLevel}
                    mode={padMode}
                    onPracticeComplete={(res) => void handlePracticeComplete(res)}
                  />

                  {lastResult && lastResult.char === currentHanzi.char && (
                    <div
                      className={`space-y-3 rounded-xl border p-3.5 text-xs ${
                        lastResult.mistakes === 0
                          ? "border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/25"
                          : "border-[var(--accent-seal)]/45 bg-[var(--accent-seal-soft)]/20"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          {lastResult.mistakes === 0
                            ? `Hoàn thành chữ ${currentHanzi.char} chuẩn ${lastResult.strokeCount} nét, 0 lỗi!`
                            : `Cần chú ý thứ tự nét chữ ${currentHanzi.char} (nhầm ${lastResult.mistakes} lần trên ${lastResult.strokeCount} nét)`}
                        </span>
                        <Badge tone={lastResult.mistakes === 0 ? "jade" : "seal"}>
                          Bộ {currentHanzi.radical} · {currentHanzi.strokeCount} nét
                        </Badge>
                      </div>
                      <ChineseTextBlock
                        label="Chữ chuẩn và nghĩa"
                        zh={currentHanzi.char}
                        pinyin={currentHanzi.pinyin.join(", ")}
                        vi={`${currentHanzi.viMeaning}${currentHanzi.hanViet ? ` (Hán Việt: ${currentHanzi.hanViet})` : ""}`}
                        mode="full"
                        showAudio
                        size="md"
                      />
                      <p className="text-[var(--text-secondary)]">
                        <strong>Thành phần có căn cứ:</strong>{" "}
                        {currentHanzi.attestedAnalysis || currentHanzi.decomposition}
                      </p>
                      {currentHanzi.confusableChars.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-semibold text-[var(--accent-seal)]">
                            Đối chiếu chữ dễ viết nhầm:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {currentHanzi.confusableChars.map((cc) => {
                              const matchH = hanziList.find((x) => x.char === cc);
                              return (
                                <button
                                  key={cc}
                                  type="button"
                                  onClick={() => selectChar(cc)}
                                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-left hover:border-[var(--brand-jade)]"
                                >
                                  <span className="font-hanzi text-base font-bold">{cc}</span>
                                  {matchH && (
                                    <span className="ml-1.5 text-[11px] text-[var(--text-secondary)]">
                                      ({matchH.pinyin[0]}: {matchH.viMeaning.split(";")[0]})
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {lastResult.mistakes > 0 && (
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="secondary" onClick={() => setPadMode("animation")}>
                            Xem animation thứ tự nét
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => setPadMode("step")}>
                            Luyện lại từng nét
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-start gap-2 rounded-lg bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-jade)]" />
                    <p>
                      Giới hạn kỹ thuật: Bảng viết kiểm tra thứ tự và hướng nét gần đúng dựa trên tọa độ hình học từ dữ liệu Make Me a Hanzi (Arphic Public License). Hệ thống không chấm điểm thẩm mỹ thư pháp.
                    </p>
                  </div>
                </Card>
                </div>

                <Card className="space-y-3">
                  <h3 className="text-sm font-semibold">Cấu tạo chữ và ghi nhớ</h3>
                  {currentIllustration && (
                    <div className="max-w-lg">
                      <VisualAssetFigure
                        assetId={currentIllustration.assetId}
                        assetPath={currentIllustration.assetPath}
                        altVi={`Minh họa cấu tạo chữ ${currentHanzi.char}`}
                        aspectClass="aspect-[16/10]"
                      />
                    </div>
                  )}
                  <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="font-semibold text-[var(--brand-jade)]">
                      1. Nguồn gốc chữ Hán có căn cứ (Unihan / Make Me a Hanzi)
                    </p>
                    <p className="mt-1 text-[var(--text-primary)]">
                      {currentIllustration?.attestedOriginVi ?? currentHanzi.attestedAnalysis}
                    </p>
                  </div>
                  {currentIllustration && (
                    <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                      <p className="font-semibold text-[var(--text-primary)]">
                        2. Phân tích cấu tạo hiện đại
                      </p>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        {currentIllustration.modernStructureVi}
                      </p>
                    </div>
                  )}
                  {(currentIllustration?.mnemonicTipVi || currentHanzi.pedagogicalMnemonic) && (
                    <div className="rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                      <p className="font-semibold text-[var(--text-primary)]">
                        3. Mẹo liên tưởng phục vụ ghi nhớ (tách biệt với sử tự)
                      </p>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        {currentIllustration?.mnemonicTipVi ?? currentHanzi.pedagogicalMnemonic}
                      </p>
                    </div>
                  )}

                  {currentHanzi.confusableChars.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold">Chữ dễ nhầm:</span>
                      {currentHanzi.confusableChars.map((cc) => (
                        <Button
                          key={cc}
                          size="sm"
                          variant="secondary"
                          onClick={() => selectChar(cc)}
                        >
                          <span className="font-hanzi text-base">{cc}</span>
                        </Button>
                      ))}
                    </div>
                  )}

                  {currentHanzi.vocabIds.length > 0 && (
                    <div className="text-xs">
                      <p className="font-semibold">Từ vựng tiêu biểu chứa chữ {currentHanzi.char}:</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {currentHanzi.vocabIds.slice(0, 6).map((vid) => {
                          const v = vocabMap.get(vid);
                          if (!v) return null;
                          return (
                            <Badge key={vid} tone="neutral">
                              {v.simplified} ({v.pinyinDisplay}): {v.viMeaning}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </Card>

                {history.length > 0 && (
                  <Card padding="sm">
                    <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                      Lịch sử luyện viết gần đây
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {history.slice(0, 10).map((h, i) => (
                        <Badge key={`${h.char}-${i}`} tone={h.mistakes === 0 ? "jade" : "amber"}>
                          <span className="font-hanzi text-sm">{h.char}</span> ({h.mode}, nhầm {h.mistakes})
                        </Badge>
                      ))}
                    </div>
                  </Card>
                )}
              </>
            ) : (
              <Card>Đang nạp danh mục chữ Hán...</Card>
            )}
          </div>
        </div>
      )}
      {tab === "families" && (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={familyKindFilter === "all" ? "primary" : "secondary"}
              onClick={() => setFamilyKindFilter("all")}
            >
              Tất cả ({componentFamilies.length || PHONETIC_FAMILIES.length})
            </Button>
            <Button
              size="sm"
              variant={familyKindFilter === "phonetic" ? "primary" : "secondary"}
              onClick={() => setFamilyKindFilter("phonetic")}
            >
              Họ gợi âm ({componentFamilies.filter((f) => f.familyKind === "phonetic").length})
            </Button>
            <Button
              size="sm"
              variant={familyKindFilter === "semantic" ? "primary" : "secondary"}
              onClick={() => setFamilyKindFilter("semantic")}
            >
              Họ gợi nghĩa ({componentFamilies.filter((f) => f.familyKind === "semantic").length})
            </Button>
            <input
              type="search"
              value={familyQuery}
              onChange={(e) => setFamilyQuery(e.target.value)}
              placeholder="Tìm thành phần (青, 马, 氵, 忄...), chữ Hán, nghĩa..."
              className="min-w-[200px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
            />
          </Card>

          {componentFamilies.length > 0
            ? componentFamilies
                .filter((f) => {
                  if (familyKindFilter !== "all" && f.familyKind !== familyKindFilter) return false;
                  const q = familyQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    f.component.includes(q) ||
                    f.coreMeaningVi.toLowerCase().includes(q) ||
                    f.members.some(
                      (m) =>
                        m.char.includes(q) ||
                        m.pinyin.toLowerCase().includes(q) ||
                        m.viMeaning.toLowerCase().includes(q)
                    )
                  );
                })
                .slice(0, 40)
                .map((fam) => (
                  <Card key={fam.id} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-hanzi text-3xl font-bold text-[var(--brand-jade)]">
                          {fam.component}
                        </span>
                        {fam.basePinyin && (
                          <span className="text-sm font-semibold">({fam.basePinyin})</span>
                        )}
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {fam.coreMeaningVi}
                        </span>
                      </div>
                      <Badge tone={fam.familyKind === "phonetic" ? "amber" : "jade"}>
                        {fam.familyKind === "phonetic" ? "Họ gợi âm" : "Họ gợi nghĩa"} · {fam.members.length} chữ
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{fam.explanationVi}</p>
                    <p className="rounded-md bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-muted)]">
                      Lưu ý sư phạm: {fam.cautionVi}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {fam.members.map((m) => (
                        <button
                          key={`${fam.id}-${m.char}`}
                          type="button"
                          onClick={() => {
                            selectChar(m.char);
                            setTab("lab");
                          }}
                          className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left hover:border-[var(--brand-jade)]"
                        >
                          <div className="flex items-baseline justify-between">
                            <span className="font-hanzi text-2xl font-bold">{m.char}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-[var(--brand-jade)]">{m.pinyin}</span>
                              <Badge tone="neutral">HSK {m.hskLevel}</Badge>
                            </div>
                          </div>
                          <p className="mt-1 text-xs font-medium text-[var(--text-primary)]">{m.viMeaning}</p>
                          {m.otherComponent && (
                            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                              Ghép thêm <span className="font-hanzi font-semibold">{m.otherComponent}</span> ({m.otherComponentRoleVi})
                            </p>
                          )}
                          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                            Từ mẫu: <span className="font-hanzi">{m.sampleWordZh}</span> ({m.sampleWordPinyin}) - {m.sampleWordVi}
                          </p>
                        </button>
                      ))}
                    </div>
                  </Card>
                ))
            : PHONETIC_FAMILIES.map((fam) => (
                <Card key={fam.phonetic} className="space-y-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-hanzi text-3xl font-bold text-[var(--brand-jade)]">
                      {fam.phonetic}
                    </span>
                    <span className="text-sm font-semibold">({fam.baseReading})</span>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">{fam.noteVi}</p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {fam.members.map((m) => (
                      <button
                        key={m.char}
                        type="button"
                        onClick={() => {
                          selectChar(m.char);
                          setTab("lab");
                        }}
                        className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left hover:border-[var(--brand-jade)]"
                      >
                        <div className="flex items-baseline justify-between">
                          <span className="font-hanzi text-2xl font-bold">{m.char}</span>
                          <span className="text-xs font-semibold text-[var(--brand-jade)]">{m.pinyin}</span>
                        </div>
                        <p className="mt-1 text-xs">{m.radicalNoteVi}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Ví dụ: {m.exampleVi}</p>
                      </button>
                    ))}
                  </div>
                </Card>
              ))}
        </div>
      )}
      {tab === "illustrations" && (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "Tất cả minh họa"],
                ["pictographic", "Tượng hình"],
                ["ideographic", "Hội ý ghép chữ"],
                ["pictophonetic", "Hình thanh (Nghĩa + Âm)"],
                ["confusable", "Cặp dễ viết nhầm"]
              ] as Array<["all" | IllustratedHanzi["illustrationKind"], string]>
            ).map(([k, lbl]) => (
              <Button
                key={k}
                size="sm"
                variant={illKindFilter === k ? "primary" : "secondary"}
                onClick={() => setIllKindFilter(k)}
              >
                {lbl}
              </Button>
            ))}
          </Card>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredIllustrations.map((ill) => (
              <Card key={ill.id} padding="sm" className="flex flex-col justify-between gap-2.5">
                <VisualAssetFigure
                  assetId={ill.assetId}
                  assetPath={ill.assetPath}
                  altVi={`Minh họa chữ ${ill.char}`}
                  showAttribution={false}
                  aspectClass="aspect-[16/10]"
                />
                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-hanzi text-2xl font-bold text-[var(--brand-jade)]">{ill.char}</span>
                    <Badge tone="neutral">HSK {ill.hskLevel}</Badge>
                  </div>
                  <p className="font-medium text-[var(--text-primary)]">{ill.modernStructureVi}</p>
                  <p className="text-[var(--text-secondary)]">{ill.mnemonicTipVi}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    selectChar(ill.char);
                    setTab("lab");
                  }}
                >
                  Luyện viết chữ {ill.char}
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
