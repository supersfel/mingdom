import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useVideoConfig,
} from 'remotion';
import { colorAt, downScreen, shadeAt, type Ladder } from '../long/ladder.ts';
import { highlightParts, subtitleChunks } from '../long/long.ts';
import { countUp, type Teaser } from '../long/teaser.ts';
import type { Photos } from '../photos.ts';
import type { Track } from '../track.ts';
import { SAFE, VIDEO } from '../video.ts';
import { HOOK, Marked, usePop, useSeconds } from './common.tsx';

export interface TeaserProps {
  teaser: Teaser;
  ladder?: Ladder;
  track: Track;
  photos: Photos;
  [key: string]: unknown;
}

const GOLD = '#ffcf4a';
const SHADOW = '0 4px 18px rgba(0,0,0,0.85)';
const PHOTO = { top: 450, height: 850 } as const;
const BAR = { left: 44, top: PHOTO.top + 50, height: PHOTO.height - 100, width: 22 } as const;
/** How long the marker and the number take to reach the next step. */
const TRAVEL = 0.9;

/** The vertical teaser (#833): headline on top, the picture, a gauge going down it, big captions. */
export function TeaserVideo({ teaser, ladder, track, photos }: TeaserProps) {
  const t = useSeconds();
  const { fps } = useVideoConfig();
  const i = Math.max(
    0,
    track.clips.findLastIndex((c) => t >= c.start - 0.05),
  );
  const clip = track.clips[i];
  const line = teaser.lines[i];
  const photo = photos[clip?.key ?? ''];
  const start = clip?.start ?? 0;
  const pop = usePop(start, 18, 170);
  if (!clip || !line) return null;
  const since = Math.max(0, t - start);
  // The step we are at, and the one before it: the first line has none yet.
  const reached = teaser.lines
    .slice(0, i + 1)
    .flatMap((l) => (l.step === undefined ? [] : [l.step]));
  const step = reached.at(-1);
  const before = line.step === undefined ? step : (reached.at(-2) ?? 0);
  const k = interpolate(since, [0, TRAVEL], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const at = (n: number | undefined) => ladder?.steps[n ?? 0]?.level ?? 0;
  const level = at(before) + (at(step) - at(before)) * k;
  // The opening shows the bottom we are heading for, so it is dark there too.
  const shade = ladder && step !== undefined ? shadeAt(ladder, level) : 1;
  const color = (d: number) =>
    ladder?.colors ? colorAt(ladder.colors, Math.min(1, Math.max(0, shade + d))) : '#0b1020';
  // The first frame is what the feed shows: its caption is there from the start.
  const chunks = subtitleChunks(clip.words, line.say, 13);
  const chunk = chunks.findLast((c) => since >= c.start) ?? chunks[0];
  const last = i === teaser.lines.length - 1;
  const wide = (photo?.ratio ?? 1) >= 1;
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${ladder?.up ? 0 : 180}deg, ${color(-0.1)}, ${color(0.25)})`,
      }}
    >
      <div
        style={{
          ...HOOK,
          position: 'absolute',
          top: SAFE.top,
          left: SAFE.left,
          right: SAFE.left,
          height: PHOTO.top - SAFE.top - 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          fontSize: 88,
          lineHeight: 1.14,
          wordBreak: 'keep-all',
          textWrap: 'balance',
          color: '#fff',
          textShadow: SHADOW,
        }}
      >
        <div>
          <Marked text={teaser.head.text} mark={teaser.head.mark} accent={GOLD} />
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          top: PHOTO.top,
          width: VIDEO.width,
          height: PHOTO.height,
          overflow: 'hidden',
          background: '#000',
        }}
      >
        {photo && (
          <Img
            src={staticFile(photo.file)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              // Quick at first so it reads as a cut, then a slow drift.
              transform: `scale(${(line.zoom ?? 1.02) + Math.min(0.14, since * 0.022) + Math.max(0, 0.06 - since * 0.3)})`,
              transformOrigin: line.at ?? (wide ? '55% 50%' : '50% 35%'),
            }}
          />
        )}
        {photo && (
          <span
            style={{
              position: 'absolute',
              right: 16,
              top: 14,
              maxWidth: 900,
              padding: '6px 14px',
              borderRadius: 10,
              background: 'rgba(0,0,0,0.72)',
              color: '#fff',
              fontFamily: HOOK.fontFamily,
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            {line.where ? `${line.where} · ${photo.credit}` : photo.credit}
          </span>
        )}
      </div>
      {ladder && step !== undefined && !last && (
        <>
          <div
            style={{
              position: 'absolute',
              left: BAR.left,
              top: BAR.top,
              width: BAR.width,
              height: BAR.height,
              borderRadius: BAR.width,
              background: 'rgba(5,8,16,0.72)',
              boxShadow: '0 0 0 6px rgba(5,8,16,0.72)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                [ladder.up ? 'bottom' : 'top']: 0,
                width: '100%',
                height: `${level * 100}%`,
                background: `linear-gradient(${ladder.up ? 0 : 180}deg, #4fc3ff, ${GOLD})`,
              }}
            />
          </div>
          {/* Kept inside the picture at both ends of the gauge. */}
          <div
            style={{
              ...HOOK,
              position: 'absolute',
              left: BAR.left + BAR.width + 26,
              top: BAR.top + (BAR.height - 104) * downScreen(ladder, level),
              padding: '0 24px',
              height: 104,
              lineHeight: '104px',
              borderRadius: 20,
              background: 'rgba(5,8,16,0.8)',
              color: GOLD,
              fontSize: 84,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {countUp(ladder.steps[before ?? 0]!.value, ladder.steps[step]!.value, k)}
          </div>
        </>
      )}
      <div
        style={{
          ...HOOK,
          position: 'absolute',
          top: PHOTO.top + PHOTO.height + 34,
          left: SAFE.left,
          right: SAFE.left,
          textAlign: 'center',
          fontSize: 78,
          lineHeight: 1.2,
          wordBreak: 'keep-all',
          textWrap: 'balance',
          color: '#fff',
          textShadow: SHADOW,
        }}
      >
        {highlightParts(chunk?.text ?? '').map((p, n) => (
          <span key={n} style={p.hot ? { color: GOLD } : undefined}>
            {p.text}
          </span>
        ))}
      </div>
      {last && (
        <div
          style={{
            ...HOOK,
            position: 'absolute',
            top: PHOTO.top + PHOTO.height - 170,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            fontSize: 66,
            opacity: Math.min(1, pop * 1.5),
            transform: `scale(${0.85 + 0.15 * pop})`,
          }}
        >
          <span style={{ background: GOLD, color: '#111', padding: '14px 36px', borderRadius: 24 }}>
            {teaser.end}
          </span>
        </div>
      )}
      {track.clips
        .filter((c) => c.file)
        .map((c) => (
          <Sequence key={c.key} from={Math.round(c.start * fps)} layout="none">
            <Audio src={staticFile(c.file)} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
}
