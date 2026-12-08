export interface CinemaCue {
  id: string;
  zh: string;
  pinyin?: string;
  vi?: string;
  provenance?: string;
  license?: string;
  start: number | null;
  end: number | null;
}
export type TranscriptFormat = "srt" | "vtt" | "txt" | "json";
export const MAX_TRANSCRIPT_BYTES = 1024 * 1024;
const MAX_CUES = 2000;
const MAX_SECONDS = 48 * 3600;

function clock(value: string): number {
  const match = /^(?:(\d{1,2}):)?(\d{2}):([0-5]\d)[.,](\d{3})$/.exec(value);
  if (!match || Number(match[2]) > 59) throw new Error("Mốc giờ không hợp lệ.");
  return Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
}
function timestamp(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_SECONDS) return value;
  throw new Error("Thời gian trong JSON phải là số giây hợp lệ.");
}
function field(value: unknown, required = false): string | undefined {
  if (value == null && !required) return undefined;
  if (typeof value !== "string" || value.length > 4000 || (required && !value.trim())) {
    throw new Error("Có dòng thiếu lời thoại hoặc quá dài.");
  }
  return value.trim() || undefined;
}

export function parseTranscript(input: string, format: TranscriptFormat): CinemaCue[] {
  if (new TextEncoder().encode(input).length > MAX_TRANSCRIPT_BYTES) throw new Error("Tệp phụ đề vượt quá 1 MB.");
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  const cues: CinemaCue[] = [];
  function add(zh: unknown, start: unknown, end: unknown, pinyin?: unknown, vi?: unknown, provenance?: unknown, license?: unknown) {
    if (cues.length >= MAX_CUES) throw new Error("Mỗi lần nhập tối đa 2.000 dòng.");
    const a = timestamp(start), b = timestamp(end);
    if ((a === null) !== (b === null) || (a !== null && b !== null && b <= a)) throw new Error("Thời điểm kết thúc phải sau thời điểm bắt đầu.");
    cues.push({ id: "cue-" + (cues.length + 1), zh: field(zh, true)!, pinyin: field(pinyin), vi: field(vi), ...(provenance == null ? {} : {provenance: field(provenance)}), ...(license == null ? {} : {license: field(license)}), start: a, end: b });
  }
  if (format === "json") {
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { throw new Error("Không đọc được JSON."); }
    const rows: unknown = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && "segments" in parsed ? parsed.segments : null;
    if (!Array.isArray(rows)) throw new Error("JSON cần là một mảng hoặc có mảng segments.");
    const header = !Array.isArray(parsed) && parsed && typeof parsed === "object" ? parsed as Record<string,unknown> : {};
    for (const row of rows) {
      if (!row || typeof row !== "object") throw new Error("Dòng JSON không hợp lệ.");
      add(row.zh ?? row.chinese, row.start ?? row.startSeconds, row.end ?? row.endSeconds, row.pinyin, row.vi ?? row.translationVi, row.provenance ?? header.provenance, row.license ?? header.license);
    }
  } else if (format === "txt") {
    text.split(/\n+/).filter(line => line.trim()).forEach(line => add(line, null, null));
  } else {
    if (format === "vtt" && !/^WEBVTT(?:[ \t].*)?(?:\n|$)/.test(text)) throw new Error("Thiếu tiêu đề WEBVTT.");
    const blocks = text.split(/\n[ \t]*\n/);
    for (const [index, block] of blocks.entries()) {
      if (format === "vtt" && (index === 0 || /^(NOTE(?:[ \t\n]|$)|STYLE(?:\n|$)|REGION(?:\n|$))/.test(block))) continue;
      const rows = block.split("\n");
      const timeIndex = rows[0]?.includes("-->") ? 0 : 1;
      const match = /^(\S+)\s+-->\s+(\S+)(?:[ \t].*)?$/.exec(rows[timeIndex] ?? "");
      if (!match) throw new Error("Không đọc được mốc giờ ở đoạn " + (index + 1) + ".");
      add(rows.slice(timeIndex + 1).join("\n"), clock(match[1]!), clock(match[2]!));
    }
  }
  if (cues.length === 0) throw new Error("Tệp không có lời thoại.");
  if (cues.some((cue, i) => cue.start !== null && i > 0 && (cues[i - 1]?.start ?? -1) > cue.start)) throw new Error("Các đoạn phụ đề phải theo thứ tự thời gian.");
  return cues;
}

/** Returns the latest-starting active cue; untimed text never receives invented timing. */
export function activeCue(cues: readonly CinemaCue[], position: number): CinemaCue | undefined {
  if (!Number.isFinite(position) || position < 0) return undefined;
  for (let i = cues.length - 1; i >= 0; i--) {
    const cue = cues[i]!;
    if (cue.start !== null && cue.end !== null && cue.start <= position && position < cue.end) return cue;
  }
  return undefined;
}
export function timeLabel(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}
