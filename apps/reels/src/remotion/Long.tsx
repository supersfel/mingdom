import type { CSSProperties } from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import {
  chapterOf,
  LONG,
  longSegments,
  visualAt,
  type Graphic,
  type LongLine,
  type LongScript,
} from '../long.ts';
import { photoAt, type Photo, type Photos } from '../photos.ts';
import type { Track } from '../track.ts';
import { HOOK, Marked, usePop, useSeconds, Voice } from './common.tsx';

/** 지식 롱폼 (#767): 16:9, one picture or chart at a time, subtitles always on. */
export interface LongProps extends Record<string, unknown> {
  script: LongScript;
  track: Track;
  photos: Photos;
}

const GOLD = '#ffd46b';
const INK = '#14130f';
const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
/** How long the chapter's name stays large, seconds. */
const CARD = 3;

export function Long({ script, track, photos }: LongProps) {
  const t = useSeconds();
  const clip = track.clips.findLast((c) => t >= c.start - 0.05) ?? track.clips[0]!;
  const order = longSegments(script).map((s) => s.key);
  const visual = visualAt(script, clip.key);
  const shownAt = track.clips.find((c) => c.key === visual.key)?.start ?? 0;
  const chapter = chapterOf(clip.key);
  const chapterAt = track.clips.find((c) => c.key === `c${chapter}l0`)?.start ?? 0;
  const line = script.chapters[chapter]!.lines[Number(clip.key.split('l')[1])]!;
  // Chapter 1 opens cold on the picture; its name would only delay the question.
  const card = chapter > 0 && t - chapterAt < CARD;
  return (
    <AbsoluteFill style={{ background: INK }}>
      <Visual line={visual.line} photo={photoAt(photos, order, visual.key)} at={shownAt} />
      {card ? (
        <ChapterCard index={chapter} title={script.chapters[chapter]!.title} at={chapterAt} />
      ) : (
        chapter > 0 && (
          <div style={{ ...chip, top: 36, left: 48, fontSize: 30 }}>
            {script.chapters[chapter]!.title}
          </div>
        )
      )}
      <Subtitle text={line.say} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 6,
          width: `${(100 * t) / track.duration}%`,
          background: GOLD,
        }}
      />
      <Voice track={track} format="life" />
    </AbsoluteFill>
  );
}

const chip: CSSProperties = {
  ...HOOK,
  position: 'absolute',
  fontWeight: 800,
  padding: '10px 20px',
  borderRadius: 12,
  background: 'rgba(0,0,0,0.74)',
  color: '#fff',
};

function Subtitle({ text }: { text: string }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: 160,
        right: 160,
        bottom: 54,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          ...HOOK,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          fontSize: 50,
          lineHeight: 1.36,
          textAlign: 'center',
          wordBreak: 'keep-all',
          textWrap: 'balance',
          padding: '12px 30px',
          borderRadius: 16,
          background: 'rgba(0,0,0,0.78)',
          color: '#fff',
        }}
      >
        {text}
      </div>
    </div>
  );
}

function ChapterCard({ index, title, at }: { index: number; title: string; at: number }) {
  const pop = usePop(at, 18, 120);
  return (
    <div
      style={{
        ...chip,
        top: 300,
        left: 120,
        padding: '34px 52px',
        borderRadius: 28,
        background: 'rgba(0,0,0,0.84)',
        opacity: Math.min(1, pop * 1.5),
        transform: `translateX(${(1 - pop) * -60}px)`,
      }}
    >
      <div style={{ color: GOLD, fontSize: 40, marginBottom: 10 }}>{index + 1}</div>
      <div style={{ fontSize: 88, fontWeight: 900 }}>{title}</div>
    </div>
  );
}

/** `photo`: the line's own, or the last one before a chart, kept as its dim backdrop. */
export function Visual({
  line,
  photo,
  at,
}: {
  line: LongLine;
  photo: Photo | undefined;
  at: number;
}) {
  if (line.graphic)
    return (
      <>
        {photo && <Backdrop photo={photo} light={0.22} />}
        <Chart graphic={line.graphic} at={at} />
      </>
    );
  if (!photo) return null;
  return <Picture line={line} photo={photo} at={at} />;
}

/** Blurred at a tenth of the size: a full-frame blur would slow the long render down. */
function Backdrop({ photo, light }: { photo: Photo; light: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        width: LONG.width / 10,
        height: LONG.height / 10,
        overflow: 'hidden',
        transform: 'scale(10)',
        transformOrigin: '0 0',
      }}
    >
      <Img
        src={staticFile(photo.file)}
        style={{ ...fill, objectFit: 'cover', filter: `blur(4px) brightness(${light})` }}
      />
    </div>
  );
}

function Picture({ line, photo, at }: { line: LongLine; photo: Photo; at: number }) {
  const since = Math.max(0, useSeconds() - at);
  // Upright photos stay whole unless the script asks for a crop.
  const whole = (photo.ratio ?? 1.5) < 1.2 && !line.focus && !line.zoom;
  const focus = line.focus ?? '50% 50%';
  const zoom = (line.zoom ?? 1) + Math.min(0.12, since * 0.007);
  return (
    <>
      {whole && <Backdrop photo={photo} light={0.45} />}
      <Img
        src={staticFile(photo.file)}
        style={{
          ...fill,
          objectFit: whole ? 'contain' : 'cover',
          objectPosition: focus,
          transform: `scale(${whole ? 1 : zoom})`,
          transformOrigin: focus,
        }}
      />
      <div style={{ position: 'absolute', top: 36, right: 48, textAlign: 'right' }}>
        {line.note && (
          <div style={{ ...chip, position: 'static', fontSize: 26, marginBottom: 8 }}>
            {line.note}
          </div>
        )}
        <span style={{ ...chip, position: 'static', padding: '6px 14px', fontSize: 20 }}>
          {photo.credit}
        </span>
      </div>
    </>
  );
}

const board: CSSProperties = {
  ...HOOK,
  position: 'absolute',
  inset: '130px 160px 260px',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  color: '#fff',
  wordBreak: 'keep-all',
};

function Chart({ graphic: g, at }: { graphic: Graphic; at: number }) {
  const grow = usePop(at, 22, 60);
  if (g.kind === 'number')
    return (
      <div style={{ ...board, alignItems: 'center', textAlign: 'center' }}>
        <div style={{ fontSize: 210, color: GOLD, transform: `scale(${0.9 + 0.1 * grow})` }}>
          {g.value}
        </div>
        <div style={{ fontSize: 58, fontWeight: 700 }}>{g.label}</div>
      </div>
    );
  if (g.kind === 'bars') {
    const max = Math.max(...g.items.map((i) => i.value));
    return (
      <div style={board}>
        <div style={{ fontSize: 60, marginBottom: 48 }}>{g.title}</div>
        {g.items.map((i, n) => (
          <div
            key={i.label}
            style={{ display: 'flex', alignItems: 'center', marginBottom: 30, fontSize: 44 }}
          >
            <div style={{ width: 380, fontWeight: 700 }}>{i.label}</div>
            <div
              style={{
                width: 860 * (i.value / max) * Math.min(1, grow),
                height: 76,
                borderRadius: 14,
                background: n === 0 ? GOLD : '#8d8a80',
              }}
            />
            <div style={{ marginLeft: 28, whiteSpace: 'nowrap' }}>{i.text}</div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div style={board}>
      {g.items.map((i, n) => (
        <div
          key={i.when}
          style={{
            display: 'flex',
            alignItems: 'baseline',
            marginBottom: 34,
            fontSize: 52,
            color: n === g.at ? '#fff' : '#b9b5a8',
          }}
        >
          <div style={{ width: 480, color: n === g.at ? GOLD : '#b9b5a8' }}>{i.when}</div>
          <div style={{ fontWeight: n === g.at ? 900 : 700 }}>{i.what}</div>
        </div>
      ))}
    </div>
  );
}

/** The cover: the first picture, darkened on the left, and a few very large words. */
export function LongThumb({ script, photos }: LongProps) {
  const photo = photos.c0l0;
  return (
    <AbsoluteFill style={{ background: INK }}>
      {photo && <Img src={staticFile(photo.file)} style={{ ...fill, objectFit: 'cover' }} />}
      <div
        style={{ ...fill, background: 'linear-gradient(90deg, rgba(0,0,0,0.86), transparent 85%)' }}
      />
      <div
        style={{
          ...HOOK,
          position: 'absolute',
          left: 90,
          top: 0,
          bottom: 0,
          width: 1250,
          display: 'flex',
          alignItems: 'center',
          color: '#fff',
          fontSize: 190,
          lineHeight: 1.12,
          wordBreak: 'keep-all',
          WebkitTextStroke: '16px #000',
          paintOrder: 'stroke fill',
        }}
      >
        <div>
          <Marked text={script.thumb.text} mark={script.thumb.highlight} accent={GOLD} />
        </div>
      </div>
    </AbsoluteFill>
  );
}

const TILE = { columns: 5, scale: 0.2, caption: 40 } as const;
const visuals = (s: LongScript) =>
  s.chapters.flatMap((c, ci) =>
    c.lines.flatMap((line, li) =>
      line.photo || line.graphic ? [{ key: `c${ci}l${li}`, line }] : [],
    ),
  );
export const longSheetSize = (s: LongScript) => ({
  width: LONG.width * TILE.scale * TILE.columns,
  height: Math.ceil(visuals(s).length / TILE.columns) * (LONG.height * TILE.scale + TILE.caption),
});

/** Every picture on one page, to look at before the voice and the long render. */
export function LongSheet({ script, photos }: LongProps) {
  const order = longSegments(script).map((s) => s.key);
  const width = LONG.width * TILE.scale;
  const height = LONG.height * TILE.scale;
  return (
    <AbsoluteFill style={{ background: INK, flexDirection: 'row', flexWrap: 'wrap' }}>
      {visuals(script).map(({ key, line }) => (
        <div key={key} style={{ width, height: height + TILE.caption }}>
          <div style={{ width, height, overflow: 'hidden', position: 'relative' }}>
            <div
              style={{
                position: 'absolute',
                width: LONG.width,
                height: LONG.height,
                transform: `scale(${TILE.scale})`,
                transformOrigin: '0 0',
              }}
            >
              <Visual line={line} photo={photoAt(photos, order, key)} at={-3} />
            </div>
          </div>
          <div style={{ ...HOOK, color: '#fff', fontSize: 15, fontWeight: 700, padding: 4 }}>
            {key} {line.say}
          </div>
        </div>
      ))}
    </AbsoluteFill>
  );
}
