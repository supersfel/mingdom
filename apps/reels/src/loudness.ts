/**
 * Brings finished videos to the loudness YouTube plays at (#1041). It turns loud videos down to
 * about -14 LUFS but does not turn quiet ones up, and ours measured -19.5 to -20: every Short
 * sounded 5 to 6 dB weaker than the ones before and after it.
 *
 * Our bundled ffmpeg has no limiter, so the meter (ITU-R BS.1770) and the limiter live here.
 */
const RATE = 48_000;
/** For videos with a voice, in LUFS. */
export const TARGET = -14;
/** Music-only videos stay a little calmer: there are no words to catch. */
export const MUSIC_TARGET = -16;
/** No sample goes above this (dBFS); the room left is for what AAC adds back. */
export const CEILING = -1.5;
/** A file this far off is not a quiet voice but something broken; do not blow it up. */
const MAX_GAIN = 12;

const db = (x: number) => 10 ** (x / 20);

/** The meter's two filters at 48 kHz: how the head and ear colour sound. */
const SHELF = [
  1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585,
] as const;
const HIGHPASS = [1, -2, 1, -1.99004745483398, 0.99007225036621] as const;

/** Integrated loudness in LUFS of 48 kHz samples. -Infinity when there is nothing to hear. */
export function loudness(pcm: Int16Array, channels: number): number {
  const hop = RATE / 10;
  const frames = Math.floor(pcm.length / channels);
  const power = new Float64Array(Math.floor(frames / hop));
  const [b0, b1, b2, a1, a2] = SHELF;
  const [c0, c1, c2, d1, d2] = HIGHPASS;
  for (let c = 0; c < channels; c++) {
    let [s1, s2, h1, h2] = [0, 0, 0, 0];
    for (let h = 0; h < power.length; h++) {
      let sum = 0;
      for (let i = h * hop, end = i + hop; i < end; i++) {
        const x = pcm[i * channels + c]! / 32768;
        const y = b0 * x + s1;
        s1 = b1 * x - a1 * y + s2;
        s2 = b2 * x - a2 * y;
        const z = c0 * y + h1;
        h1 = c1 * y - d1 * z + h2;
        h2 = c2 * y - d2 * z;
        sum += z * z;
      }
      power[h]! += sum / hop;
    }
  }
  // 400 ms windows, one every 100 ms.
  const windows: number[] = [];
  for (let h = 0; h + 4 <= power.length; h++)
    windows.push((power[h]! + power[h + 1]! + power[h + 2]! + power[h + 3]!) / 4);
  const lufs = (p: number) => -0.691 + 10 * Math.log10(p);
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const heard = windows.filter((p) => lufs(p) > -70);
  if (!heard.length) return -Infinity;
  const gate = lufs(mean(heard)) - 10;
  return lufs(mean(heard.filter((p) => lufs(p) > gate)));
}

/** The limiter's step: 1 ms. It sees a peak LOOK steps ahead and lets go over about 80 ms. */
const STEP = RATE / 1000;
const LOOK = 5;
const RELEASE = 1 / 80;

/** Raises quiet samples to the target in place. Short peaks are eased under CEILING, not cut. */
export function louden(pcm: Int16Array, channels: number, target = TARGET): Int16Array {
  const up = Math.min(MAX_GAIN, target - loudness(pcm, channels));
  // Already there, or silent (up is capped at MAX_GAIN, so check the meter's -Infinity too).
  if (up < 0.3 || !pcm.some((x) => x !== 0)) return pcm;
  const gain = db(up);
  const top = db(CEILING) * 32768;
  const size = STEP * channels;
  const n = Math.ceil(pcm.length / size);
  const need = new Float64Array(n);
  for (let b = 0; b < n; b++) {
    let peak = 0;
    for (let i = b * size, end = Math.min(pcm.length, i + size); i < end; i++)
      peak = Math.max(peak, Math.abs(pcm[i]!));
    need[b] = Math.min(1, top / (peak * gain || 1));
  }
  // Lowest need nearby, recovering slowly, then averaged: never above what any near peak allows.
  const held = new Float64Array(n);
  let last = 1;
  for (let b = 0; b < n; b++) {
    let low = 1;
    for (let k = Math.max(0, b - LOOK - 1); k <= Math.min(n - 1, b + LOOK + 1); k++)
      low = Math.min(low, need[k]!);
    held[b] = last = Math.min(low, last + (1 - last) * RELEASE);
  }
  const ease = (b: number) => {
    let sum = 0;
    for (let k = b - LOOK; k <= b + LOOK; k++) sum += held[Math.max(0, Math.min(n - 1, k))]!;
    return sum / (2 * LOOK + 1);
  };
  let from = ease(0);
  for (let b = 0; b < n; b++) {
    const to = ease(b + 1);
    for (let i = 0; i < STEP; i++) {
      const g = gain * (from + ((to - from) * i) / STEP);
      for (let c = 0; c < channels; c++) {
        const at = b * size + i * channels + c;
        if (at < pcm.length) pcm[at] = Math.round(pcm[at]! * g);
      }
    }
    from = to;
  }
  return pcm;
}
