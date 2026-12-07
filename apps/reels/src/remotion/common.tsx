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
}: {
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
            filter: dim > 0 ? `brightness(${1 - dim})` : undefined,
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

/** "1 or 2 in the comments": two big choices that pop in one after the other. */
export function VoteScene({
  question,
  a,
  b,
  at,
  style,
  accent = INK.yellow,
}: {
  question: string;
  a: string;
  b: string;
  at: number;
  style?: CSSProperties;
  accent?: string;
}) {
  const q = usePop(at, 12);
  const one = usePop(at + 0.7, 11);
  const two = usePop(at + 1.4, 11);
  const t = useSeconds();
  if (t < at - 0.05) return null;
  const choice = (n: 1 | 2, text: string, pop: number, color: string) => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 28,
        width: '100%',
        padding: '26px 34px',
        borderRadius: 30,
        background: '#ffffff',
        color: '#15151a',
        boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
        transform: `translateX(${(1 - pop) * (n === 1 ? -140 : 140)}px)`,
        opacity: pop,
      }}
    >
      <div
        style={{
          ...HOOK,
          width: 96,
          height: 96,
          flex: 'none',
          borderRadius: '50%',
          background: color,
          color: '#ffffff',
          fontSize: 64,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        {n}
      </div>
      <div style={{ ...HOOK, fontSize: 64, lineHeight: 1.15, wordBreak: 'keep-all' }}>{text}</div>
    </div>
  );
  return (
    <div
      style={{
        position: 'absolute',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 30,
        ...style,
      }}
    >
      <div
        style={{
          ...HOOK,
          ...STROKE,
          fontSize: 88,
          lineHeight: 1.15,
          textAlign: 'center',
          wordBreak: 'keep-all',
          marginBottom: 10,
          transform: `scale(${0.85 + 0.15 * q})`,
          opacity: q,
        }}
      >
        {question}
      </div>
      {choice(1, a, one, '#2f6bff')}
      {choice(2, b, two, '#ff3b5c')}
      <div
        style={{
          marginTop: 10,
          padding: '16px 32px',
          borderRadius: 99,
          background: accent,
          color: '#15151a',
          ...HOOK,
          fontSize: 46,
          opacity: two,
          transform: `translateY(${Math.sin((t - at) * 5) * 8}px)`,
        }}
      >
        댓글에 1 또는 2 👇
      </div>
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

/**
 * The community post, drawn like a capture (#303). Only the site, the real title and the listed
 * comment count are real; the author is hidden and the body is our own summary.
 */
export function PostCapture({
  post,
  at,
  tilt = -1,
  style,
}: {
  post: { site: string; title: string; summary: string; comments?: number };
  at: number;
  tilt?: number;
  style?: CSSProperties;
}) {
  const pop = usePop(at, 13);
  const gray = '#5f5f6b';
  return (
    <div
      style={{
        position: 'absolute',
        padding: '28px 34px 24px',
        borderRadius: 28,
        background: '#ffffff',
        color: '#15151a',
        boxShadow: '0 26px 60px rgba(0,0,0,0.55)',
        transform: `rotate(${tilt}deg) translateY(${(1 - pop) * 80}px) scale(${0.94 + 0.06 * pop})`,
        opacity: Math.min(1, pop * 1.5),
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28 }}>
        <span
          style={{
            padding: '6px 16px',
            borderRadius: 99,
            background: '#ececf1',
            fontWeight: 800,
          }}
        >
          {post.site}
        </span>
        <span style={{ color: gray, fontWeight: 600 }}>인기글</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 20 }}>
        <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#d6d6de' }} />
        {/* The author's name is hidden, like a careful capture. */}
        <div style={{ width: 150, height: 26, borderRadius: 8, background: '#d6d6de' }} />
        <span style={{ fontSize: 26, color: gray }}>오늘</span>
      </div>
      <div
        style={{
          marginTop: 18,
          fontSize: 54,
          fontWeight: 900,
          lineHeight: 1.25,
          letterSpacing: '-0.02em',
          wordBreak: 'keep-all',
        }}
      >
        {post.title}
      </div>
      <div
        style={{
          marginTop: 14,
          fontSize: 38,
          fontWeight: 500,
          lineHeight: 1.45,
          color: '#33333d',
          wordBreak: 'keep-all',
        }}
      >
        {post.summary}
      </div>
      {post.comments !== undefined && (
        <div
          style={{
            marginTop: 18,
            paddingTop: 16,
            borderTop: '2px solid #ececf0',
            fontSize: 28,
            fontWeight: 700,
            color: gray,
          }}
        >
          💬 댓글 {post.comments.toLocaleString('ko-KR')}
        </div>
      )}
    </div>
  );
}
