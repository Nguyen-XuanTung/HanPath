import { useEffect, useMemo, useState } from "react";
import type { VocabEntry } from "@domain/schemas";
import { loadFamilies, type FamilyGroup, type FamilyMember } from "@infra/data/learnData";
import { chipGloss, useWordStates, WordPeek, type PeekWord } from "./BackgroundWords";

const SHOW = 8;
const peek = (m: FamilyMember): PeekWord => ({ id: m[0], w: m[1], py: m[2], vi: m[3], L: m[4] });

interface CharFamily { char: string; own?: FamilyGroup; otherReadings: FamilyGroup[]; all: FamilyGroup[] }

/**
 * Words related through one character of this word, grouped by the meaning that character has in them
 * (scripts/v4/build_families.py). 发现 shows 出发, 发展… (发 fā "phát ra") and, apart, 头发 (发 fà "tóc").
 * Loanwords and idiomatic words are not split into characters.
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
      const own = groups.find((g) => g.w.some((m) => m[0] === v.id));
      // Each other reading once, by its largest group (groups come sorted by size): 结 jié next to 结实 jiēshi.
      const otherReadings: FamilyGroup[] = [];
      for (const g of groups) {
        if (!own || g === own || g.suffix || g.py === own.py || otherReadings.some((o) => o.py === g.py)) continue;
        if (otherReadings.length < 2) otherReadings.push(g);
      }
      return { char, own, otherReadings, all: groups.filter((g) => !g.suffix) };
    });
  }, [map, chars, v.id, whole]);
  const ids = useMemo(() => [...new Set(families.flatMap((f) => (single ? f.all : f.own ? [f.own] : []).flatMap((g) => g.w.map((m) => m[0]))))].filter((id) => id !== v.id), [families, single, v.id]);
  const { states, reload } = useWordStates(ids);
  if (!map) return null;
  if (whole) {
    const kind = v.compoundAnalysis?.kind === "loanword" ? "từ phiên âm" : "từ có nghĩa cả cụm";
    return chars.length > 1 ? <section className="hp-block hp-fam" aria-label="Họ từ"><p className="hp-muted"><span lang="zh-Hans">{v.simplified}</span> là {kind}: các chữ không mang nghĩa riêng ở đây, nên không xếp vào họ của từng chữ.</p></section> : null;
  }
  const sortMembers = (ms: FamilyMember[]) => [...ms].filter((m) => m[0] !== v.id)
    .sort((a, b) => Number(states?.has(b[0]) ?? false) - Number(states?.has(a[0]) ?? false) || a[4] - b[4]);
  const chipsFor = (key: string, ms: FamilyMember[]) => {
    const sorted = sortMembers(ms);
    const shown = all[key] ? sorted : sorted.slice(0, SHOW);
    const current = sorted.find((m) => m[0] === open);
    return <>
      <div className="hp-chips" role="group">
        {shown.map((m) => <button key={m[0]} type="button" className="hp-chip" aria-expanded={open === m[0]} aria-pressed={states?.has(m[0]) ?? false}
          title={states?.has(m[0]) ? "Đã học hoặc đã biết" : undefined} onClick={() => setOpen(open === m[0] ? "" : m[0])}>
          <span lang="zh-Hans">{m[1]}</span><small className="hp-muted">&nbsp;{chipGloss(m[3])}</small></button>)}
        {sorted.length > SHOW && <button type="button" className="hp-btn-ghost" onClick={() => setAll({ ...all, [key]: !all[key] })}>{all[key] ? "Thu gọn" : `+${sorted.length - SHOW} từ`}</button>}
      </div>
      {current && <WordPeek w={peek(current)} state={states?.get(current[0])} onChange={(t) => { setMsg(t); setOpen(""); reload(); }} />}
    </>;
  };
  const blocks = families.flatMap((f) => {
    if (single) {
      return f.all.filter((g) => g.w.length > 1 || g.w[0]?.[0] !== v.id).slice(0, 4).map((g) => <div key={f.char + g.py + g.m} className="hp-fam-group">
        <p className="hp-fam-title"><span lang="zh-Hans">{f.char}</span> <span lang="zh-Latn">{g.py}</span> “{g.m}”</p>
        {chipsFor(f.char + g.py + g.m, g.w)}
      </div>);
    }
    const out = [];
    if (f.own?.suffix) out.push(<p key={f.char + "-s"} className="hp-muted"><span lang="zh-Hans">{f.char}</span> trong từ này: {f.own.m}.</p>);
    else if (f.own && f.own.w.length > 1) out.push(<div key={f.char} className="hp-fam-group">
      <p className="hp-fam-title">Cùng chữ <span lang="zh-Hans">{f.char}</span> <span lang="zh-Latn">{f.own.py}</span> nghĩa “{f.own.m}”</p>
      {chipsFor(f.char, f.own.w)}
    </div>);
    for (const g of f.otherReadings) out.push(<p key={f.char + g.py} className="hp-fam-other">
      Khác âm, khác nghĩa: <span lang="zh-Hans">{f.char}</span> <span lang="zh-Latn">{g.py}</span> “{g.m}” trong <span lang="zh-Hans">{g.w.slice(0, 3).map((m) => m[1]).join("、")}</span>
    </p>);
    return out;
  });
  if (!blocks.length) return null;
  return <section className="hp-block hp-fam" aria-labelledby={"fam-" + v.id}>
    <h3 id={"fam-" + v.id}>{single ? <>Từ có chữ <span lang="zh-Hans">{v.simplified}</span></> : "Họ từ"}</h3>
    {blocks}
    <p role="status" className="hp-muted">{msg}</p>
  </section>;
}
