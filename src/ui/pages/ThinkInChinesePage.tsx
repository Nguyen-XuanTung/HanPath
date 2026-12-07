import React, { useEffect, useMemo, useState } from "react";
import { Check, EyeOff, Layers, Plus, Sparkles } from "lucide-react";
import { db } from "@db/hanpathDb";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import type {
  ContextualChunk,
  HskLevel,
  MeaningExercise,
  ThinkInChineseScene
} from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

type ThinkTab = "layers" | "chunks" | "drills";

export const ThinkInChinesePage: React.FC = () => {
  const { prefs } = useAppState();
  const [tab, setTab] = useState<ThinkTab>("layers");

  // Tab 1: 7-Layer Context Scenes
  const [scenes, setScenes] = useState<ThinkInChineseScene[]>([]);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [openLayers, setOpenLayers] = useState<Record<string, boolean>>({
    context: true,
    original: true,
    chunks: true
  });
  const [sceneQuizChoice, setSceneQuizChoice] = useState<number | null>(null);

  // Tab 2: Sharded Contextual Chunks (5,000 total -> loaded ONLY per active HSK level!)
  const [chunkLevel, setChunkLevel] = useState<HskLevel>(prefs.currentEstimatedLevel);
  const [chunks, setChunks] = useState<ContextualChunk[]>([]);
  const [chunkQuery, setChunkQuery] = useState("");
  const [savedChunkIds, setSavedChunkIds] = useState<Record<string, boolean>>({});
  const [statusMsg, setStatusMsg] = useState("");

  // Tab 3: Meaning-Based Exercises (600)
  const [drills, setDrills] = useState<MeaningExercise[]>([]);
  const [drillIdx, setDrillIdx] = useState(0);
  const [independentPractice, setIndependentPractice] = useState(true);
  const [drillAnswer, setDrillAnswer] = useState<number | null>(null);

  useEffect(() => {
    void fetch("/data/discovery/think-in-chinese.json")
      .then((r) => (r.ok ? (r.json() as Promise<ThinkInChineseScene[]>) : []))
      .then(setScenes);
  }, []);

  useEffect(() => {
    if (tab !== "chunks") return;
    let active = true;
    void fetch(`/data/discovery/chunks-hsk${chunkLevel}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<ContextualChunk[]>) : []))
      .then((data) => {
        if (active) setChunks(data);
      });
    return () => {
      active = false;
    };
  }, [tab, chunkLevel]);

  useEffect(() => {
    if (tab !== "drills" || drills.length > 0) return;
    void fetch("/data/discovery/meaning-drills.json")
      .then((r) => (r.ok ? (r.json() as Promise<MeaningExercise[]>) : []))
      .then(setDrills);
  }, [tab, drills.length]);

  const activeScene = scenes[sceneIdx % Math.max(1, scenes.length)] ?? null;
  const activeDrill = drills[drillIdx % Math.max(1, drills.length)] ?? null;

  const filteredChunks = useMemo(() => {
    const q = chunkQuery.trim().toLowerCase();
    if (!q) return chunks.slice(0, 30);
    return chunks
      .filter(
        (c) =>
          c.zh.includes(q) ||
          c.pinyin.toLowerCase().includes(q) ||
          c.idiomaticVi.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [chunks, chunkQuery]);

  const handleSaveChunkToFsrs = async (chunkId: string, level: HskLevel, zh: string) => {
    const cards = seedEntityDimensions({
      entityType: "chunk",
      entityId: chunkId,
      hskLevel: level,
      includeListening: prefs.includeListening,
      includeWriting: false
    });
    for (const c of cards) {
      const ex = await db.fsrsCards.get(c.key);
      if (!ex) await db.fsrsCards.put(c);
    }
    setSavedChunkIds((p) => ({ ...p, [chunkId]: true }));
    setStatusMsg(`Đã lưu cả cụm "${zh}" vào hàng đợi ôn tập FSRS.`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Think in Chinese | Hiểu trực tiếp theo ngữ cảnh"
        subtitle="Rèn thói quen hiểu ý tưởng, quan hệ và cụm nghĩa tiếng Trung trực tiếp theo tình huống; giữ Pinyin và tiếng Việt làm công cụ mở linh hoạt theo nhu cầu."
      />

      {statusMsg && (
        <div className="rounded-lg border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/30 px-3 py-2 text-xs text-[var(--brand-jade)]">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={tab === "layers" ? "primary" : "secondary"} onClick={() => setTab("layers")}>
          <Layers className="h-3.5 w-3.5" /> Hiểu ngữ cảnh 7 lớp ({scenes.length})
        </Button>
        <Button size="sm" variant={tab === "chunks" ? "primary" : "secondary"} onClick={() => setTab("chunks")}>
          <Sparkles className="h-3.5 w-3.5" /> Kho cụm từ theo ngữ cảnh (HSK 1-6)
        </Button>
        <Button size="sm" variant={tab === "drills" ? "primary" : "secondary"} onClick={() => setTab("drills")}>
          Bài luyện hiểu ý 15 dạng ({drills.length || 600})
        </Button>
      </div>

      {/* TAB 1: 7-LAYER CONTEXT SCENE */}
      {tab === "layers" && activeScene && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Badge tone="jade">HSK {activeScene.hskLevel}</Badge>
              <span className="text-xs text-[var(--text-muted)]">
                Tình huống {sceneIdx + 1}/{scenes.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSceneIdx((i) => (i + 1) % scenes.length);
                  setSceneQuizChoice(null);
                }}
              >
                Tình huống khác
              </Button>
            </div>
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Mở bất kỳ lớp nào bạn muốn (không ép bấm qua lần lượt từng bước mới được xem nghĩa Việt):
          </p>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ["context", "Lớp 1: Bối cảnh & Hình ảnh"],
                ["original", "Lớp 2: Câu tiếng Trung gốc"],
                ["simple", "Lớp 3: Tiếng Trung đơn giản hơn"],
                ["chunks", "Lớp 4: Phân tích cụm nghĩa"],
                ["pinyin", "Lớp 5: Pinyin"],
                ["vi", "Lớp 6: Nghĩa Việt tự nhiên"],
                ["check", "Lớp 7: Kiểm tra hiểu ý"]
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setOpenLayers((p) => ({ ...p, [k]: !p[k] }))}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 font-medium ${
                  openLayers[k]
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {openLayers.context && (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <p className="font-semibold text-[var(--brand-jade)]">Lớp 1. Tình huống / Ngữ cảnh:</p>
              <p className="text-sm font-medium">{activeScene.contextVi}</p>
              {activeScene.assetPath && (
                <div className="max-w-md pt-1">
                  <VisualAssetFigure assetPath={activeScene.assetPath} altVi={activeScene.contextVi} aspectClass="aspect-[16/9]" />
                </div>
              )}
            </div>
          )}

          {openLayers.original && (
            <ChineseTextBlock
              label="Lớp 2 / 5 / 6. Câu tiếng Trung gốc"
              zh={activeScene.original.zh}
              pinyin={activeScene.original.pinyin}
              vi={activeScene.original.vi}
              mode={
                openLayers.pinyin && openLayers.vi
                  ? "full"
                  : openLayers.pinyin
                  ? "hanzi_pinyin"
                  : openLayers.vi
                  ? "hanzi_vi"
                  : "hanzi_only"
              }
              showAudio
              size="lg"
            />
          )}

          {openLayers.simple && activeScene.simpleChinese && (
            <ChineseTextBlock
              label="Lớp 3. Diễn đạt tiếng Trung đơn giản hơn (giữ ngữ cảnh)"
              zh={activeScene.simpleChinese.zh}
              pinyin={activeScene.simpleChinese.pinyin}
              vi={activeScene.simpleChinese.vi}
              mode={openLayers.pinyin || openLayers.vi ? "full" : "hanzi_only"}
              tone="jade"
              showAudio
              size="sm"
            />
          )}

          {openLayers.chunks && (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <p className="font-semibold text-[var(--brand-jade)]">Lớp 4. Hiểu theo từng cụm nghĩa (không ghép từng chữ):</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {activeScene.meaningChunks.map((mc) => (
                  <div key={mc.zh} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                    <p className="font-hanzi text-base font-bold">{mc.zh}</p>
                    <p className="font-semibold text-[var(--brand-jade)]">{mc.pinyin}</p>
                    <p className="font-medium">{mc.meaningVi}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{mc.roleNoteVi}</p>
                  </div>
                ))}
              </div>
              {activeScene.contrastPair && (
                <div className="grid gap-2 pt-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/25 p-2.5">
                    <p className="font-semibold text-[var(--brand-jade)]">Tình huống A: {activeScene.contrastPair.situationAVi}</p>
                    <ChineseTextBlock
                      zh={activeScene.contrastPair.sentenceA.zh}
                      pinyin={activeScene.contrastPair.sentenceA.pinyin}
                      vi={activeScene.contrastPair.sentenceA.vi}
                      showAudio
                      size="sm"
                    />
                  </div>
                  <div className="rounded-lg border border-[var(--accent-seal)]/45 bg-[var(--accent-seal-soft)]/20 p-2.5">
                    <p className="font-semibold text-[var(--accent-seal)]">Tình huống B: {activeScene.contrastPair.situationBVi}</p>
                    <ChineseTextBlock
                      zh={activeScene.contrastPair.sentenceB.zh}
                      pinyin={activeScene.contrastPair.sentenceB.pinyin}
                      vi={activeScene.contrastPair.sentenceB.vi}
                      showAudio
                      size="sm"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {openLayers.check && (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <p className="font-semibold">Lớp 7. Kiểm tra hiểu ý thông điệp:</p>
              <p className="font-medium">{activeScene.meaningCheck.promptVi}</p>
              <div className="space-y-1.5">
                {activeScene.meaningCheck.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSceneQuizChoice(idx)}
                    className={`block w-full cursor-pointer rounded-lg border px-3 py-2 text-left ${
                      sceneQuizChoice === idx
                        ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/35 font-semibold"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {sceneQuizChoice !== null && (
                <CorrectiveFeedbackCard
                  isCorrect={sceneQuizChoice === activeScene.meaningCheck.correctIndex}
                  promptVi={activeScene.meaningCheck.promptVi}
                  stimulusZh={activeScene.original.zh}
                  stimulusPinyin={activeScene.original.pinyin}
                  stimulusVi={activeScene.original.vi}
                  userAnswer={activeScene.meaningCheck.options[sceneQuizChoice]}
                  correctAnswer={activeScene.meaningCheck.options[activeScene.meaningCheck.correctIndex]}
                  explanationVi={activeScene.meaningCheck.explanationVi}
                  optionsMeta={activeScene.meaningCheck.optionsMeta}
                  similarExamples={[activeScene.meaningCheck.similarExample]}
                  onRetry={() => setSceneQuizChoice(null)}
                />
              )}
            </div>
          )}
        </Card>
      )}

      {/* TAB 2: CONTEXTUAL CHUNKS SHARDED HSK 1..6 */}
      {tab === "chunks" && (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center gap-2 text-xs">
            {([1, 2, 3, 4, 5, 6] as HskLevel[]).map((lv) => (
              <Button
                key={lv}
                size="sm"
                variant={chunkLevel === lv ? "primary" : "secondary"}
                onClick={() => setChunkLevel(lv)}
              >
                HSK {lv}
              </Button>
            ))}
            <input
              type="search"
              value={chunkQuery}
              onChange={(e) => setChunkQuery(e.target.value)}
              placeholder={`Tìm trong ${chunks.length} cụm HSK ${chunkLevel}...`}
              className="min-w-[180px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5"
            />
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredChunks.map((ch) => (
              <Card key={ch.id} className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone="jade">{ch.category}</Badge>
                    <p className="font-hanzi mt-1 text-xl font-bold">{ch.zh}</p>
                    <p className="font-semibold text-[var(--brand-jade)]">{ch.pinyin}</p>
                    <p className="font-semibold">{ch.idiomaticVi}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <AudioButton textZh={ch.zh} label="Nghe" />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleSaveChunkToFsrs(ch.id, ch.hskLevel, ch.zh)}
                    >
                      {savedChunkIds[ch.id] ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      Lưu cả cụm vào FSRS
                    </Button>
                  </div>
                </div>
                {ch.literalTrapVi && (
                  <p className="text-[var(--accent-seal)]">Lưu ý nghĩa cụm: {ch.literalTrapVi}</p>
                )}
                <ChineseTextBlock
                  zh={ch.primaryExample.zh}
                  pinyin={ch.primaryExample.pinyin}
                  vi={ch.primaryExample.vi}
                  size="sm"
                />
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MEANING-BASED EXERCISES (15 types, non-translation focus) */}
      {tab === "drills" && activeDrill && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone="jade">HSK {activeDrill.hskLevel}</Badge>
              <Badge tone="amber">{activeDrill.exerciseKind}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1">
                <input
                  type="checkbox"
                  checked={independentPractice}
                  onChange={(e) => setIndependentPractice(e.target.checked)}
                />
                <EyeOff className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                Tự luyện (ẩn Pinyin/Việt trước khi trả lời)
              </label>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDrillIdx((i) => i + 1);
                  setDrillAnswer(null);
                }}
              >
                Câu tiếp theo
              </Button>
            </div>
          </div>

          {activeDrill.assetPath && (
            <div className="max-w-lg">
              <VisualAssetFigure assetPath={activeDrill.assetPath} altVi={activeDrill.promptVi} aspectClass="aspect-[16/9]" />
            </div>
          )}

          <p className="text-sm font-bold">{activeDrill.promptVi}</p>

          {activeDrill.stimulusZh && (
            <ChineseTextBlock
              zh={activeDrill.stimulusZh}
              pinyin={activeDrill.stimulusPinyin}
              vi={activeDrill.stimulusVi}
              examLock={independentPractice && drillAnswer === null}
              mode={independentPractice && drillAnswer === null ? "hanzi_only" : "full"}
              showAudio
              size="md"
            />
          )}

          <div className="space-y-2">
            {activeDrill.options.map((opt, idx) => (
              <button
                key={opt}
                type="button"
                disabled={drillAnswer !== null}
                onClick={() => setDrillAnswer(idx)}
                className={`block w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-sm ${
                  drillAnswer === idx
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/35 font-semibold"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--brand-jade)]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          {drillAnswer !== null && (
            <CorrectiveFeedbackCard
              isCorrect={drillAnswer === activeDrill.correctIndex}
              promptVi={activeDrill.promptVi}
              stimulusZh={activeDrill.stimulusZh}
              stimulusPinyin={activeDrill.stimulusPinyin}
              stimulusVi={activeDrill.stimulusVi}
              userAnswer={activeDrill.options[drillAnswer] ?? ""}
              correctAnswer={activeDrill.options[activeDrill.correctIndex] ?? ""}
              explanationVi={activeDrill.explanationVi}
              optionsMeta={activeDrill.optionsMeta}
              similarExamples={[activeDrill.similarExample]}
              onRetry={() => setDrillAnswer(null)}
            />
          )}
        </Card>
      )}
    </div>
  );
};
