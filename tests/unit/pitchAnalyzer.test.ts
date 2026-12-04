import { describe, expect, it } from "vitest";
import { estimatePitchTrackHz } from "@domain/audio/pitchAnalyzer";

describe("Autocorrelation F0 Pitch Analyzer (M07)", () => {
  it("estimates fundamental frequency accurately on a clean voiced sine wave and returns null on silence", () => {
    const sampleRate = 16000;
    const freq = 200; // 200 Hz
    const samples = new Float32Array(4096);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = 0.5 * Math.sin((2 * Math.PI * freq * i) / sampleRate);
    }

    const track = estimatePitchTrackHz(samples, sampleRate);
    expect(track.length).toBeGreaterThan(2);
    const validHz = track.filter((x): x is number => x !== null);
    expect(validHz.length).toBeGreaterThan(2);
    for (const hz of validHz) {
      expect(hz).toBeGreaterThan(190);
      expect(hz).toBeLessThan(210);
    }

    const silence = new Float32Array(2048);
    const silentTrack = estimatePitchTrackHz(silence, sampleRate);
    expect(silentTrack.every((x) => x === null)).toBe(true);
  });
});
