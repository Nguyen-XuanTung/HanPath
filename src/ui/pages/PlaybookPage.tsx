import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  BookMarked,
  Check,
  Clock,
  Hammer,
  History,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star
} from "lucide-react";
import { db, type UserTemplateRecord } from "@db/hanpathDb";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { validateTemplateComposition } from "@domain/playbook/templateSlotValidator";
import type {
  ConversationPlaybookScenario,
  EmergencyPhrase,
  GrammarPlaybookItem,
  HskLevel,
  IdeaBankItem,
  PersonalStoryTemplate,
  PlaybookMemoryDrill,
  SentencePlaybookGroup,
  SituationalDialogueItem,
  SpeakingWritingPlaybook,
  WritingSpeakingModel
} from "@domain/schemas";
import { useAppState } from "@ui/context/AppStateContext";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

type PlaybookTab =
  | "sentences"
  | "builder"
  | "grammar"
  | "speaking_writing_hskk"
  | "stories"
  | "conversations"
  | "ideas"
  | "my_templates";

const PAGE_LIMIT = 18;

export const PlaybookPage: React.FC = () => {
  const { prefs } = useAppState();
  const [tab, setTab] = useState<PlaybookTab>("sentences");
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [intentFilter, setIntentFilter] = useState<string>("all");
  const [onlyCorePriority, setOnlyCorePriority] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Lazy-loaded tab datasets
  const [sentences, setSentences] = useState<SentencePlaybookGroup[]>([]);
  const [grammars, setGrammars] = useState<GrammarPlaybookItem[]>([]);
  const [spWrHskk, setSpWrHskk] = useState<SpeakingWritingPlaybook[]>([]);
  const [emergency, setEmergency] = useState<EmergencyPhrase[]>([]);
  const [personalStories, setPersonalStories] = useState<PersonalStoryTemplate[]>([]);
  const [conversations, setConversations] = useState<ConversationPlaybookScenario[]>([]);
  const [ideas, setIdeas] = useState<IdeaBankItem[]>([]);
  const [extraDialogues, setExtraDialogues] = useState<SituationalDialogueItem[]>([]);
  const [writingModels, setWritingModels] = useState<WritingSpeakingModel[]>([]);
  const [extraDrills, setExtraDrills] = useState<PlaybookMemoryDrill[]>([]);
  const [myTemplates, setMyTemplates] = useState<UserTemplateRecord[]>([]);

  // Template Builder state (9-step workflow)
  const [builderId, setBuilderId] = useState<string>("spb-001");
  const [builderAction, setBuilderAction] = useState<string>("看中文故事");
  const [builderPlace, setBuilderPlace] = useState<string>("在图书馆");
  const [builderCustomInput, setBuilderCustomInput] = useState<string>("");
  const [builderBlindMode, setBuilderBlindMode] = useState(false);
  const [builderCheckResult, setBuilderCheckResult] = useState<ReturnType<typeof validateTemplateComposition> | null>(null);

  // Story editor state (Personal Story Bank)
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [storyDraftZh, setStoryDraftZh] = useState("");
  const [storyDraftPy, setStoryDraftPy] = useState("");
  const [storyDraftVi, setStoryDraftVi] = useState("");
  const [blindRetellId, setBlindRetellId] = useState<string | null>(null);

  // My Templates edit state
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [tplZh, setTplZh] = useState("");
  const [tplPy, setTplPy] = useState("");
  const [tplVi, setTplVi] = useState("");
  const [tplNotes, setTplNotes] = useState("");

  // Memory Mode / Drill state
  const [drillSentenceIdx, setDrillSentenceIdx] = useState<number>(0);
  const [drillSelectedOpt, setDrillSelectedOpt] = useState<string>("");
  const [drillSubmitted, setDrillSubmitted] = useState(false);

  // HSKK countdown timer
  const [hskkSecondsLeft, setHskkSecondsLeft] = useState<number>(0);

  const reloadTemplates = async () => {
    const rows = await db.userTemplates.filter((t) => !t.archived).toArray();
    setMyTemplates(rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  };

  useEffect(() => {
    void reloadTemplates();
    void fetch("/data/playbook/sentence-playbook.json")
      .then((r) => (r.ok ? (r.json() as Promise<SentencePlaybookGroup[]>) : []))
      .then((d) => setSentences(d));
  }, []);

  useEffect(() => {
    if (tab === "grammar" && grammars.length === 0) {
      void fetch("/data/playbook/grammar-playbook.json")
        .then((r) => (r.ok ? (r.json() as Promise<GrammarPlaybookItem[]>) : []))
        .then(setGrammars);
    } else if (tab === "speaking_writing_hskk" && spWrHskk.length === 0) {
      void Promise.all([
        fetch("/data/playbook/speaking-writing-hskk.json").then((r) =>
          r.ok
            ? (r.json() as Promise<{
                playbooks?: SpeakingWritingPlaybook[];
                emergencyKit?: EmergencyPhrase[];
              }>)
            : ({} as {
                playbooks?: SpeakingWritingPlaybook[];
                emergencyKit?: EmergencyPhrase[];
              })
        ),
        fetch("/data/playbook/writing-speaking-models.json")
          .then((r) => (r.ok ? (r.json() as Promise<WritingSpeakingModel[]>) : []))
          .catch(() => [] as WritingSpeakingModel[])
      ]).then(([d, models]) => {
        setSpWrHskk(d.playbooks ?? []);
        setEmergency(d.emergencyKit ?? []);
        setWritingModels(models);
      });
    } else if (tab === "stories" && personalStories.length === 0) {
      void fetch("/data/playbook/personal-story-bank.json")
        .then((r) => (r.ok ? (r.json() as Promise<PersonalStoryTemplate[]>) : []))
        .then(setPersonalStories);
    } else if (tab === "conversations" && (conversations.length === 0 || emergency.length === 0)) {
      void Promise.all([
        fetch("/data/playbook/conversation-playbook.json").then((r) =>
          r.ok ? (r.json() as Promise<ConversationPlaybookScenario[]>) : []
        ),
        fetch("/data/playbook/speaking-writing-hskk.json").then((r) =>
          r.ok
            ? (r.json() as Promise<{ emergencyKit?: EmergencyPhrase[] }>).then(
                (d) => d.emergencyKit ?? []
              )
            : []
        ),
        fetch("/data/playbook/situational-dialogues.json")
          .then((r) => (r.ok ? (r.json() as Promise<SituationalDialogueItem[]>) : []))
          .catch(() => [] as SituationalDialogueItem[])
      ]).then(([cp, em, dlg]) => {
        setConversations(cp);
        setEmergency(em);
        setExtraDialogues(dlg);
      });
    } else if (tab === "ideas" && ideas.length === 0) {
      void fetch("/data/playbook/idea-bank.json")
        .then((r) => (r.ok ? (r.json() as Promise<IdeaBankItem[]>) : []))
        .then(setIdeas);
    } else if (tab === "my_templates" && extraDrills.length === 0) {
      void fetch("/data/playbook/playbook-drills.json")
        .then((r) => (r.ok ? (r.json() as Promise<PlaybookMemoryDrill[]>) : []))
        .catch(() => [] as PlaybookMemoryDrill[])
        .then(setExtraDrills);
    }
  }, [tab, grammars.length, spWrHskk.length, personalStories.length, conversations.length, emergency.length, ideas.length, extraDrills.length]);

  useEffect(() => {
    if (hskkSecondsLeft <= 0) return;
    const t = window.setTimeout(() => setHskkSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [hskkSecondsLeft]);

  const intentOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sentences) {
      if (!map.has(s.functionTag)) map.set(s.functionTag, s.functionLabelVi);
    }
    return Array.from(map.entries());
  }, [sentences]);

  const filteredSentences = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sentences
      .filter((s) => {
        if (onlyCorePriority && !s.isCorePriority) return false;
        if (levelFilter > 0 && s.primaryHskLevel !== levelFilter) return false;
        if (intentFilter !== "all" && s.functionTag !== intentFilter) return false;
        if (
          q &&
          !s.titleVi.toLowerCase().includes(q) &&
          !s.tiers[0].exampleZh.includes(q) &&
          !s.tiers[0].exampleVi.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .slice(0, PAGE_LIMIT);
  }, [sentences, onlyCorePriority, levelFilter, intentFilter, searchTerm]);

  const saveToMyTemplates = async (params: {
    sourceTemplateId: string;
    category: UserTemplateRecord["category"];
    hskLevel: HskLevel;
    titleVi: string;
    zh: string;
    pinyin: string;
    vi: string;
    isFallback?: boolean;
  }) => {
    const now = new Date().toISOString();
    const id = `utpl-${params.sourceTemplateId}-${Date.now()}`;
    if (params.isFallback) {
      const prevFallbacks = await db.userTemplates.filter((t) => t.isFallback).toArray();
      await Promise.all(
        prevFallbacks.map((p) => db.userTemplates.put({ ...p, isFallback: false, updatedAt: now }))
      );
    }
    await db.userTemplates.put({
      id,
      sourceTemplateId: params.sourceTemplateId,
      category: params.category,
      hskLevel: params.hskLevel,
      titleVi: params.titleVi,
      zh: params.zh,
      pinyin: params.pinyin,
      vi: params.vi,
      notes: "",
      customSlots: [],
      familiarWords: [],
      isFavorite: Boolean(params.isFallback),
      isFallback: Boolean(params.isFallback),
      archived: false,
      previousVersions: [],
      createdAt: now,
      updatedAt: now
    });
    await reloadTemplates();
    setStatusMsg(`Đã lưu "${params.titleVi}" vào Bộ khung của tôi.`);
  };

  const savePlaybookToFsrs = async (id: string, level: HskLevel, label: string) => {
    const cards = seedEntityDimensions({
      entityType: "playbook",
      entityId: id,
      hskLevel: level,
      includeListening: prefs.includeListening,
      includeWriting: level >= 2
    });
    for (const c of cards) {
      const ex = await db.fsrsCards.get(c.key);
      if (!ex) await db.fsrsCards.put(c);
    }
    setStatusMsg(`Đã thêm "${label}" vào lịch ôn FSRS 8 chiều.`);
  };

  const builderTemplate = sentences.find((s) => s.id === builderId) ?? sentences[0] ?? null;
  const builtSentenceZh =
    builderCustomInput.trim() || `我${builderPlace}${builderAction}。`;

  const handleSaveEditedTemplate = async (record: UserTemplateRecord) => {
    const now = new Date().toISOString();
    const snapshot = {
      savedAt: record.updatedAt,
      zh: record.zh,
      pinyin: record.pinyin,
      vi: record.vi,
      notes: record.notes
    };
    await db.userTemplates.put({
      ...record,
      zh: tplZh.trim() || record.zh,
      pinyin: tplPy.trim() || record.pinyin,
      vi: tplVi.trim() || record.vi,
      notes: tplNotes,
      previousVersions: [snapshot, ...record.previousVersions].slice(0, 10),
      updatedAt: now
    });
    setEditingTemplateId(null);
    await reloadTemplates();
    setStatusMsg("Đã lưu phiên bản mới của khung cá nhân (giữ bản trước để khôi phục khi cần).");
  };

  const handleRestorePreviousVersion = async (record: UserTemplateRecord) => {
    const prev = record.previousVersions[0];
    if (!prev) return;
    const now = new Date().toISOString();
    await db.userTemplates.put({
      ...record,
      zh: prev.zh,
      pinyin: prev.pinyin,
      vi: prev.vi,
      notes: prev.notes,
      previousVersions: record.previousVersions.slice(1),
      updatedAt: now
    });
    await reloadTemplates();
    setStatusMsg("Đã khôi phục phiên bản trước đó của bộ khung.");
  };

  const activeMemoryItem = sentences[drillSentenceIdx % Math.max(1, sentences.length)] ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Chinese Playbook | Bộ khung tiếng Trung của tôi"
        subtitle="Chọn một khung chính hợp tai cho từng tình huống, lắp ghép câu theo slot và biến tấu linh hoạt thay vì học vẹt hàng trăm cấu trúc."
      />

      {statusMsg && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/35 px-3.5 py-2.5 text-xs font-medium text-[var(--brand-jade)]"
        >
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg("")}
            className="cursor-pointer font-bold underline"
          >
            Đóng
          </button>
          {extraDialogues.length > 0 && (
            <Card className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--brand-jade)]">
                  Kho hội thoại tình huống mở rộng ({extraDialogues.length} hội thoại thực tế)
                </h2>
                <Badge tone="jade">Theo 60 tình huống</Badge>
              </div>
              <div className="space-y-2">
                {extraDialogues.slice(0, 12).map((dlg) => (
                  <div key={dlg.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="jade">HSK {dlg.hskLevel}</Badge>
                      <span className="font-semibold">{dlg.titleVi}</span>
                    </div>
                    {dlg.turns.slice(0, 2).map((t, ti) => (
                      <ChineseTextBlock key={ti} label={`Vai ${t.speaker}`} zh={t.zh} pinyin={t.pinyin} vi={t.vi} showAudio size="sm" />
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Điều hướng nội bộ Playbook */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Chuyên mục Playbook">
        {(
          [
            ["sentences", "Khung câu (300)", BookMarked],
            ["builder", "Xưởng tạo câu", Hammer],
            ["grammar", "Ngữ pháp thực dụng (60)", Sparkles],
            ["speaking_writing_hskk", "Nói, Viết & HSKK", MessageSquare],
            ["stories", "Story Bank (42)", BookMarked],
            ["conversations", "Hội thoại & Cứu nguy", ShieldAlert],
            ["ideas", "Ý tưởng (800)", Lightbulb],
            ["my_templates", `Của tôi (${myTemplates.length}) & Luyện nhớ`, Star]
          ] as Array<[PlaybookTab, string, React.ComponentType<{ className?: string }>]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              tab === id
                ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--brand-jade)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 1. SENTENCE PLAYBOOK */}
      {tab === "sentences" && (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm mục đích (sở thích, dự định, điều kiện...) hoặc chữ Hán..."
              className="min-w-[200px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5"
            />
            <select
              aria-label="Lọc mục đích giao tiếp"
              value={intentFilter}
              onChange={(e) => setIntentFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
            >
              <option value="all">Mọi mục đích (29 nhóm)</option>
              {intentOptions.map(([tag, label]) => (
                <option key={tag} value={tag}>
                  {label}
                </option>
              ))}
            </select>
            {[0, 1, 2, 3, 4, 5, 6].map((lv) => (
              <Button
                key={lv}
                size="sm"
                variant={levelFilter === lv ? "primary" : "secondary"}
                onClick={() => setLevelFilter(lv)}
              >
                {lv === 0 ? "Mọi cấp" : `HSK ${lv}`}
              </Button>
            ))}
            <Button
              size="sm"
              variant={onlyCorePriority ? "primary" : "secondary"}
              onClick={() => setOnlyCorePriority((v) => !v)}
            >
              Lộ trình cốt lõi HSK 2-3 (80 khung)
            </Button>
          </Card>

          <div className="space-y-4">
            {filteredSentences.map((grp) => (
              <Card key={grp.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="jade">HSK {grp.primaryHskLevel}</Badge>
                      <Badge tone="neutral">{grp.functionLabelVi}</Badge>
                    </div>
                    <h2 className="mt-1 text-base font-bold">{grp.titleVi}</h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        void saveToMyTemplates({
                          sourceTemplateId: grp.id,
                          category: "sentence",
                          hskLevel: grp.primaryHskLevel,
                          titleVi: grp.titleVi,
                          zh: grp.tiers[0].exampleZh,
                          pinyin: grp.tiers[0].examplePinyin,
                          vi: grp.tiers[0].exampleVi,
                          isFallback: true
                        })
                      }
                    >
                      <Check className="h-3.5 w-3.5" /> Đặt làm khung chính
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void savePlaybookToFsrs(grp.id, grp.primaryHskLevel, grp.titleVi)}
                    >
                      Lưu ôn FSRS
                    </Button>
                  </div>
                </div>

                <p className="text-xs text-[var(--text-secondary)]">
                  <strong>Chức năng cả cụm:</strong> {grp.coreRuleVi}
                </p>

                <div className="grid gap-2.5 lg:grid-cols-3">
                  {grp.tiers.map((t) => (
                    <div
                      key={t.tier}
                      className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                    >
                      <p className="font-semibold text-[var(--brand-jade)]">{t.labelVi}</p>
                      <p className="font-hanzi text-sm font-medium">{t.patternZh}</p>
                      <ChineseTextBlock
                        zh={t.exampleZh}
                        pinyin={t.examplePinyin}
                        vi={t.exampleVi}
                        mode="full"
                        showAudio
                        size="sm"
                      />
                    </div>
                  ))}
                </div>

                <details className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                  <summary className="cursor-pointer font-semibold text-[var(--accent-seal)]">
                    Lỗi thường gặp & cách sửa đúng
                  </summary>
                  <div className="mt-2 space-y-2">
                    <p>{grp.commonMistakeVi}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <ChineseTextBlock
                        label="Chưa đúng"
                        zh={grp.wrongZh}
                        pinyin={grp.wrongPinyin}
                        vi={grp.commonMistakeVi}
                        tone="seal"
                        size="sm"
                        autoAnnotateFallback={false}
                      />
                      <ChineseTextBlock
                        label="Câu đúng chuẩn"
                        zh={grp.correctZh}
                        pinyin={grp.correctPinyin}
                        vi={grp.correctVi}
                        tone="jade"
                        showAudio
                        size="sm"
                      />
                    </div>
                  </div>
                </details>
              </Card>
            ))}
          </div>
          {extraDialogues.length > 0 && (
            <Card className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--brand-jade)]">
                  Kho hội thoại tình huống mở rộng ({extraDialogues.length} hội thoại thực tế)
                </h2>
                <Badge tone="jade">Theo 60 tình huống</Badge>
              </div>
              <div className="space-y-2">
                {extraDialogues.slice(0, 12).map((dlg) => (
                  <div key={dlg.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="jade">HSK {dlg.hskLevel}</Badge>
                      <span className="font-semibold">{dlg.titleVi}</span>
                    </div>
                    {dlg.turns.slice(0, 2).map((t, ti) => (
                      <ChineseTextBlock key={ti} label={`Vai ${t.speaker}`} zh={t.zh} pinyin={t.pinyin} vi={t.vi} showAudio size="sm" />
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* 2. TEMPLATE BUILDER (9-step interactive slot composer) */}
      {tab === "builder" && builderTemplate && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Xưởng lắp ghép khung câu 9 bước</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Chọn mục đích, ghép từng slot ngữ pháp, kiểm tra lỗi tương thích và luyện nhớ không nhìn khung.
              </p>
            </div>
            <Button
              size="sm"
              variant={builderBlindMode ? "primary" : "secondary"}
              onClick={() => setBuilderBlindMode((b) => !b)}
            >
              {builderBlindMode ? "Đang bật chế độ Không nhìn khung" : "Bước 9: Luyện không nhìn khung"}
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="text-xs font-semibold" htmlFor="tb-purpose">
                1-2. Chọn khung theo mục đích
              </label>
              <select
                id="tb-purpose"
                value={builderTemplate.id}
                onChange={(e) => {
                  setBuilderId(e.target.value);
                  setBuilderCheckResult(null);
                }}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs"
              >
                {sentences.slice(0, 60).map((s) => (
                  <option key={s.id} value={s.id}>
                    [HSK {s.primaryHskLevel}] {s.functionLabelVi}: {s.titleVi}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold" htmlFor="tb-place">
                3-4. Slot Nơi chốn (đặt trước động từ)
              </label>
              <select
                id="tb-place"
                value={builderPlace}
                onChange={(e) => {
                  setBuilderPlace(e.target.value);
                  setBuilderCheckResult(null);
                }}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs"
              >
                {["在图书馆", "在宿舍", "在咖啡店", "在教室", "在公园里", "在家"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold" htmlFor="tb-action">
                4. Slot Hành động / Tân ngữ
              </label>
              <select
                id="tb-action"
                value={builderAction}
                onChange={(e) => {
                  setBuilderAction(e.target.value);
                  setBuilderCheckResult(null);
                }}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs"
              >
                {[
                  "看中文故事",
                  "写自己的小项目",
                  "买两本中文书",
                  "听一段汉语播客",
                  "喝一杯热茶",
                  "复习今天的新词"
                ].map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!builderBlindMode && (
            <ChineseTextBlock
              label="3. Ví dụ tham khảo của khung"
              zh={builderTemplate.tiers[0].exampleZh}
              pinyin={builderTemplate.tiers[0].examplePinyin}
              vi={builderTemplate.tiers[0].exampleVi}
              mode="full"
              showAudio
              size="sm"
            />
          )}

          <div>
            <label className="text-xs font-semibold" htmlFor="tb-custom-input">
              5-6. Tự điền hoặc chỉnh sửa câu hoàn chỉnh (hoặc gõ từ của riêng bạn)
            </label>
            <input
              id="tb-custom-input"
              type="text"
              value={builderCustomInput}
              onChange={(e) => {
                setBuilderCustomInput(e.target.value);
                setBuilderCheckResult(null);
              }}
              placeholder={`Mặc định từ slot: ${builtSentenceZh}`}
              className="font-hanzi mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-base"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AudioButton textZh={builtSentenceZh} label="7. Nghe câu đã ghép" />
            <Button
              size="sm"
              onClick={() =>
                setBuilderCheckResult(
                  validateTemplateComposition({
                    sentenceZh: builtSentenceZh,
                    hskLevel: builderTemplate.primaryHskLevel
                  })
                )
              }
            >
              8. Kiểm tra tương thích slot & lỗi
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void saveToMyTemplates({
                  sourceTemplateId: builderTemplate.id,
                  category: "custom",
                  hskLevel: builderTemplate.primaryHskLevel,
                  titleVi: `Tự ghép: ${builderTemplate.titleVi}`,
                  zh: builtSentenceZh,
                  pinyin: builderTemplate.tiers[0].examplePinyin,
                  vi: `Câu tự ghép theo khung "${builderTemplate.titleVi}"`
                })
              }
            >
              Lưu vào Khung của tôi
            </Button>
          </div>

          {builderCheckResult && (
            <CorrectiveFeedbackCard
              isCorrect={builderCheckResult.ok}
              userAnswer={builtSentenceZh}
              correctAnswer={builderCheckResult.suggestedFixZh}
              correctAnswerVi={builderCheckResult.suggestedFixVi}
              explanationVi={
                builderCheckResult.ok
                  ? `Không phát hiện lỗi trật tự địa điểm, lượng từ hoặc 二/两. ${builderCheckResult.uncertaintyNoteVi}`
                  : `${builderCheckResult.issuesVi.join(" ")} ${builderCheckResult.uncertaintyNoteVi}`
              }
              onRetry={() => {
                setBuilderCustomInput("");
                setBuilderCheckResult(null);
              }}
            />
          )}
        </Card>
      )}

      {/* 3. GRAMMAR PLAYBOOK */}
      {tab === "grammar" && (
        <div className="space-y-3">
          {grammars.slice(0, 24).map((g) => (
            <Card key={g.id} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{g.titleVi}</h2>
                <Badge tone="jade">HSK {g.hskLevel}</Badge>
              </div>
              <p className="font-hanzi text-xs font-semibold text-[var(--brand-jade)]">
                Khung: {g.patternFormula}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">{g.situationVi}</p>
              <ChineseTextBlock
                zh={g.memorableFrameZh}
                pinyin={g.memorableFramePinyin}
                vi={g.memorableFrameVi}
                mode="full"
                showAudio
                size="sm"
              />
              <details className="text-xs">
                <summary className="cursor-pointer font-semibold text-[var(--brand-jade)]">
                  Cách biến tấu, lỗi người Việt & đối chiếu dễ nhầm
                </summary>
                <div className="mt-2 space-y-1.5 rounded-lg bg-[var(--bg-canvas)] p-2.5">
                  <p>
                    <strong>Lỗi hay gặp:</strong> {g.vietnameseTrapVi}
                  </p>
                  <p>
                    <strong>So sánh ({g.comparison.vsPattern}):</strong> {g.comparison.diffVi}
                  </p>
                  {g.relatedGrammarIds && g.relatedGrammarIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {g.relatedGrammarIds.map((gid) => (
                        <Link
                          key={gid}
                          to={`/grammar?id=${gid}`}
                          className="inline-flex items-center rounded border border-[var(--brand-jade)]/45 bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-jade)] hover:bg-[var(--brand-jade-soft)]/30"
                        >
                          Mở trong Cẩm nang ngữ pháp ({gid})
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            </Card>
          ))}
          {extraDialogues.length > 0 && (
            <Card className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--brand-jade)]">
                  Kho hội thoại tình huống mở rộng ({extraDialogues.length} hội thoại thực tế)
                </h2>
                <Badge tone="jade">Theo 60 tình huống</Badge>
              </div>
              <div className="space-y-2">
                {extraDialogues.slice(0, 12).map((dlg) => (
                  <div key={dlg.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="jade">HSK {dlg.hskLevel}</Badge>
                      <span className="font-semibold">{dlg.titleVi}</span>
                    </div>
                    {dlg.turns.slice(0, 2).map((t, ti) => (
                      <ChineseTextBlock key={ti} label={`Vai ${t.speaker}`} zh={t.zh} pinyin={t.pinyin} vi={t.vi} showAudio size="sm" />
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* 4. SPEAKING, HSK WRITING & HSKK */}
      {tab === "speaking_writing_hskk" && (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Clock className="h-4 w-4 text-[var(--brand-jade)]" />
              Đồng hồ luyện nói HSKK / viết HSK:{" "}
              <strong>{hskkSecondsLeft > 0 ? `${hskkSecondsLeft} giây` : "Sẵn sàng"}</strong>
            </span>
            <div className="flex gap-1.5">
              {[30, 60, 120].map((sec) => (
                <Button key={sec} size="sm" variant="secondary" onClick={() => setHskkSecondsLeft(sec)}>
                  Đếm {sec} giây
                </Button>
              ))}
              {hskkSecondsLeft > 0 && (
                <Button size="sm" variant="secondary" onClick={() => setHskkSecondsLeft(0)}>
                  Dừng
                </Button>
              )}
            </div>
          </Card>

          <div className="space-y-3">
            {spWrHskk.slice(0, 30).map((item) => (
              <Card key={item.id} className="space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge tone="jade">
                      {item.domain === "speaking"
                        ? "Speaking"
                        : item.domain === "hskk"
                        ? `HSKK ${item.hskkTier ?? ""}`
                        : "HSK 3.0 Writing"}
                    </Badge>
                    <Badge tone="neutral">HSK {item.hskLevel}</Badge>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Thời lượng: {item.timeBudgetSeconds} giây
                  </span>
                </div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">{item.titleVi}</h2>
                <p className="text-[var(--text-secondary)]">{item.examAlignmentNoteVi}</p>
                <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
                  <p className="font-semibold">Dàn ý nhanh:</p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[var(--text-secondary)]">
                    {item.outlineStepsVi.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                </div>
                {item.tiers[0] && (
                  <ChineseTextBlock
                    label="Bài mẫu & khung tham khảo"
                    zh={item.tiers[0].modelZh}
                    pinyin={item.tiers[0].modelPinyin}
                    vi={item.tiers[0].modelVi}
                    mode="full"
                    allowModeToggle
                    showAudio
                    size="sm"
                  />
                )}
              </Card>
            ))}
            {writingModels.length > 0 && (
              <Card className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[var(--brand-jade)]">
                    Kho bài mẫu Viết & Nói mở rộng ({writingModels.length} bài)
                  </h2>
                  <Badge tone="jade">Chủ đề HSK 1-6</Badge>
                </div>
                <div className="space-y-2">
                  {writingModels.slice(0, 15).map((wm) => (
                    <div key={wm.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <Badge tone="neutral">{wm.domain}</Badge>
                        <Badge tone="jade">HSK {wm.hskLevel}</Badge>
                        <span className="font-semibold">{wm.promptVi}</span>
                      </div>
                      <ChineseTextBlock
                        zh={wm.model.zh}
                        pinyin={wm.model.pinyin}
                        vi={wm.model.vi}
                        showAudio
                        size="sm"
                      />
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
          {extraDialogues.length > 0 && (
            <Card className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--brand-jade)]">
                  Kho hội thoại tình huống mở rộng ({extraDialogues.length} hội thoại thực tế)
                </h2>
                <Badge tone="jade">Theo 60 tình huống</Badge>
              </div>
              <div className="space-y-2">
                {extraDialogues.slice(0, 12).map((dlg) => (
                  <div key={dlg.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="jade">HSK {dlg.hskLevel}</Badge>
                      <span className="font-semibold">{dlg.titleVi}</span>
                    </div>
                    {dlg.turns.slice(0, 2).map((t, ti) => (
                      <ChineseTextBlock key={ti} label={`Vai ${t.speaker}`} zh={t.zh} pinyin={t.pinyin} vi={t.vi} showAudio size="sm" />
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* 5. PERSONAL STORY BANK (42 editable templates) */}
      {tab === "stories" && (
        <div className="space-y-4">
          {personalStories.map((st) => {
            const isEditing = editingStoryId === st.id;
            const isBlind = blindRetellId === st.id;
            return (
              <Card key={st.id} className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="jade">{st.categoryLabelVi}</Badge>
                    <Badge tone={st.isConfirmedUserContext ? "amber" : "neutral"}>
                      {st.isConfirmedUserContext ? "Khớp hồ sơ sinh viên & lập trình" : "Khung minh họa (tự sửa chi tiết)"}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditingStoryId(isEditing ? null : st.id);
                        setStoryDraftZh(st.easyVersion.zh);
                        setStoryDraftPy(st.easyVersion.pinyin);
                        setStoryDraftVi(st.easyVersion.vi);
                      }}
                    >
                      {isEditing ? "Đóng chỉnh sửa" : "Tùy chỉnh thành chuyện của tôi"}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setBlindRetellId(isBlind ? null : st.id)}
                    >
                      {isBlind ? "Hiện lại mẫu" : "Kể lại không nhìn mẫu"}
                    </Button>
                  </div>
                </div>

                <h2 className="text-sm font-bold text-[var(--text-primary)]">{st.titleVi}</h2>
                <p className="text-[var(--text-secondary)]">{st.placeholderGuideVi}</p>

                {isBlind ? (
                  <div className="space-y-2 rounded-xl border border-dashed border-[var(--brand-jade)] bg-[var(--bg-canvas)] p-3">
                    <p className="font-semibold text-[var(--brand-jade)]">
                      Gợi ý 4 bước để tự nói lại câu chuyện này (đã ẩn văn bản mẫu):
                    </p>
                    <ul className="list-disc pl-4 space-y-1">
                      {st.blindRetellCuesVi.map((cue, idx) => (
                        <li key={idx}>{cue}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <ChineseTextBlock
                    label="Phiên bản dễ nhớ"
                    zh={st.easyVersion.zh}
                    pinyin={st.easyVersion.pinyin}
                    vi={st.easyVersion.vi}
                    mode="full"
                    allowModeToggle
                    showAudio
                    size="sm"
                  />
                )}

                {isEditing && (
                  <div className="space-y-2 rounded-xl border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/20 p-3">
                    <label className="block font-semibold">Chỉnh sửa câu chuyện cá nhân (tiếng Trung)</label>
                    <textarea
                      rows={3}
                      value={storyDraftZh}
                      onChange={(e) => setStoryDraftZh(e.target.value)}
                      className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 text-sm"
                    />
                    <label className="block font-semibold">Ghi chú Pinyin & Nghĩa Việt</label>
                    <input
                      type="text"
                      value={storyDraftVi}
                      onChange={(e) => setStoryDraftVi(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 text-xs"
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        void saveToMyTemplates({
                          sourceTemplateId: st.id,
                          category: "personal_story",
                          hskLevel: st.hskLevel,
                          titleVi: st.titleVi,
                          zh: storyDraftZh,
                          pinyin: storyDraftPy,
                          vi: storyDraftVi
                        });
                        setEditingStoryId(null);
                      }}
                    >
                      Lưu câu chuyện cá nhân vào bộ nhớ
                    </Button>
                  </div>
                )}

                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-[var(--brand-jade)]">
                    Xem biến thể góc hỏi & cụm từ tái sử dụng
                  </summary>
                  <div className="mt-2 space-y-2">
                    {st.variationAngles.map((va, idx) => (
                      <ChineseTextBlock
                        key={idx}
                        label={va.focusVi}
                        zh={va.zh}
                        pinyin={va.pinyin}
                        vi={va.vi}
                        mode="full"
                        showAudio
                        size="sm"
                      />
                    ))}
                  </div>
                </details>
              </Card>
            );
          })}
        </div>
      )}

      {/* 6. CONVERSATION PLAYBOOK & EMERGENCY KIT */}
      {tab === "conversations" && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-[var(--accent-seal)]">
              Emergency Kit - Bộ câu cứu nguy khi bí hoặc chưa nghe kịp (45 mẫu)
            </h2>
            <div className="grid gap-2.5 md:grid-cols-2">
              {emergency.slice(0, 12).map((em) => (
                <div key={em.id} className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={em.allowedInExam ? "jade" : "neutral"}>
                      {em.allowedInExam ? "Hợp lệ trong thi nói" : "Giao tiếp thực tế"}
                    </Badge>
                    <span className="text-[11px] text-[var(--text-muted)]">{em.register}</span>
                  </div>
                  <ChineseTextBlock zh={em.zh} pinyin={em.pinyin} vi={em.vi} showAudio size="sm" />
                  <p className="text-[11px] text-[var(--text-secondary)]">{em.examPolicyNoteVi}</p>
                </div>
              ))}
            </div>
          </Card>

          {conversations.slice(0, 24).map((cp) => (
            <Card key={cp.id} className="space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge tone="jade">HSK {cp.hskLevel}</Badge>
                  <Badge tone="amber">Văn phong: {cp.register}</Badge>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">{cp.situationTag}</span>
              </div>
              <h2 className="text-sm font-bold">{cp.titleVi}</h2>
              <p className="text-[var(--text-secondary)]">{cp.contextVi}</p>
              <div className="space-y-1.5">
                {cp.lines.map((ln, idx) => (
                  <ChineseTextBlock
                    key={idx}
                    label={`Vai ${ln.speaker}`}
                    zh={ln.zh}
                    pinyin={ln.pinyin}
                    vi={ln.vi}
                    showAudio
                    size="sm"
                  />
                ))}
              </div>
              <div className="rounded-lg border border-[var(--accent-seal)]/35 bg-[var(--accent-seal-soft)]/15 p-2.5 space-y-1.5">
                <p className="font-semibold text-[var(--accent-seal)]">
                  Tình huống phát sinh: {cp.unexpectedTurn.situationVi}
                </p>
                <ChineseTextBlock
                  label="Đối phương nói"
                  zh={cp.unexpectedTurn.speakerLine.zh}
                  pinyin={cp.unexpectedTurn.speakerLine.pinyin}
                  vi={cp.unexpectedTurn.speakerLine.vi}
                  size="sm"
                />
                <ChineseTextBlock
                  label="Cách đáp lại gợi ý"
                  zh={cp.unexpectedTurn.suggestedReply.zh}
                  pinyin={cp.unexpectedTurn.suggestedReply.pinyin}
                  vi={cp.unexpectedTurn.suggestedReply.vi}
                  tone="jade"
                  showAudio
                  size="sm"
                />
              </div>
            </Card>
          ))}
          {extraDialogues.length > 0 && (
            <Card className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--brand-jade)]">
                  Kho hội thoại tình huống mở rộng ({extraDialogues.length} hội thoại thực tế)
                </h2>
                <Badge tone="jade">Theo 60 tình huống</Badge>
              </div>
              <div className="space-y-2">
                {extraDialogues.slice(0, 12).map((dlg) => (
                  <div key={dlg.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="jade">HSK {dlg.hskLevel}</Badge>
                      <span className="font-semibold">{dlg.titleVi}</span>
                    </div>
                    {dlg.turns.slice(0, 2).map((t, ti) => (
                      <ChineseTextBlock key={ti} label={`Vai ${t.speaker}`} zh={t.zh} pinyin={t.pinyin} vi={t.vi} showAudio size="sm" />
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* 7. IDEA BANK (800 items across 40 topics) */}
      {tab === "ideas" && (
        <div className="space-y-3">
          <Card padding="sm" className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm chủ đề (công nghệ, thời gian, học tập, ngủ, ẩm thực...)"
              className="min-w-[200px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5"
            />
            <span className="text-[var(--text-muted)]">Hiển thị nhanh từ kho {ideas.length} ý tưởng</span>
          </Card>
          {ideas
            .filter((it) => {
              const q = searchTerm.trim().toLowerCase();
              return (
                (!levelFilter || it.hskLevel === levelFilter) &&
                (!q ||
                  it.coreIdeaVi.toLowerCase().includes(q) ||
                  it.topicLabelVi.toLowerCase().includes(q) ||
                  it.simple.zh.includes(q))
              );
            })
            .slice(0, 20)
            .map((it) => (
              <Card key={it.id} className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="jade">{it.topicLabelVi}</Badge>
                  <Badge tone="neutral">HSK {it.hskLevel}</Badge>
                </div>
                <p className="text-sm font-bold">{it.coreIdeaVi}</p>
                <ChineseTextBlock
                  label="Diễn đạt đơn giản (HSK 2-3)"
                  zh={it.simple.zh}
                  pinyin={it.simple.pinyin}
                  vi={it.simple.vi}
                  showAudio
                  size="sm"
                />
                <ChineseTextBlock
                  label="Mở rộng nâng cao"
                  zh={it.upgraded.zh}
                  pinyin={it.upgraded.pinyin}
                  vi={it.upgraded.vi}
                  tone="jade"
                  size="sm"
                />
              </Card>
            ))}
        </div>
      )}

      {/* 8. MY TEMPLATES & MEMORY MODE PRACTICE */}
      {tab === "my_templates" && (
        <div className="space-y-5">
          {/* Template Practice & Memory Mode */}
          {activeMemoryItem && (
            <Card className="space-y-3 border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">
                  Luyện nhớ khung & Biến tấu ({activeMemoryItem.functionLabelVi})
                </h2>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setDrillSentenceIdx((i) => i + 1);
                    setDrillSelectedOpt("");
                    setDrillSubmitted(false);
                  }}
                >
                  Đổi khung luyện khác
                </Button>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {activeMemoryItem.variationDrill.promptVi}
              </p>
              <div className="space-y-1.5">
                {activeMemoryItem.variationDrill.options?.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={drillSubmitted}
                    onClick={() => setDrillSelectedOpt(opt)}
                    className={`font-hanzi block w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-sm ${
                      drillSelectedOpt === opt
                        ? "border-[var(--brand-jade)] bg-[var(--bg-surface)] font-semibold"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {!drillSubmitted ? (
                <Button
                  size="sm"
                  disabled={!drillSelectedOpt}
                  onClick={() => setDrillSubmitted(true)}
                >
                  Kiểm tra khung câu
                </Button>
              ) : (
                <CorrectiveFeedbackCard
                  isCorrect={drillSelectedOpt === activeMemoryItem.variationDrill.answer}
                  promptVi={activeMemoryItem.variationDrill.promptVi}
                  userAnswer={drillSelectedOpt}
                  correctAnswer={String(activeMemoryItem.variationDrill.answer)}
                  correctAnswerPinyin={activeMemoryItem.variationDrill.answerPinyin}
                  correctAnswerVi={activeMemoryItem.variationDrill.answerVi}
                  explanationVi={activeMemoryItem.variationDrill.explanationVi}
                  optionsMeta={activeMemoryItem.variationDrill.optionsMeta}
                  similarExamples={
                    activeMemoryItem.variationDrill.similarExample
                      ? [activeMemoryItem.variationDrill.similarExample]
                      : undefined
                  }
                  onRetry={() => {
                    setDrillSelectedOpt("");
                    setDrillSubmitted(false);
                  }}
                />
              )}
            </Card>
          )}

          {/* My Saved Personal Templates CRUD */}
          <div className="space-y-3">
            <h2 className="text-base font-bold">Bộ khung cá nhân đã lưu ({myTemplates.length})</h2>
            {myTemplates.length === 0 ? (
              <Card className="text-xs text-[var(--text-secondary)]">
                Chưa có khung cá nhân nào. Hãy chọn một khung ở tab "Khung câu (300)" và bấm "Đặt làm khung chính".
              </Card>
            ) : (
              myTemplates.map((tpl) => {
                const editing = editingTemplateId === tpl.id;
                return (
                  <Card key={tpl.id} className="space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {tpl.isFallback && <Badge tone="jade">Khung dự phòng mặc định</Badge>}
                        {tpl.category === "grammar" && <Badge tone="amber">Cẩm nang ngữ pháp</Badge>}
                        <Badge tone="neutral">HSK {tpl.hskLevel}</Badge>
                        <span className="font-bold text-sm">{tpl.titleVi}</span>
                        {tpl.category === "grammar" && tpl.sourceTemplateId && (
                          <Link
                            to={`/grammar?id=${tpl.sourceTemplateId}`}
                            className="text-[11px] font-semibold text-[var(--brand-jade)] hover:underline"
                          >
                            Mở bài ngữ pháp
                          </Link>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditingTemplateId(editing ? null : tpl.id);
                            setTplZh(tpl.zh);
                            setTplPy(tpl.pinyin);
                            setTplVi(tpl.vi);
                            setTplNotes(tpl.notes);
                          }}
                        >
                          {editing ? "Hủy" : "Sửa khung"}
                        </Button>
                        {tpl.previousVersions.length > 0 && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleRestorePreviousVersion(tpl)}
                          >
                            <History className="h-3.5 w-3.5" /> Khôi phục bản trước
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await db.userTemplates.put({
                              ...tpl,
                              archived: true,
                              updatedAt: new Date().toISOString()
                            });
                            await reloadTemplates();
                          }}
                        >
                          <Archive className="h-3.5 w-3.5" /> Lưu trữ
                        </Button>
                      </div>
                    </div>

                    <ChineseTextBlock
                      zh={tpl.zh}
                      pinyin={tpl.pinyin}
                      vi={tpl.vi}
                      mode="full"
                      allowModeToggle
                      showAudio
                      size="sm"
                    />

                    {editing && (
                      <div className="space-y-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3">
                        <label className="block font-semibold">Câu tiếng Trung</label>
                        <input
                          type="text"
                          value={tplZh}
                          onChange={(e) => setTplZh(e.target.value)}
                          className="font-hanzi w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm"
                        />
                        <label className="block font-semibold">Pinyin</label>
                        <input
                          type="text"
                          value={tplPy}
                          onChange={(e) => setTplPy(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                        />
                        <label className="block font-semibold">Nghĩa Việt</label>
                        <input
                          type="text"
                          value={tplVi}
                          onChange={(e) => setTplVi(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                        />
                        <label className="block font-semibold">Ghi chú cá nhân</label>
                        <input
                          type="text"
                          value={tplNotes}
                          onChange={(e) => setTplNotes(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                        />
                        <Button size="sm" onClick={() => void handleSaveEditedTemplate(tpl)}>
                          <RotateCcw className="h-3.5 w-3.5" /> Lưu phiên bản mới
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
          {extraDrills.length > 0 && (
            <p className="text-xs text-[var(--text-muted)]">
              Ngân hàng luyện nhớ khung & biến tấu mở rộng sẵn có: {extraDrills.length} bài tập bổ sung.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
