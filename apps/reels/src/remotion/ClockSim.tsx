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
import { dateOf, every, planClock, progressAt, type ClockLeg, type ClockScript } from '../clock.ts';
import { fmtCount } from '../sim.ts';
import KOREA from '../../sims/korea.json';
import { FONT } from './fonts.ts';

export type ClockProps = { script: ClockScript; sound?: boolean };

const W = 1080;
const MAP_X = 60;
const MAP_Y = 560;
const YELLOW = '#ffd23f';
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
}: {
  leg: ClockLeg;
  share: number;
  before: number;
  per: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, map.w, map.h);
    g.fillStyle = 'rgba(120,150,210,0.16)';
    for (const [x, y] of map.dots) g.fillRect(x - 1, y - 1, 2, 2);
    const n = map.dots.length;
    leg.flows.forEach((f) => {
      const lit = Math.min(n, Math.round((f.total * share) / per));
      const fresh = Math.min(lit, Math.round((f.total * before) / per));
      for (let i = 0; i < lit; i++) {
        const [x, y] = map.dots[f.tone === 'birth' ? i : n - 1 - i]!;
        const isNew = i >= fresh;
        if (f.tone === 'birth') {
          g.fillStyle = isNew ? '#fff6c2' : YELLOW;
          g.beginPath();
          g.arc(x, y, isNew ? 5 : 2.6, 0, Math.PI * 2);
          g.fill();
        } else {
          g.strokeStyle = isNew ? '#e4ebff' : 'rgba(159,176,208,0.75)';
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(x, y, isNew ? 4.5 : 2.4, 0, Math.PI * 2);
          g.stroke();
        }
      }
    });
  });
  return (
    <canvas
      ref={ref}
      width={map.w}
      height={map.h}
      style={{ position: 'absolute', left: MAP_X, top: MAP_Y }}
    />
  );
}

function Counter({
  label,
  value,
  color,
  y,
  sub,
}: {
  label: string;
  value: number;
  color: string;
  y: number;
  sub?: string;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        left: 70,
        right: 70,
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 46, color: '#e8eefc' }}>
        {label}
        {sub && (
          <div style={{ fontSize: 32, fontWeight: 700, color: GRAY, marginTop: 6 }}>{sub}</div>
        )}
      </div>
      <div
        style={{ fontFamily: FONT, fontWeight: 900, fontSize: 92, color, letterSpacing: '-0.03em' }}
      >
        {fmtCount(value)}
        <span style={{ fontSize: 50 }}>명</span>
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
  const share = progressAt(t, start, end);
  const before = progressAt(t - 0.35, start, end);
  const { month, day } = dateOf(leg.year, share);

  const intro = interpolate(t, [0, 0.5], [0, 1], clamp);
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
      style={{ background: 'linear-gradient(#0b1430, #060a18 60%, #04060f)', overflow: 'hidden' }}
    >
      {/* map */}
      <svg
        width={map.w}
        height={map.h}
        style={{ position: 'absolute', left: MAP_X, top: MAP_Y, opacity: intro * dim }}
      >
        <path
          d={map.path}
          fill="rgba(60,90,160,0.18)"
          stroke="rgba(150,180,240,0.45)"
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
        />
      </div>
      <div
        style={{
          position: 'absolute',
          left: MAP_X + map.w - 330,
          top: MAP_Y + map.h - 70,
          opacity: intro,
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 30,
          color: GRAY,
        }}
      >
        <span style={{ color: YELLOW }}>●</span> 점 하나 = {script.per}명
      </div>

      {/* pinned question */}
      <div
        style={{
          position: 'absolute',
          top: 100,
          left: 0,
          right: 0,
          textAlign: 'center',
          opacity: intro,
        }}
      >
        <div style={{ ...pill(62), display: 'inline-block' }}>{script.question[0]}</div>
        <div style={{ height: 14 }} />
        <div style={{ ...pill(84, YELLOW), display: 'inline-block' }}>{script.question[1]}</div>
      </div>

      {/* calendar */}
      <div
        style={{
          position: 'absolute',
          top: 340,
          left: 0,
          right: 0,
          textAlign: 'center',
          opacity: intro,
        }}
      >
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            color: '#fff',
            fontSize: 92,
            letterSpacing: '-0.03em',
          }}
        >
          <span style={{ fontSize: 56, color: GRAY, marginRight: 18 }}>{leg.year}년</span>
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
                <div style={{ width: `${fill * 100}%`, height: '100%', background: YELLOW }} />
              </div>
            );
          })}
        </div>
      </div>

      {inTwist && (
        <div
          style={{
            position: 'absolute',
            top: 560,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: switchIn,
          }}
        >
          <span style={pill(64, '#1a1300', YELLOW)}>{script.twist.question}</span>
        </div>
      )}

      {/* how often */}
      <div
        style={{
          position: 'absolute',
          top: 600,
          left: 0,
          right: 0,
          textAlign: 'center',
          opacity: rates,
        }}
      >
        {script.main.flows.map((f) => (
          <div key={f.label} style={{ marginBottom: 14 }}>
            <span style={pill(44, f.tone === 'birth' ? YELLOW : '#e8eefc')}>
              {every(f.total, script.main.year)}마다{' '}
              {f.tone === 'birth' ? '아기 1명' : '1명이 떠나요'}
            </span>
          </div>
        ))}
      </div>

      {/* counters */}
      <div style={{ opacity: intro * (1 - ask) }}>
        {leg.flows.map((f, i) => (
          <Counter
            key={f.label + leg.year}
            label={f.label}
            value={Math.round(f.total * (inTwist && t < p.twistStart ? 0 : share))}
            color={f.tone === 'birth' ? YELLOW : GRAY}
            y={1500 + i * 150}
            {...(inTwist && f.tone === 'birth' && mainBirth
              ? { sub: `${script.main.year}년엔 ${fmtCount(mainBirth.total)}명` }
              : {})}
          />
        ))}
      </div>

      {finale > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 900,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: finale,
            scale: String(0.9 + 0.1 * finale),
          }}
        >
          <span style={pill(64, '#1a1300', YELLOW)}>{script.main.finale}</span>
        </div>
      )}
      {t >= p.twistEnd && (
        <div
          style={{
            position: 'absolute',
            top: 1000,
            left: 0,
            right: 0,
            textAlign: 'center',
            opacity: twistDone * (1 - ask),
          }}
        >
          <span style={pill(64, '#1a1300', YELLOW)}>{script.twist.finale}</span>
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
                color: YELLOW,
              }}
            >
              태어난 해를 댓글로 알려 주세요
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
