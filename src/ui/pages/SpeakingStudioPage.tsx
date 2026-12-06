import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, BookMarked, Mic, Square, MessageSquare } from "lucide-react";
import { db } from "@db/hanpathDb";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type { HskLevel, SpeakingTask } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";
import { PictureSpeakingPanel } from "@ui/components/PictureSpeakingPanel";
import { PlaybookQuickDrawer } from "@ui/components/PlaybookQuickDrawer";

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function createSpeechRecognition(): SpeechRecLike | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export const SpeakingStudioPage: React.FC = () => {
  const [studioTab, setStudioTab] = useState<"dialogue" | "picture">("dialogue");
  const [tasks, setTasks] = useState<SpeakingTask[]>([]);
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string>("");
  const [mode, setMode] = useState<"practice" | "exam">("practice");
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [transcriptSource, setTranscriptSource] = useState<"web_speech" | "manual_input">("manual_input");
  const [sttSupported, setSttSupported] = useState<boolean>(false);
  const [turns, setTurns] = useState<
    Array<{
      role: "tutor" | "learner";
      textZh: string;
      pinyin?: string;
      vi?: string;
      feedbackVi?: string;
      correctedText?: string;
      hasError?: boolean;
    }>
  >([]);
  const [prepLeft, setPrepLeft] = useState<number>(0);
  const [speakLeft, setSpeakLeft] = useState<number>(0);
  const [playbookOpen, setPlaybookOpen] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecRef = useRef<SpeechRecLike | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setSttSupported(createSpeechRecognition() !== null);
    void fetch("/data/speakings.json")
      .then((r) => r.json() as Promise<SpeakingTask[]>)
      .then((data) => {
        setTasks(data);
        if (data[0]) setSelectedId(data[0].id);
      });
  }, []);

  const filtered = useMemo(
    () => tasks.filter((t) => levelFilter === 0 || t.hskLevel === levelFilter),
    [tasks, levelFilter]
  );

  const current = useMemo(
    () => tasks.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [tasks, filtered, selectedId]
  );

  useEffect(() => {
    if (!current) return;
    setTurns([
      {
        role: "tutor",
        textZh: current.promptZh,
        pinyin: current.promptPinyin,
        vi: current.promptVi ?? current.scenarioVi
      }
    ]);
    setTranscript("");
    setAudioUrl(null);
    setMicError(null);
    setPrepLeft(current.prepSeconds);
    setSpeakLeft(current.speakSeconds);
  }, [current]);

  useEffect(() => {
    if (mode !== "exam" || !current) return;
    const id = window.setInterval(() => {
      setPrepLeft((p) => {
        if (p > 0) return p - 1;
        setSpeakLeft((s) => (s > 0 ? s - 1 : 0));
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, current]);

  const startRecording = async () => {
    setMicError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setMicError("Trình duyệt không hỗ trợ ghi âm micro. Em vẫn có thể nhập hoặc dán transcript để luyện phản xạ hội thoại.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioUrl(URL.createObjectURL(blob));
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);

      const stt = createSpeechRecognition();
      if (stt) {
        stt.lang = "zh-CN";
        stt.continuous = true;
        stt.interimResults = true;
        stt.onresult = (ev) => {
          const collected: string[] = [];
          for (let i = 0; i < ev.results.length; i++) {
            const first = ev.results[i]?.[0];
            if (first?.transcript) collected.push(first.transcript);
          }
          if (collected.length > 0) {
            setTranscript(collected.join(""));
            setTranscriptSource("web_speech");
          }
        };
        stt.onerror = () => {
          // Chuyển êm sang nhập tay nếu STT trình duyệt lỗi
        };
        speechRecRef.current = stt;
        stt.start();
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMicError(
          "Quyền truy cập micro đã bị từ chối. Hãy cấp quyền micro trên trình duyệt nếu muốn thu âm, hoặc nhập câu trả lời vào ô transcript bên dưới để luyện hội thoại không cần micro."
        );
      } else {
        setMicError("Không thể truy cập micro. Em có thể luyện phản xạ qua ô nhập transcript.");
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Bỏ qua
      }
    }
    setRecording(false);
  };

  const submitTurn = async () => {
    if (!current || !transcript.trim()) return;
    const text = transcript.trim();
    const evalRes = evaluateChineseWriting(text, {
      hskLevel: current.hskLevel,
      targetWords: [],
      minChars: 0,
      taskType: "make_sentence"
    });

    const hasError = evalRes.diagnostics.length > 0;
    const feedback =
      mode === "practice"
        ? hasError
          ? `Góp ý lượt nói: ${evalRes.diagnostics[0]?.explanationVi ?? ""} Em hãy nói lại theo gợi ý: "${evalRes.correctedText}"`
          : "Diễn đạt tự nhiên, rõ ý. Mời em tiếp tục trả lời câu hỏi tiếp theo."
        : undefined;

    const nextTurns: typeof turns = [
      ...turns,
      {
        role: "learner",
        textZh: text,
        feedbackVi: feedback,
        correctedText: hasError ? evalRes.correctedText : undefined,
        hasError
      }
    ];

    const followUpIdx = turns.filter((t) => t.role === "learner").length;
    const nextPrompt = current.followUpQuestionsZh[followUpIdx];
    const nextMeta = current.followUpQuestionsMeta?.[followUpIdx];
    if (nextPrompt && (mode === "practice" ? !hasError : true)) {
      nextTurns.push({
        role: "tutor",
        textZh: nextPrompt,
        pinyin: nextMeta?.pinyin,
        vi: nextMeta?.vi
      });
    }

    setTurns(nextTurns);
    setTranscript("");

    const now = new Date().toISOString();
    await db.speakingSessions.put({
      id: `sp-sess-${Date.now()}`,
      taskId: current.id,
      hskLevel: current.hskLevel,
      mode,
      transcript: text,
      transcriptSource,
      durationSeconds: Math.max(1, current.speakSeconds - speakLeft),
      turns: nextTurns,
      createdAt: now
    });

    if (hasError) {
      const firstErr = evalRes.diagnostics[0]!;
      await db.errors.put({
        id: `err-sp-${current.id}-${firstErr.category}`,
        module: "speaking",
        category:
          firstErr.category === "missing_content" || firstErr.category === "cohesion"
            ? "grammar_rule"
            : firstErr.category,
        hskLevel: current.hskLevel,
        originalInput: text,
        correctedAnswer: evalRes.correctedText,
        explanationVi: firstErr.explanationVi,
        relatedKnowledgeId: current.id,
        relatedKnowledgeLabel: current.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Xưởng luyện nói và giao tiếp"
        subtitle="Hội thoại đa lượt theo tình huống thực tế và nhiệm vụ thi nói HSKK. Không suy diễn điểm phát âm giả từ văn bản."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={studioTab === "dialogue" ? "primary" : "secondary"}
              onClick={() => setStudioTab("dialogue")}
            >
              Hội thoại & HSKK ({tasks.length})
            </Button>
            <Button
              size="sm"
              variant={studioTab === "picture" ? "primary" : "secondary"}
              onClick={() => setStudioTab("picture")}
            >
              Luyện nói theo hình ảnh (300)
            </Button>
            {studioTab === "dialogue" && (
              <>
                <Button
                  size="sm"
                  variant={mode === "practice" ? "primary" : "secondary"}
                  onClick={() => setMode("practice")}
                >
                  Chế độ luyện tập (sửa lỗi ngay)
                </Button>
                <Button
                  size="sm"
                  variant={mode === "exam" ? "danger" : "secondary"}
                  onClick={() => setMode("exam")}
                >
                  Chế độ thi (không ngắt lời)
                </Button>
              </>
            )}
          </div>
        }
      />

      {studioTab === "picture" ? (
        <PictureSpeakingPanel />
      ) : (
        <>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={levelFilter === 0 ? "primary" : "secondary"} onClick={() => setLevelFilter(0)}>
          Tất cả cấp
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

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 max-h-[600px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.slice(0, 80).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                current?.id === s.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <Badge tone="jade">HSK {s.hskLevel}</Badge>
                {s.hskkTier && <Badge tone="amber">HSKK {s.hskkTier}</Badge>}
              </div>
              <p className="mt-1 text-sm font-semibold">{s.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-8">
          {current ? (
            <>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <h2 className="text-base font-bold">{current.titleVi}</h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{current.scenarioVi}</p>
                  </div>
                  {mode === "exam" && (
                    <div className="flex gap-2">
                      <Badge tone="amber">Chuẩn bị: {prepLeft}s</Badge>
                      <Badge tone="seal">Nói: {speakLeft}s</Badge>
                    </div>
                  )}
                </div>

                {/* Khung hội thoại đa lượt */}
                <div className="space-y-2.5 rounded-xl bg-[var(--bg-canvas)] p-3.5">
                  {turns.map((t, i) => (
                    <div
                      key={i}
                      className={`space-y-2 rounded-lg p-3 text-sm ${
                        t.role === "tutor"
                          ? "border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                          : "border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--brand-jade)]">
                          {t.role === "tutor" ? "Đối thoại mẫu / Giáo viên" : "Câu nói của em"}
                        </span>
                        <AudioButton textZh={t.textZh} label="Nghe" />
                      </div>
                      <ChineseTextBlock
                        zh={t.textZh}
                        pinyin={t.pinyin}
                        vi={t.vi}
                        examLock={mode === "exam" && t.role === "tutor"}
                        mode="full"
                        size="sm"
                      />
                      {t.role === "learner" && t.feedbackVi && mode === "practice" && (
                        <CorrectiveFeedbackCard
                          isCorrect={!t.hasError}
                          userAnswer={t.textZh}
                          correctAnswer={t.correctedText}
                          explanationVi={`${t.feedbackVi} (Lưu ý: hệ thống chỉ kiểm tra câu chữ từ transcript, không tự chấm thanh điệu giọng thu âm.)`}
                          similarExamples={[
                            {
                              zh: current.sampleResponseZh,
                              pinyin: current.sampleResponsePinyin ?? "",
                              vi: current.sampleResponseVi
                            }
                          ]}
                        />
                      )}
                    </div>
                  ))}
                </div>

                {mode === "practice" && current.usefulPhrases.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    <p className="font-semibold text-[var(--text-muted)]">Cụm câu gợi ý theo trình độ:</p>
                    <div className="flex flex-wrap gap-2">
                      {current.usefulPhrases.map((p) => (
                        <div key={p.id} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 space-y-0.5">
                          <p className="font-hanzi text-sm font-medium">{p.zh}</p>
                          <PinyinText pinyin={p.pinyin} className="block text-[11px]" />
                          <p className="text-[var(--text-muted)]">{p.vi}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {micError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[var(--accent-seal)] bg-[var(--accent-seal-soft)] p-3 text-xs text-[var(--accent-seal)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{micError}</span>
                  </div>
                )}

                {!sttSupported && (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs text-[var(--text-secondary)]">
                    Trình duyệt hiện tại không hỗ trợ nhận dạng giọng nói trực tiếp (SpeechRecognition). Em vẫn có thể thu âm để tự nghe lại và nhập hoặc sửa transcript ở ô dưới.
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {!recording ? (
                    <Button size="sm" variant="secondary" onClick={() => void startRecording()}>
                      <Mic className="h-4 w-4" />
                      Thu âm lượt nói
                    </Button>
                  ) : (
                    <Button size="sm" variant="danger" onClick={stopRecording}>
                      <Square className="h-4 w-4" />
                      Dừng thu âm
                    </Button>
                  )}
                  {audioUrl && <audio controls src={audioUrl} className="h-8" aria-label="Bản thu âm lượt nói" />}
                </div>

                <div>
                  <label className="block text-xs font-medium" htmlFor="speaking-transcript-input">
                    Nội dung lời nói (transcript tự nhận dạng hoặc tự nhập/chỉnh sửa)
                  </label>
                  <textarea
                    id="speaking-transcript-input"
                    rows={3}
                    value={transcript}
                    onChange={(e) => {
                      setTranscript(e.target.value);
                      setTranscriptSource("manual_input");
                    }}
                    placeholder="Nhập hoặc sửa nội dung câu nói tiếng Trung của em tại đây..."
                    className="font-hanzi mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-base"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void submitTurn()} disabled={!transcript.trim()}>
                    <MessageSquare className="h-4 w-4" />
                    Gửi lượt nói
                  </Button>
                  {mode !== "exam" && (
                    <Button size="sm" variant="secondary" onClick={() => setPlaybookOpen(true)}>
                      <BookMarked className="h-4 w-4" />
                      Mở Playbook hỗ trợ
                    </Button>
                  )}
                </div>

                {mode === "practice" && (
                  <ChineseTextBlock
                    label="Câu trả lời mẫu tham khảo"
                    zh={current.sampleResponseZh}
                    pinyin={current.sampleResponsePinyin}
                    vi={current.sampleResponseVi}
                    mode="full"
                    allowModeToggle
                    showAudio
                    tone="jade"
                    size="sm"
                  />
                )}
              </Card>
            </>
          ) : (
            <Card>Chọn một nhiệm vụ nói bên trái để bắt đầu.</Card>
          )}
        </div>
      </div>
        </>
      )}
      <PlaybookQuickDrawer
        open={playbookOpen && mode !== "exam"}
        onClose={() => setPlaybookOpen(false)}
        examLock={mode === "exam"}
        initialFocus="story"
        onInsertChinese={(zh) => {
          setTranscript((prev) => (prev ? `${prev} ${zh}` : zh));
          setTranscriptSource("manual_input");
        }}
      />
    </div>
  );
};
