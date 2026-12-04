import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpenCheck, CheckCircle2, Mic, Square } from "lucide-react";
import { db } from "@db/hanpathDb";
import { evaluateChineseWriting } from "@domain/writing-evaluator/writingEvaluator";
import type { HskLevel, PictureSpeaking } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

type ExamAlignFilter = "all" | "practice_only" | "hskk_intermediate_part2" | "hskk_advanced_part3";

const ALIGN_LABELS: Record<PictureSpeaking["examAlignment"], string> = {
  practice_only: "Luyện tập giao tiếp",
  hskk_intermediate_part2: "Chuẩn HSKK Trung cấp phần 2",
  hskk_advanced_part3: "Chuẩn HSKK Cao cấp phần 3"
};

export const PictureSpeakingPanel: React.FC<{ initialLevel?: HskLevel | 0 }> = ({
  initialLevel = 0
}) => {
  const [items, setItems] = useState<PictureSpeaking[]>([]);
  const [levelFilter, setLevelFilter] = useState<HskLevel | 0>(initialLevel);
  const [alignFilter, setAlignFilter] = useState<ExamAlignFilter>("all");
  const [selectedId, setSelectedId] = useState<string>("");
  const [transcript, setTranscript] = useState("");
  const [showSample, setShowSample] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    msg: string;
    correctedText?: string;
  } | null>(null);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    fetch("/data/visual/picture-speaking.json")
      .then((r) => r.json() as Promise<PictureSpeaking[]>)
      .then((rows) => {
        setItems(rows);
        if (rows[0]) setSelectedId(rows[0].id);
      })
      .catch(() => setItems([]));
  }, []);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (levelFilter !== 0 && item.hskLevel !== levelFilter) return false;
      if (alignFilter !== "all" && item.examAlignment !== alignFilter) return false;
      return true;
    });
  }, [items, levelFilter, alignFilter]);

  const current = useMemo(
    () => filtered.find((x) => x.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  useEffect(() => {
    setTranscript("");
    setFeedback(null);
    setShowSample(false);
  }, [current?.id]);

  const toggleRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setFeedback({
        ok: false,
        msg: "Trình duyệt không hỗ trợ micro; em hãy nhập phần mình vừa nói bằng tiếng Trung vào ô bên dưới."
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setFeedback({
        ok: false,
        msg: "Không thể mở micro; em có thể tự đọc to rồi nhập lời nói tiếng Trung vào ô bên dưới để kiểm tra."
      });
    }
  };

  const handleSubmit = async () => {
    if (!current || !transcript.trim()) return;
    const text = transcript.trim();
    const evalRes = evaluateChineseWriting(text, {
      targetWords: current.suggestedWords.map((w) => w.word),
      minChars: 8,
      hskLevel: current.hskLevel,
      taskType: "description"
    });
    const firstErr = evalRes.diagnostics[0];
    setFeedback(
      firstErr
        ? {
            ok: false,
            msg: `${firstErr.explanationVi} (Lưu ý: chấm cấu trúc từ transcript, không chấm thanh điệu audio.)`,
            correctedText: evalRes.correctedText
          }
        : {
            ok: true,
            msg: `Diễn đạt rõ ràng (${evalRes.charCount} chữ Hán). So sánh thêm với bài mẫu bên dưới nếu muốn mở rộng câu.`
          }
    );

    const now = new Date().toISOString();
    await db.speakingSessions.put({
      id: `pic-sp-sess-${Date.now()}`,
      taskId: current.id,
      hskLevel: current.hskLevel,
      mode: current.examAlignment === "practice_only" ? "practice" : "exam",
      transcript: text,
      transcriptSource: "manual_input",
      durationSeconds: 30,
      turns: [{ role: "learner", textZh: text, feedbackVi: firstErr?.explanationVi }],
      createdAt: now
    });

    if (firstErr) {
      await db.errors.put({
        id: `err-psp-${current.id}-${firstErr.category}`,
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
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
        <select
          aria-label="Lọc theo chuẩn bài thi nói"
          value={alignFilter}
          onChange={(e) => setAlignFilter(e.target.value as ExamAlignFilter)}
          className="ml-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium"
        >
          <option value="all">Tất cả dạng ({items.length})</option>
          <option value="practice_only">Luyện tập giao tiếp (tất cả cấp)</option>
          <option value="hskk_intermediate_part2">Chuẩn HSKK Trung cấp phần 2</option>
          <option value="hskk_advanced_part3">Chuẩn HSKK Cao cấp phần 3</option>
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.slice(0, 80).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                current?.id === item.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <Badge tone="jade">HSK {item.hskLevel}</Badge>
                <Badge tone={item.examAlignment === "practice_only" ? "neutral" : "amber"}>
                  {ALIGN_LABELS[item.examAlignment]}
                </Badge>
              </div>
              <p className="mt-1 text-sm font-semibold">{item.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="space-y-4 lg:col-span-8">
          {current ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h2 className="text-base font-bold">{current.titleVi}</h2>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{current.promptVi}</p>
                </div>
                <Badge tone={current.examAlignment === "practice_only" ? "neutral" : "amber"}>
                  {ALIGN_LABELS[current.examAlignment]}
                </Badge>
              </div>

              <VisualAssetFigure
                assetId={current.assetId}
                assetPath={current.assetPath}
                altVi={current.titleVi}
                aspectClass="aspect-[16/10] max-w-xl"
              />

              <div className="flex flex-wrap gap-2">
                {current.suggestedWords.map((w) => (
                  <div
                    key={w.word}
                    className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                  >
                    <span className="font-hanzi text-sm font-semibold">{w.word}</span>
                    <PinyinText pinyin={w.pinyin} />
                    <span className="text-[var(--text-secondary)]">({w.vi})</span>
                    <AudioButton textZh={w.word} />
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-[var(--bg-canvas)] p-3 text-xs space-y-2">
                <p className="font-semibold text-[var(--text-secondary)]">Câu hỏi gợi ý dẫn dắt:</p>
                {(current.guidingQuestionsMeta ??
                  current.guidingQuestionsZh.map((q) => ({ zh: q, pinyin: "", vi: "" }))
                ).map((gq) => (
                  <ChineseTextBlock
                    key={gq.zh}
                    zh={gq.zh}
                    pinyin={gq.pinyin}
                    vi={gq.vi}
                    mode="full"
                    showAudio
                    size="sm"
                  />
                ))}
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={recording ? "danger" : "secondary"}
                    onClick={() => void toggleRecording()}
                  >
                    {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {recording ? "Dừng ghi âm" : "Ghi âm lời nói"}
                  </Button>
                  {audioUrl && <audio controls src={audioUrl} className="h-8" />}
                </div>

                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={3}
                  placeholder="Nhập câu trả lời tiếng Trung sau khi nhìn tranh..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-hanzi text-base"
                />

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void handleSubmit()} disabled={!transcript.trim()}>
                    <CheckCircle2 className="h-4 w-4" />
                    Kiểm tra diễn đạt
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setShowSample((s) => !s)}>
                    <BookOpenCheck className="h-4 w-4" />
                    {showSample ? "Ẩn bài mẫu" : "Xem bài mẫu tham khảo"}
                  </Button>
                </div>

                {feedback && (
                  <CorrectiveFeedbackCard
                    isCorrect={feedback.ok}
                    userAnswer={transcript.trim()}
                    correctAnswer={!feedback.ok ? feedback.correctedText : undefined}
                    explanationVi={feedback.msg}
                    similarExamples={[
                      {
                        zh: current.sampleResponseZh,
                        pinyin: current.sampleResponsePinyin,
                        vi: current.sampleResponseVi
                      }
                    ]}
                    onRetry={() => {
                      setTranscript("");
                      setFeedback(null);
                    }}
                  />
                )}

                {showSample && (
                  <ChineseTextBlock
                    label="Bài nói mẫu tham khảo"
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
              </div>
            </Card>
          ) : (
            <Card>Chưa có bài nói phù hợp bộ lọc hiện tại.</Card>
          )}
        </div>
      </div>
    </div>
  );
};
