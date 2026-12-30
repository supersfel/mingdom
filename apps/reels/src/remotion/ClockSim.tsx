import { useLayoutEffect, useRef } from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  CLOCK_ICONS,
  CLOCK_ON_ACCENT,
  counterY,
  dateOf,
  mapTop,
  planClock,
  progressAt,
  rewindAt,
  rateLine,
  type ClockLeg,
  type ClockLook,
  type ClockScript,
} from '../clock.ts';
import { fmtCount } from '../sim.ts';
import KOREA from '../../sims/korea.json';
import { SAFE, VIDEO } from '../video.ts';
import { FONT } from './fonts.ts';

export type ClockProps = { script: ClockScript; sound?: boolean };

/**
 * Top to bottom inside SAFE (#1023): question, calendar, counters, map. YouTube's title and buttons
 * cover the bottom 420px, so the numbers sit above the map.
 */
const DATE_Y = SAFE.top + 220;
/** The map fills what the counters leave. */
function placeMap(top: number) {
  const scale = (VIDEO.height - SAFE.bottom - top) / KOREA.h;
  const left = (VIDEO.width - KOREA.w * scale) / 2;
  const style = {
    position: 'absolute',
    left,
    top,
    transform: `scale(${scale})`,
    transformOrigin: '0 0',
  } as const;
  return { style, right: left + KOREA.w * scale };
}
const GRAY = '#9fb0d0';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const map = KOREA as { w: number; h: number; path: string; dots: [number, number][] };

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

/** All the dots in one canvas: thousands of divs would crawl. */
function Dots({
  leg,
  share,
  before,
  per,
  pop,
  look,
  style,
}: {
  leg: ClockLeg;
  share: number;
  before: number;
  per: number;
  /** How much larger a dot is while new. */
  pop: number;
  look: ClockLook;
  style: React.CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, map.w, map.h);
    g.fillStyle = 'rgba(120,150,210,0.16)';
    for (const [x, y] of map.dots) g.fillRect(x - 1, y - 1, 2, 2);
    const icon = new Path2D(CLOCK_ICONS[look.icon]);
    const n = map.dots.length;
    leg.flows.forEach((f) => {
      const lit = Math.min(n, Math.round((f.total * share) / per));
      const fresh = Math.min(lit, Math.round((f.total * before) / per));
      for (let i = 0; i < lit; i++) {
        const [x, y] = map.dots[f.tone === 'birth' ? i : n - 1 - i]!;
        const isNew = i >= fresh;
        if (f.tone === 'birth') {
          if (isNew) {
            // New ones wear the video's picture, then settle into a dot.
            const k = (15 * pop) / 24;
            g.save();
            g.translate(x - 12 * k, y - 12 * k);
            g.scale(k, k);
            g.fillStyle = '#fffbe8';
            g.fill(icon, 'evenodd');
            g.restore();
          } else {
            g.fillStyle = look.accent;
            g.beginPath();
            g.arc(x, y, 2.6, 0, Math.PI * 2);
            g.fill();
          }
        } else {
          g.strokeStyle = isNew ? '#e4ebff' : 'rgba(159,176,208,0.75)';
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(x, y, isNew ? 4.5 * pop : 2.4, 0, Math.PI * 2);
          g.stroke();
        }
      }
    });
  });
  return <canvas ref={ref} width={map.w} height={map.h} style={style} />;
}

function Counter({
  label,
  value,
  color,
  y,
  sub,
  unit,
}: {
  label: string;
  /** null while the opening rewinds: the lit map shows, the answer does not. */
  value: number | null;
  color: string;
  y: number;
  sub?: string;
  unit: string;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        left: SAFE.left,
        right: SAFE.right,
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 42, color: '#e8eefc' }}>
        {label}
        {sub && (
          <div style={{ fontSize: 32, fontWeight: 700, color: GRAY, marginTop: 4 }}>{sub}</div>
        )}
      </div>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 78,
          lineHeight: 1.15,
          color,
          letterSpacing: '-0.03em',
        }}
      >
        {value === null ? '?' : fmtCount(value)}
        <span style={{ fontSize: 44 }}>{unit}</span>
      </div>
    </div>
  );
}

export function ClockSim({ script, sound = true }: ClockProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p = planClock(script);
  const inTwist = t >= p.finaleEnd;
  const leg: ClockLeg = inTwist ? script.twist : script.main;
  const [start, end] = inTwist ? [p.twistStart, p.twistEnd] : [p.mainStart, p.mainEnd];
  const rewinding = t < p.mainStart;
  const share = rewinding ? rewindAt(t, p.mainStart) : progressAt(t, start, end, !inTwist);
  const before = rewinding ? share : progressAt(t - 0.35, start, end, !inTwist);
  // The first few dots are drawn large so the opening visibly moves on a phone.
  const pop = inTwist ? 1 : interpolate(t, [p.mainStart, p.mainStart + 4], [2.6, 1], clamp);
  const { month, day } = dateOf(leg.year, share);
  const { look } = script;
  const mapY = mapTop(script.main.flows.length);
  const place = placeMap(mapY);
  // The big picture beside the map beats once a month.
  const beat = rewinding ? 0 : 1 - Math.min(1, ((share * 12) % 1) * 3);

  const rates = interpolate(
    t,
    [p.mainStart + 0.8, p.mainStart + 1.3, p.mainStart + 8, p.mainStart + 8.6],
    [0, 1, 1, 0],
    clamp,
  );
  const finale = interpolate(
    t,
    [p.mainEnd + 0.3, p.mainEnd + 0.9, p.finaleEnd - 0.3, p.finaleEnd],
    [0, 1, 1, 0],
    clamp,
  );
  const switchIn = interpolate(t, [p.finaleEnd, p.finaleEnd + 0.5], [0, 1], clamp);
  const twistDone = interpolate(t, [p.twistEnd + 0.2, p.twistEnd + 0.8], [0, 1], clamp);
  const ask = interpolate(t, [p.askStart, p.askStart + 0.6], [0, 1], clamp);
  const dim = inTwist && t < p.twistStart ? 1 - switchIn * 0.6 : 1;

  const monthTicks = [
    ...Array.from({ length: 12 }, (_, m) => ({ s: p.mainStart, e: p.mainEnd, m })),
    ...Array.from({ length: 12 }, (_, m) => ({ s: p.twistStart, e: p.twistEnd, m })),
  ].map(({ s, e, m }) => s + ((e - s) * m) / 12);

  const mainBirth = script.main.flows.find((f) => f.tone === 'birth');

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${look.night[0]}, ${look.night[1]} 75%)`,
        overflow: 'hidden',
      }}
    >
      {/* map */}
      <svg width={map.w} height={map.h} style={{ ...place.style, opacity: dim }}>
        <path
          d={map.path}
          fill="rgba(255,255,255,0.07)"
          stroke="rgba(255,255,255,0.32)"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </svg>
      <div style={{ opacity: dim }}>
        <Dots
          leg={leg}
          share={inTwist && t < p.twistStart ? 0 : share}
          before={before}
          per={script.per}
          pop={pop}
          look={look}
          style={place.style}
        />
      </div>
      <div
        style={{
          position: 'absolute',
          left: place.right - 250,
          top: VIDEO.height - SAFE.bottom - 50,
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 30,
          color: GRAY,
        }}
      >
        <span style={{ color: look.accent }}>●</span> 점 하나 = {fmtCount(script.per)}
        {script.unit}
      </div>

      {/* what is being counted, at a glance */}
      <svg
        viewBox="0 0 24 24"
        style={{
          position: 'absolute',
          left: SAFE.left,
          top: 1290,
          width: 190,
          height: 190,
          opacity: dim,
          scale: String(1 + 0.14 * beat),
        }}
      >
        <path d={CLOCK_ICONS[look.icon]} fill={look.accent} fillRule="evenodd" />
      </svg>

      {/* pinned question */}
      <div
        style={{
          position: 'absolute',
          top: SAFE.top,
          left: 0,
          right: 0,
          textAlign: 'center',
        }}
      >
        <div style={{ ...pill(56), display: 'inline-block' }}>{script.question[0]}</div>
        <div style={{ height: 10 }} />
        <div style={{ ...pill(76, look.accent), display: 'inline-block' }}>
          {script.question[1]}
        </div>
      </div>

      {/* calendar */}
      <div
        style={{
          position: 'absolute',
          top: DATE_Y,
          left: 0,
          right: 0,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            color: '#fff',
            fontSize: 80,
            lineHeight: 1.1,
            letterSpacing: '-0.03em',
          }}
        >
          <span style={{ fontSize: 50, color: GRAY, marginRight: 18 }}>{leg.year}년</span>
          {month}월 {day}일
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 14 }}>
          {Array.from({ length: 12 }, (_, m) => {
            const fill = Math.max(0, Math.min(1, share * 12 - m));
            return (
              <div
                key={m}
                style={{
                  width: 66,
                  height: 14,
                  borderRadius: 7,
                  background: 'rgba(255,255,255,0.15)',
                  overflow: 'hidden',
                }}
              >
                <div style={{ width: `${fill * 100}%`, height: '100%', background: look.accent }} />
              </div>
            );
          })}
        </div>
      </div>

      {inTwist && (
        <div
          style={{
            position: 'absolute',
            top: mapY + (script.main.flows.length > 1 ? 10 : 45), // below "2025년엔 …"
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: switchIn * (1 - ask),
          }}
        >
          <span style={pill(64, CLOCK_ON_ACCENT, look.accent)}>{script.twist.question}</span>
        </div>
      )}

      {/* how often */}
      <div
        style={{
          position: 'absolute',
          top: mapY + 15,
          left: 0,
          right: 0,
          textAlign: 'center',
          opacity: rates,
        }}
      >
        {script.main.flows.map((f) => (
          <div key={f.label} style={{ marginBottom: 14 }}>
            <span style={pill(44, f.tone === 'birth' ? look.accent : '#e8eefc')}>
              {rateLine(f, script.main.year, script.unit)}
            </span>
          </div>
        ))}
      </div>

      {/* counters */}
      <div style={{ opacity: 1 - ask }}>
        {leg.flows.map((f, i) => (
          <Counter
            key={f.label + leg.year}
            label={f.label}
            value={
              rewinding ? null : Math.round(f.total * (inTwist && t < p.twistStart ? 0 : share))
            }
            color={f.tone === 'birth' ? look.accent : GRAY}
            y={counterY(i)}
            unit={script.unit}
            {...(inTwist && f.tone === 'birth' && mainBirth
              ? { sub: `${script.main.year}년엔 ${fmtCount(mainBirth.total)}${script.unit}` }
              : {})}
          />
        ))}
      </div>

      {finale > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 1080,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: finale,
            scale: String(0.9 + 0.1 * finale),
          }}
        >
          <span style={pill(64, CLOCK_ON_ACCENT, look.accent)}>{script.main.finale}</span>
        </div>
      )}
      {t >= p.twistEnd && (
        <div
          style={{
            position: 'absolute',
            top: 1180,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: twistDone * (1 - ask),
          }}
        >
          <span style={pill(64, CLOCK_ON_ACCENT, look.accent)}>{script.twist.finale}</span>
        </div>
      )}

      {t >= p.askStart && (
        <AbsoluteFill
          style={{
            background: `rgba(4,6,14,${0.75 * ask})`,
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
                wordBreak: 'keep-all',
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
                color: look.accent,
              }}
            >
              {script.reply}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {sound && (
        <>
          <Audio src={staticFile('sim-pad.wav')} />
          {monthTicks.map((at, i) => (
            <Sequence key={i} from={Math.round(at * fps)} durationInFrames={10}>
              <Audio src={staticFile('sfx-tick.wav')} volume={0.7} />
            </Sequence>
          ))}
        </>
      )}
    </AbsoluteFill>
  );
}
