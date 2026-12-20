import { useEffect, useMemo, useState } from "react";
import type { VocabEntry } from "@domain/schemas";
import { loadFamilies, type FamilyGroup, type FamilyMember } from "@infra/data/learnData";
import { chipGloss, useWordStates, WordPeek, type PeekWord } from "./BackgroundWords";

const SHOW = 8;
const peek = (m: FamilyMember): PeekWord => ({ id: m[0], w: m[1], py: m[2], vi: m[3], L: m[4] });

interface CharFamily { char: string; own: FamilyGroup[]; otherMeanings: FamilyGroup[]; otherReadings: FamilyGroup[] }

/**
 * Words related through one character of this word, grouped by the meaning that character has in them
 * (scripts/v4/build_families.py). 发现 shows 发 itself, 出发, 发表… (发 fā "phát ra") and, apart, 头发 (发 fà "tóc").
 * On a single-character word (学) the compounds that share one of its senses come first (学习, 同学), and its other
 * meanings in compounds get one line each (数学, 科学: "môn học"). Loanwords and idiomatic words are not split.
 */
export function WordFamilies({ v }: { v: VocabEntry }) {
  const chars = useMemo(() => Array.from(new Set(Array.from(v.simplified).filter((c) => /\p{Script=Han}/u.test(c)))), [v.simplified]);
  const [map, setMap] = useState<Map<string, FamilyGroup[]> | null>(null);
  const [open, setOpen] = useState("");
  const [all, setAll] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState("");
  useEffect(() => {
    let on = true;
    setMap(null); setOpen(""); setMsg("");
    void loadFamilies(chars).then((m) => { if (on) setMap(m); }).catch(() => { if (on) setMap(new Map()); });
    return () => { on = false; };
  }, [chars]);
  const whole = v.compoundAnalysis?.kind === "loanword" || v.compoundAnalysis?.kind === "idiomatic";
  const single = chars.length === 1 && Array.from(v.simplified).length === 1;
  const families: CharFamily[] = useMemo(() => {
    if (!map || whole) return [];
    return chars.map((char) => {
      const groups = map.get(char) ?? [];
      // A compound is in one group per character; a root word can be in one group per sense.
      const own = groups.filter((g) => g.w.some((m) => m[0] === v.id));
      const reading = own[0]?.py ?? v.pinyinDisplay.toLowerCase();
      const rest = groups.filter((g) => !own.includes(g) && !g.suffix && g.w.some((m) => m[0] !== v.id));
      // Each other reading once, by its largest group (groups come sorted by size): 结 jié next to 结实 jiēshi.
      const otherReadings: FamilyGroup[] = [];
      for (const g of rest) if (g.py !== reading && !otherReadings.some((o) => o.py === g.py) && otherReadings.length < 2) otherReadings.push(g);
      const otherMeanings = single ? rest.filter((g) => g.py === reading).slice(0, 3) : [];
      return { char, own, otherMeanings, otherReadings: own.length || single ? otherReadings : [] };
    });
  }, [map, chars, v.id, v.pinyinDisplay, whole, single]);
  const ids = useMemo(() => [...new Set(families.flatMap((f) => f.own.flatMap((g) => g.w.map((m) => m[0]))))].filter((id) => id !== v.id), [families, v.id]);
  const { states, reload } = useWordStates(ids);
  if (!map) return null;
  if (whole) {
    const kind = v.compoundAnalysis?.kind === "loanword" ? "từ phiên âm" : "từ có nghĩa cả cụm";
    return chars.length > 1 ? <section className="hp-block hp-fam" aria-label="Họ từ"><p className="hp-muted"><span lang="zh-Hans">{v.simplified}</span> là {kind}: các chữ không mang nghĩa riêng ở đây, nên không xếp vào họ của từng chữ.</p></section> : null;
  }
  // The root word first (学 next to 学习), then words already learned, then by level.
  const sortMembers = (ms: FamilyMember[]) => [...ms].filter((m) => m[0] !== v.id)
    .sort((a, b) => Number(Array.from(b[1]).length === 1) - Number(Array.from(a[1]).length === 1)
      || Number(states?.has(b[0]) ?? false) - Number(states?.has(a[0]) ?? false) || a[4] - b[4]);
  const line = (key: string, char: string, g: FamilyGroup, lead: string) => <p key={key} className="hp-fam-other">
    {lead} <span lang="zh-Hans">{char}</span> <span lang="zh-Latn">{g.py}</span> “{g.m}” trong <span lang="zh-Hans">{g.w.filter((m) => m[0] !== v.id).slice(0, 3).map((m) => m[1]).join("、")}</span>
  </p>;
  /** The family's character stands out inside each word (出发, 发表), so the link shows at a glance. */
  const marked = (w: string, char: string) => Array.from(w).map((c, i) => (c === char ? <b key={i} className="hp-fam-key">{c}</b> : c));
  const chipsFor = (key: string, ms: FamilyMember[], char: string) => {
    const sorted = sortMembers(ms);
    const shown = all[key] ? sorted : sorted.slice(0, SHOW);
    const current = sorted.find((m) => m[0] === open);
    return <>
      <div className="hp-chips" role="group">
        {shown.map((m) => <button key={m[0]} type="button" className="hp-chip" aria-expanded={open === m[0]} aria-pressed={states?.has(m[0]) ?? false}
          title={states?.has(m[0]) ? "Đã học hoặc đã biết" : undefined} onClick={() => setOpen(open === m[0] ? "" : m[0])}>
          <span lang="zh-Hans">{marked(m[1], char)}</span><small className="hp-muted">&nbsp;{chipGloss(m[3])}</small></button>)}
        {sorted.length > SHOW && <button type="button" className="hp-btn-ghost" onClick={() => setAll({ ...all, [key]: !all[key] })}>{all[key] ? "Thu gọn" : `+${sorted.length - SHOW} từ`}</button>}
      </div>
      {current && <WordPeek w={peek(current)} state={states?.get(current[0])} onChange={(t) => { setMsg(t); setOpen(""); reload(); }} />}
    </>;
  };
  const blocks = families.flatMap((f) => {
    const out = [];
    for (const g of f.own) {
      const key = f.char + g.py + g.m;
      if (g.suffix) out.push(<p key={key} className="hp-muted"><span lang="zh-Hans">{f.char}</span> trong từ này: {g.m}.</p>);
      else if (g.w.length > 1) out.push(<div key={key} className="hp-fam-group">
        <p className="hp-fam-title">{single ? <>Từ ghép cùng nghĩa “{g.m}”</> : <>Cùng chữ <span lang="zh-Hans">{f.char}</span> <span lang="zh-Latn">{g.py}</span> nghĩa “{g.m}”</>}</p>
        {chipsFor(key, g.w, f.char)}
      </div>);
    }
    for (const g of f.otherMeanings) out.push(line(f.char + g.py + g.m, f.char, g, "Nghĩa khác trong từ ghép:"));
    for (const g of f.otherReadings) out.push(line(f.char + g.py + "-r", f.char, g, "Khác âm, khác nghĩa:"));
    return out;
  });
  if (!blocks.length) return null;
  return <section className="hp-block hp-fam" aria-labelledby={"fam-" + v.id}>
    <h3 id={"fam-" + v.id}>{single ? <>Từ ghép có chữ <span lang="zh-Hans">{v.simplified}</span></> : "Họ từ"}</h3>
    {blocks}
    <p role="status" className="hp-muted">{msg}</p>
  </section>;
}
