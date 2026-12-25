import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Headphones, Lightbulb, Mic, Pause, Play, RotateCcw, Volume2, X } from "lucide-react";
import { normalizeYiBu } from "@domain/pinyin/sandhi";
import type { LessonPractice, PracticeFn, PracticeGuide, PracticeGuideType, PracticeLine, PracticeScene } from "@infra/data/learnData";
import { loadLessonPractice } from "@infra/data/learnData";
import { useSentenceView, ViewToggles } from "./ReadAloud";
import type { SentenceView } from "./SentenceRow";
import { speakLine, speakOnce, stopAllSpeech, useReadAloud, type Pace } from "./speech";
import "./learn.css";

type Role = "A" | "B";
type Mode = "read" | Role;
const FN_LABEL: Record<PracticeFn, string> = { open: "Mở đầu", ask: "Hỏi lại", answer: "Trả lời", close: "Kết thúc" };
const RATES = [0.6, 0.8, 1] as const;
const readRate = () => { try { const r = Number(localStorage.getItem("hanpath.ra.rate")); return (RATES as readonly number[]).includes(r) ? r : 0.8; } catch { return 0.8; } };

/**
 * Marks, inside a line, the characters of the lesson's grammar forms: a word (看上去) or pieces with a gap.
 * "……" may cross a comma (如果……就), "…" stays in one clause (在…上). Same rule as form_hits in compile_practice.py.
 */
function grammarMarks(zh: string, forms: string[]) {
  const on = new Array<boolean>(zh.length).fill(false);
  for (const f of forms) {
    const bits = f.split(/(……|…)/);
    const first = bits[0]!;
    for (let i = zh.indexOf(first); i >= 0; i = zh.indexOf(first, i + 1)) {
      let hits: Array<[number, number]> = [[i, i + first.length]];
      let at = i + first.length;
      for (let k = 1; k < bits.length; k += 2) {
        const wide = bits[k] === "……", piece = bits[k + 1]!;
        const j = zh.indexOf(piece, at);
        const gap = j < 0 ? "" : zh.slice(at, j);
        if (j < 0 || gap.length > (wide ? 12 : 8) || (wide ? /[。！？；!?;]/ : /[，,。！？；!?;]/).test(gap)) { hits = []; break; }
        hits.push([j, j + piece.length]);
        at = j + piece.length;
      }
      for (const [a, b] of hits) on.fill(true, a, b);
    }
  }
  return on;
}

interface Look { practice: LessonPractice; words: Set<string>; onPeek: (w: string) => void }

/** The dictionary key of the k-th word of a line: the word itself, or the key the line names for it (接#2 where 接
 * means "nghe máy", 睡觉 for 睡 in 睡了十个小时觉). */
const keyOf = (line: PracticeLine, k: number) => line.dk?.[String(k)] ?? line.tk[k]!;
/** The word a key stands for: 接#2 is 接. */
const wordOf = (key: string) => key.split("#")[0]!;

/** A line in Chinese: dictionary words open a small card in place; lesson words and grammar forms are lightly marked. */
function LineZh({ line, look }: { line: PracticeLine; look: Look }) {
  const marks = grammarMarks(line.zh, look.practice.marks.grammar);
  let pos = 0;
  const parts = line.tk.map((t, k) => {
    const from = pos; pos += t.length;
    const key = keyOf(line, k);
    const cls = (look.words.has(t) || look.words.has(wordOf(key)) ? " is-word" : "") + (marks.slice(from, pos).some(Boolean) ? " is-gram" : "");
    return look.practice.dict[key]
      ? <button key={k} type="button" className={"hp-pair-tok" + cls} onClick={() => look.onPeek(key)}>{t}</button>
      : <span key={k} className={cls.trim() || undefined}>{t}</span>;
  });
  // Punctuation stays with the word before it: the word buttons are boxes, so a line could otherwise start with "，".
  const groups: ReactNode[][] = [];
  line.tk.forEach((t, k) => { if (groups.length && /^[\p{P}\s]+$/u.test(t)) groups.at(-1)!.push(parts[k]); else groups.push([parts[k]]); });
  return <p className="hp-pair-zh" lang="zh-Hans">{groups.map((g, k) => <span key={k} className="hp-pair-w">{g}</span>)}</p>;
}

function Peek({ w, practice, onClose }: { w: string; practice: LessonPractice; onClose: () => void }) {
  const e = practice.dict[w];
  if (!e) return null;
  const [py, vi, level, id] = e;
  const word = wordOf(w);
  return <div className="hp-pair-peek" role="status">
    <p><b lang="zh-Hans" className="hp-pair-peek-w">{word}</b> <span>{py}</span> <small>HSK {level}</small></p>
    <p>{vi}</p>
    <p className="hp-row">
      <button type="button" className="hp-icon-btn" aria-label={"Nghe " + word} onClick={() => speakOnce(word, 0.8)}><Volume2 size={17} aria-hidden="true" /></button>
      {id && <Link className="hp-link" to={"/word/" + id}>Mở trang từ</Link>}
      <button type="button" className="hp-icon-btn" aria-label="Đóng" onClick={onClose}><X size={17} aria-hidden="true" /></button>
    </p>
  </div>;
}

function Gloss({ line }: { line: PracticeLine }) {
  return line.gl?.length ? <p className="hp-sent-gloss">{line.gl.map(([w, p, v]) => <span key={w}><span lang="zh-Hans">{w}</span> {p} · {v}</span>)}</p> : null;
}

/** One turn as a chat bubble: A on the left, B on the right. */
function Bubble({ line, scene, view, look, rate, active, mine, peek, onPeek, children }: {
  line: PracticeLine; scene: PracticeScene; view: SentenceView; look: Look; rate: number; active?: boolean; mine?: boolean;
  peek?: string; onPeek: (w: string | null) => void; children?: ReactNode;
}) {
  const [alts, setAlts] = useState(false);
  const sp = line.sp ?? "A";
  return <li className={"hp-pair-turn is-" + sp + (active ? " is-active" : "")} aria-current={active ? "true" : undefined}>
    <span className="hp-pair-avatar" aria-hidden="true">{sp}</span>
    <div className="hp-pair-bubble">
      <p className="hp-pair-who"><span className="hp-pair-name">{mine ? "Bạn" : scene.roles[sp]}</span>{line.fn && <span className="hp-pair-fn">{FN_LABEL[line.fn]}</span>}
        <button type="button" className="hp-icon-btn hp-pair-say" aria-label={"Nghe câu: " + line.zh} onClick={() => speakOnce(line.zh, rate)}><Volume2 size={18} aria-hidden="true" /></button></p>
      <LineZh line={line} look={{ ...look, onPeek: (w) => onPeek(peek === w ? null : w) }} />
      {view.showPinyin && <p className="hp-sent-py" lang="zh-Latn">{normalizeYiBu(line.zh, line.py)}</p>}
      {view.showVi && <p className="hp-sent-vi">{line.vi}</p>}
      <Gloss line={line} />
      {peek && <Peek w={peek} practice={look.practice} onClose={() => onPeek(null)} />}
      {line.alt?.length ? <div className="hp-pair-tools">
        <button type="button" className="hp-chip" aria-expanded={alts} onClick={() => setAlts(!alts)}>Cách nói khác ({line.alt.length})</button>
      </div> : null}
      {alts && <ul className="hp-pair-alts">{line.alt!.map((a) => <li key={a.zh}>
        <LineZh line={a} look={{ ...look, onPeek: (w) => onPeek(peek === w ? null : w) }} />
        <p className="hp-sent-py" lang="zh-Latn">{normalizeYiBu(a.zh, a.py)}</p><p className="hp-sent-vi">{a.vi}</p><Gloss line={a} />
        <button type="button" className="hp-icon-btn" aria-label={"Nghe câu: " + a.zh} onClick={() => speakOnce(a.zh, rate)}><Volume2 size={17} aria-hidden="true" /></button>
      </li>)}</ul>}
      {children}
    </div>
  </li>;
}

/** The learner's turn in role practice: hidden until they ask for a hint or the line. */
function MyTurn({ line, look, onDone }: { line: PracticeLine; look: Look; onDone: () => void }) {
  const [hint, setHint] = useState(false);
  const keys = [...new Set(line.tk.map((_, k) => keyOf(line, k)))]
    .filter((key) => look.practice.dict[key] && (look.words.has(wordOf(key)) || look.practice.dict[key]![2] >= 3));
  return <li className={"hp-pair-turn is-" + (line.sp ?? "A") + " is-mine"}>
    <span className="hp-pair-avatar" aria-hidden="true"><Mic size={16} /></span>
    <div className="hp-pair-bubble">
      <p className="hp-pair-who"><span className="hp-pair-name">Đến lượt bạn · vai {line.sp}</span>{line.fn && <span className="hp-pair-fn">{FN_LABEL[line.fn]}</span>}</p>
      <p className="hp-muted">Nói câu của bạn thành tiếng, rồi bấm “Nói xong” để xem câu mẫu và đi tiếp.</p>
      {hint && <div className="hp-pair-hint" role="status"><p>Ý cần nói: {line.vi}</p>
        {keys.length > 0 && <p className="hp-chips">{keys.map((k) => <span key={k} className="hp-chip is-static"><span lang="zh-Hans">{wordOf(k)}</span> {look.practice.dict[k]?.[0]}</span>)}</p>}</div>}
      <div className="hp-row">
        {!hint && <button type="button" className="hp-btn-ghost" onClick={() => setHint(true)}><Lightbulb size={16} aria-hidden="true" /> Gợi ý</button>}
        <button type="button" className="hp-btn" onClick={onDone}>Nói xong</button>
      </div>
    </div>
  </li>;
}

/** Practise one scene: read both parts, listen, or speak one part while the device (or a classmate) takes the other. */
function SceneView({ scene, n, practice, practiced, onPracticed }: {
  scene: PracticeScene; n: number; practice: LessonPractice; practiced: Record<string, number>; onPracticed: (key: string) => void;
}) {
  const sv = useSentenceView();
  const [mode, setMode] = useState<Mode>("read");
  const [rate, setRate] = useState(readRate);
  const [pace, setPace] = useState<Pace>("flow");
  const [peek, setPeek] = useState<{ i: number; w: string } | null>(null);
  const [cursor, setCursor] = useState(0);
  const [running, setRunning] = useState(false);
  const [partner, setPartner] = useState<"device" | "friend">("device");
  const recorded = useRef(false);
  const words = useMemo(() => new Set(practice.marks.words), [practice]);
  const items = useMemo(() => scene.lines.map((l, i) => ({ id: String(i), zh: l.zh })), [scene]);
  const player = useReadAloud(items, { rate, pace, repeat: "off" });
  const playing = player.status === "playing" || player.status === "gap";
  const role = mode === "read" ? null : mode;
  const lines = scene.lines;
  const current = lines[cursor];
  const done = role !== null && cursor >= lines.length;

  useEffect(() => () => stopAllSpeech(), [mode]);
  // The device speaks the other part, then stops at the learner's turn.
  useEffect(() => {
    if (!role || !running || !current || current.sp === role || partner !== "device") return;
    return speakLine(current.zh, rate, () => setCursor((c) => c + 1), () => setRunning(false));
  }, [role, running, current, partner, rate]);
  useEffect(() => {
    if (done && !recorded.current) { recorded.current = true; setRunning(false); onPracticed(`pair${n + 1}${role}`); }
  }, [done, n, role, onPracticed]);

  const start = (next: Mode) => { stopAllSpeech(); setMode(next); setCursor(0); setRunning(next !== "read"); setPeek(null); recorded.current = false; };
  const look = (i: number): Look => ({ practice, words, onPeek: (w) => setPeek(w ? { i, w } : null) });
  const times = (r: Role) => practiced[`pair${n + 1}${r}`] ?? 0;
  const keyLines = lines.filter((l) => l.fn && l.fn !== "answer");

  return <div className="hp-pair-scene">
    <header className="hp-pair-head">
      <h4>{n + 1}. {scene.titleVi}</h4>
      <p>{scene.contextVi}</p>
      <p className="hp-pair-roles"><span className="is-A"><b aria-hidden="true">A</b> {scene.roles.A}</span><span className="is-B"><b aria-hidden="true">B</b> {scene.roles.B}</span></p>
      <p className="hp-muted">{n === 0 ? "Tình huống dễ nhất, đọc được ngay." : scene.unfamiliar ? `${scene.unfamiliar} từ chưa học, đã chú nghĩa dưới câu.` : "Chỉ dùng từ đã học."}
        {(times("A") || times("B")) ? ` Đã luyện: vai A ${times("A")} lần, vai B ${times("B")} lần.` : ""}</p>
    </header>
    <div className="hp-pair-controls">
      <div className="hp-toggles" role="group" aria-label="Cách luyện">
        <button type="button" aria-pressed={mode === "read"} onClick={() => start("read")}>Đọc cả hai vai</button>
        <button type="button" aria-pressed={mode === "A"} onClick={() => start("A")}>Tôi nói vai A</button>
        <button type="button" aria-pressed={mode === "B"} onClick={() => start("B")}>Tôi nói vai B</button>
      </div>
      <div className="hp-pair-opts">
        <ViewToggles {...sv} />
        <label><span className="sr-only">Tốc độ đọc</span><select aria-label="Tốc độ đọc" value={String(rate)} onChange={(e) => { setRate(Number(e.target.value)); try { localStorage.setItem("hanpath.ra.rate", e.target.value); } catch { /* kept for this visit */ } }}>
          {RATES.map((r) => <option key={r} value={String(r)}>{r === 1 ? "Tốc độ thường" : r === 0.8 ? "Chậm" : "Rất chậm"}</option>)}
        </select></label>
        {role && <label><span className="sr-only">Ai đọc vai kia</span><select aria-label="Ai đọc vai kia" value={partner} onChange={(e) => setPartner(e.target.value as typeof partner)}>
          <option value="device">Máy đọc vai kia</option><option value="friend">Bạn học đọc vai kia</option>
        </select></label>}
      </div>
      {mode === "read" && <div className="hp-row">
        <button type="button" className="hp-btn-ghost" onClick={() => { if (playing && pace === "flow") player.pause(); else { setPace("flow"); player.play(playing ? undefined : 0); } }}>
          {playing && pace === "flow" ? <Pause size={16} aria-hidden="true" /> : <Headphones size={16} aria-hidden="true" />} {playing && pace === "flow" ? "Dừng" : "Nghe cả bài"}</button>
        <button type="button" className="hp-btn-ghost" onClick={() => { if (playing && pace === "echo") player.pause(); else { setPace("echo"); player.play(playing ? undefined : 0); } }}>
          {playing && pace === "echo" ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />} {playing && pace === "echo" ? "Dừng" : "Nghe rồi nhại lại"}</button>
      </div>}
      {mode === "read" && pace === "echo" && playing && <p className="hp-muted" role="status">Sau mỗi câu có khoảng lặng: nhắc lại câu vừa nghe.</p>}
      {role && <p className="hp-muted">{partner === "device" ? "Máy đọc câu của vai kia rồi dừng ở lượt bạn." : "Bạn học đọc câu của vai kia; bấm “Tiếp” khi bạn ấy nói xong."} Lời thoại của bạn được ẩn để bạn tự nói.</p>}
    </div>
    <ol className="hp-pair-list" aria-label={"Hội thoại: " + scene.titleVi}>
      {lines.map((l, i) => {
        if (role && i > cursor) return null;
        if (role && i === cursor && l.sp === role) return <MyTurn key={i} line={l} look={look(i)} onDone={() => { setRunning(true); setCursor(i + 1); }} />;
        return <Bubble key={i} line={l} scene={scene} view={sv.view} look={look(i)} rate={rate} mine={l.sp === role}
          active={mode === "read" ? playing && player.index === i : i === cursor} peek={peek?.i === i ? peek.w : undefined} onPeek={(w) => setPeek(w ? { i, w } : null)}>
          {role && i === cursor && (partner === "friend" || !running) && <div className="hp-row"><button type="button" className="hp-btn" onClick={() => { setRunning(true); setCursor(i + 1); }}>Tiếp</button></div>}
        </Bubble>;
      })}
    </ol>
    {done && <div className="hp-done" role="status"><p><b>Xong vai {role}.</b> Đổi vai để nói phần còn lại, hoặc luyện lại với bạn học.</p>
      <p className="hp-row"><button type="button" className="hp-btn" onClick={() => start(role === "A" ? "B" : "A")}>Đổi sang vai {role === "A" ? "B" : "A"}</button>
        <button type="button" className="hp-btn-ghost" onClick={() => start(role!)}><RotateCcw size={16} aria-hidden="true" /> Làm lại</button></p></div>}
    {mode === "read" && keyLines.length > 0 && <section className="hp-pair-frame" aria-label="Câu khung của cuộc nói">
      <h5>Câu khung để nhớ</h5>
      <ul>{keyLines.map((l) => <li key={l.zh}><span className="hp-pair-fn">{FN_LABEL[l.fn!]}</span> <span lang="zh-Hans">{l.zh}</span> <span className="hp-muted">{l.vi}</span></li>)}</ul>
    </section>}
  </div>;
}

const TYPE_LABEL: Record<PracticeGuideType, string> = {
  pair: "Làm việc theo cặp, đóng vai", picture: "Nhìn tranh và nói", qa: "Hỏi và trả lời", complete: "Hoàn thành hội thoại",
  fill: "Điền từ, đặt câu", order: "Sắp xếp câu", read: "Đọc hiểu và trả lời", retell: "Kể lại tình huống", grammar: "Vận dụng cấu trúc ngữ pháp"
};

/** How to approach each kind of exercise the book sets, in general. */
const TYPE_HOW: Array<[PracticeGuideType, string, string]> = [
  ["pair", "Đọc kỹ vai của mình và việc phải làm được (hỏi ra điều gì, nói được điều gì). Chuẩn bị một câu mở đầu, hai ba câu hỏi lại, một câu kết. Nói xong thì đổi vai.", "Đọc thuộc lòng mà không nghe bạn nói; quên câu kết nên cuộc nói dừng đột ngột."],
  ["picture", "Nói theo thứ tự: ai hoặc cái gì, ở đâu, đang làm gì, trông thế nào, mình nghĩ gì. Hay dùng 有, 在, 正在……呢, 着, 看上去.", "Đọc từng từ rời mà không thành câu; thêm 是 trước tính từ (他是高)."],
  ["qa", "Tìm từ để hỏi (什么, 哪儿, 什么时候, 为什么, 怎么) và trả lời đúng vào chỗ đó: giữ khung câu hỏi, thay từ để hỏi bằng thông tin.", "Trả lời 是 hoặc 对 cho câu hỏi có từ để hỏi; thêm 吗 vào câu đã có từ để hỏi."],
  ["complete", "Đọc câu trước và câu sau chỗ trống. Câu điền phải đáp câu trước và dẫn được sang câu sau; các từ như 那, 为什么, 好的 ở câu sau cho biết cần nói gì.", "Điền một câu đúng ngữ pháp nhưng lạc ý với câu sau."],
  ["fill", "Xem từ đứng trước và sau chỗ trống để biết cần loại từ nào: phó từ đứng trước động từ, lượng từ đứng sau số. Khi đặt câu, dùng đúng nghĩa bài vừa dạy, câu ngắn, có chủ ngữ và thời gian.", "Chọn theo nghĩa tiếng Việt mà sai vị trí trong câu."],
  ["order", "Tìm chủ ngữ và động từ chính trước. Thời gian đứng sau chủ ngữ hoặc đầu câu, 在 + nơi chốn đứng trước động từ, tân ngữ sau động từ, bổ ngữ ngay sau động từ.", "Đặt thời gian và nơi chốn ở cuối câu như tiếng Việt."],
  ["read", "Đọc câu hỏi trước, nhớ từ khóa, rồi tìm câu có từ khóa trong bài. Chú ý từ phủ định và từ nối như 但是, 所以, 因为.", "Chọn đáp án có từ giống trong bài nhưng nghĩa ngược lại."],
  ["retell", "Kể theo thời gian: 先……然后……最后; nói ai, ở đâu, chuyện gì, kết quả ra sao. Đổi ngôi khi kể (我 thành 他 hoặc 她) và dùng 了 cho việc đã xong.", "Đọc lại nguyên lời thoại thay vì kể; quên 了 ở việc đã xảy ra."],
  ["grammar", "Chép công thức, thay từ của mình vào từng ô, nói ba câu về chính mình rồi so với câu mẫu ở phần ngữ pháp.", "Thay sai loại từ vào ô (tính từ vào chỗ cần động từ)."]
];

function GuideLine({ l, rate }: { l: PracticeLine; rate: number }) {
  return <li className={l.sp ? "hp-pair-guide-line is-" + l.sp : "hp-pair-guide-line"}>
    <p className="hp-sent-zh" lang="zh-Hans">{l.sp && <span className="hp-pair-badge" aria-hidden="true">{l.sp}</span>}{l.zh}
      <button type="button" className="hp-icon-btn" aria-label={"Nghe câu: " + l.zh} onClick={() => speakOnce(l.zh, rate)}><Volume2 size={16} aria-hidden="true" /></button></p>
    <p className="hp-sent-py" lang="zh-Latn">{normalizeYiBu(l.zh, l.py)}</p><p className="hp-sent-vi">{l.vi}</p><Gloss line={l} />
  </li>;
}

function Guide({ g, scenes, book, onOpenScene }: { g: PracticeGuide; scenes: PracticeScene[]; book: boolean; onOpenScene: (n: number) => void }) {
  const [shown, setShown] = useState(false);
  const rate = readRate();
  const model = g.scene === undefined ? undefined : scenes[g.scene];
  // "Complete the dialogue": A's lines are the prompts, so they stay in view; B's lines are the model answers.
  const fill = g.type === "complete" && !!g.model?.some((l) => l.sp === "A");
  return <details className="hp-pair-guide">
    <summary><span className="hp-pair-type">{TYPE_LABEL[g.type]}</span> {g.titleVi}</summary>
    <p className="hp-muted">{book ? "Bài luyện HanPath soạn theo nội dung bài, không phải bài tập in trong sách." : "Bài luyện HanPath soạn theo từ và ngữ pháp của bài."}</p>
    <p className="hp-guide-task"><b>Yêu cầu</b> {g.taskVi}</p>
    {g.use?.length ? <p className="hp-chips"><b>Dùng:</b> {g.use.map((u) => <span key={u} className="hp-chip is-static" lang="zh-Hans">{u}</span>)}</p> : null}
    <h5>Cách làm</h5>
    <ol className="hp-pair-steps">{g.steps.map((s) => <li key={s}>{s}</li>)}</ol>
    {fill && <ul className="hp-pair-guide-lines" aria-label="Câu cần đáp">{g.model!.map((l) => l.sp === "B" && !shown
      ? <li key={l.zh} className="hp-pair-guide-line is-B"><p className="hp-muted"><span className="hp-pair-badge" aria-hidden="true">B</span> Lượt của bạn: tự nói câu trả lời.</p></li>
      : <GuideLine key={l.zh} l={l} rate={rate} />)}</ul>}
    <p className="hp-muted">Tự nói hoặc viết trước, rồi mới mở bài mẫu để so.</p>
    <button type="button" className="hp-btn-ghost" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? "Ẩn bài mẫu" : "Xem bài mẫu"}</button>
    {shown && <div className="hp-pair-model">
      {model && <p>Hội thoại mẫu là tình huống {g.scene! + 1}: <button type="button" className="hp-link" onClick={() => onOpenScene(g.scene!)}>{model.titleVi}</button></p>}
      {g.model?.length && !fill ? <ul className="hp-pair-guide-lines">{g.model.map((l) => <GuideLine key={l.zh} l={l} rate={rate} />)}</ul> : null}
      <p><b>Vì sao nói như vậy.</b> {g.whyVi}</p>
      {g.also?.length ? <><h5>Cách nói khác cũng đúng</h5><ul className="hp-pair-guide-lines">{g.also.map((l) => <li key={l.zh}><ul className="hp-plain"><GuideLine l={l} rate={rate} /></ul><p className="hp-muted">{l.noteVi}</p></li>)}</ul></> : null}
      {g.mistakes?.length ? <><h5>Người Việt hay nói sai</h5><ul className="hp-errors">{g.mistakes.map((m) => <li key={m.bad}>
        <p className="hp-wrong"><span>Sai:</span> <s lang="zh-Hans">{m.bad}</s></p>
        <p className="hp-right"><span>Đúng:</span> <span lang="zh-Hans">{m.zh}</span></p>
        <p className="hp-sent-py">{normalizeYiBu(m.zh, m.py)} · {m.vi}</p><p className="hp-muted">{m.whyVi}</p></li>)}</ul></> : null}
      <p className="hp-muted">Bài mẫu chỉ là một cách làm. Câu khác vẫn đúng nếu làm được việc bài yêu cầu và dùng đúng cấu trúc.</p>
    </div>}
  </details>;
}

/**
 * "Thực hành giao tiếp" of a lesson: two-person scenes to practise with a classmate (or with the device reading the
 * other part), then guides for kinds of exercise. Book lessons (新HSK教程3) and HSK 3.0 lessons; loaded only when
 * opened, and nothing is shown for a lesson without practice.
 */
export function PairPractice({ lessonId, practiced, scene, onScene, onPracticed }: {
  lessonId: string; practiced: Record<string, number>; scene: number; onScene: (n: number) => void; onPracticed: (key: string) => void;
}) {
  const [data, setData] = useState<LessonPractice | null | undefined | "error">(undefined);
  const [tryN, setTryN] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const book = lessonId.startsWith("nhsk2026-");
  useEffect(() => { let live = true; setData(undefined); void loadLessonPractice(lessonId).then((d) => { if (live) setData(d); }).catch(() => { if (live) setData("error"); }); return () => { live = false; }; }, [lessonId, tryN]);
  if (data === undefined) return <p role="status">Đang mở phần thực hành…</p>;
  if (data === null) return null;
  if (data === "error") return <p>Chưa tải được phần thực hành. <button type="button" className="hp-btn-ghost" onClick={() => setTryN((n) => n + 1)}>Thử lại</button></p>;
  const k = Math.min(Math.max(0, scene), data.scenes.length - 1);
  const open = (n: number) => { onScene(n); top.current?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  return <>
    <section className="hp-block" aria-labelledby="pair-title">
      <div ref={top} />
      <h3 id="pair-title">Luyện nói với bạn học</h3>
      <p className="hp-muted">Đọc cả hai vai, rồi tự nói một vai; máy hoặc bạn học nói vai kia. Chạm một từ để xem nghĩa ngay tại chỗ.</p>
      <div className="hp-chips hp-chips-row" role="group" aria-label="Tình huống">{data.scenes.map((s, i) => <button key={s.titleVi} type="button" className="hp-chip" aria-pressed={i === k} onClick={() => onScene(i)}>
        {i + 1}. {s.titleVi}{(practiced[`pair${i + 1}A`] || practiced[`pair${i + 1}B`]) ? " (đã luyện)" : ""}</button>)}</div>
      <SceneView key={lessonId + k} scene={data.scenes[k]!} n={k} practice={data} practiced={practiced} onPracticed={onPracticed} />
    </section>
    {data.guides.length > 0 && <section className="hp-block">
      <h3>Hướng dẫn làm bài tập</h3>
      <p className="hp-muted">Các bài luyện dưới đây giúp hiểu yêu cầu, biết dùng từ và cấu trúc nào, xem bài mẫu và lỗi hay gặp.{book ? " Khi làm bài trong sách, áp dụng cùng cách." : ""}</p>
      {data.guides.map((g) => <Guide key={g.titleVi} g={g} scenes={data.scenes} book={book} onOpenScene={open} />)}
      <details className="hp-pair-guide"><summary>{book ? "Cách làm từng dạng bài trong sách" : "Cách làm từng dạng bài"}</summary>
        <dl className="hp-pair-how">{TYPE_HOW.map(([t, how, err]) => <div key={t}><dt>{TYPE_LABEL[t]}</dt><dd>{how}</dd><dd className="hp-muted">Lỗi hay gặp: {err}</dd></div>)}</dl>
      </details>
    </section>}
  </>;
}
