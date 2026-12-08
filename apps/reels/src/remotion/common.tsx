import type { CSSProperties } from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { photoAt, type Photo, type Photos } from '../photos.ts';
import type { Script } from '../script.ts';
import { SFX_FILES, sfxCues } from '../sfx.ts';
import { punch, type Entry } from '../theme.ts';
import type { Track } from '../track.ts';
import { segmentsOf } from '../voice.ts';

import { FONT } from './fonts.ts';

export { FONT };
/** Big titles and captions: Pretendard Black, tight like hand-made reels. */
export const HOOK = { fontFamily: FONT, fontWeight: 900, letterSpacing: '-0.03em' } as const;
/** A thick black outline so white text reads on any photo. */
export const STROKE = { WebkitTextStroke: '14px #000', paintOrder: 'stroke fill' } as const;

export const INK = {
  yellow: '#ffe14d',
  white: '#ffffff',
  dim: 'rgba(255,255,255,0.72)',
} as const;

/** Seconds since the reel started. */
export function useSeconds() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
}

/** A 0→1 spring that starts at `at` seconds (higher stiffness = snappier, #315). */
export function usePop(at: number, damping = 13, stiffness = 100) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: frame - Math.round(at * fps),
    fps,
    config: { damping, mass: 0.6, stiffness },
  });
}

/** Plays each voice clip at its place on the reel's clock, plus a pop/tick as things appear (#264). */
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
      {sfxCues(track).map((q) => (
        <Sequence key={`sfx-${q.at}`} from={Math.round(q.at * fps)}>
          <Audio src={staticFile(SFX_FILES[q.kind])} />
        </Sequence>
      ))}
    </>
  );
}

/** Start time of every voice clip: where the picture punches in. */
export const beatsOf = (track: Track) => track.clips.map((c) => c.start);

/** The beat being spoken now (hook, line0…, reaction0…, item1…, outro) and when it started. */
export function useBeat(script: Script, track: Track) {
  const t = useSeconds();
  const order = segmentsOf(script).map((s) => s.key);
  const clips = order.flatMap((k) => track.clips.filter((c) => c.key === k));
  const clip = clips.findLast((c) => t >= c.start - 0.05) ?? clips[0]!;
  return { key: clip.key, clip, order };
}

/** The photo for the current beat (the last one shown stays until a new one comes). */
export function usePhoto(script: Script, track: Track, photos: Photos) {
  const { key, order, clip } = useBeat(script, track);
  const photo = photoAt(photos, order, key);
  // When the photo changed: the start of the first beat that uses it.
  const since = order.slice(0, order.indexOf(key) + 1).findLast((k) => photos[k] === photo);
  const at = track.clips.find((c) => c.key === since)?.start ?? clip.start;
  return { photo, at };
}

/** A photo that slowly pushes in (Ken Burns) and fades in when it changes. */
export function PhotoView({
  photo,
  at,
  style,
  dim = 0,
  beats = [],
  strength = 0.07,
  blur = 0,
}: {
  /** Blur in px: a soft backdrop behind the thread panel (#313). */
  blur?: number;
  photo: Photo | undefined;
  at: number;
  style?: CSSProperties;
  dim?: number;
  /** Beat start times: the picture punches in on each, and again every PACE.maxStill seconds (#296). */
  beats?: number[];
  /** How hard the punch-in is (varies by beat, #300). */
  strength?: number;
}) {
  const now = useSeconds();
  const t = now - at;
  const { bump, side } = punch(now, beats, strength);
  const zoom = 1.04 + 0.08 * Math.min(1, Math.max(0, t) / 3) + bump;
  const fade = interpolate(t, [0, 0.25], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div style={{ position: 'absolute', overflow: 'hidden', background: '#16161a', ...style }}>
      {photo && (
        <Img
          src={staticFile(photo.file)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${zoom}) translateX(${side * bump * 120}px)`,
            opacity: fade,
            filter:
              [dim > 0 ? `brightness(${1 - dim})` : '', blur > 0 ? `blur(${blur}px)` : '']
                .join(' ')
                .trim() || undefined,
          }}
        />
      )}
      {photo && (
        <div
          style={{
            position: 'absolute',
            right: 14,
            bottom: 10,
            padding: '4px 10px',
            borderRadius: 8,
            background: 'rgba(0,0,0,0.55)',
            color: INK.dim,
            fontSize: 20,
          }}
        >
          {photo.credit}
        </div>
      )}
    </div>
  );
}

/** Text with the `mark` words painted in the reel's accent color. */
export function Marked({
  text,
  mark,
  accent = INK.yellow,
  markStyle,
}: {
  text: string;
  mark: string;
  accent?: string;
  /** Replaces the accent color, e.g. a white highlighter on an accent box. */
  markStyle?: CSSProperties | undefined;
}) {
  if (!mark || !text.includes(mark)) return <>{text}</>;
  const [before, ...rest] = text.split(mark);
  return (
    <>
      {before}
      <span style={markStyle ?? { color: accent }}>{mark}</span>
      {rest.join(mark)}
    </>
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

/** The bouncing "comment below" pill that ends every reel. */
export function CommentPill({ at, accent = INK.yellow }: { at: number; accent?: string }) {
  const t = useSeconds();
  const pop = usePop(at, 11);
  return (
    <div
      style={{
        display: 'inline-block',
        padding: '18px 34px',
        borderRadius: 99,
        background: accent,
        color: '#15151a',
        ...HOOK,
        fontSize: 46,
        opacity: pop,
        transform: `translateY(${Math.sin((t - at) * 5) * 8}px) scale(${0.85 + 0.15 * pop})`,
      }}
    >
      댓글로 알려 주세요 👇
    </div>
  );
}

/** How a caption or title arrives, per the reel's theme (#296). */
export function entryStyle(entry: Entry, pop: number, side = 1): CSSProperties {
  const opacity = Math.min(1, pop * 1.6);
  if (entry === 'slide') return { transform: `translateX(${side * (1 - pop) * 160}px)`, opacity };
  if (entry === 'zoom') return { transform: `scale(${1.35 - 0.35 * pop})`, opacity };
  if (entry === 'drop') return { transform: `translateY(${(pop - 1) * 120}px)`, opacity };
  if (entry === 'swing')
    return { transform: `rotate(${side * (1 - pop) * 8}deg) scale(${0.9 + 0.1 * pop})`, opacity };
  return { transform: `scale(${0.88 + 0.12 * pop})`, opacity };
}
