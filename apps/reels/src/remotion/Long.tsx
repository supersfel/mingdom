import { useMemo } from 'react';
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
import { linesOf, shotsOf, subtitleChunks, type LongChart, type LongScript } from '../long/long.ts';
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

interface PictureProps {
  file: string;
  ratio: number | undefined;
  length: number;
  side: number;
}

/** The picture of a line, slowly drifting in (Ken Burns), so a still never looks frozen. */
function Picture({ file, ratio, length, side }: PictureProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const k = Math.min(1, t / Math.max(length, 1));
  const scale = 1.04 + 0.08 * k;
  const x = side * 2.5 * k;
  const opacity = interpolate(t, [0, FADE], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity, background: '#111' }}>
      {/* Behind photos that do not fill the frame. Blurred at a tenth of the size, then scaled:
          a full-frame blur is most of the render time of a 15,000-frame video. */}
      <div
        style={{
          position: 'absolute',
          width: LONG_VIDEO.width / 10,
          height: LONG_VIDEO.height / 10,
          overflow: 'hidden',
          transform: 'scale(10)',
          transformOrigin: '0 0',
        }}
      >
        <Img
          src={staticFile(file)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'blur(4px) brightness(0.5)',
          }}
        />
      </div>
      <Img
        src={staticFile(file)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          // Wide photos fill the frame; upright ones stay whole.
          objectFit: (ratio ?? 0) >= 1.2 ? 'cover' : 'contain',
          transform: `scale(${scale}) translateX(${x}%)`,
        }}
      />
    </AbsoluteFill>
  );
}

function Subtitle({ words, text }: { words: Track['clips'][number]['words']; text: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const chunks = useMemo(() => subtitleChunks(words ?? [], text), [words, text]);
  // The last one that has begun: the 0.3 s it lingers must not hold back the next.
  const now = chunks.findLast((c) => t >= c.start && t < c.end + 0.3);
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

const GOLD = '#ffd46b';
const DIM = '#b9b5a8';

/** Over the line's own picture, darkened enough for every colour here to read. */
function Chart({ chart: c }: { chart: LongChart }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = interpolate(frame / fps, [0, 0.6], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill
      style={{
        background: 'rgba(8,9,12,0.86)',
        justifyContent: 'center',
        padding: '0 160px 150px',
        fontFamily: FONT,
        fontWeight: 800,
        color: '#fff',
        letterSpacing: '-0.03em',
        wordBreak: 'keep-all',
      }}
    >
      {c.kind === 'number' && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 900, fontSize: 210, color: GOLD, scale: `${0.92 + 0.08 * k}` }}>
            {c.value}
          </div>
          <div style={{ fontSize: 58 }}>{c.label}</div>
        </div>
      )}
      {c.kind === 'bars' && (
        <>
          <div style={{ fontWeight: 900, fontSize: 60, marginBottom: 48 }}>{c.title}</div>
          {c.items.map((i, n) => (
            <div
              key={i.label}
              style={{ display: 'flex', alignItems: 'center', marginBottom: 30, fontSize: 44 }}
            >
              <div style={{ width: 380 }}>{i.label}</div>
              <div
                style={{
                  width: 860 * k * (i.value / Math.max(...c.items.map((x) => x.value))),
                  height: 76,
                  borderRadius: 14,
                  background: n === 0 ? GOLD : '#8d8a80',
                }}
              />
              <div style={{ marginLeft: 28, whiteSpace: 'nowrap' }}>{i.text}</div>
            </div>
          ))}
        </>
      )}
      {c.kind === 'timeline' &&
        c.items.map((i, n) => (
          <div
            key={i.when}
            style={{
              display: 'flex',
              marginBottom: 34,
              fontSize: 52,
              color: n === c.at ? '#fff' : DIM,
            }}
          >
            <div style={{ width: 480, color: n === c.at ? GOLD : DIM }}>{i.when}</div>
            <div>{i.what}</div>
          </div>
        ))}
    </AbsoluteFill>
  );
}

/** The long-form explainer: one picture per line, chapter cards, subtitles and credits. */
export function Long({ script, track, photos }: LongProps) {
  const { fps } = useVideoConfig();
  const lines = linesOf(script);
  const byKey = new Map(track.clips.map((c) => [c.key, c]));
  const shots = shotsOf(script);
  const startOf = (key: string | undefined) => byKey.get(key ?? '')?.start ?? track.duration;
  // A line with several scenes shares its own time evenly; the first still comes in with `from`.
  const lineIndex = new Map(lines.map((l, i) => [l.key, i]));
  const shotStart = (shot: (typeof shots)[number] | undefined) => {
    if (!shot) return track.duration;
    if (!shot.part) return startOf(shot.from);
    const begin = startOf(shot.line);
    const end = startOf(lines[(lineIndex.get(shot.line) ?? -2) + 1]?.key);
    return begin + ((end - begin) * shot.part) / shot.parts;
  };
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      {shots.map((shot, i) => {
        const photo = photos[shot.key];
        const start = shotStart(shot);
        const length = shotStart(shots[i + 1]) - start;
        return (
          photo && (
            <Sequence
              key={shot.key}
              from={Math.round(start * fps)}
              durationInFrames={Math.max(1, Math.round((length + FADE) * fps))}
            >
              <Picture
                file={photo.file}
                ratio={photo.ratio}
                length={length}
                side={i % 2 ? 1 : -1}
              />
            </Sequence>
          )
        );
      })}
      {lines.map((l, i) => {
        const clip = byKey.get(l.key);
        if (!clip) return null;
        const next = byKey.get(lines[i + 1]?.key ?? '');
        const end = next ? next.start : track.duration;
        const from = Math.round(clip.start * fps);
        const dur = Math.max(1, Math.round((end - clip.start) * fps));
        const chapter = /^c(\d+)$/.exec(l.key);
        const line = /^c(\d+)l(\d+)$/.exec(l.key);
        const said = line ? script.chapters[+line[1]!]?.lines[+line[2]!] : undefined;
        const note = said?.note;
        const credit = photos[l.key]?.credit;
        return (
          <Sequence key={l.key} from={from} durationInFrames={dur}>
            {said?.chart && <Chart chart={said.chart} />}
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
                    wordBreak: 'keep-all',
                    textWrap: 'balance',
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
            <Sequence durationInFrames={Math.max(1, dur - Math.round(FADE * fps))} layout="none">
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
              {!chapter && <Subtitle words={clip.words} text={l.text} />}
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
                  {said?.where ? `${said.where} · ${credit}` : credit}
                </div>
              )}
            </Sequence>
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
