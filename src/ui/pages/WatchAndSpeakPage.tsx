import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  Headphones,
  Mic,
  Plus,
  Square,
  Trash2,
  Video
} from "lucide-react";
import { db, type ContentStateRecord } from "@db/hanpathDb";
import { seedEntityDimensions } from "@domain/fsrs/fsrsEngine";
import { detectGrammarInText } from "@domain/grammar/grammarContextDetector";
import type { CuratedVideo, GrammarPoint, HskLevel, ShadowingToneItem } from "@domain/schemas";
import { loadGrammarIndex } from "@infra/data/grammarLoader";
import { useAppState } from "@ui/context/AppStateContext";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { CorrectiveFeedbackCard } from "@ui/components/CorrectiveFeedbackCard";
import { AudioButton, Badge, Button, Card, PageHeader } from "@ui/components/Primitives";
import { YouTubeEmbedPlayer } from "@ui/components/YouTubeEmbedPlayer";

const LEARN_STEPS_VI = [
  "1. Xem giới thiệu chủ đề & ngữ cảnh",
  "2. Nghe / xem lượt đầu để nắm ý chính",
  "3. Trả lời câu hỏi hiểu ý ngắn",
  "4. Xem lại phần chưa rõ với phụ đề YouTube (nếu video có CC)",
  "5. Học 5 cụm từ hữu ích rút từ chủ đề",
  "6. Nghe mẫu chậm & Shadowing nhắc lại",
  "7. Tự kể lại 2-3 câu hoặc dùng Playbook",
  "8. Ghi nhận trạng thái & chọn nội dung tiếp theo"
];

function formatVideoDuration(seconds: number | null, fallbackLabel: string): string {
  if (typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }
  return fallbackLabel;
}

export const WatchAndSpeakPage: React.FC = () => {
  const { videoId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { prefs } = useAppState();

  const [videos, setVideos] = useState<CuratedVideo[]>([]);
  const [shadowingPool, setShadowingPool] = useState<ShadowingToneItem[]>([]);
  const [grammarIndex, setGrammarIndex] = useState<GrammarPoint[]>([]);
  const [states, setStates] = useState<Map<string, ContentStateRecord>>(new Map());

  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [topicFilter, setTopicFilter] = useState<string>(searchParams.get("topic") ?? "all");
  const [onlyContentVerified, setOnlyContentVerified] = useState<boolean>(false);
  const [studyMode, setStudyMode] = useState<"enjoy" | "learn">("enjoy");
  const [sessionMins, setSessionMins] = useState<5 | 10 | 15 | 30>(10);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);
  const [savedChunks, setSavedChunks] = useState<Record<string, boolean>>({});
  const [shadowIdx, setShadowIdx] = useState<number>(0);
  const [notice, setNotice] = useState("");

  // Local opt-in MediaRecorder for Shadowing (never sent externally)
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/data/discovery/videos.json").then((r) => (r.ok ? (r.json() as Promise<CuratedVideo[]>) : [])),
      fetch("/data/discovery/shadowing-retell.json").then((r) =>
        r.ok ? (r.json() as Promise<ShadowingToneItem[]>) : []
      ),
      db.contentStates.toArray(),
      loadGrammarIndex().catch(() => [] as GrammarPoint[])
    ]).then(([vids, shd, stRows, grams]) => {
      if (!active) return;
      setVideos(vids);
      setShadowingPool(shd);
      setStates(new Map(stRows.map((s) => [s.key, s])));
      setGrammarIndex(grams);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeVideo = useMemo(
    () => (videoId ? videos.find((v) => v.id === videoId || v.youtubeVideoId === videoId) ?? null : null),
    [videos, videoId]
  );

  const verifiedContentCount = useMemo(
    () => videos.filter((v) => v.verificationLevel === "content_verified").length,
    [videos]
  );

  useEffect(() => {
    if (!activeVideo) return;
    setQuizAnswer(null);
    setActiveStep(0);
    const key = `video:${activeVideo.id}`;
    void db.contentStates.get(key).then(async (ex) => {
      const next: ContentStateRecord = ex
        ? {
            ...ex,
            consumptionStatus: ex.consumptionStatus === "watched" ? "watched" : "watching",
            updatedAt: new Date().toISOString()
          }
        : {
            key,
            contentType: "video",
            contentId: activeVideo.id,
            hskLevel: activeVideo.hskLevel,
            consumptionStatus: "watching",
            practiceStatus: "none",
            bookmarked: false,
            wantRevisit: false,
            collection: activeVideo.topicTag,
            lastPosition: { videoSeconds: 0 },
            updatedAt: new Date().toISOString()
          };
      await db.contentStates.put(next);
      setStates((p) => new Map(p).set(key, next));
    });
  }, [activeVideo]);

  const updateVideoState = async (patch: Partial<ContentStateRecord>) => {
    if (!activeVideo) return;
    const key = `video:${activeVideo.id}`;
    const ex = states.get(key);
    const next: ContentStateRecord = {
      key,
      contentType: "video",
      contentId: activeVideo.id,
      hskLevel: activeVideo.hskLevel,
      consumptionStatus: ex?.consumptionStatus ?? "watching",
      practiceStatus: ex?.practiceStatus ?? "none",
      bookmarked: ex?.bookmarked ?? false,
      wantRevisit: ex?.wantRevisit ?? false,
      collection: ex?.collection ?? activeVideo.topicTag,
      lastPosition: ex?.lastPosition ?? {},
      ...patch,
      updatedAt: new Date().toISOString()
    };
    await db.contentStates.put(next);
    setStates((p) => new Map(p).set(key, next));
  };

  const handleSaveChunk = async (zh: string, level: HskLevel) => {
    const id = `chunk-vid-${encodeURIComponent(zh)}`;
    const cards = seedEntityDimensions({
      entityType: "chunk",
      entityId: id,
      hskLevel: level,
      includeListening: prefs.includeListening,
      includeWriting: false
    });
    for (const c of cards) {
      const ex = await db.fsrsCards.get(c.key);
      if (!ex) await db.fsrsCards.put(c);
    }
    setSavedChunks((p) => ({ ...p, [zh]: true }));
    setNotice(`Đã lưu cụm "${zh}" vào hàng đợi ôn tập FSRS.`);
  };

  const startLocalRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("Trình duyệt không hỗ trợ ghi âm micro.");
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
        setRecordedUrl(URL.createObjectURL(blob));
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setMicError("Quyền micro chưa được cấp hoặc bị từ chối. Bản ghi không bao giờ tự gửi ra ngoài.");
    }
  };

  const stopLocalRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  // DETAIL VIDEO STUDIO
  if (activeVideo) {
    const st = states.get(`video:${activeVideo.id}`);
    const shadowItems = shadowingPool.filter((s) => s.kind !== "retell").slice(0, 24);
    const activeShadow = shadowItems[shadowIdx % Math.max(1, shadowItems.length)] ?? null;
    const retellItems = shadowingPool.filter((s) => s.kind === "retell");
    const activeRetell = retellItems[shadowIdx % Math.max(1, retellItems.length)] ?? null;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="secondary" onClick={() => navigate("/watch")}>
            <ChevronLeft className="h-4 w-4" />
            Quay lại Thư viện Video
          </Button>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant={studyMode === "enjoy" ? "primary" : "secondary"}
              onClick={() => setStudyMode("enjoy")}
            >
              Xem giải trí (không quiz)
            </Button>
            <Button
              size="sm"
              variant={studyMode === "learn" ? "primary" : "secondary"}
              onClick={() => setStudyMode("learn")}
            >
              Xem để học ({sessionMins} phút)
            </Button>
            <Button
              size="sm"
              variant={st?.consumptionStatus === "watched" ? "primary" : "secondary"}
              onClick={() =>
                void updateVideoState({
                  consumptionStatus: st?.consumptionStatus === "watched" ? "watching" : "watched"
                })
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {st?.consumptionStatus === "watched" ? "Đã xem" : "Đánh dấu đã xem"}
            </Button>
            <Button
              size="sm"
              variant={st?.bookmarked ? "primary" : "secondary"}
              onClick={() => void updateVideoState({ bookmarked: !st?.bookmarked })}
            >
              <Bookmark className="h-3.5 w-3.5" />
              {st?.bookmarked ? "Đã lưu" : "Lưu"}
            </Button>
          </div>
        </div>

        <Card className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="jade">
              HSK {activeVideo.hskLevel} ({activeVideo.levelBasis === "content_audited" ? "đã đối chiếu nội dung" : activeVideo.levelBasis === "title_explicit_hsk" ? "theo tiêu đề gốc" : "ước lượng theo kênh"})
            </Badge>
            <Badge tone={activeVideo.verificationLevel === "content_verified" ? "jade" : "amber"}>
              {activeVideo.verificationLevel === "content_verified" ? "Đã kiểm định nội dung bài học" : "Chỉ xác minh oEmbed · Xem giải trí"}
            </Badge>
            <Badge tone="neutral">{activeVideo.channelName}</Badge>
            <Badge tone="neutral">Thời lượng: {formatVideoDuration(activeVideo.durationSeconds, activeVideo.durationLabel)}</Badge>
            <Badge tone="amber">Tốc độ: {activeVideo.speechRate === "unverified" ? "chưa xác minh" : activeVideo.speechRate}</Badge>
            <Badge tone="neutral">Đã kiểm oEmbed: {activeVideo.lastCheckedAt}</Badge>
          </div>
          <h1 className="font-hanzi text-xl font-bold">{activeVideo.titleZh}</h1>
          <p className="text-sm font-semibold text-[var(--brand-jade)]">{activeVideo.titleVi}</p>
          <p className="text-xs text-[var(--text-secondary)]">{activeVideo.introVi}</p>
          {activeVideo.accentOrDialectNoteVi && (
            <p className="text-[11px] text-[var(--text-muted)]">{activeVideo.accentOrDialectNoteVi}</p>
          )}

          <YouTubeEmbedPlayer
            videoId={activeVideo.youtubeVideoId}
            titleVi={activeVideo.titleVi}
            canonicalUrl={activeVideo.canonicalUrl}
          />
          <p className="text-[11px] text-[var(--text-muted)]">{activeVideo.captionNoteVi}</p>
        </Card>

        {notice && (
          <div className="rounded-lg border border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/30 px-3 py-2 text-xs text-[var(--brand-jade)]">
            {notice}
          </div>
        )}

        {studyMode === "learn" && (
          <Card className="space-y-3 border-[var(--brand-jade)]/45">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Quy trình Xem để học 8 bước tùy chọn</h2>
              <div className="flex gap-1">
                {([5, 10, 15, 30] as const).map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={sessionMins === m ? "primary" : "secondary"}
                    onClick={() => setSessionMins(m)}
                  >
                    {m}p
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {LEARN_STEPS_VI.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 ${
                    activeStep === idx
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] font-semibold text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Phần học kèm theo (Tóm tắt nền, cụm từ, Shadowing, Retell) - không ép hoàn thành */}
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">
              {activeVideo.verificationLevel === "content_verified"
                ? "Tóm tắt nội dung & cụm từ trọng tâm"
                : "Bài luyện nói theo chủ đề (do HanPath biên soạn)"}
            </h2>
            {activeVideo.practiceMaterialOrigin === "hanpath_original_for_topic" && (
              <Badge tone="neutral">Ngữ liệu luyện tập theo chủ đề</Badge>
            )}
          </div>
          <ChineseTextBlock
            zh={activeVideo.scaffoldSummary.zh}
            pinyin={activeVideo.scaffoldSummary.pinyin}
            vi={activeVideo.scaffoldSummary.vi}
            showAudio
            size="sm"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {activeVideo.keyChunks.map((kc) => (
              <div key={kc.zh} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-hanzi text-base font-bold">{kc.zh}</p>
                  <p className="text-[var(--brand-jade)] font-medium">{kc.pinyin}</p>
                  <p className="text-[var(--text-secondary)]">{kc.vi}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleSaveChunk(kc.zh, activeVideo.hskLevel)}
                >
                  {savedChunks[kc.zh] ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  FSRS
                </Button>
              </div>
            ))}
          </div>
          {grammarIndex.length > 0 && (() => {
            const sampleZh = `${activeVideo.scaffoldSummary.zh} ${activeVideo.keyChunks.map((k) => k.zh).join(" ")}`;
            const detected = detectGrammarInText(
              sampleZh,
              grammarIndex,
              Math.min(6, activeVideo.hskLevel + 1) as HskLevel,
              6
            );
            if (detected.length === 0) return null;
            return (
              <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[var(--brand-jade)]">
                    {activeVideo.verificationLevel === "content_verified"
                      ? "Cấu trúc ngữ pháp liên quan nội dung đã xác minh"
                      : "Cấu trúc bổ trợ theo chủ đề (không phải trích thoại video)"}
                  </p>
                  <Badge tone={activeVideo.verificationLevel === "content_verified" ? "jade" : "neutral"}>
                    {activeVideo.verificationLevel === "content_verified" ? "Nội dung đã kiểm định" : "Ngữ liệu bổ trợ"}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {detected.map((m) => (
                    <Link
                      key={m.grammarId}
                      to={`/grammar?id=${m.grammarId}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 hover:border-[var(--brand-jade)]"
                    >
                      <span className="font-hanzi font-bold">{m.pattern}</span>
                      <span className="text-[var(--text-muted)]">· HSK {m.hskLevel}</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })()}
        </Card>

        {studyMode === "learn" && activeVideo.comprehensionQuestions[0] && (
          <Card className="space-y-2.5 text-xs">
            <h2 className="text-sm font-bold">Kiểm tra định hướng sau lượt xem đầu</h2>
            <p className="font-semibold">{activeVideo.comprehensionQuestions[0].promptVi}</p>
            <div className="space-y-1.5">
              {activeVideo.comprehensionQuestions[0].options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setQuizAnswer(idx)}
                  className={`block w-full cursor-pointer rounded-lg border px-3 py-2 text-left ${
                    quizAnswer === idx
                      ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)]/35 font-semibold"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            {quizAnswer !== null && (
              <CorrectiveFeedbackCard
                isCorrect={quizAnswer === activeVideo.comprehensionQuestions[0].correctIndex}
                userAnswer={activeVideo.comprehensionQuestions[0].options[quizAnswer]}
                correctAnswer={
                  activeVideo.comprehensionQuestions[0].options[
                    activeVideo.comprehensionQuestions[0].correctIndex
                  ]
                }
                explanationVi={activeVideo.comprehensionQuestions[0].explanationVi}
                onRetry={() => setQuizAnswer(null)}
              />
            )}
          </Card>
        )}

        {/* Shadowing Studio + Tone Listening & Retell */}
        {activeShadow && (
          <Card className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Headphones className="h-4 w-4 text-[var(--brand-jade)]" />
                <h2 className="text-sm font-bold">Shadowing & Luyện thanh điệu theo cụm</h2>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setShadowIdx((i) => i + 1)}>
                Đổi câu Shadowing
              </Button>
            </div>
            <p className="text-[var(--text-secondary)]">{activeShadow.focusTipVi}</p>
            <p className="font-hanzi rounded-lg bg-[var(--bg-canvas)] p-2.5 text-lg font-medium">
              Nhịp ngắt cụm: {activeShadow.phrasedZh}
            </p>
            <ChineseTextBlock
              zh={activeShadow.zh}
              pinyin={activeShadow.pinyin}
              vi={activeShadow.vi}
              sandhiNotesVi={activeShadow.sandhiNoteVi ? [activeShadow.sandhiNoteVi] : undefined}
              size="sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <AudioButton textZh={activeShadow.zh} rate={activeShadow.slowRate} label="Nghe chậm (TTS tổng hợp)" />
              <AudioButton textZh={activeShadow.zh} rate={activeShadow.naturalRate} label="Nghe tốc độ tự nhiên (TTS)" />
              {!recording ? (
                <Button size="sm" variant="secondary" onClick={() => void startLocalRecording()}>
                  <Mic className="h-3.5 w-3.5" /> Ghi âm luyện nói (lưu cục bộ)
                </Button>
              ) : (
                <Button size="sm" variant="danger" onClick={stopLocalRecording}>
                  <Square className="h-3.5 w-3.5" /> Dừng ghi âm
                </Button>
              )}
              {recordedUrl && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    URL.revokeObjectURL(recordedUrl);
                    setRecordedUrl(null);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Xóa bản ghi
                </Button>
              )}
            </div>
            {micError && (
              <p role="alert" className="text-[var(--accent-seal)]">
                {micError}
              </p>
            )}
            {recordedUrl && <audio controls src={recordedUrl} className="w-full" />}
            <p className="text-[11px] text-[var(--text-muted)]">
              Ghi âm chỉ lưu tạm trên thiết bị để bạn tự nghe đối chiếu với giọng tổng hợp (TTS); hệ thống không chấm điểm phát âm giả từ transcript.
            </p>

            {activeRetell && (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <p className="font-bold text-[var(--brand-jade)]">Retell & Discuss (Kể lại theo khung)</p>
                <p>{activeRetell.focusTipVi}</p>
                <p className="font-hanzi text-sm font-semibold">{activeRetell.retellScaffold?.frameZh}</p>
                <div className="flex flex-wrap gap-2">
                  <Link to="/playbook" className="font-semibold text-[var(--brand-jade)] underline">
                    Mở Playbook để tùy biến câu chuyện
                  </Link>
                </div>
              </div>
            )}
          </Card>
        )}
      </div>
    );
  }

  // VIDEO LIBRARY BROWSER
  const filteredVideos = videos.filter((v) => {
    if (onlyContentVerified && v.verificationLevel !== "content_verified") return false;
    if (levelFilter > 0 && v.hskLevel !== levelFilter) return false;
    if (topicFilter !== "all" && v.topicTag !== topicFilter) return false;
    return true;
  });

  const topicList = Array.from(new Set(videos.map((v) => v.topicTag)));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Watch & Speak | Thư viện Video tiếng Trung"
        subtitle={`${videos.length} video YouTube khả dụng qua oEmbed (${verifiedContentCount} video đã kiểm định nội dung bài học chi tiết). Video chỉ xác minh oEmbed luôn sẵn ở chế độ Xem giải trí.`}
      />

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <Button
          size="sm"
          variant={onlyContentVerified ? "secondary" : "primary"}
          onClick={() => setOnlyContentVerified(false)}
        >
          Tất cả video khả dụng ({videos.length})
        </Button>
        <Button
          size="sm"
          variant={onlyContentVerified ? "primary" : "secondary"}
          onClick={() => setOnlyContentVerified(true)}
        >
          Bài học đã kiểm định nội dung ({verifiedContentCount})
        </Button>
        {[0, 1, 2, 3, 4, 5].map((lv) => (
          <Button
            key={lv}
            size="sm"
            variant={levelFilter === lv ? "primary" : "secondary"}
            onClick={() => setLevelFilter(lv)}
          >
            {lv === 0 ? "Mọi cấp" : `HSK ${lv}`}
          </Button>
        ))}
        <select
          aria-label="Lọc chủ đề video"
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
        >
          <option value="all">Tất cả chủ đề ({topicList.length})</option>
          {topicList.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredVideos.slice(0, 60).map((v) => {
          const st = states.get(`video:${v.id}`);
          return (
            <Card key={v.id} className="flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <Badge tone="jade">HSK {v.hskLevel}</Badge>
                    {v.verificationLevel === "content_verified" && <Badge tone="amber">Có bài học</Badge>}
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {formatVideoDuration(v.durationSeconds, v.durationLabel)} ·{" "}
                    {st?.consumptionStatus === "watched"
                      ? "Đã xem"
                      : st?.consumptionStatus === "watching"
                      ? "Đang xem"
                      : "Chưa xem"}
                  </span>
                </div>
                <p className="font-hanzi text-base font-bold text-[var(--text-primary)]">{v.titleZh}</p>
                <p className="line-clamp-2 text-sm font-semibold text-[var(--brand-jade)]">{v.titleVi}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {v.channelName} · {v.speechRate === "unverified" ? "chưa đo tốc độ" : `tốc độ ${v.speechRate}`}
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => navigate(`/watch/${v.id}`)}>
                <Video className="h-3.5 w-3.5" /> Xem & Luyện nói
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
