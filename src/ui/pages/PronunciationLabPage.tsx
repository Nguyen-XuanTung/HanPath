import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Mic, Square, Volume2 } from "lucide-react";
import {
  computeMandarinToneSandhi,
  VIETNAMESE_INTERFERENCE_PAIRS
} from "@domain/pinyin/pinyinEngine";
import { estimatePitchTrackHz } from "@domain/audio/pitchAnalyzer";
import { AudioButton, Badge, Button, Card, PageHeader, PinyinText } from "@ui/components/Primitives";

type LabTab = "initials_finals" | "tones_sandhi" | "viet_traps" | "rules_rhythm";

const INITIAL_GROUPS: Array<{
  groupVi: string;
  tipVi: string;
  items: Array<{ py: string; exampleZh: string; examplePy: string; vi: string }>;
}> = [
  {
    groupVi: "Âm hai môi và răng môi: b, p, m, f",
    tipVi: "b không bật hơi (gần p nhẹ không bật hơi); p bật luồng hơi mạnh khỏi môi; m là âm mũi; f răng trên chạm nhẹ môi dưới.",
    items: [
      { py: "b", exampleZh: "爸爸", examplePy: "bàba", vi: "bố" },
      { py: "p", exampleZh: "朋友", examplePy: "péngyou", vi: "bạn bè" },
      { py: "m", exampleZh: "妈妈", examplePy: "māma", vi: "mẹ" },
      { py: "f", exampleZh: "飞机", examplePy: "fēijī", vi: "máy bay" }
    ]
  },
  {
    groupVi: "Âm đầu lưỡi giữa: d, t, n, l",
    tipVi: "d không bật hơi (khác đ tiếng Việt ở chỗ không rung thanh quản mạnh); t bật hơi rõ; n ra mũi, l ra hai bên lưỡi.",
    items: [
      { py: "d", exampleZh: "大", examplePy: "dà", vi: "lớn" },
      { py: "t", exampleZh: "他", examplePy: "tā", vi: "anh ấy" },
      { py: "n", exampleZh: "你", examplePy: "nǐ", vi: "bạn" },
      { py: "l", exampleZh: "来", examplePy: "lái", vi: "đến" }
    ]
  },
  {
    groupVi: "Âm gốc lưỡi: g, k, h",
    tipVi: "g đọc gần như c/k không bật hơi; k bật hơi mạnh ở gốc lưỡi; h ma sát ở cuống họng mạnh hơn chữ h tiếng Việt một chút.",
    items: [
      { py: "g", exampleZh: "高", examplePy: "gāo", vi: "cao" },
      { py: "k", exampleZh: "看", examplePy: "kàn", vi: "nhìn, xem" },
      { py: "h", exampleZh: "好", examplePy: "hǎo", vi: "tốt" }
    ]
  },
  {
    groupVi: "Âm mặt lưỡi: j, q, x",
    tipVi: "Mặt lưỡi áp sát ngạc cứng, môi dẹt tự nhiên. j không bật hơi, q bật hơi mạnh, x xì hơi mảnh.",
    items: [
      { py: "j", exampleZh: "家", examplePy: "jiā", vi: "nhà" },
      { py: "q", exampleZh: "七", examplePy: "qī", vi: "bảy" },
      { py: "x", exampleZh: "西", examplePy: "xī", vi: "tây" }
    ]
  },
  {
    groupVi: "Âm uốn lưỡi: zh, ch, sh, r",
    tipVi: "Cong đầu lưỡi lên chạm vòm cứng phía sau chân răng. ch bật hơi mạnh, r không rung mạnh như tiếng Việt miền Trung.",
    items: [
      { py: "zh", exampleZh: "中国", examplePy: "Zhōngguó", vi: "Trung Quốc" },
      { py: "ch", exampleZh: "茶", examplePy: "chá", vi: "trà" },
      { py: "sh", exampleZh: "书", examplePy: "shū", vi: "sách" },
      { py: "r", exampleZh: "热", examplePy: "rè", vi: "nóng" }
    ]
  },
  {
    groupVi: "Âm đầu lưỡi trước: z, c, s",
    tipVi: "Đầu lưỡi thẳng đặt sau răng cửa trên, không cong lưỡi. c bật hơi rất rõ.",
    items: [
      { py: "z", exampleZh: "早", examplePy: "zǎo", vi: "sớm" },
      { py: "c", exampleZh: "菜", examplePy: "cài", vi: "món ăn, rau" },
      { py: "s", exampleZh: "三", examplePy: "sān", vi: "ba" }
    ]
  }
];

const FINALS_OVERVIEW = [
  { group: "Vận mẫu đơn", items: ["a", "o", "e", "i", "u", "ü", "er"] },
  { group: "Vận mẫu kép", items: ["ai", "ei", "ao", "ou", "ia", "ie", "ua", "uo", "üe", "iao", "iou (iu)", "uai", "uei (ui)"] },
  { group: "Vận mẫu mũi trước (-n)", items: ["an", "en", "in", "ün", "ian", "uan", "üan", "uen (un)"] },
  { group: "Vận mẫu mũi sau (-ng)", items: ["ang", "eng", "ing", "ong", "iang", "uang", "ueng", "iong"] }
];

const SANDHI_DEMOS: Array<{ zh: string; baseSyllables: string[]; vi: string }> = [
  { zh: "你好", baseSyllables: ["ni3", "hao3"], vi: "Xin chào (hai thanh 3 -> 2 + 3)" },
  { zh: "一斤", baseSyllables: ["yi1", "jin1"], vi: "Một cân (一 trước thanh 1 -> thanh 4)" },
  { zh: "一个", baseSyllables: ["yi1", "ge4"], vi: "Một cái (一 trước thanh 4 -> thanh 2)" },
  { zh: "不去", baseSyllables: ["bu4", "qu4"], vi: "Không đi (不 trước thanh 4 -> thanh 2)" },
  { zh: "不想", baseSyllables: ["bu4", "xiang3"], vi: "Không muốn (不 giữ thanh 4)" }
];

export const PronunciationLabPage: React.FC = () => {
  const [tab, setTab] = useState<LabTab>("initials_finals");
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [pitchTrack, setPitchTrack] = useState<Array<number | null>>([]);
  const [sandhiIdx, setSandhiIdx] = useState(0);
  const [pairDrillAnswer, setPairDrillAnswer] = useState<Record<string, string>>({});

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(27, 94, 83, 0.06)";
    ctx.fillRect(0, 0, w, h);

    // Vẽ lưới cao độ 80 Hz -> 380 Hz
    ctx.strokeStyle = "rgba(120, 120, 115, 0.2)";
    ctx.lineWidth = 1;
    for (let g = 1; g < 4; g++) {
      const y = (h / 4) * g;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (pitchTrack.length === 0) return;

    ctx.strokeStyle = "#1B5E53";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let penDown = false;
    const minHz = 75;
    const maxHz = 380;

    pitchTrack.forEach((hz, idx) => {
      const x = (idx / Math.max(1, pitchTrack.length - 1)) * w;
      if (hz === null) {
        penDown = false;
        return;
      }
      const clamped = Math.max(minHz, Math.min(maxHz, hz));
      const y = h - ((clamped - minHz) / (maxHz - minHz)) * (h - 20) - 10;
      if (!penDown) {
        ctx.moveTo(x, y);
        penDown = true;
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  }, [pitchTrack]);

  const startRecording = async () => {
    setMicError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setMicError("Trình duyệt hiện tại không hỗ trợ API thu âm micro. Em vẫn có thể nghe âm mẫu và luyện theo bình thường.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        try {
          const buf = await blob.arrayBuffer();
          const audioCtx = new AudioContext();
          const decoded = await audioCtx.decodeAudioData(buf);
          const channel = decoded.getChannelData(0);
          setPitchTrack(estimatePitchTrackHz(channel, decoded.sampleRate));
          await audioCtx.close();
        } catch {
          setPitchTrack([]);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMicError(
          "Quyền truy cập micro đã bị từ chối. Để ghi âm và so sánh giọng, hãy cấp quyền micro trên thanh địa chỉ trình duyệt rồi thử lại."
        );
      } else {
        setMicError("Không thể khởi động thiết bị thu âm. Vui lòng kiểm tra micro trên máy.");
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const activeSandhi = SANDHI_DEMOS[sandhiIdx] ?? SANDHI_DEMOS[0]!;
  const sandhiComputed = computeMandarinToneSandhi(activeSandhi.zh, activeSandhi.baseSyllables);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phòng luyện Pinyin và phát âm"
        subtitle="Thanh mẫu, vận mẫu, 4 thanh điệu, thanh nhẹ, biến điệu, quy tắc viết Pinyin và luyện sửa các cặp âm người Việt hay nhầm."
        actions={
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["initials_finals", "Thanh mẫu & Vận mẫu"],
                ["tones_sandhi", "4 thanh & Biến điệu"],
                ["viet_traps", "Lỗi người Việt hay mắc"],
                ["rules_rhythm", "Quy tắc viết & Nhịp điệu"]
              ] as Array<[LabTab, string]>
            ).map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={tab === id ? "primary" : "secondary"}
                onClick={() => setTab(id)}
              >
                {label}
              </Button>
            ))}
          </div>
        }
      />

      {/* Khu vực ghi âm và đường F0 dùng chung mọi tab */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Ghi âm, nghe lại và quan sát đường cao độ F0</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Phân biệt rõ: bài học phía dưới hiển thị hình minh họa thanh điệu mẫu, còn biểu đồ này vẽ đường cao độ F0 đo trực tiếp từ tín hiệu micro (hàm <code>estimatePitchTrackHz</code>) để đối chiếu tham khảo. Kết quả F0 phụ thuộc tạp âm phòng, âm vô thanh (không có F0 liên tục), tầm giọng cá nhân và biến điệu khi nói nối âm, nên hệ thống tuyệt đối không chấm điểm phát âm giả từ micro.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!recording ? (
              <Button size="sm" onClick={() => void startRecording()}>
                <Mic className="h-4 w-4" />
                Ghi âm thử
              </Button>
            ) : (
              <Button size="sm" variant="danger" onClick={stopRecording}>
                <Square className="h-4 w-4" />
                Dừng ghi âm
              </Button>
            )}
            {recordedUrl && (
              <audio controls src={recordedUrl} className="h-8" aria-label="Bản ghi âm của bạn" />
            )}
          </div>
        </div>

        {micError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[var(--accent-seal)] bg-[var(--accent-seal-soft)] p-3 text-xs text-[var(--accent-seal)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{micError}</span>
          </div>
        )}

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
          <canvas
            ref={canvasRef}
            width={640}
            height={110}
            className="h-[110px] w-full"
            aria-label="Biểu đồ đường cao độ F0"
          />
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            {pitchTrack.length > 0
              ? `Đã phân tích ${pitchTrack.length} khung âm thanh (khoảng hiển thị 75 Hz đến 380 Hz).`
              : "Chưa có dữ liệu ghi âm. Bấm Ghi âm thử để xem đường cao độ thực tế của em."}
          </p>
        </div>
      </Card>

      {tab === "initials_finals" && (
        <div className="space-y-4">
          {INITIAL_GROUPS.map((grp) => (
            <Card key={grp.groupVi} className="space-y-3">
              <h2 className="text-base font-semibold">{grp.groupVi}</h2>
              <p className="text-xs text-[var(--text-secondary)]">{grp.tipVi}</p>
              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
                {grp.items.map((it) => (
                  <div
                    key={it.py}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                  >
                    <div>
                      <span className="font-mono-code text-base font-bold text-[var(--brand-jade)]">
                        {it.py}
                      </span>
                      <p className="font-hanzi text-lg">{it.exampleZh}</p>
                      <PinyinText pinyin={it.examplePy} className="text-xs" />
                      <p className="text-xs text-[var(--text-muted)]">{it.vi}</p>
                    </div>
                    <AudioButton textZh={it.exampleZh} label="Nghe" />
                  </div>
                ))}
              </div>
            </Card>
          ))}

          <Card className="space-y-3">
            <h2 className="text-base font-semibold">Hệ thống vận mẫu (nguyên âm đơn, kép và âm mũi)</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {FINALS_OVERVIEW.map((f) => (
                <div key={f.group} className="rounded-lg bg-[var(--bg-canvas)] p-3">
                  <p className="text-xs font-semibold text-[var(--brand-jade)]">{f.group}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {f.items.map((x) => (
                      <Badge key={x} tone="neutral" className="font-mono-code">
                        {x}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "tones_sandhi" && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <h2 className="text-base font-semibold">4 thanh điệu và thanh nhẹ</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { name: "Thanh 1 (55)", ex: "妈 mā", vi: "mẹ", desc: "Cao, ngang và đều hơi.", tone: "text-[var(--tone-1)]" },
                { name: "Thanh 2 (35)", ex: "麻 má", vi: "gai, tê", desc: "Đi lên dứt khoát từ trung lên cao.", tone: "text-[var(--tone-2)]" },
                { name: "Thanh 3 (214)", ex: "马 mǎ", vi: "ngựa", desc: "Xuống thấp rồi nhấn nhẹ; trong câu hay đọc nửa thanh 3 thấp.", tone: "text-[var(--tone-3)]" },
                { name: "Thanh 4 (51)", ex: "骂 mà", vi: "mắng", desc: "Rơi mạnh, nhanh và dứt khoát từ cao xuống thấp.", tone: "text-[var(--tone-4)]" },
                { name: "Thanh nhẹ", ex: "吗 ma", vi: "à / không", desc: "Ngắn, nhẹ, độ cao phụ thuộc thanh phía trước.", tone: "text-[var(--tone-5)]" }
              ].map((t) => (
                <div key={t.name} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className={`text-xs font-bold ${t.tone}`}>{t.name}</p>
                  <p className="font-hanzi mt-1 text-xl">{t.ex}</p>
                  <p className="text-xs font-medium">{t.vi}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">{t.desc}</p>
                  <div className="mt-2">
                    <AudioButton textZh={t.ex.split(" ")[0] ?? ""} label="Nghe" />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-semibold">Biến điệu thực tế (3+3, 一 và 不)</h2>
            <div className="flex flex-wrap gap-2">
              {SANDHI_DEMOS.map((d, idx) => (
                <Button
                  key={d.zh}
                  size="sm"
                  variant={sandhiIdx === idx ? "primary" : "secondary"}
                  onClick={() => setSandhiIdx(idx)}
                >
                  <span className="font-hanzi text-base">{d.zh}</span>
                </Button>
              ))}
            </div>
            <div className="rounded-lg bg-[var(--bg-canvas)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-hanzi text-3xl font-bold">{activeSandhi.zh}</p>
                  <p className="mt-1 text-sm">
                    Thanh gốc: <span className="font-mono-code">{activeSandhi.baseSyllables.join(" ")}</span> ·
                    Khi đọc thực tế: <PinyinText pinyin={sandhiComputed.surfacePinyin} className="font-semibold" />
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{activeSandhi.vi}</p>
                </div>
                <AudioButton textZh={activeSandhi.zh} label="Nghe biến điệu" />
              </div>
              {sandhiComputed.appliedRulesVi.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-[var(--brand-jade)]">
                  {sandhiComputed.appliedRulesVi.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === "viet_traps" && (
        <div className="space-y-4">
          {VIETNAMESE_INTERFERENCE_PAIRS.map((pair) => (
            <Card key={pair.id} className="space-y-3">
              <h2 className="text-base font-bold text-[var(--brand-jade)]">{pair.pairLabel}</h2>
              <p className="text-sm text-[var(--text-secondary)]">{pair.explanationVi}</p>
              <div className="grid gap-3 md:grid-cols-2">
                {pair.examples.map((ex) => {
                  const split = ex.zh.split("/").map((s) => s.trim());
                  const firstWord = split[0]?.replace(/\s*\(.*?\)/g, "") ?? "";
                  const secondWord = split[1]?.replace(/\s*\(.*?\)/g, "") ?? "";
                  const chosen = pairDrillAnswer[`${pair.id}-${ex.zh}`];
                  return (
                    <div key={ex.zh} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
                      <p className="font-hanzi text-lg font-medium">{ex.zh}</p>
                      <p className="text-xs text-[var(--text-muted)]">{ex.vi}</p>
                      <div className="flex flex-wrap gap-2">
                        {firstWord && <AudioButton textZh={firstWord} label={`Nghe ${firstWord}`} />}
                        {secondWord && <AudioButton textZh={secondWord} label={`Nghe ${secondWord}`} />}
                      </div>
                      <div className="border-t border-[var(--border-subtle)] pt-2 text-xs">
                        <span className="font-medium">Chọn chữ mang âm đầu/vần bật hơi hoặc khác biệt: </span>
                        <div className="mt-1 flex gap-2">
                          {[firstWord, secondWord].filter(Boolean).map((w) => (
                            <Button
                              key={w}
                              size="sm"
                              variant={chosen === w ? "primary" : "secondary"}
                              onClick={() =>
                                setPairDrillAnswer((p) => ({ ...p, [`${pair.id}-${ex.zh}`]: w }))
                              }
                            >
                              <Volume2 className="h-3 w-3" /> {w}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "rules_rhythm" && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="space-y-2">
            <h2 className="text-base font-semibold">Quy tắc viết Pinyin cần nhớ</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
              <li>Khi j, q, x, y đi với ü thì bỏ hai dấu chấm trên đầu (ju, qu, xu, yu); nhưng n và l phải giữ nguyên hai dấu chấm (nǚ, lǜ).</li>
              <li>Vận mẫu iou, uei, uen khi ghép với thanh mẫu viết gọn thành iu, ui, un (ví dụ: liù, duì, lún).</li>
              <li>Dấu ngắt âm tiết (&apos;) dùng khi âm tiết mở đầu bằng a, o, e đứng ngay sau âm tiết khác để tránh đọc nhầm: Xī&apos;ān (Tây An) khác xiān (tiên).</li>
              <li>Âm cuốn lưỡi nhi hóa (儿化): ở cuối danh từ hoặc lượng từ như 一点儿 (yìdiǎnr), 哪儿 (nǎr), vần trước đọc cuộn nhẹ đầu lưỡi.</li>
            </ul>
          </Card>

          <Card className="space-y-2">
            <h2 className="text-base font-semibold">Ngắt nhịp và ngữ điệu trong câu giao tiếp</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Tiếng Trung tự nhiên không tách từng chữ rời rạc mà ngắt theo cụm nghĩa (ý cụm) và nhấn trọng âm vào thông tin mới:
            </p>
            <div className="rounded-lg bg-[var(--bg-canvas)] p-3 space-y-2">
              <p className="font-hanzi text-lg">我明天 / 坐高铁 / 去上海 / 看朋友。</p>
              <PinyinText
                pinyin="Wǒ míngtiān / zuò gāotiě / qù Shànghǎi / kàn péngyou."
                className="text-xs"
              />
              <p className="text-xs text-[var(--text-muted)]">
                Nhấn rõ ở cụm thời gian/phương tiện cần làm nổi bật, giữ thanh nhẹ ở các trợ từ 的, 了, 吗.
              </p>
              <AudioButton textZh="我明天坐高铁去上海看朋友。" label="Nghe nhịp câu mẫu" />
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
