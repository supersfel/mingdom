import {
  AbsoluteFill,
  Audio,
  interpolate,
  interpolateColors,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { fmtCount, fmtHeight, heightAt, planSim, type SimScript, type SimStop } from '../sim.ts';
import { FONT } from './fonts.ts';

export type SimProps = {
  script: SimScript;
  /** False in previews without the audio files. */
  sound?: boolean;
};

const W = 1080;
const H = 1920;
const CX = W / 2;
/** Pixels per tenfold of height. */
const S = 520;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const YELLOW = '#ffd23f';
const RED = '#d8432f';
const ORANGE = '#f2913a';

const STARS = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 7919) % W,
  y: (i * 104729) % H,
  r: 1 + ((i * 31) % 3),
}));

function pill(size: number, color = '#fff', bg = 'rgba(8,12,24,0.78)'): React.CSSProperties {
  return {
    fontFamily: FONT,
    fontWeight: 900,
    fontSize: size,
    color,
    background: bg,
    padding: `${size * 0.14}px ${size * 0.42}px`,
    borderRadius: size * 0.34,
    letterSpacing: '-0.02em',
    whiteSpace: 'nowrap',
  };
}

/** Sky by altitude (log10 of metres): day sky → deep blue → space. */
const skyTop = (lg: number) =>
  interpolateColors(
    lg,
    [-1, 2, 3.6, 4.6, 5.3, 6],
    ['#8fc8ff', '#6fb2f5', '#3d7fd6', '#173a7a', '#060b1e', '#02030a'],
  );
const skyBottom = (lg: number) =>
  interpolateColors(
    lg,
    [-1, 2, 3.6, 4.6, 5.3, 6],
    ['#d9efff', '#b4dcff', '#7fb6ef', '#2d5ca8', '#0b1636', '#03050f'],
  );

function Landmark({
  stop,
  y,
  passed,
  pop,
  flip,
}: {
  stop: SimStop;
  y: number;
  passed: boolean;
  pop: number;
  flip: boolean;
}) {
  if (y < -200 || y > H + 220) return null;
  const color = passed ? YELLOW : 'rgba(255,255,255,0.85)';
  // Under the pinned question the landmark fades out, so the two never overlap.
  const fade = interpolate(y, [330, 470], [0, 1], clamp);
  return (
    <div style={{ opacity: fade }}>
      <div
        style={{
          position: 'absolute',
          [flip ? 'right' : 'left']: 60,
          top: y - 170,
          width: 190,
          height: 170,
        }}
      >
        <Icon kind={iconOf(stop)} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 70,
          right: 70,
          top: y,
          borderTop: `4px dashed ${color}`,
          opacity: 0.85,
        }}
      />
      <div
        style={{
          position: 'absolute',
          // Same side as its drawing, just under the line.
          [flip ? 'right' : 'left']: 60,
          top: y + 14,
          scale: String(1 + pop * 0.18),
          transformOrigin: flip ? 'right top' : 'left top',
          ...pill(40, passed ? '#1a1300' : '#fff', passed ? YELLOW : 'rgba(8,12,24,0.7)'),
        }}
      >
        {stop.label} · {fmtHeight(stop.at)}
      </div>
    </div>
  );
}

type IconKind =
  | 'person'
  | 'building'
  | 'tower'
  | 'mountain'
  | 'plane'
  | 'space'
  | 'station'
  | 'satellite'
  | 'moon';

export function iconOf(stop: SimStop): IconKind {
  if (stop.icon) return stop.icon as IconKind;
  const l = stop.label;
  if (/사람|키/.test(l)) return 'person';
  if (/타워|탑/.test(l)) return 'tower';
  if (/빌딩|건물/.test(l)) return 'building';
  if (/산|에베레스트/.test(l)) return 'mountain';
  if (/비행기|여객기/.test(l)) return 'plane';
  if (/정거장/.test(l)) return 'station';
  if (/위성/.test(l)) return 'satellite';
  if (/달/.test(l)) return 'moon';
  return 'space';
}

/** Plain, generic shapes (no real building's look): sit on the landmark line, bottom-aligned. */
function Icon({ kind }: { kind: IconKind }) {
  const box = { width: 190, height: 170, viewBox: '0 0 190 170' };
  switch (kind) {
    case 'person':
      return (
        <svg {...box}>
          <circle cx={95} cy={38} r={22} fill="#ffe0bd" stroke="#5a3a22" strokeWidth={4} />
          <path
            d="M60 170 L66 92 Q95 70 124 92 L130 170 Z"
            fill="#3e7bd6"
            stroke="#1d3d70"
            strokeWidth={4}
          />
        </svg>
      );
    case 'building':
      return (
        <svg {...box}>
          <path
            d="M55 170 L70 20 L120 20 L135 170 Z"
            fill="#f2c14e"
            stroke="#7a5a14"
            strokeWidth={4}
          />
          {Array.from({ length: 7 }, (_, i) => (
            <rect
              key={i}
              x={78}
              y={34 + i * 19}
              width={34}
              height={8}
              rx={2}
              fill="#fff6d8"
              opacity={0.9}
            />
          ))}
        </svg>
      );
    case 'tower':
      return (
        <svg {...box}>
          <path
            d="M70 170 Q82 70 95 2 Q108 70 120 170 Z"
            fill="#cfd8e3"
            stroke="#4a5868"
            strokeWidth={4}
          />
          <path
            d="M83 120 L107 120 M86 80 L104 80 M89 45 L101 45"
            stroke="#4a5868"
            strokeWidth={4}
          />
        </svg>
      );
    case 'mountain':
      return (
        <svg {...box}>
          <path
            d="M0 170 L80 20 L120 80 L140 55 L190 170 Z"
            fill="#6d7f8f"
            stroke="#2f3a44"
            strokeWidth={4}
          />
          <path d="M58 60 L80 20 L100 52 L88 48 L78 62 Z" fill="#fff" />
        </svg>
      );
    case 'plane':
      return (
        <svg {...box}>
          <path
            d="M10 112 L150 98 Q182 96 182 108 Q182 120 150 120 L10 124 Z"
            fill="#fff"
            stroke="#3a4a5c"
            strokeWidth={4}
          />
          <path
            d="M80 110 L120 60 L134 60 L112 112 Z M86 118 L118 150 L130 150 L110 118 Z M20 112 L14 82 L28 82 L42 110 Z"
            fill="#e5ecf4"
            stroke="#3a4a5c"
            strokeWidth={4}
          />
        </svg>
      );
    case 'station':
      return (
        <svg {...box}>
          <rect
            x={80}
            y={70}
            width={30}
            height={60}
            rx={6}
            fill="#dfe6ee"
            stroke="#3a4a5c"
            strokeWidth={4}
          />
          <rect
            x={10}
            y={84}
            width={64}
            height={32}
            fill="#2f5fb3"
            stroke="#1b2f55"
            strokeWidth={4}
          />
          <rect
            x={116}
            y={84}
            width={64}
            height={32}
            fill="#2f5fb3"
            stroke="#1b2f55"
            strokeWidth={4}
          />
          <path d="M74 100 L116 100" stroke="#3a4a5c" strokeWidth={6} />
        </svg>
      );
    case 'satellite':
      return (
        <svg {...box}>
          <rect
            x={78}
            y={74}
            width={34}
            height={40}
            rx={4}
            fill="#f2c14e"
            stroke="#6b5212"
            strokeWidth={4}
          />
          <rect
            x={20}
            y={82}
            width={52}
            height={24}
            fill="#2f5fb3"
            stroke="#1b2f55"
            strokeWidth={4}
          />
          <rect
            x={118}
            y={82}
            width={52}
            height={24}
            fill="#2f5fb3"
            stroke="#1b2f55"
            strokeWidth={4}
          />
          <path
            d="M95 74 L95 50 M84 46 Q95 34 106 46"
            stroke="#cfd8e3"
            strokeWidth={4}
            fill="none"
          />
        </svg>
      );
    case 'moon':
      return (
        <svg {...box}>
          <circle cx={95} cy={90} r={70} fill="#e9e6dc" stroke="#9c988a" strokeWidth={4} />
          <circle cx={70} cy={70} r={14} fill="#cfcabb" />
          <circle cx={118} cy={110} r={20} fill="#cfcabb" />
          <circle cx={110} cy={58} r={8} fill="#cfcabb" />
        </svg>
      );
    default:
      return (
        <svg {...box}>
          <path
            d="M95 10 Q125 50 120 120 L70 120 Q65 50 95 10 Z"
            fill="#f4f6fa"
            stroke="#3a4a5c"
            strokeWidth={4}
          />
          <path d="M70 120 L55 150 L75 140 Z M120 120 L135 150 L115 140 Z" fill="#d8432f" />
          <path d="M82 124 Q95 170 108 124 Z" fill="#ffb03b" />
          <circle cx={95} cy={64} r={12} fill="#7fb6ef" stroke="#3a4a5c" strokeWidth={4} />
        </svg>
      );
  }
}

const CLOUDS = [
  { h: 900, x: 120, w: 260 },
  { h: 1600, x: 700, w: 320 },
  { h: 2600, x: 240, w: 380 },
  { h: 4200, x: 640, w: 300 },
  { h: 6500, x: 60, w: 340 },
];

function Clouds({ yOf }: { yOf: (h: number) => number }) {
  return (
    <>
      {CLOUDS.map((c, i) => {
        const y = yOf(c.h);
        if (y < -200 || y > H + 200) return null;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: c.x,
              top: y - c.w * 0.18,
              width: c.w,
              height: c.w * 0.36,
              borderRadius: c.w,
              background:
                'radial-gradient(ellipse at 50% 60%, rgba(255,255,255,0.95), rgba(255,255,255,0.55) 55%, rgba(255,255,255,0) 72%)',
            }}
          />
        );
      })}
    </>
  );
}

/** The stack: bag lines low down, a solid warm column higher up, a crimped bag on top. */
function Stack({
  yTop,
  yGround,
  lgTop,
  size,
  s,
}: {
  yTop: number;
  yGround: number;
  lgTop: number;
  size: number;
  s: number;
}) {
  const width = 230;
  const top = Math.max(-40, yTop);
  const bottom = Math.min(H + 40, yGround);
  const lines: number[] = [];
  // A line per item while items are still ≥ 7 px apart on screen.
  for (let k = 1; k < 600; k++) {
    const h = k * size;
    if (h > 10 ** lgTop) break;
    const spacing = (S * size) / (h * Math.LN10);
    if (spacing < 7) break;
    const y = yTop + (lgTop - Math.log10(h)) * S;
    if (y > bottom) continue;
    lines.push(y);
  }
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: CX - width / 2,
          width,
          top,
          height: Math.max(0, bottom - top),
          background: `linear-gradient(90deg, #9e2a1e, ${RED} 22%, ${ORANGE} 50%, ${RED} 78%, #8a2419)`,
          boxShadow: '0 0 60px rgba(255,170,80,0.35)',
          borderRadius: 10,
        }}
      />
      {lines.map((y, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: CX - width / 2,
            width,
            top: y - 2,
            height: 4,
            background: 'rgba(60,10,5,0.55)',
          }}
        />
      ))}
      {/* the crimped top bag */}
      <svg
        style={{
          position: 'absolute',
          left: CX - width / 2 - 10,
          top: yTop - 46,
          scale: String(s),
        }}
        width={width + 20}
        height={56}
        viewBox={`0 0 ${width + 20} 56`}
      >
        <path
          d={`M0 18 ${Array.from({ length: 13 }, (_, i) => `L${(i + 0.5) * ((width + 20) / 13)} ${i % 2 ? 18 : 6}`).join(' ')} L${width + 20} 18 L${width + 20} 50 Q${(width + 20) / 2} 58 0 50 Z`}
          fill={ORANGE}
          stroke="#7a1f14"
          strokeWidth={4}
        />
        <rect x={(width + 20) / 2 - 46} y={24} width={92} height={18} rx={9} fill="#fff3d6" />
      </svg>
    </>
  );
}

function Earth({ lg }: { lg: number }) {
  const show = interpolate(lg, [4.3, 4.9], [0, 1], clamp);
  if (!show) return null;
  const r = interpolate(lg, [4.3, 6, 8.2], [5200, 1500, 230], clamp);
  const cy = H + r * interpolate(lg, [4.3, 8.2], [0.86, -0.2], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        left: CX - r,
        top: cy - r,
        width: r * 2,
        height: r * 2,
        borderRadius: '50%',
        opacity: show,
        background:
          'radial-gradient(circle at 40% 30%, #6fc3ff, #2c7fd0 45%, #164c8f 70%, #0b2a55)',
        boxShadow: `0 0 ${r * 0.08}px ${r * 0.03}px rgba(120,200,255,0.55)`,
      }}
    />
  );
}

export function Sim({ script, sound = true }: SimProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p = planSim(script);
  const size = script.item.size;
  const lgSize = Math.log10(size);

  // Which leg is on screen, and how tall the stack is.
  const inTwist = t >= p.finaleEnd;
  const climbTop = script.climb.count * size;
  let top: number;
  if (t < p.finaleEnd) top = heightAt(p.climb, t);
  else if (t < p.twistStart) {
    // Rush back down to the ground, fast.
    const x = interpolate(t, [p.finaleEnd, p.twistStart - 0.4], [0, 1], clamp);
    top = 10 ** (Math.log10(climbTop) + (lgSize - Math.log10(climbTop)) * (1 - (1 - x) ** 3));
  } else top = heightAt(p.twist, t);
  const leg = inTwist ? script.twist : script.climb;
  const lgTop = Math.log10(top);
  const count = Math.max(1, Math.round(top / size));

  // Camera: low while the stack is small, then the top rides at a fixed height.
  const anchor = interpolate(lgTop - lgSize, [0, 1.6], [1380, 820], clamp);
  const yOf = (h: number) => anchor + (lgTop - Math.log10(h)) * S;
  const yGround = yOf(size) + 0.25 * S;

  const stops = [...leg.stops, leg.target];
  const keys = inTwist ? p.twist : p.climb;
  const arrive = (st: SimStop) => keys.find((k) => Math.abs(k.h - st.at) < 1e-6)?.t;
  const passedAt = (st: SimStop) => (st.at <= top + 1e-9 ? (arrive(st) ?? t) : null);

  // Latest landmark reached, for the toast.
  const reached = stops
    .map((st) => ({ st, at: arrive(st) }))
    .filter((x): x is { st: SimStop; at: number } => x.at !== undefined && x.at <= t)
    .pop();
  const toast = reached ? interpolate(t - reached.at, [0, 0.15, 1.1, 1.4], [0, 1, 1, 0], clamp) : 0;

  const intro = interpolate(t, [0, 0.6], [0, 1], clamp);
  const drop = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 120 },
    durationInFrames: 20,
  });
  const finale = interpolate(t, [p.climbEnd + 0.2, p.climbEnd + 0.8], [0, 1], clamp);
  const finaleOut = interpolate(t, [p.finaleEnd - 0.3, p.finaleEnd], [1, 0], clamp);
  const twistQ = interpolate(t, [p.finaleEnd, p.finaleEnd + 0.5], [0, 1], clamp);
  const twistDone = interpolate(t, [p.twistEnd + 0.2, p.twistEnd + 0.8], [0, 1], clamp);
  const ask = interpolate(t, [p.askStart, p.askStart + 0.6], [0, 1], clamp);
  const progress = Math.min(1, climbTop / script.climb.target.at);

  const ticks = [...p.climb, ...p.twist]
    .filter((k, i, all) => i > 0 && all[i - 1]!.h === k.h)
    .map((k) => k.t);

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${skyTop(lgTop)}, ${skyBottom(lgTop)})`,
        overflow: 'hidden',
      }}
    >
      {STARS.map((s, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: s.x,
            top: s.y,
            width: s.r * 2,
            height: s.r * 2,
            borderRadius: '50%',
            background: '#fff',
            opacity:
              interpolate(lgTop, [4.8, 5.6], [0, 0.9], clamp) * (0.5 + 0.5 * Math.sin(t * 2 + i)),
          }}
        />
      ))}
      <Earth lg={lgTop} />
      <Clouds yOf={yOf} />
      {/* ground */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: yGround,
          height: H,
          background: 'linear-gradient(#5fae4f, #3f8a3a 12%, #6b4a2b 30%)',
        }}
      />
      {stops.map((st, i) => {
        const at = passedAt(st);
        const pop = at === null ? 0 : interpolate(t - at, [0, 0.12, 0.5], [0, 1, 0], clamp);
        return (
          <Landmark
            key={st.label + st.at}
            stop={st}
            y={yOf(st.at)}
            passed={at !== null}
            pop={pop}
            flip={i % 2 === 1}
          />
        );
      })}
      <Stack yTop={yOf(top)} yGround={yGround} lgTop={lgTop} size={size} s={t < 1 ? drop : 1} />

      {/* pinned question */}
      <div
        style={{
          position: 'absolute',
          top: 120,
          left: 0,
          right: 0,
          textAlign: 'center',
          opacity: intro,
        }}
      >
        <div style={{ ...pill(62), display: 'inline-block', background: 'rgba(8,12,24,0.72)' }}>
          {script.question[0]}
        </div>
        <div style={{ height: 14 }} />
        <div
          style={{ ...pill(84, YELLOW), display: 'inline-block', background: 'rgba(8,12,24,0.72)' }}
        >
          {script.question[1]}
        </div>
      </div>

      {inTwist && (
        <div
          style={{
            position: 'absolute',
            top: 400,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: twistQ,
            scale: String(0.9 + 0.1 * twistQ),
          }}
        >
          <span style={pill(58, '#1a1300', YELLOW)}>{script.twist.question}</span>
        </div>
      )}

      {toast > 0 && t < p.climbEnd + 0.1 + (inTwist ? 100 : 0) && (
        <div
          style={{
            position: 'absolute',
            top: inTwist ? 520 : 420,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: toast,
          }}
        >
          <span style={pill(50)}>{reached!.st.label} 넘었어요</span>
        </div>
      )}

      {/* counter */}
      <div
        style={{
          position: 'absolute',
          bottom: 170,
          left: 0,
          right: 0,
          textAlign: 'center',
          opacity: intro * (1 - ask),
        }}
      >
        <div style={{ ...pill(50), display: 'inline-block' }}>
          {script.item.name} {fmtCount(count)}개
        </div>
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 150,
            color: YELLOW,
            letterSpacing: '-0.03em',
            marginTop: 10,
            textShadow: '0 6px 0 rgba(0,0,0,0.35)',
            WebkitTextStroke: '6px #1a1300',
            paintOrder: 'stroke fill',
          }}
        >
          {fmtHeight(top)}
        </div>
      </div>

      {/* climb answer: how far toward the target */}
      {t >= p.climbEnd && t < p.finaleEnd && (
        <div
          style={{
            position: 'absolute',
            top: 560,
            left: 90,
            right: 90,
            opacity: finale * finaleOut,
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: 34 }}>
            <span style={pill(64, '#1a1300', YELLOW)}>{script.climb.finale}</span>
          </div>
          <div
            style={{
              position: 'relative',
              height: 36,
              borderRadius: 18,
              background: 'rgba(255,255,255,0.22)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${progress * 100 * finale}%`,
                borderRadius: 18,
                background: `linear-gradient(90deg, ${RED}, ${ORANGE})`,
              }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
            <span style={pill(40)}>지구</span>
            <span style={pill(40)}>
              {script.climb.target.label} {fmtHeight(script.climb.target.at)}
            </span>
          </div>
        </div>
      )}

      {/* twist answer: the gap to the target */}
      {t >= p.twistEnd && (
        <div
          style={{
            position: 'absolute',
            top: 1040,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: twistDone * (1 - ask),
          }}
        >
          <span style={pill(60, '#1a1300', YELLOW)}>{script.twist.finale}</span>
        </div>
      )}

      {/* the comment question */}
      {t >= p.askStart && (
        <AbsoluteFill
          style={{
            background: `rgba(4,6,14,${0.72 * ask})`,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              opacity: ask,
              scale: String(0.92 + 0.08 * ask),
              textAlign: 'center',
              padding: '0 60px',
            }}
          >
            <div
              style={{
                fontFamily: FONT,
                fontWeight: 900,
                fontSize: 76,
                color: '#fff',
                lineHeight: 1.3,
                letterSpacing: '-0.02em',
              }}
            >
              {script.ask}
            </div>
            <div
              style={{
                marginTop: 40,
                fontFamily: FONT,
                fontWeight: 800,
                fontSize: 46,
                color: YELLOW,
              }}
            >
              댓글로 알려 주세요
            </div>
          </div>
        </AbsoluteFill>
      )}

      {sound && (
        <>
          <Audio src={staticFile('sim-pad.wav')} />
          {ticks.map((at, i) => (
            <Sequence key={i} from={Math.round(at * fps)} durationInFrames={10}>
              <Audio src={staticFile('sfx-tick.wav')} volume={0.8} />
            </Sequence>
          ))}
        </>
      )}
    </AbsoluteFill>
  );
}
