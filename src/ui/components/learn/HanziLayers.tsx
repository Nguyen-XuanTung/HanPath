import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadHanziSlim, type SlimHanzi } from "@infra/data/learnData";

const SHAPES: Record<string, string> = {
  "⿰": "trái và phải", "⿱": "trên và dưới", "⿲": "trái và giữa và phải", "⿳": "trên và giữa và dưới", "⿴": "bao quanh",
  "⿵": "bao phía trên", "⿶": "bao phía dưới", "⿷": "bao bên trái", "⿸": "bao trái và trên", "⿹": "bao phải và trên",
  "⿺": "bao trái và dưới", "⿻": "đan chồng lên nhau"
};
const IDS = /[\u2FF0-\u2FFB]/u;

export function useHanzi(chars: string[]) {
  const [map, setMap] = useState<Map<string, SlimHanzi> | null>(null);
  const [failed, setFailed] = useState(false);
  const key = chars.join("");
  useEffect(() => {
    let on = true;
    if (!key) return;
    // The characters first, then their components, so part labels can show meaning and sound.
    void loadHanziSlim(Array.from(key)).then(async (m) => {
      const parts = [...m.values()].flatMap((h) => [...Array.from(h.d), h.pho ?? ""]).filter((c) => c && !IDS.test(c) && !m.has(c));
      const more = parts.length ? await loadHanziSlim(parts).catch(() => new Map<string, SlimHanzi>()) : new Map<string, SlimHanzi>();
      if (on) setMap(new Map([...more, ...m]));
    }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [key]);
  return { map, failed };
}

/** The visible parts of a character (its decomposition without layout marks), at least two for a split. */
export const charParts = (h: SlimHanzi) => Array.from(h.d).filter((c) => !IDS.test(c) && c !== h.c && !/[？?\s]/.test(c));

/** Modern structure in one line: parts with their Hán Việt and meaning, and the layout. */
export function CharStructure({ h, map }: { h: SlimHanzi; map: Map<string, SlimHanzi> }) {
  const op = Array.from(h.d).find((c) => IDS.test(c));
  const parts = charParts(h);
  const partLabel = (c: string) => { const p = map.get(c); return p ? `${c} (${p.hv ? p.hv + ", " : ""}${p.vi.split(/[;,；，]/)[0]})` : c; };
  if (parts.length < 2) return <>Chữ đơn, không tách nhỏ hơn</>;
  return <>{parts.map(partLabel).join(" + ")}{op && SHAPES[op] ? <span className="hp-muted">, xếp {SHAPES[op]}</span> : null}</>;
}

/** The parts of one character as tiles that join: each part with its Hán Việt and meaning, and its role when the data
 * names the meaning or sound part. Nothing is added beyond the decomposition and the sourced roles. */
export function CharTiles({ h, map }: { h: SlimHanzi; map: Map<string, SlimHanzi> }) {
  const op = Array.from(h.d).find((c) => IDS.test(c));
  const parts = charParts(h);
  if (parts.length < 2) return null;
  return <span className="hp-parts">{parts.map((c, i) => { const p = map.get(c);
    const role = c === h.sem ? "gợi nghĩa" : c === h.pho ? "gợi âm" : undefined;
    return <span key={c + i} className="hp-part-step">{i > 0 && <span className="hp-parts-plus" aria-hidden="true">+</span>}
      <span className={"hp-part" + (role ? " has-role" : "")}><b lang="zh-Hans">{c}</b>{p?.hv && <span className="hp-part-hv">{p.hv}</span>}
        {p && <span className="hp-part-vi">{p.vi.split(/[;,；，]/)[0]}</span>}{role && <span className="hp-part-role">{role}</span>}</span></span>; })}
    {op && SHAPES[op] ? <span className="hp-part-layout">xếp {SHAPES[op]}</span> : null}</span>;
}

/** Sourced meaning and sound parts, when the data marks the analysis as sourced. */
export function CharSemPho({ h, map }: { h: SlimHanzi; map: Map<string, SlimHanzi> }) {
  if (!h.sem && !h.pho) return null;
  return <>{h.sem && <>Phần {h.sem} gợi nghĩa. </>}{h.pho && <>Phần {h.pho}{map.get(h.pho) ? ` (${map.get(h.pho)!.py})` : ""} gợi âm đọc.</>}</>;
}

/**
 * One character in four separate layers: modern structure, sourced meaning/sound parts,
 * sourced history, and a memory aid that is labelled as such.
 */
export function HanziLayers({ h, map }: { h: SlimHanzi; map: Map<string, SlimHanzi> }) {
  return <div className="hp-hanzi">
    <div className="hp-hanzi-head">
      <span className="hp-hanzi-char" lang="zh-Hans">{h.c}</span>
      <span><b>{h.py}</b>{h.hv ? <> · âm Hán Việt <b>{h.hv}</b></> : null}<br /><span className="hp-muted">{h.vi}</span></span>
    </div>
    <dl className="hp-hanzi-layers">
      <dt>Cấu tạo</dt>
      <dd><CharStructure h={h} map={map} />
        {h.r && <span className="hp-muted">. Bộ {h.r}{h.rv ? ` (${h.rv})` : ""}{h.n ? `, ${h.n} nét` : ""}</span>}</dd>
      {(h.sem || h.pho) && <><dt>Gợi nghĩa, gợi âm</dt><dd><CharSemPho h={h} map={map} /></dd></>}
      {h.ety && <><dt>Nguồn gốc</dt><dd>{h.ety}</dd></>}
      {h.mn && <><dt>Mẹo nhớ</dt><dd>{h.mn} <span className="hp-muted">(mẹo liên tưởng, không phải lịch sử của chữ)</span></dd></>}
    </dl>
    <Link className="hp-link" to={"/hanzi-lab?char=" + encodeURIComponent(h.c)}>Xem thứ tự nét và luyện viết</Link>
  </div>;
}
