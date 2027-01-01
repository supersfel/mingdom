import { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { cutsOf, mapView } from '../long/cuts.ts';
import { COVER_BOXES, COVER_TYPE, thumbLayout, type LongCover } from '../long/cover.ts';
import {
  highlightParts,
  linesOf,
  shotsOf,
  punchStart,
  subtitleChunks,
  WORLD,
  type LongChart,
  type LongLine,
  type LongScript,
  type MapStop,
  chartSeconds,
  picturesOf,
} from '../long/long.ts';
import { markOnScreen, type PhotoMark } from '../long/mark.ts';
import { channelsOf, PIECE, sparksOf, type DraftChart } from '../long/draft.ts';
import { HOLE, holesOf, type HolesChart } from '../long/holes.ts';
import { keysOf, widthOf, type KeypadChart } from '../long/keypad.ts';
import { tableLayout, type TableChart } from '../long/table.ts';
import { ridgeLayout, type RidgeChart } from '../long/ridge.ts';
import { CHART_COLORS, SHADE, shadeOf } from '../long/shade.ts';
import type { Photos } from '../photos.ts';
import type { Track } from '../track.ts';
import { FONT } from './fonts.ts';
import { RegionMap } from './RegionMap.tsx';
import { Gauge, GAUGE_SECONDS, Journey, LadderHud } from './Ladder.tsx';
import { photosAsCards, shadeAt, stepsByLine, worldByLine } from '../long/ladder.ts';
import type { RegionData } from '../cli/long-map.ts';

/** Horizontal full HD for long-form (#767). */
export const LONG_VIDEO = { width: 1920, height: 1080, fps: 30 } as const;

export interface LongProps {
  script: LongScript;
  track: Track;
  photos: Photos;
  /** Region maps by line key (#789), made by long:make before rendering. */
  regions?: Record<string, RegionData>;
  /** For the thumbnail: no subtitles, and the cover's words large and all in. */
  still?: boolean;
  [key: string]: unknown;
}

const FADE = 0.5;
/** Between pictures: quick, so it reads as a cut. */
const CUT = 0.12;

/** How each view (cuts.ts) frames the picture: how close, and around which point. */
const FRAMES = [
  { zoom: 1.03, at: '50% 50%' },
  { zoom: 1.45, at: '30% 40%' },
  { zoom: 1.2, at: '70% 60%' },
  { zoom: 1.6, at: '62% 38%' },
];

interface PictureProps {
  file: string;
  ratio: number | undefined;
  length: number;
  view: number;
  /** The part that stays in the frame, e.g. a face at "50% 0%"; else each view picks its own. */
  focus: string | undefined;
  mark: PhotoMark | undefined;
  /** On a ladder episode (#817): a framed card over the journey instead of the whole screen. */
  card?: boolean;
}

interface MarkProps {
  x: number;
  y: number;
  box: { width: number; height: number };
  text: string;
  enter: boolean;
}

/** The picture of a line, slowly drifting in (Ken Burns), so a still never looks frozen. */
function Picture({ file, ratio, length, view, focus, mark, card }: PictureProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const k = Math.min(1, t / Math.max(length, 1));
  const wide = (ratio ?? 0) >= 1.2;
  const { zoom, at: usual } = FRAMES[view]!;
  // The zoom grows from the marked part, so it never leaves the frame.
  const at = mark?.at ?? focus ?? usual;
  // Upright photos stay whole, so they only step in a little.
  // #887: each picture lands with a quick push (0.25 s), then drifts.
  const snap = interpolate(t, [0, 0.25], [0.08, 0], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const scale = (wide ? zoom : 1 + (zoom - 1) / 3) + 0.07 * k + snap;
  const opacity = interpolate(t, [0, CUT], [0, 1], { extrapolateRight: 'clamp' });
  const cardWidth = wide ? 1380 : Math.min(1380, Math.round(776 * Math.max(ratio ?? 0.75, 0.5)));
  const named = (box: { width: number; height: number }, whole: boolean) => {
    const spot =
      mark && ratio
        ? markOnScreen({ box, ratio, whole, focus, origin: at, scale, spot: mark.at })
        : null;
    return spot && mark && <Mark {...spot} box={box} text={mark.text} enter={view === 0} />;
  };
  if (card)
    return (
      <AbsoluteFill style={{ opacity }}>
        <div
          style={{
            position: 'absolute',
            // Upright photos get a card of their own shape, so there are no black bars.
            left: 100 + (1380 - cardWidth) / 2,
            top: 80,
            width: cardWidth,
            height: 776,
            borderRadius: 28,
            overflow: 'hidden',
            background: '#000',
            boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
            transform: `translateY(${(1 - k) * 10}px)`,
          }}
        >
          <Img
            src={staticFile(file)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: focus,
              transform: `scale(${scale})`,
              transformOrigin: at,
            }}
          />
          {named({ width: cardWidth, height: 776 }, false)}
        </div>
      </AbsoluteFill>
    );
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
          objectFit: wide ? 'cover' : 'contain',
          objectPosition: wide ? focus : undefined,
          transform: `scale(${scale})`,
          transformOrigin: at,
        }}
      />
      {named(LONG_VIDEO, !wide)}
    </AbsoluteFill>
  );
}

const RING = 130;

/** A ring on the part being talked about and its name beside it, on the side with more room (#1093). */
function Mark({ x, y, box, text, enter }: MarkProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Only the photo's first framing draws it in; later ones carry it on.
  const k = enter
    ? interpolate(frame / fps, [0.3, 0.6], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      })
    : 1;
  const right = x < box.width / 2;
  const gap = RING / 2 + 18;
  return (
    <div style={{ opacity: k }}>
      <div
        style={{
          position: 'absolute',
          left: x - RING / 2,
          top: y - RING / 2,
          width: RING,
          height: RING,
          boxSizing: 'border-box',
          borderRadius: '50%',
          border: `7px solid ${GOLD}`,
          boxShadow: '0 0 0 3px rgba(0,0,0,0.55), inset 0 0 0 3px rgba(0,0,0,0.55)',
          transform: `scale(${1.5 - 0.5 * k})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: y,
          ...(right ? { left: x + gap } : { right: box.width - x + gap }),
          transform: 'translateY(-50%)',
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 46,
          color: '#fff',
          background: 'rgba(0,0,0,0.78)',
          padding: '8px 22px',
          borderRadius: 12,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
    </div>
  );
}

/** How long a punch line holds the middle of the screen (#887). */
const PUNCH_SECONDS = 1.6;

/** A few words thrown big across the screen, like the commentary channels' caption hits. */
function Punch({ text }: { text: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 10, stiffness: 180 } });
  const out = interpolate(frame / fps, [PUNCH_SECONDS - 0.2, PUNCH_SECONDS], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: out }}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 128,
          letterSpacing: '-0.04em',
          color: '#ffe14d',
          background: 'rgba(0,0,0,0.78)',
          padding: '14px 48px',
          borderRadius: 26,
          transform: `scale(${1.35 - 0.35 * pop}) rotate(-2deg)`,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
}

interface PunchLineProps {
  line: LongLine;
  words: Track['clips'][number]['words'];
  length: number;
  gauge: number;
}

/** The line's punch, at the moment its words are spoken (worked out once per line, not per frame). */
function PunchLine({ line, words, length, gauge }: PunchLineProps) {
  const { fps } = useVideoConfig();
  const start = useMemo(
    () => punchStart(line, words, { length, gauge }),
    [line, words, length, gauge],
  );
  return (
    <Sequence
      from={Math.round(start * fps)}
      durationInFrames={Math.round(PUNCH_SECONDS * fps)}
      layout="none"
    >
      <Punch text={line.punch!} />
    </Sequence>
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
        {highlightParts(now.text).map((p, i) =>
          p.hot ? (
            <span key={i} style={{ color: '#ffcf4a' }}>
              {p.text}
            </span>
          ) : (
            p.text
          ),
        )}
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

const { gold: GOLD, dim: DIM } = CHART_COLORS;

/** When each line of the opening comes in: with the outline, then one by one. */
const OPENING_STEP = 0.9;

/** The first screen (#800): the country lights up and its big numbers pop in beside it. */
function Opening({
  cover,
  data,
  photo,
  still,
}: {
  cover: LongCover;
  data: RegionData | undefined;
  photo: Photos[string] | undefined;
  still?: boolean | undefined;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const type = still ? thumbLayout(cover) : { ...COVER_TYPE, box: COVER_BOXES[cover.at] };
  const { x, y, w, h } = type.box;
  // A short hook ends before the last line is in, so the thumbnail does not wait for it (#1032).
  const pop = (i: number) =>
    still
      ? 1
      : spring({
          frame: frame - (0.4 + i * OPENING_STEP) * fps,
          fps,
          config: { damping: 15, stiffness: 150 },
        });
  const top = cover.at === 'top';
  // Growing from the words' side pushes the photo's subject away from them.
  const zoom = 1.25 + (0.015 * frame) / fps;
  const row = (i: number): React.CSSProperties => ({
    opacity: Math.min(1, pop(i)),
    scale: `${0.85 + 0.15 * pop(i)}`,
    transformOrigin: top ? '50% 50%' : '0 50%',
    background: 'rgba(0,0,0,0.72)',
    padding: `4px ${COVER_TYPE.pad}px`,
    borderRadius: 26,
    whiteSpace: 'nowrap',
  });
  return (
    <AbsoluteFill>
      {data && <RegionMap data={data} zoom={1.05} />}
      {photo && (
        <>
          <Img
            src={staticFile(photo.file)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${zoom})`,
              transformOrigin: { left: '6% 55%', right: '94% 55%', top: '50% 94%' }[cover.at],
            }}
          />
          <Credit>{photo.credit}</Credit>
        </>
      )}
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: w,
          height: h,
          display: 'flex',
          flexDirection: 'column',
          alignItems: top ? 'center' : 'flex-start',
          justifyContent: 'center',
          gap: COVER_TYPE.gap,
          fontFamily: FONT,
          fontWeight: 900,
          letterSpacing: '-0.04em',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: top ? 'row' : 'column',
            alignItems: 'flex-start',
            gap: COVER_TYPE.gap,
          }}
        >
          {cover.big.map((b, i) => (
            <div key={b} style={{ ...row(i), fontSize: type.big, color: i ? '#fff' : GOLD }}>
              {b}
            </div>
          ))}
        </div>
        {cover.small && (
          <div style={{ ...row(cover.big.length), fontSize: type.small, color: '#fff' }}>
            {cover.small}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
}

/** The world from above, with the way between the stops drawing itself. */
function WorldMap({ stops, file, credit }: { stops: MapStop[]; file: string; credit: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { width, height } = LONG_VIDEO;
  const v = useMemo(() => mapView(stops, width, height), [stops, width, height]);
  const go = interpolate(t, [0.3, 2.6], [0, v.points.length - 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const legs = v.points.slice(1).map((b, i) => {
    const a = v.points[i]!;
    const bend = Math.hypot(b.x - a.x, b.y - a.y) * 0.18;
    return `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - bend} ${b.x} ${b.y}`;
  });
  return (
    <AbsoluteFill style={{ background: '#0a1420', overflow: 'hidden' }}>
      <AbsoluteFill style={{ scale: `${1 + 0.008 * Math.min(t, 8)}` }}>
        {v.lefts.map((left) => (
          <Img
            key={left}
            src={staticFile(file)}
            style={{
              position: 'absolute',
              left,
              top: v.top,
              width: 360 * v.scale,
              height: 180 * v.scale,
              maxWidth: 'none',
              filter: 'brightness(0.85)',
            }}
          />
        ))}
        <svg width={width} height={height} style={{ position: 'absolute' }}>
          {legs.map((d, i) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke="#ff4d3d"
              strokeWidth={12}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1 2"
              // Past its own length while not begun, so the round end does not show as a dot.
              strokeDashoffset={go > i ? 1 - Math.min(1, go - i) : 1.5}
            />
          ))}
          {v.points.map((p, i) => (
            <circle
              key={p.name}
              cx={p.x}
              cy={p.y}
              r={go >= i ? 20 : 0}
              fill="#ff4d3d"
              stroke="#fff"
              strokeWidth={6}
            />
          ))}
        </svg>
        {v.points.map(
          (p, i) =>
            go >= i && (
              <div
                key={p.name}
                style={{
                  position: 'absolute',
                  left: p.x,
                  top: p.y + 34,
                  translate: '-50% 0',
                  whiteSpace: 'nowrap',
                  fontFamily: FONT,
                  fontWeight: 900,
                  fontSize: 52,
                  color: '#fff',
                  background: 'rgba(0,0,0,0.78)',
                  padding: '6px 22px',
                  borderRadius: 14,
                }}
              >
                {p.name}
              </div>
            ),
        )}
      </AbsoluteFill>
      <Credit>{credit}</Credit>
    </AbsoluteFill>
  );
}

/** Over the line's own picture, darkened enough for every colour here to read. */
function Chart({ chart: c }: { chart: Exclude<LongChart, { kind: 'map' | 'region' }> }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = interpolate(frame / fps, [0, 0.6], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill
      style={{
        background: `rgba(${SHADE.join(',')},${shadeOf(c.kind)})`,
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
      {c.kind === 'holes' && <Briquettes items={c.items} />}
      {c.kind === 'draft' && <Drafts items={c.items} />}
      {c.kind === 'keypad' && <Keypads items={c.items} />}
      {c.kind === 'ridge' && <Ridge {...c} />}
      {c.kind === 'table' && <Table title={c.title} rows={c.rows} />}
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

/** Briquettes from above, side by side: the holes open from the middle out while the count climbs (#1093). */
function Briquettes({ items }: { items: HolesChart['items'] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = items.length > 2 ? 440 : 540;
  // Every hole is open by 1.5 s, well before the shortest line ends.
  const open = interpolate(frame / fps, [0.2, 1.5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 90 }}>
      {items.map((item) => {
        const holes = holesOf(item.rings);
        const shown = Math.round(open * holes.length);
        return (
          <div key={item.label} style={{ width: size, textAlign: 'center' }}>
            <svg width={size} height={size} viewBox="-1.04 -1.04 2.08 2.08">
              <circle r={1} fill="#2b2c30" stroke="#6d6f76" strokeWidth={0.03} />
              {holes.slice(0, shown).map((h, i) => (
                <circle key={i} cx={h.x} cy={h.y} r={HOLE} fill={GOLD} />
              ))}
            </svg>
            <div style={{ fontWeight: 900, fontSize: 92, lineHeight: 1.1, color: GOLD }}>
              {shown}개
            </div>
            <div style={{ fontSize: 46 }}>{item.label}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Number keys side by side, coming up in counting order: one pad fills downwards, the other upwards (#1098). */
function Keypads({ items }: { items: KeypadChart['items'] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rows = Math.max(...items.map((i) => i.rows.length));
  const cols = items.reduce((n, i) => n + widthOf(i.rows), 0);
  const gap = 110;
  // As big as fits: the screen is 1920 wide with 160 at each side, and 660 above the label.
  const key = Math.min(160, 660 / rows, (1600 - gap * (items.length - 1)) / cols);
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap }}>
      {items.map((item) => {
        const width = widthOf(item.rows);
        return (
          <div key={item.label} style={{ textAlign: 'center' }}>
            <svg
              width={key * width}
              height={key * item.rows.length}
              viewBox={`0 0 ${width} ${item.rows.length}`}
              style={{ overflow: 'visible' }}
            >
              {keysOf(item.rows).map((k) => {
                // All up by 1.5 s, like the briquette holes.
                const at = 0.15 + k.order * 0.1;
                const up = interpolate(frame / fps, [at, at + 0.2], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                });
                const lit = item.lit?.includes(k.key);
                return (
                  <g key={`${k.row}-${k.col}`} opacity={up}>
                    <rect
                      x={k.col + 0.06}
                      y={k.row + 0.06}
                      width={0.88}
                      height={0.88}
                      rx={0.16}
                      fill={lit ? GOLD : '#2b2c30'}
                      stroke={lit ? GOLD : '#6d6f76'}
                      strokeWidth={0.02}
                    />
                    <text
                      x={k.col + 0.5}
                      y={k.row + 0.5}
                      dy="0.35em"
                      textAnchor="middle"
                      fontSize={0.5}
                      fontWeight={900}
                      letterSpacing={0}
                      fill={lit ? '#1c1d20' : '#fff'}
                    >
                      {k.key}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div style={{ marginTop: 18, fontSize: 50 }}>{item.label}</div>
          </div>
        );
      })}
    </div>
  );
}

/** A rule's table filling up row by row, and the row that is not in it left dashed and empty (#1148). */
function Table({ title, rows }: { title: string; rows: TableChart['rows'] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { height, size, at } = tableLayout(rows.length);
  return (
    <div style={{ width: 1100, alignSelf: 'center' }}>
      <div style={{ fontWeight: 900, fontSize: 56, marginBottom: 26 }}>{title}</div>
      {rows.map((r, n) => {
        const up = interpolate(frame / fps, [at[n]!, at[n]! + 0.25], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const missing = r.value === undefined;
        return (
          <div
            key={r.name}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
              height: height - 14,
              marginBottom: 14,
              padding: '0 44px',
              borderRadius: 18,
              border: missing ? `5px dashed ${GOLD}` : '2px solid #6d6f76',
              background: missing ? 'transparent' : '#2b2c30',
              fontSize: size,
              opacity: up,
              translate: `0 ${(1 - up) * 24}px`,
            }}
          >
            <div style={{ color: missing ? GOLD : '#fff' }}>{r.name}</div>
            <div style={{ fontWeight: 900 }}>{r.value}</div>
          </div>
        );
      })}
    </div>
  );
}

const RIDGE_BOX = { w: 1600, h: 500 } as const;

/** The ground cut open from one end of a road to the other, then the straight way through it (#1168). */
function Ridge({ title, km, heights, ends }: RidgeChart) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { w, h } = RIDGE_BOX;
  const { land, road, peak } = useMemo(() => ridgeLayout(heights, w, h), [heights, w, h]);
  const grow = (from: number, to: number) =>
    interpolate(frame / fps, [from, to], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  const shown = grow(0, 1.2);
  const way = grow(1.5, 2.3);
  const [a, b] = road;
  const top = land.map((p) => `${p.x} ${p.y}`).join('L');
  return (
    <div style={{ width: w, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div style={{ fontWeight: 900, fontSize: 60 }}>{title}</div>
        <div style={{ fontWeight: 900, fontSize: 60, color: GOLD }}>약 {km}km</div>
      </div>
      <svg width={w} height={h} style={{ display: 'block', overflow: 'visible' }}>
        <clipPath id="ridge-shown">
          <rect x={0} y={0} width={w * shown} height={h} />
        </clipPath>
        <g clipPath="url(#ridge-shown)">
          <path d={`M0 ${h}L${top}L${w} ${h}Z`} fill="#4d5a4a" />
          <path d={`M${top}`} fill="none" stroke="#e8e4d8" strokeWidth={6} strokeLinejoin="round" />
        </g>
        {way > 0 && (
          <line
            x1={a.x}
            y1={a.y}
            x2={a.x + (b.x - a.x) * way}
            y2={a.y + (b.y - a.y) * way}
            stroke={GOLD}
            strokeWidth={10}
            strokeDasharray="26 18"
          />
        )}
        <text
          x={peak.x}
          y={peak.y - 22}
          textAnchor="middle"
          fontSize={48}
          fontWeight={900}
          fill="#fff"
          opacity={grow(0.9, 1.3)}
        >
          {`약 ${(Math.round(peak.metres / 10) * 10).toLocaleString('en-US')}m`}
        </text>
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 48 }}>{ends[0]}</div>
        <div style={{ fontSize: 32, color: DIM }}>
          점선은 실제 설계가 아니에요 · 세로는 크게 늘렸어요
        </div>
        <div style={{ fontSize: 48 }}>{ends[1]}</div>
      </div>
    </div>
  );
}

const EMBER = '#d9542b';

/** Briquettes cut in half: embers where the air reaches, sparks climbing the holes (#1093). */
function Drafts({ items }: { items: DraftChart['items'] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tall = items.some((i) => i.stack) ? 2 : 1;
  const margin = 14;
  const box = { w: PIECE.width + margin * 2, h: PIECE.height * tall + margin * 2 };
  const height = tall > 1 ? 640 : 520;
  const floor = box.h - margin;
  const slot = PIECE.width * HOLE;
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 150 }}>
      {items.map((item) => (
        <div key={item.label} style={{ textAlign: 'center' }}>
          <svg width={(height * box.w) / box.h} height={height} viewBox={`0 0 ${box.w} ${box.h}`}>
            {Array.from({ length: item.stack ? 2 : 1 }, (_, piece) => (
              <rect
                key={piece}
                x={margin}
                y={floor - PIECE.height * (piece + 1)}
                width={PIECE.width}
                height={PIECE.height}
                rx={4}
                fill={piece ? '#1c1d20' : '#2b2c30'}
                stroke={piece ? '#6d6f76' : EMBER}
                strokeWidth={piece ? 1.5 : 4}
              />
            ))}
            {channelsOf(item).map((c) => (
              <rect
                key={`${c.piece}-${c.x}`}
                x={margin + c.x - slot / 2}
                y={floor - PIECE.height * (c.piece + 1)}
                width={slot}
                height={PIECE.height}
                fill={c.piece && item.stack === 'off' ? '#4a4c52' : EMBER}
              />
            ))}
            {sparksOf(item, frame / fps).map((s, i) => (
              <circle key={i} cx={margin + s.x} cy={floor - s.up} r={3.6} fill={GOLD} />
            ))}
          </svg>
          <div style={{ fontSize: 46 }}>{item.label}</div>
        </div>
      ))}
    </div>
  );
}

function Credit({ children }: { children: string }) {
  return (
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
      {children}
    </div>
  );
}

/** The long-form explainer: one picture per line, chapter cards, subtitles and credits. */
export function Long({ script, track, photos, regions, still }: LongProps) {
  const { fps } = useVideoConfig();
  const lines = linesOf(script);
  const byKey = new Map(track.clips.map((c) => [c.key, c]));
  const cuts = cutsOf(shotsOf(script), track.clips, track.duration);
  const world = photos[WORLD.key];
  const steps = stepsByLine(script);
  const places = worldByLine(script);
  const colors = script.ladder?.colors;
  const opened = regions?.hook ?? photos.cover;
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      {/* #817: the world we travel through, under the photo cards. */}
      {colors &&
        lines.map((l, i) => {
          const clip = byKey.get(l.key);
          if (!clip) return null;
          const next = byKey.get(lines[i + 1]?.key ?? '');
          const from = Math.round(clip.start * fps);
          const end = Math.round((next ? next.start : track.duration) * fps);
          const at = places.get(l.key);
          const lv = (n: number | undefined) =>
            shadeAt(script.ladder!, script.ladder!.steps[Math.max(n ?? 0, 0)]!.level);
          return (
            <Sequence key={`j-${l.key}`} from={from} durationInFrames={Math.max(1, end - from)}>
              <Journey
                colors={colors}
                up={!!script.ladder?.up}
                from={lv(at?.from)}
                to={lv(at?.step)}
              />
            </Sequence>
          );
        })}
      {cuts.map((cut) => {
        const photo = photos[cut.key];
        const from = Math.round(cut.start * fps);
        return (
          photo && (
            <Sequence
              key={cut.start}
              from={from}
              durationInFrames={Math.max(1, Math.round((cut.end + CUT) * fps) - from)}
            >
              <Picture
                file={photo.file}
                ratio={photo.ratio}
                length={cut.end - cut.start}
                view={cut.view}
                focus={cut.at}
                mark={cut.mark}
                card={photosAsCards(script.ladder)}
              />
            </Sequence>
          )
        );
      })}
      {/* Each picture's own credit, under the cards and charts that cover the picture. */}
      {cuts.map((cut) => {
        const credit = photos[cut.key]?.credit;
        const from = Math.round(cut.start * fps);
        return (
          credit && (
            <Sequence
              key={cut.start}
              from={from}
              durationInFrames={Math.max(1, Math.round(cut.end * fps) - from)}
              layout="none"
            >
              <Credit>{cut.where ? `${cut.where} · ${credit}` : credit}</Credit>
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
        const at = steps.get(l.key);
        const climb = at && at.step !== at.from && script.ladder ? at : undefined;
        const gauge = climb ? Math.min(dur, Math.round(GAUGE_SECONDS * fps)) : 0;
        return (
          <Sequence key={l.key} from={from} durationInFrames={dur}>
            {/* #794: on a long line the chart gives way to the line's photo so nothing sits still. */}
            <Sequence
              durationInFrames={Math.max(
                1,
                Math.round(chartSeconds(dur / fps, !!said && picturesOf(said).length > 0) * fps),
              )}
              layout="none"
            >
              {said?.chart?.kind === 'map' && world && (
                <WorldMap stops={said.chart.stops} file={world.file} credit={world.credit} />
              )}
              {said?.chart?.kind === 'region' && regions?.[l.key] && (
                <RegionMap data={regions[l.key]!} />
              )}
              {said?.chart && said.chart.kind !== 'map' && said.chart.kind !== 'region' && (
                <Chart chart={said.chart} />
              )}
            </Sequence>
            {/* #817: a new step takes the screen with the gauge, then the ladder stays on the right. */}
            {climb && script.ladder && (
              <Sequence durationInFrames={gauge} layout="none">
                <Gauge ladder={script.ladder} step={climb.step} from={climb.from} />
              </Sequence>
            )}
            {at && script.ladder && !still && dur > gauge && (
              <Sequence from={gauge} layout="none">
                <LadderHud ladder={script.ladder} step={at.step} fade={gauge > 0} />
              </Sequence>
            )}
            {said?.punch && !still && (
              <PunchLine line={said} words={clip.words} length={dur / fps} gauge={gauge / fps} />
            )}
            {chapter && <ChapterCard index={+chapter[1]!} title={l.text} />}
            {l.key === 'hook' && script.cover && opened && (
              <Opening
                cover={script.cover}
                data={regions?.hook}
                photo={photos.cover}
                still={still}
              />
            )}
            {l.key === 'hook' && !(script.cover && opened) && (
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
              {!chapter && !still && <Subtitle words={clip.words} text={l.text} />}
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
