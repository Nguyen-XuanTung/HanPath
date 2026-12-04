import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, Check, ClipboardCopy, Eye, Sparkles, WifiOff } from "lucide-react";
import { db } from "@db/hanpathDb";
import {
  TUTOR_MODES,
  buildGeminiUltraPrompt,
  parseManualUltraPastedResponse,
  runOfflinePedagogicalTutor,
  type TutorLearnerContext,
  type TutorMode,
  type TutorResponse
} from "@domain/ai/aiProvider";
import type { HanziEntry, Lesson, VocabEntry } from "@domain/schemas";
import { fetchJsonSafe, isLocalDevHostname } from "@infra/sync/cloudSync";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { useAppState } from "@ui/context/AppStateContext";

type ProviderTab = "offline" | "manual_ultra" | "gemini_api";

interface ServerAiStatus {
  configured: boolean;
  model: string;
  costConsent: boolean;
  dailyRequestLimit: number;
  monthlyUsdCap: number;
  usedToday: number;
  estimatedUsdThisMonth: number;
}

const SAMPLE_QUERIES: Array<{ mode: TutorMode; query: string; label: string }> = [
  { mode: "analyze_sentence", query: "我把门关上了。", label: "Phân tích câu dùng 把" },
  { mode: "correct_sentence", query: "我昨天看二书。", label: "Sửa lỗi câu viết sai" },
  { mode: "analyze_hanzi", query: "明休好", label: "Chiết tự chữ Hán" },
  { mode: "teach_from_scratch", query: "朋友", label: "Tra nhanh 1 từ đơn" }
];

export const AiTutorPage: React.FC = () => {
  const { prefs } = useAppState();
  const [tab, setTab] = useState<ProviderTab>("offline");
  const [mode, setMode] = useState<TutorMode>("analyze_sentence");
  const [userQuery, setUserQuery] = useState("我把门关上了。");
  const [vocabList, setVocabList] = useState<VocabEntry[]>([]);
  const [hanziList, setHanziList] = useState<HanziEntry[]>([]);
  const [context, setContext] = useState<TutorLearnerContext>({
    currentLevel: prefs.currentEstimatedLevel,
    targetLevel: prefs.targetLevel,
    learnedVocabWords: [],
    unlearnedSampleWords: [],
    learnedGrammarTitles: [],
    recurringErrors: []
  });

  const [response, setResponse] = useState<TutorResponse | null>(null);
  const [revealAnswer, setRevealAnswer] = useState(false);

  // Cầu nối Gemini Ultra thủ công
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [pastedUltraText, setPastedUltraText] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  // Gemini API qua máy chủ cục bộ (chỉ hỗ trợ trên máy tính localhost)
  const localHostAvailable = isLocalDevHostname();
  const [serverStatus, setServerStatus] = useState<ServerAiStatus | null>(null);
  const [serverOffline, setServerOffline] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiMeta, setApiMeta] = useState<{ cached: boolean; costUsd: number } | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/data/vocab/hsk-all.json")
        .then((r) => (r.ok ? (r.json() as Promise<VocabEntry[]>) : []))
        .catch(() => [] as VocabEntry[]),
      fetch("/data/hanzi/hsk-all.json")
        .then((r) => (r.ok ? (r.json() as Promise<HanziEntry[]>) : []))
        .catch(() => [] as HanziEntry[]),
      fetch("/data/lessons.json")
        .then((r) => (r.ok ? (r.json() as Promise<Lesson[]>) : []))
        .catch(() => [] as Lesson[]),
      db.fsrsCards.toArray(),
      db.errors.where("status").notEqual("resolved").toArray(),
      db.lessonProgress.toArray()
    ]).then(([vocabs, hanzis, lessons, cards, errors, progresses]) => {
      if (!active) return;
      setVocabList(vocabs);
      setHanziList(hanzis);

      const vocabById = new Map(vocabs.map((v) => [v.id, v]));
      const learnedWords: string[] = [];
      for (const c of cards) {
        if (c.entityType === "vocab" && c.reps > 0) {
          const v = vocabById.get(c.entityId);
          if (v && !learnedWords.includes(v.simplified)) {
            learnedWords.push(v.simplified);
          }
        }
      }

      const unlearnedSamples = vocabs
        .filter((v) => v.hskLevel === prefs.currentEstimatedLevel && !learnedWords.includes(v.simplified))
        .slice(0, 10)
        .map((v) => v.simplified);

      const latestProgress = [...progresses].sort((a, b) =>
        b.lastStudiedAt.localeCompare(a.lastStudiedAt)
      )[0];
      const openLesson = latestProgress
        ? lessons.find((l) => l.id === latestProgress.lessonId)
        : undefined;

      setContext({
        currentLevel: prefs.currentEstimatedLevel,
        targetLevel: prefs.targetLevel,
        openLessonTitle: openLesson?.titleVi,
        learnedVocabWords: learnedWords.slice(0, 25),
        unlearnedSampleWords: unlearnedSamples,
        learnedGrammarTitles: lessons
          .filter((l) => l.hskLevel <= prefs.currentEstimatedLevel)
          .slice(0, 6)
          .map((l) => l.titleVi),
        recurringErrors: errors.sort((a, b) => b.occurrences - a.occurrences).slice(0, 8)
      });
    });

    if (localHostAvailable) {
      void fetchJsonSafe<ServerAiStatus>("/api/ai/config")
        .then((res) => {
          if (!active) return;
          if (res.ok && res.data && typeof res.data.configured === "boolean") {
            setServerStatus(res.data);
            setServerOffline(false);
          } else {
            setServerOffline(true);
          }
        })
        .catch(() => {
          if (active) setServerOffline(true);
        });
    } else {
      setServerOffline(true);
    }

    return () => {
      active = false;
    };
  }, [localHostAvailable, prefs.currentEstimatedLevel, prefs.targetLevel]);

  const generatedPrompt = useMemo(
    () => buildGeminiUltraPrompt({ mode, userQuery, context }),
    [mode, userQuery, context]
  );

  const handleRunOffline = () => {
    setRevealAnswer(false);
    const res = runOfflinePedagogicalTutor({
      mode,
      userQuery,
      context,
      vocabList,
      hanziList
    });
    setResponse(res);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setManualError("Trình duyệt không cho phép sao chép tự động. Em có thể bôi đen và Ctrl+C khung prompt.");
    }
  };

  const handleParseUltraPaste = () => {
    setManualError(null);
    setRevealAnswer(false);
    try {
      const parsed = parseManualUltraPastedResponse(pastedUltraText);
      setResponse(parsed);
    } catch (err) {
      setManualError(err instanceof Error ? err.message : "Không thể đọc phản hồi dán vào.");
    }
  };

  const handleCallGeminiApi = async () => {
    setApiError(null);
    setApiMeta(null);
    setRevealAnswer(false);
    setApiLoading(true);
    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: generatedPrompt,
          systemInstruction:
            "Em là giáo viên tiếng Trung cho người Việt. Giải thích ngắn gọn, rõ bản chất, không dùng em dash hay en dash, không emoji."
        })
      });
      const data = (await res.json()) as {
        text?: string;
        cached?: boolean;
        estimatedCostUsd?: number;
        error?: string;
      };
      if (!res.ok || !data.text) {
        throw new Error(data.error ?? "Không gọi được máy chủ Gemini API.");
      }
      setApiMeta({
        cached: Boolean(data.cached),
        costUsd: data.estimatedCostUsd ?? 0
      });
      const parsed = parseManualUltraPastedResponse(data.text);
      setResponse({
        ...parsed,
        provider: "gemini_api"
      });
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Không kết nối được máy chủ cục bộ /api/ai/tutor."
      );
    } finally {
      setApiLoading(false);
    }
  };

  const activeModeMeta = TUTOR_MODES.find((m) => m.id === mode);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gia sư tiếng Trung"
        subtitle="Hoạt động trọn vẹn ngoại tuyến bằng công cụ phân tích ngữ pháp tiếng Trung, kèm cầu nối Gemini Ultra thủ công và tùy chọn Gemini API có kiểm soát chi phí."
        actions={<Badge tone="jade">13 chế độ dạy</Badge>}
      />

      {/* Ngữ cảnh học viên lấy từ IndexedDB */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-subtle)]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <Badge tone="jade">HSK {context.currentLevel} hiện tại</Badge>
          <Badge tone="neutral">Mục tiêu HSK {context.targetLevel}</Badge>
          <span>Từ đã luyện: {context.learnedVocabWords.length}</span>
          <span>Lỗi chưa giải quyết: {context.recurringErrors.length}</span>
          {context.openLessonTitle && <span>Bài đang mở: {context.openLessonTitle}</span>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUERIES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setMode(s.mode);
                setUserQuery(s.query);
                setRevealAnswer(false);
              }}
              className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {s.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Chọn 3 cơ chế AI / Offline */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={tab === "offline" ? "primary" : "secondary"}
          size="sm"
          onClick={() => setTab("offline")}
        >
          <WifiOff className="h-3.5 w-3.5" />
          1. Phân tích ngoại tuyến (0 API)
        </Button>
        <Button
          variant={tab === "manual_ultra" ? "primary" : "secondary"}
          size="sm"
          onClick={() => setTab("manual_ultra")}
        >
          <ClipboardCopy className="h-3.5 w-3.5" />
          2. Cầu nối Google AI Ultra thủ công
        </Button>
        <Button
          variant={tab === "gemini_api" ? "primary" : "secondary"}
          size="sm"
          onClick={() => setTab("gemini_api")}
        >
          <Sparkles className="h-3.5 w-3.5" />
          3. Gemini API máy chủ cục bộ
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Cột chọn chế độ dạy */}
        <Card className="space-y-2 h-fit">
          <h2 className="text-sm font-semibold">Chọn chế độ gia sư (13 chế độ)</h2>
          <div className="grid gap-1.5">
            {TUTOR_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setRevealAnswer(false);
                }}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors ${
                  mode === m.id
                    ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/50"
                    : "border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="text-xs font-semibold text-[var(--text-primary)]">{m.labelVi}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{m.hintVi}</div>
              </button>
            ))}
          </div>
        </Card>

        {/* Cột thao tác chính */}
        <div className="space-y-5">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">{activeModeMeta?.labelVi}</h2>
                <p className="text-xs text-[var(--text-secondary)]">{activeModeMeta?.hintVi}</p>
              </div>
              <Badge tone="neutral">
                {tab === "offline"
                  ? "Ngoại tuyến"
                  : tab === "manual_ultra"
                    ? "Sao chép thủ công"
                    : "Gemini API"}
              </Badge>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tutor-query" className="text-xs font-medium text-[var(--text-secondary)]">
                Nhập từ, chữ Hán, câu tiếng Trung hoặc câu hỏi ngữ pháp
              </label>
              <textarea
                id="tutor-query"
                rows={3}
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Ví dụ: 我把门关上了。 hoặc giải thích 还是 và 或者"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            {tab === "offline" && (
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={handleRunOffline}>
                  <Bot className="h-4 w-4" />
                  Phân tích ngay (không cần mạng)
                </Button>
                <span className="text-xs text-[var(--text-muted)]">
                  Dùng bộ tách từ HSK 3.0, từ điển {vocabList.length.toLocaleString("vi-VN")} mục và trình kiểm tra lỗi viết cục bộ.
                </span>
              </div>
            )}

            {tab === "manual_ultra" && (
              <div className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold">
                    Bước 1: Sao chép prompt đã gắn đầy đủ hồ sơ học viên
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    HanPath không tự động đăng nhập hay lấy cookie của tài khoản Google AI Ultra. Em sao chép prompt dưới đây rồi dán sang tab Google AI Ultra của em.
                  </p>
                </div>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {generatedPrompt}
                </pre>
                <Button variant="secondary" size="sm" onClick={() => void handleCopyPrompt()}>
                  {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                  {copiedPrompt ? "Đã sao chép prompt" : "Sao chép prompt cho Google AI Ultra"}
                </Button>

                <div className="space-y-1.5 pt-2">
                  <label
                    htmlFor="manual-ultra-paste"
                    className="text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Bước 2: Dán câu trả lời từ Google AI Ultra để kiểm định định dạng
                  </label>
                  <textarea
                    id="manual-ultra-paste"
                    rows={4}
                    value={pastedUltraText}
                    onChange={(e) => setPastedUltraText(e.target.value)}
                    placeholder='Dán JSON {"summaryVi": "...", "socraticHintVi": "...", "fullRevealZh": "..."} hoặc văn bản giải thích vào đây'
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-xs"
                  />
                  {manualError && <p className="text-xs text-[var(--accent-seal)]">{manualError}</p>}
                  <Button size="sm" onClick={handleParseUltraPaste}>
                    Kiểm định và hiển thị phản hồi
                  </Button>
                </div>
              </div>
            )}

            {tab === "gemini_api" && (
              <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                {!localHostAvailable ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Chế độ máy chủ Gemini API chỉ chạy cục bộ trên máy tính cá nhân khi tự mở backend Node/Hono. Trên phiên bản cloud miễn phí, bạn hãy dùng tab{" "}
                    <strong>1. Phân tích ngoại tuyến</strong> hoặc{" "}
                    <strong>2. Cầu nối Google AI Ultra thủ công</strong> để không phát sinh phí API và không lộ khóa bí mật.
                  </p>
                ) : serverOffline ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Máy chủ cục bộ Hono (<code>npm run dev:server</code>) chưa bật. Em vẫn dùng chế độ Ngoại tuyến hoặc Cầu nối Gemini Ultra thủ công bình thường, hoặc vào{" "}
                    <Link to="/settings" className="underline text-[var(--brand-jade)]">
                      Cài đặt
                    </Link>{" "}
                    để cấu hình sau khi chạy máy chủ.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge tone={serverStatus?.configured ? "jade" : "seal"}>
                        {serverStatus?.configured ? "Đã lưu API key trên máy chủ" : "Chưa cấu hình API key"}
                      </Badge>
                      <Badge tone={serverStatus?.costConsent ? "jade" : "amber"}>
                        {serverStatus?.costConsent ? "Đã xác nhận chi phí" : "Chưa xác nhận chi phí"}
                      </Badge>
                      {serverStatus && (
                        <span className="text-[var(--text-muted)]">
                          Model: {serverStatus.model} | Hôm nay: {serverStatus.usedToday}/{serverStatus.dailyRequestLimit} lượt
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        onClick={() => void handleCallGeminiApi()}
                        disabled={apiLoading || !serverStatus?.configured || !serverStatus?.costConsent}
                      >
                        {apiLoading ? "Đang gọi Gemini API..." : "Gửi câu hỏi tới Gemini API"}
                      </Button>
                      <Link
                        to="/settings"
                        className="text-xs font-medium text-[var(--brand-jade)] underline"
                      >
                        Cấu hình khóa và giới hạn ngân sách
                      </Link>
                    </div>
                    {apiError && <p className="text-xs text-[var(--accent-seal)]">{apiError}</p>}
                    {apiMeta && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {apiMeta.cached
                          ? "Kết quả lấy từ bộ nhớ đệm cục bộ (chi phí $0)."
                          : `Chi phí ước tính cho lượt này: $${apiMeta.costUsd.toFixed(6)}.`}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </Card>

          {/* Vùng hiển thị kết quả phân tích */}
          {response && (
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Phản hồi từ gia sư</h3>
                <Badge tone="jade">
                  {response.provider === "offline_pedagogical"
                    ? "Phân tích ngoại tuyến"
                    : response.provider === "manual_ultra_validated"
                      ? "Gemini Ultra đã kiểm định"
                      : "Gemini API máy chủ"}
                </Badge>
              </div>

              <div className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                {response.summaryVi}
              </div>

              {response.socraticHintVi && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-sm dark:border-amber-900/40 dark:bg-amber-950/30">
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Gợi ý tự sửa trước
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">
                    {response.socraticHintVi}
                  </p>
                  {response.fullRevealZh && !revealAnswer && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-2.5"
                      onClick={() => setRevealAnswer(true)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Xem đáp án gợi ý đầy đủ
                    </Button>
                  )}
                </div>
              )}

              {response.fullRevealZh && (!response.socraticHintVi || revealAnswer) && (
                <div className="rounded-lg border border-[var(--brand-jade)]/30 bg-[var(--brand-jade-soft)]/30 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--brand-jade)]">
                      Câu tham khảo
                    </span>
                    <AudioButton textZh={response.fullRevealZh} />
                  </div>
                  <div className="mt-1 font-zh text-lg">{response.fullRevealZh}</div>
                </div>
              )}

              {response.sentenceBreakdown && (
                <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">
                    Phân tích cấu trúc câu chi tiết
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {response.sentenceBreakdown.segments.map((seg, idx) => (
                      <div
                        key={`${seg.word}-${idx}`}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-zh text-lg">{seg.word}</span>
                          <span className="text-xs text-[var(--brand-jade)]">{seg.pinyin}</span>
                        </div>
                        <div className="mt-1 text-xs text-[var(--text-secondary)]">
                          {seg.meaningVi}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                    <p>
                      <strong className="text-[var(--text-primary)]">Trật tự từ: </strong>
                      {response.sentenceBreakdown.wordOrderVi}
                    </p>
                    <p>
                      <strong className="text-[var(--text-primary)]">Nghĩa ghép sơ bộ: </strong>
                      {response.sentenceBreakdown.wholeSentenceVi}
                    </p>
                    {response.sentenceBreakdown.grammarNotesVi.map((note, idx) => (
                      <p key={idx}>
                        <strong className="text-[var(--text-primary)]">Điểm ngữ pháp: </strong>
                        {note}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {response.followUpDrillVi && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Bài luyện nối tiếp: </strong>
                  {response.followUpDrillVi}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
