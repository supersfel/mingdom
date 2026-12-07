import type { CSSProperties, ReactNode } from 'react';
import { loadFont as loadHook } from '@remotion/google-fonts/BlackHanSans';
import { loadFont as loadBody } from '@remotion/google-fonts/NotoSansKR';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { Track } from '../track.ts';
import type { Word } from '../voice.ts';

export const HOOK_FONT = loadHook().fontFamily;
export const BODY_FONT = loadBody('normal', {
  weights: ['500', '700', '900'],
  // Korean comes in many small slices; loading them all is expected, so skip the warning.
  subsets: ['korean', 'latin'],
  ignoreTooManyRequestsWarning: true,
}).fontFamily;

export const INK = {
  yellow: '#ffe14d',
  pink: '#ff3b5c',
  white: '#ffffff',
  dim: 'rgba(255,255,255,0.72)',
} as const;

/** Seconds since the reel started. */
export function useSeconds() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
}

/** A 0→1 spring that starts at `at` seconds. */
export function usePop(at: number, damping = 13) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - Math.round(at * fps), fps, config: { damping, mass: 0.6 } });
}

/** Plays each voice clip at its place on the reel's clock. */
export function Voice({ track }: { track: Track }) {
  const { fps } = useVideoConfig();
  return (
    <>
      {track.clips
        .filter((c) => c.file)
        .map((c) => (
          <Sequence key={c.key} from={Math.round(c.start * fps)}>
            <Audio src={staticFile(c.file)} />
          </Sequence>
        ))}
    </>
  );
}

/**
 * Words lit up as they are spoken (karaoke): already said = full color, coming = dimmed.
 * `at` is the clip's start on the reel clock; `mark` words get the highlight color.
 */
export function Spoken({
  words,
  text,
  at,
  mark = '',
  style,
  lit: allLit = false,
}: {
  words: Word[];
  text: string;
  at: number;
  mark?: string;
  style?: CSSProperties;
  /** Show every word at once (a hook must be readable in the first second). */
  lit?: boolean;
}) {
  const t = useSeconds() - at;
  const shown = text.split(/\s+/).filter(Boolean);
  // Spread spoken word times over the shown words (shown text can be shorter than what is said).
  const times = shown.map((_, i) => {
    const w = words[Math.min(words.length - 1, Math.floor((i * words.length) / shown.length))];
    return w ? w.start : i * 0.3;
  });
  return (
    <span style={{ wordBreak: 'keep-all', ...style }}>
      {shown.map((w, i) => {
        const spoken = t >= times[i]! - 0.05;
        const lit = allLit || spoken;
        const marked = mark !== '' && mark.includes(w.replace(/[?!.,]/g, ''));
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              marginRight: '0.28em',
              color: marked && spoken ? INK.yellow : lit ? INK.white : 'rgba(255,255,255,0.35)',
              transform: `translateY(${lit ? 0 : 6}px) scale(${marked && spoken ? 1.06 : 1})`,
              transformOrigin: 'left bottom',
            }}
          >
            {w}
          </span>
        );
      })}
    </span>
  );
}

/** A slowly drifting color blob over a dark base, plus film grain: never a dead still frame. */
export function Backdrop({ hue = 345, children }: { hue?: number; children?: ReactNode }) {
  const t = useSeconds();
  const x = 50 + 18 * Math.sin(t / 3.1);
  const y = 38 + 14 * Math.cos(t / 3.7);
  return (
    <AbsoluteFill style={{ background: '#0c0c10' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 45% at ${x}% ${y}%, hsl(${hue} 85% 45% / 0.55), transparent 70%),
            radial-gradient(50% 40% at ${100 - x}% ${100 - y}%, hsl(${(hue + 50) % 360} 80% 50% / 0.35), transparent 70%)`,
        }}
      />
      <AbsoluteFill style={{ opacity: 0.12, mixBlendMode: 'overlay' }}>
        <svg width="100%" height="100%">
          <filter id="grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves="2"
              seed={Math.floor(t * 12)}
            />
          </filter>
          <rect width="100%" height="100%" filter="url(#grain)" />
        </svg>
      </AbsoluteFill>
      {children}
    </AbsoluteFill>
  );
}

/** Fades in at `from` and out at `to` (seconds), with a small rise. */
export function useInOut(from: number, to: number) {
  const t = useSeconds();
  const opacity = interpolate(t, [from, from + 0.18, to - 0.15, to], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rise = interpolate(t, [from, from + 0.25], [40, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return { opacity, transform: `translateY(${rise}px)` };
}
