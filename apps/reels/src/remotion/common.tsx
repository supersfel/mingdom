import { loadFont as loadHook } from '@remotion/google-fonts/BlackHanSans';
import { loadFont as loadBody } from '@remotion/google-fonts/NotoSansKR';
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
import type { Track } from '../track.ts';
import { segmentsOf } from '../voice.ts';

export const HOOK_FONT = loadHook().fontFamily;
export const BODY_FONT = loadBody('normal', {
  weights: ['500', '700', '900'],
  // Korean comes in many small slices; loading them all is expected, so skip the warning.
  subsets: ['korean', 'latin'],
  ignoreTooManyRequestsWarning: true,
}).fontFamily;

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
}: {
  photo: Photo | undefined;
  at: number;
  style?: CSSProperties;
  dim?: number;
}) {
  const t = useSeconds() - at;
  const zoom = 1.04 + 0.06 * Math.min(1, Math.max(0, t) / 6);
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
            transform: `scale(${zoom})`,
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

/** Text with the `mark` words painted yellow. */
export function Marked({ text, mark }: { text: string; mark: string }) {
  if (!mark || !text.includes(mark)) return <>{text}</>;
  const [before, ...rest] = text.split(mark);
  return (
    <>
      {before}
      <span style={{ color: INK.yellow }}>{mark}</span>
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
export function CommentPill({ at }: { at: number }) {
  const t = useSeconds();
  const pop = usePop(at, 11);
  return (
    <div
      style={{
        display: 'inline-block',
        padding: '18px 34px',
        borderRadius: 99,
        background: INK.yellow,
        color: '#15151a',
        fontSize: 44,
        fontWeight: 900,
        opacity: pop,
        transform: `translateY(${Math.sin((t - at) * 5) * 8}px) scale(${0.85 + 0.15 * pop})`,
      }}
    >
      댓글로 알려 주세요 👇
    </div>
  );
}
