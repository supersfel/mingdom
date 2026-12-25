import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { linesOf, subtitleChunks, type LongScript } from '../long/long.ts';
import type { Photos } from '../photos.ts';
import type { Track } from '../track.ts';
import { FONT } from './fonts.ts';

/** Horizontal full HD for long-form (#767). */
export const LONG_VIDEO = { width: 1920, height: 1080, fps: 30 } as const;

export interface LongProps {
  script: LongScript;
  track: Track;
  photos: Photos;
  [key: string]: unknown;
}

const FADE = 0.5;

/** The picture of a line, slowly drifting in (Ken Burns), so a still never looks frozen. */
function Picture({ file, length, side }: { file: string; length: number; side: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const k = Math.min(1, t / Math.max(length, 1));
  const scale = 1.04 + 0.08 * k;
  const x = side * 2.5 * k;
  const opacity = interpolate(t, [0, FADE], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity, background: '#111' }}>
      {/* Blurred fill behind portrait photos, sharp photo on top. */}
      <Img
        src={staticFile(file)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: 'blur(40px) brightness(0.55)',
          transform: 'scale(1.2)',
        }}
      />
      <Img
        src={staticFile(file)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          transform: `scale(${scale}) translateX(${x}%)`,
        }}
      />
    </AbsoluteFill>
  );
}

function Subtitle({ words }: { words: Track['clips'][number]['words'] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const now = subtitleChunks(words ?? []).find((c) => t >= c.start && t < c.end + 0.3);
  if (!now) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 70,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <span
        style={{
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 58,
          color: '#fff',
          background: 'rgba(0,0,0,0.72)',
          padding: '10px 28px',
          borderRadius: 14,
          letterSpacing: '-0.02em',
        }}
      >
        {now.text}
      </span>
    </div>
  );
}

function ChapterCard({ index, title }: { index: number; title: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = interpolate(frame / fps, [0, 0.4], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill
      style={{
        background: 'rgba(10,12,16,0.78)',
        justifyContent: 'center',
        alignItems: 'center',
        opacity: k,
      }}
    >
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: '#ffe14d' }}>
        {String(index + 1).padStart(2, '0')}
      </div>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 96,
          color: '#fff',
          marginTop: 12,
          letterSpacing: '-0.03em',
          transform: `translateY(${(1 - k) * 30}px)`,
        }}
      >
        {title}
      </div>
    </AbsoluteFill>
  );
}

/** The long-form explainer: one picture per line, chapter cards, subtitles and credits. */
export function Long({ script, track, photos }: LongProps) {
  const { fps } = useVideoConfig();
  const lines = linesOf(script);
  const byKey = new Map(track.clips.map((c) => [c.key, c]));
  // A chapter title shows over its first line's picture; the hook over the very first picture.
  const pictureOf = (key: string): string | undefined => {
    const own = photos[key]?.file;
    if (own) return own;
    const m = /^c(\d+)$/.exec(key);
    if (m) return photos[`c${m[1]}l0`]?.file;
    if (key === 'hook') return photos['c0l0']?.file;
    return undefined;
  };
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      {lines.map((l, i) => {
        const clip = byKey.get(l.key);
        if (!clip) return null;
        const next = byKey.get(lines[i + 1]?.key ?? '');
        const end = next ? next.start : track.duration;
        const from = Math.round(clip.start * fps);
        const dur = Math.max(1, Math.round((end - clip.start) * fps) + Math.round(FADE * fps));
        const file = pictureOf(l.key);
        const chapter = /^c(\d+)$/.exec(l.key);
        const line = /^c(\d+)l(\d+)$/.exec(l.key);
        const note = line ? script.chapters[+line[1]!]?.lines[+line[2]!]?.note : undefined;
        const credit = photos[l.key]?.credit;
        return (
          <Sequence key={l.key} from={from} durationInFrames={dur}>
            {file && <Picture file={file} length={end - clip.start} side={i % 2 ? 1 : -1} />}
            {chapter && <ChapterCard index={+chapter[1]!} title={l.text} />}
            {l.key === 'hook' && (
              <AbsoluteFill
                style={{
                  justifyContent: 'center',
                  alignItems: 'center',
                  background: 'rgba(0,0,0,0.45)',
                }}
              >
                <div
                  style={{
                    fontFamily: FONT,
                    fontWeight: 900,
                    fontSize: 100,
                    color: '#fff',
                    maxWidth: 1600,
                    textAlign: 'center',
                    lineHeight: 1.2,
                    letterSpacing: '-0.03em',
                    background: 'rgba(0,0,0,0.7)',
                    padding: '18px 44px',
                    borderRadius: 24,
                  }}
                >
                  {script.title}
                </div>
              </AbsoluteFill>
            )}
            {note && (
              <div
                style={{
                  position: 'absolute',
                  top: 60,
                  left: 70,
                  fontFamily: FONT,
                  fontWeight: 900,
                  fontSize: 64,
                  color: '#111',
                  background: '#ffe14d',
                  padding: '8px 26px',
                  borderRadius: 14,
                }}
              >
                {note}
              </div>
            )}
            {!chapter && <Subtitle words={clip.words} />}
            {credit && (
              <div
                style={{
                  position: 'absolute',
                  right: 24,
                  top: 18,
                  fontFamily: FONT,
                  fontWeight: 700,
                  fontSize: 20,
                  color: '#fff',
                  background: 'rgba(0,0,0,0.55)',
                  padding: '3px 10px',
                  borderRadius: 6,
                }}
              >
                {credit}
              </div>
            )}
          </Sequence>
        );
      })}
      {track.clips
        .filter((c) => c.file)
        .map((c) => (
          <Sequence key={`a-${c.key}`} from={Math.round(c.start * fps)}>
            <Audio src={staticFile(c.file)} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
}
