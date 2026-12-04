import React, { useEffect, useMemo, useRef, useState } from "react";
import { EyeOff, Headphones, Mic, Plus, Square } from "lucide-react";
import { db, type ExternalListeningRecord } from "@db/hanpathDb";
import { useAppState } from "@ui/context/AppStateContext";
import { normalizeChineseInput } from "@domain/curriculum/lessonEngine";
import type { HskLevel, ListeningTask } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

const MODE_LABELS: Record<ListeningTask["mode"], string> = {
  tone_id: "Nhận diện thanh điệu",
  word_id: "Nhận diện từ",
  sentence_comp: "Nghe hiểu câu",
  dialogue_comp: "Nghe hội thoại",
  passage_comp: "Nghe đoạn văn",
  long_talk: "Nghe bài nói dài",
  dictation: "Nghe chép chính tả",
  shadowing: "Shadowing",
  hsk_section: "Đề nghe HSK"
};

export const ListeningStudioPage: React.FC = () => {
  const { prefs, updatePrefs } = useAppState();
  const [tasks, setTasks] = useState<ListeningTask[]>([]);
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string>("");
  const [examMode, setExamMode] = useState<boolean>(false);
  const [showTranscript, setShowTranscript] = useState<boolean>(false);
  const [rate, setRate] = useState<number>(0.9);
  const [dictationInput, setDictationInput] = useState<string>("");
  const [dictationChecked, setDictationChecked] = useState<boolean | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedExam, setSubmittedExam] = useState<boolean>(false);
  const [shadowRecording, setShadowRecording] = useState<boolean>(false);
  const [shadowAudioUrl, setShadowAudioUrl] = useState<string | null>(null);
  const [extLogs, setExtLogs] = useState<ExternalListeningRecord[]>([]);
  const [extForm, setExtForm] = useState({
    sourceLabel: "",
    hskLevel: prefs.currentEstimatedLevel,
    minutes: 20,
    comprehensionEstimatePct: 75,
    notes: ""
  });
  const [statusMsg, setStatusMsg] = useState("");

  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    void Promise.all([
      fetch("/data/listenings.json").then((r) => r.json() as Promise<ListeningTask[]>),
      db.externalListening.orderBy("recordedAt").reverse().toArray()
    ]).then(([ls, ext]) => {
      setTasks(ls);
      setExtLogs(ext);
      if (ls[0]) setSelectedId(ls[0].id);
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
    setShowTranscript(false);
    setDictationInput("");
    setDictationChecked(null);
    setAnswers({});
    setSubmittedExam(false);
    setShadowAudioUrl(null);
  }, [current?.id, examMode]);

  const handleCheckDictation = async () => {
    if (!current) return;
    const ok =
      normalizeChineseInput(dictationInput) === normalizeChineseInput(current.transcriptZh);
    setDictationChecked(ok);
    setShowTranscript(true);
    if (!ok) {
      const now = new Date().toISOString();
      await db.errors.put({
        id: `err-listen-dict-${current.id}`,
        module: "listening",
        category: "hanzi_mistake",
        hskLevel: current.hskLevel,
        originalInput: dictationInput || "(bỏ trống)",
        correctedAnswer: current.transcriptZh,
        explanationVi: `Chính tả câu nghe: ${current.transcriptZh} (${current.transcriptVi})`,
        relatedKnowledgeId: current.id,
        relatedKnowledgeLabel: current.titleVi,
        occurrences: 1,
        detectedAt: now,
        nextReviewAt: now,
        status: "open"
      });
    }
  };

  const handleLogExternal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extForm.sourceLabel.trim()) return;
    const rec: ExternalListeningRecord = {
      id: `ext-li-${Date.now()}`,
      sourceLabel: extForm.sourceLabel.trim(),
      hskLevel: extForm.hskLevel,
      minutes: extForm.minutes,
      comprehensionEstimatePct: extForm.comprehensionEstimatePct,
      notes: extForm.notes.trim(),
      recordedAt: new Date().toISOString()
    };
    await db.externalListening.put(rec);
    await db.studyLogs.add({
      dateKey: rec.recordedAt.slice(0, 10),
      minutes: rec.minutes,
      module: "listening_external",
      itemsReviewed: 1,
      correctCount: 1,
      skillDimension: "listening_recognition"
    });
    setExtLogs((prev) => [rec, ...prev]);
    setExtForm({ ...extForm, sourceLabel: "", notes: "" });
    setStatusMsg("Đã ghi nhận kết quả tự luyện nghe bên ngoài vào hồ sơ học tập.");
  };

  const toggleShadowRecord = async () => {
    if (shadowRecording) {
      recRef.current?.stop();
      setShadowRecording(false);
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
        setShadowAudioUrl(URL.createObjectURL(new Blob(chunksRef.current, { type: "audio/webm" })));
      };
      recRef.current = rec;
      rec.start();
      setShadowRecording(true);
    } catch {
      setStatusMsg("Không mở được micro để shadowing. Em vẫn có thể nghe và nhẩm theo bình thường.");
    }
  };

  const canRevealTranscript = (!examMode && showTranscript) || (examMode && submittedExam);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Xưởng luyện nghe"
        subtitle="Đủ dạng bài nghe HSK, nghe chép chính tả, shadowing, điều chỉnh tốc độ, ẩn transcript khi thi và nhật ký tự luyện nghe bên ngoài."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={prefs.includeListening ? "secondary" : "primary"}
              onClick={() => void updatePrefs({ includeListening: !prefs.includeListening })}
            >
              <Headphones className="h-3.5 w-3.5" />
              {prefs.includeListening ? "Đang bật trong lịch ngày" : "Đã tắt khỏi lịch ngày"}
            </Button>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium">
              <input
                type="checkbox"
                checked={examMode}
                onChange={(e) => setExamMode(e.target.checked)}
                className="accent-[var(--accent-seal)]"
              />
              <EyeOff className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              Chế độ thi (khóa transcript trước khi nộp)
            </label>
          </div>
        }
      />

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] px-4 py-2 text-xs font-medium text-[var(--brand-jade)]"
        >
          {statusMsg}
        </div>
      )}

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
        <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {filtered.slice(0, 80).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                current?.id === t.id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <Badge tone="jade">HSK {t.hskLevel}</Badge>
                <span className="text-[11px] text-[var(--text-muted)]">{MODE_LABELS[t.mode]}</span>
              </div>
              <p className="mt-1 text-sm font-semibold">{t.titleVi}</p>
            </button>
          ))}
        </div>

        <div className="space-y-4 lg:col-span-8">
          {current ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h2 className="text-base font-bold">{current.titleVi}</h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Nguồn audio:{" "}
                    {current.audioSourceType === "tts"
                      ? "Giọng tổng hợp trình duyệt (TTS)"
                      : "Thu âm người bản ngữ"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-[var(--text-muted)]" htmlFor="audio-speed-select">
                    Tốc độ:
                  </label>
                  <select
                    id="audio-speed-select"
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 text-xs"
                  >
                    <option value={0.65}>0.65x (chậm)</option>
                    <option value={0.8}>0.8x</option>
                    <option value={0.9}>0.9x (chuẩn)</option>
                    <option value={1.1}>1.1x (nhanh)</option>
                  </select>
                  <AudioButton
                    textZh={current.transcriptZh}
                    rate={rate}
                    audioType={current.audioSourceType}
                    label="Phát bài nghe"
                  />
                </div>
              </div>

              {current.mode === "dictation" && (
                <div className="space-y-2 rounded-lg bg-[var(--bg-canvas)] p-3.5">
                  <label className="block text-xs font-semibold" htmlFor="dictation-box">
                    Nghe chép chính tả tiếng Trung
                  </label>
                  <input
                    id="dictation-box"
                    type="text"
                    value={dictationInput}
                    onChange={(e) => setDictationInput(e.target.value)}
                    placeholder="Gõ lại chính xác câu em vừa nghe..."
                    className="font-hanzi w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-lg"
                  />
                  <Button size="sm" onClick={() => void handleCheckDictation()} disabled={!dictationInput.trim()}>
                    Kiểm tra chính tả
                  </Button>
                  {dictationChecked !== null && (
                    <CorrectiveFeedbackCard
                      isCorrect={dictationChecked}
                      userAnswer={dictationInput.trim()}
                      correctAnswer={current.transcriptZh}
                      correctAnswerPinyin={current.transcriptPinyin}
                      correctAnswerVi={current.transcriptVi}
                      explanationVi={
                        dictationChecked
                          ? "Nghe chép chính xác toàn bộ câu!"
                          : "Hãy đối chiếu chữ Hán, thanh điệu và dấu câu với transcript chuẩn bên trên."
                      }
                      onRetry={() => {
                        setDictationInput("");
                        setDictationChecked(null);
                      }}
                    />
                  )}
                </div>
              )}

              {current.mode === "shadowing" && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--bg-canvas)] p-3">
                  <Button
                    size="sm"
                    variant={shadowRecording ? "danger" : "secondary"}
                    onClick={() => void toggleShadowRecord()}
                  >
                    {shadowRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {shadowRecording ? "Dừng shadowing" : "Thu âm nhẩm theo (Shadowing)"}
                  </Button>
                  {shadowAudioUrl && <audio controls src={shadowAudioUrl} className="h-8" />}
                </div>
              )}

              {/* Câu hỏi kiểm tra nghe hiểu */}
              <div className="space-y-3">
                {current.questions.map((q) => {
                  const picked = answers[q.id];
                  const answered = picked !== undefined;
                  return (
                    <div key={q.id} className="space-y-2 rounded-lg bg-[var(--bg-canvas)] p-3.5">
                      <p className="text-sm font-semibold">{q.promptVi}</p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, idx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setAnswers((p) => ({ ...p, [q.id]: idx }));
                              if (!examMode) setShowTranscript(true);
                            }}
                            className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-xs ${
                              answered && (!examMode || submittedExam) && idx === q.correctIndex
                                ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                                : picked === idx
                                ? "border-[var(--brand-jade)] bg-[var(--bg-surface)] font-semibold"
                                : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {answered && (!examMode || submittedExam) && (
                        <CorrectiveFeedbackCard
                          isCorrect={picked === q.correctIndex}
                          promptVi={q.promptVi}
                          userAnswer={q.options[picked] ?? ""}
                          correctAnswer={q.options[q.correctIndex] ?? ""}
                          optionsMeta={q.optionsMeta}
                          explanationVi={q.explanationVi}
                          evidenceQuote={
                            q.evidenceQuoteZh
                              ? {
                                  zh: q.evidenceQuoteZh,
                                  pinyin: q.evidenceQuotePinyin ?? current.transcriptPinyin,
                                  vi: q.evidenceQuoteVi ?? current.transcriptVi
                                }
                              : undefined
                          }
                          onRetry={() =>
                            setAnswers((p) => {
                              const next = { ...p };
                              delete next[q.id];
                              return next;
                            })
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                {examMode ? (
                  <Button
                    size="sm"
                    onClick={() => setSubmittedExam(true)}
                    disabled={submittedExam}
                  >
                    Nộp bài nghe và mở transcript
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowTranscript((v) => !v)}
                  >
                    {showTranscript ? "Ẩn transcript" : "Xem transcript và giải thích từ vựng"}
                  </Button>
                )}
              </div>

              {canRevealTranscript && (
                <div className="space-y-3 rounded-lg border border-[var(--brand-jade)]/40 bg-[var(--bg-canvas)] p-3.5">
                  <ChineseTextBlock
                    label="Transcript bài nghe & Giải thích song ngữ"
                    zh={current.transcriptZh}
                    pinyin={current.transcriptPinyin}
                    vi={current.transcriptVi}
                    mode="full"
                    allowModeToggle
                    showAudio
                  />
                  {current.vocabNotes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {current.vocabNotes.map((vn) => (
                        <Badge key={vn.word} tone="neutral">
                          {vn.word} ({vn.pinyin}): {vn.vi}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>
          ) : (
            <Card>Chọn một bài nghe bên trái để bắt đầu.</Card>
          )}

          {/* Ghi nhận tự luyện nghe bên ngoài */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold">Nhật ký tự luyện nghe bên ngoài</h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Nếu em tắt Nghe khỏi lịch học hằng ngày để tự nghe podcast, phim hoặc giáo trình ngoài, nhập thời lượng vào đây để hồ sơ theo dõi chính xác tiến độ 4 kỹ năng.
            </p>
            <form onSubmit={(e) => void handleLogExternal(e)} className="grid gap-2 sm:grid-cols-4">
              <input
                required
                placeholder="Nguồn nghe (Podcast, Youtube...)"
                value={extForm.sourceLabel}
                onChange={(e) => setExtForm({ ...extForm, sourceLabel: e.target.value })}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs sm:col-span-2"
              />
              <input
                type="number"
                min={5}
                max={240}
                value={extForm.minutes}
                onChange={(e) => setExtForm({ ...extForm, minutes: Number(e.target.value) })}
                aria-label="Số phút nghe"
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
              />
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5" />
                Lưu kết quả
              </Button>
            </form>
            {extLogs.length > 0 && (
              <div className="space-y-1 text-xs">
                {extLogs.slice(0, 4).map((l) => (
                  <div key={l.id} className="flex justify-between rounded bg-[var(--bg-canvas)] px-3 py-1.5">
                    <span>{l.sourceLabel}</span>
                    <span className="text-[var(--text-muted)]">
                      {l.minutes} phút · HSK {l.hskLevel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
