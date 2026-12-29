import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { colorAt, countUp, downScreen, shadeAt, stepName, type Ladder } from '../long/ladder.ts';
import { FONT } from './fonts.ts';

const GOLD = '#ffcf4a';
const BG = 'radial-gradient(ellipse at 60% 40%, #1c2a44 0%, #0b1020 60%, #05070d 100%)';
/** How long the gauge holds the screen when a new step is reached (#817). */
export const GAUGE_SECONDS = 2;

const TRACK = { x: 330, top: 130, height: 820, width: 46 };

/** A new step: the marker climbs from the last step to this one, the number counting along with it. */
export function Gauge({ ladder, step, from }: { ladder: Ladder; step: number; from: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const a = ladder.steps[Math.max(from, 0)]!.level;
  const b = ladder.steps[step]!.level;
  const climb = interpolate(t, [0.15, 1.3], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const start = from < 0 ? 0 : a;
  const level = start + (b - start) * climb;
  const shade = shadeAt(ladder, level);
  const yOf = (lv: number) => TRACK.top + TRACK.height * downScreen(ladder, lv);
  const pop = spring({
    frame: frame - Math.round(0.45 * fps),
    fps,
    config: { damping: 12, stiffness: 200 },
  });
  const s = ladder.steps[step]!;
  // The number is there from the first moment: waiting for the marker left the screen empty (#856).
  const shown = interpolate(t, [0, 0.2], [0, 1], { extrapolateRight: 'clamp' });
  const value = from < 0 ? s.value : countUp(ladder.steps[from]!.value, s.value, climb);
  return (
    // On a journey (#817) the gauge is the same world at this level, so the photo card steps aside.
    <AbsoluteFill
      style={{
        background: ladder.colors
          ? `linear-gradient(${ladder.up ? 0 : 180}deg, ${colorAt(ladder.colors, Math.max(0, shade - 0.1))}, ${colorAt(ladder.colors, Math.min(1, shade + 0.25))})`
          : BG,
        fontFamily: FONT,
      }}
    >
      {/* A dark panel under the scale, so its small labels read on a bright world too. */}
      <div
        style={{
          position: 'absolute',
          left: 50,
          top: TRACK.top - 50,
          width: TRACK.x + TRACK.width + 60,
          height: TRACK.height + 100,
          borderRadius: 28,
          background: 'rgba(5,8,16,0.6)',
        }}
      />
      {/* The track, filled to where we are: down the screen, or up it when the journey climbs. */}
      <div
        style={{
          position: 'absolute',
          left: TRACK.x,
          top: TRACK.top,
          width: TRACK.width,
          height: TRACK.height,
          borderRadius: TRACK.width,
          background: 'rgba(255,255,255,0.08)',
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
      {ladder.steps.map((x, i) => {
        const reached = i <= step;
        const now = i === step;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: TRACK.x - 250,
              top: yOf(x.level) - 22,
              width: 230,
              textAlign: 'right',
              fontSize: now ? 40 : 30,
              fontWeight: now ? 900 : 600,
              color: now ? GOLD : reached ? '#d7dde8' : '#6b7388',
            }}
          >
            {reached ? x.value : '?'}
          </div>
        );
      })}
      {/* The marker. */}
      <div
        style={{
          position: 'absolute',
          left: TRACK.x - 14,
          top: yOf(level) - 6,
          width: TRACK.width + 28,
          height: 12,
          borderRadius: 6,
          background: '#fff',
          boxShadow: `0 0 24px ${GOLD}`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 560,
          right: 80,
          top: 330,
          textAlign: 'center',
          opacity: shown,
          transform: `scale(${0.88 + 0.12 * pop})`,
        }}
      >
        <div style={{ fontSize: 44, fontWeight: 700, color: '#b9c3d6' }}>{ladder.title}</div>
        <div
          style={{
            fontSize: 220,
            fontWeight: 900,
            color: GOLD,
            letterSpacing: '-0.04em',
            lineHeight: 1.05,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          {value}
        </div>
        <div
          style={{ fontSize: 64, fontWeight: 800, color: '#fff', opacity: Math.min(1, pop * 1.4) }}
        >
          {s.label}
        </div>
      </div>
    </AbsoluteFill>
  );
}

/** Always on the right: steps passed, where we are, and the ones still hidden. */
export function LadderHud({ ladder, step, fade }: { ladder: Ladder; step: number; fade: boolean }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Only fades in after the gauge; from line to line it stays put.
  const k = fade ? interpolate(frame / fps, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }) : 1;
  return (
    <div
      style={{
        position: 'absolute',
        top: 60,
        right: 50,
        padding: '18px 26px',
        borderRadius: 22,
        // Over a full-screen photo it needs a firmer backing to stay readable.
        background: `rgba(5,8,16,${ladder.photos === 'full' ? 0.9 : 0.72})`,
        fontFamily: FONT,
        opacity: k,
        minWidth: 250,
      }}
    >
      <div style={{ fontSize: 24, fontWeight: 700, color: '#b9c3d6', marginBottom: 8 }}>
        {ladder.title}
      </div>
      <div style={{ display: 'flex', flexDirection: ladder.up ? 'column-reverse' : 'column' }}>
        {ladder.steps.map((x, i) => {
          const now = i === step;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                gap: 14,
                alignItems: 'center',
                fontSize: now ? 30 : 24,
                fontWeight: now ? 900 : 600,
                lineHeight: 1.5,
                color: now ? GOLD : i < step ? '#9aa3b5' : '#5d6578',
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  background: now ? GOLD : i < step ? '#9aa3b5' : 'transparent',
                  border: '2px solid currentColor',
                }}
              />
              {i <= step ? stepName(x) : '???'}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The world we travel through (#817): its colour follows how far down (or up) we are,
 * with specks drifting by so it never stands still. Photos sit on it as framed cards.
 */
export function Journey({
  colors,
  up = false,
  from,
  to,
}: {
  colors: [string, string];
  up?: boolean;
  from: number;
  to: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const level = interpolate(t, [0, 1.3], [from, to], {
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const top = colorAt(colors, Math.max(0, level - 0.08));
  const bottom = colorAt(colors, Math.min(1, level + 0.08));
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${up ? 0 : 180}deg, ${top}, ${bottom})` }}>
      {Array.from({ length: 40 }, (_, i) => {
        // Fixed per speck, so frames agree: x, speed, size from the index.
        const x = (i * 197) % 1920;
        const speed = 20 + ((i * 37) % 50);
        // Specks go by the other way: up as we sink, down as we climb.
        const gone = (((i * 263) % 1080) + t * speed) % 1180;
        const y = up ? gone - 100 : 1080 - gone;
        const r = 2 + (i % 4);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: r,
              height: r,
              borderRadius: r,
              background: 'rgba(255,255,255,0.35)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
}
