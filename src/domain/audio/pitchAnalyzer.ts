/**
 * Tính đường cao độ cơ bản F0 (Hz) theo thời gian từ tín hiệu PCM bằng tự tương quan chuẩn hóa.
 * Lưu ý giới hạn vật lý: chỉ phản ánh tương đối các đoạn hữu thanh trong môi trường ít nhiễu,
 * không dùng để chấm điểm phát âm giả.
 */
export function estimatePitchTrackHz(
  samples: Float32Array,
  sampleRate: number,
  frameSize = 1024,
  hopSize = 512
): Array<number | null> {
  const track: Array<number | null> = [];
  if (samples.length < frameSize || sampleRate <= 0) return track;

  const minLag = Math.max(2, Math.floor(sampleRate / 450)); // 450 Hz max
  const maxLag = Math.min(frameSize - 2, Math.floor(sampleRate / 70)); // 70 Hz min

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    let rms = 0;
    for (let i = 0; i < frameSize; i++) {
      const s = samples[start + i] ?? 0;
      rms += s * s;
    }
    rms = Math.sqrt(rms / frameSize);

    // Ngưỡng im lặng hoặc âm vô thanh
    if (rms < 0.015) {
      track.push(null);
      continue;
    }

    let bestLag = -1;
    let bestCorr = 0;

    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0;
      let denA = 0;
      let denB = 0;
      const limit = frameSize - lag;
      for (let i = 0; i < limit; i++) {
        const a = samples[start + i] ?? 0;
        const b = samples[start + i + lag] ?? 0;
        num += a * b;
        denA += a * a;
        denB += b * b;
      }
      const denom = Math.sqrt(denA * denB);
      if (denom <= 1e-8) continue;
      const corr = num / denom;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }

    if (bestLag > 0 && bestCorr >= 0.72) {
      track.push(Number((sampleRate / bestLag).toFixed(1)));
    } else {
      track.push(null);
    }
  }

  return track;
}
