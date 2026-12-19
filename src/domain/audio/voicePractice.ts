import { estimatePitchTrackHz } from "./pitchAnalyzer";

export const CLIP_SECONDS = 15;
export const WAV_BYTES = 6 * 1024 * 1024;

export interface VoiceTrace {
  seconds: number;
  medianHz: number | null;
  relative: Array<number | null>;
}

/** Relative to this take, not an ideal contour or a pronunciation score. */
export function describeVoice(samples: Float32Array, rate: number): VoiceTrace {
  if (!Number.isFinite(rate) || rate < 8000 || rate > 192000 || samples.length > (CLIP_SECONDS + 1) * rate) {
    throw new Error("Hãy chọn một đoạn ghi âm không quá 15 giây.");
  }
  // Average short blocks before decimation to bound work on a phone.
  const step = Math.max(1, Math.ceil(rate / 16000));
  const signal = new Float32Array(Math.floor(samples.length / step));
  for (let i = 0, start = 0; i < signal.length; i++, start += step) {
    let sum = 0;
    for (let j = 0; j < step; j++) sum += samples[start + j]!;
    signal[i] = sum / step;
  }
  const downRate = rate / step;
  const hz = estimatePitchTrackHz(signal, downRate, Math.round(downRate * .04), Math.round(downRate * .025));
  const sorted = hz.filter((x): x is number => x !== null && x > 0).sort((a,b) => a-b);
  const middle = Math.floor(sorted.length / 2);
  const medianHz = sorted.length ? (sorted[middle]! + sorted[Math.floor((sorted.length-1)/2)]!) / 2 : null;
  return { seconds: samples.length / rate, medianHz,
    relative: hz.map(x => x && medianHz ? 12 * Math.log2(x / medianHz) : null) };
}

/** Strict PCM16 RIFF reader. Validate bounds before allocating, never upload audio. */
export function readVoiceWav(bytes: ArrayBuffer): { samples: Float32Array; rate: number } {
  const bad = () => new Error("Cần tệp WAV PCM 16 bit, một hoặc hai kênh, tối đa 15 giây.");
  if (bytes.byteLength < 44 || bytes.byteLength > WAV_BYTES) throw bad();
  const v = new DataView(bytes);
  const tag = (offset: number) => String.fromCharCode(...new Uint8Array(bytes, offset, 4));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") throw bad();
  let rate = 0, channels = 0, start = 0, size = 0;
  const end = v.getUint32(4, true) + 8;
  if (end > bytes.byteLength) throw bad();
  for (let i = 12; i + 8 <= end;) {
    const kind = tag(i), len = v.getUint32(i + 4,true), pos = i + 8;
    if (len > end - pos) throw bad();
    if (kind === "fmt ") {
      if (len < 16 || v.getUint16(pos,true) !== 1 || v.getUint16(pos+14,true) !== 16) throw bad();
      channels = v.getUint16(pos+2,true); rate = v.getUint32(pos+4,true);
      if (!(channels===1 || channels===2) || rate<8000 || rate>192000 || v.getUint16(pos+12,true)!==channels*2) throw bad();
    } else if (kind === "data" && !size) { start=pos; size=len; }
    i=pos+len+(len%2);
  }
  const n=size/(channels*2);
  if (!rate || !Number.isInteger(n) || n <= 0 || n > CLIP_SECONDS*rate) throw bad();
  const samples=new Float32Array(n);
  for(let i=0;i<n;i++) samples[i]=v.getInt16(start+i*channels*2,true)/32768;
  return { samples, rate };
}
