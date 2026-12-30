import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { RegionData } from '../cli/long-map.ts';
import { FONT } from './fonts.ts';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const AREA = '#d84cff';
const KOREA = '#33d17a';
const PIN = '#ff4d3d';
const LINE = '#ffd23f';
const OLD_ROAD = '#ffffff';
/** A road that is not built yet. */
const PLAN_DASH = '18 22';

const pill = (size: number, color = '#fff'): React.CSSProperties => ({
  position: 'absolute',
  translate: '-50% -50%',
  whiteSpace: 'nowrap',
  fontFamily: FONT,
  fontWeight: 900,
  fontSize: size,
  color,
  background: 'rgba(0,0,0,0.72)',
  padding: `${size * 0.12}px ${size * 0.4}px`,
  borderRadius: size * 0.3,
  letterSpacing: '-0.02em',
});

/**
 * A satellite region map (#789), drawn the way "호주 서해안"-style channels do: the area lights
 * up and its outline draws itself, South Korea drops in true to size, pins pop one by one, the
 * distance line draws, and the frame keeps pushing in slowly.
 */
export function RegionMap({ data, zoom = 1.12 }: { data: RegionData; zoom?: number }) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const pop = (at: number) =>
    spring({ frame: frame - at * fps, fps, config: { damping: 14, stiffness: 160 } });
  const draw = interpolate(t, [0, 0.7], [1, 0], clamp);
  const fill = interpolate(t, [0.15, 0.6], [0, 0.42], clamp);
  const push = interpolate(frame, [0, Math.max(1, durationInFrames)], [1, zoom]);
  const origin = data.center
    ? `${(data.center.x / 19.2).toFixed(1)}% ${(data.center.y / 10.8).toFixed(1)}%`
    : '50% 50%';
  const line = data.line;
  const lineGo = interpolate(t, [0.3, 1.6], [0, 1], clamp);
  const roadGo = interpolate(t, [0.2, 1.7], [0, 1920], clamp);
  return (
    <AbsoluteFill style={{ background: '#06101c', overflow: 'hidden' }}>
      <AbsoluteFill style={{ scale: `${push}`, transformOrigin: origin }}>
        <Img
          src={staticFile(data.file)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <svg
          width={1920}
          height={1080}
          viewBox="0 0 1920 1080"
          style={{ position: 'absolute', inset: 0 }}
        >
          <defs>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="6" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {data.areas.map((d, i) => (
            <g key={i}>
              <path d={d} fill={AREA} fillOpacity={fill} stroke="none" />
              <path
                d={d}
                fill="none"
                stroke="#fff"
                strokeWidth={4}
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={draw}
                filter="url(#glow)"
              />
            </g>
          ))}
          {data.korea && (
            <g
              style={{
                opacity: pop(0.9),
                transformBox: 'fill-box',
                transformOrigin: 'center',
                scale: `${0.6 + 0.4 * pop(0.9)}`,
              }}
            >
              <path
                d={data.korea}
                fill={KOREA}
                fillOpacity={0.85}
                stroke="#fff"
                strokeWidth={3}
                strokeLinejoin="round"
              />
            </g>
          )}
          {data.roads && (
            <g clipPath="url(#west-first)" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <clipPath id="west-first">
                <rect width={roadGo} height={1080} />
              </clipPath>
              {data.roads.map((r, i) => (
                <g key={i}>
                  <path
                    d={r.d}
                    stroke="rgba(0,0,0,0.75)"
                    strokeWidth={r.color === 'new' ? 19 : 13}
                    strokeDasharray={r.color === 'plan' ? PLAN_DASH : undefined}
                  />
                  <path
                    d={r.d}
                    stroke={r.color === 'old' ? OLD_ROAD : LINE}
                    strokeWidth={r.color === 'new' ? 11 : 6}
                    strokeDasharray={r.color === 'plan' ? PLAN_DASH : undefined}
                  />
                </g>
              ))}
            </g>
          )}
          {line && (
            <line
              x1={line.x1}
              y1={line.y1}
              x2={line.x1 + (line.x2 - line.x1) * lineGo}
              y2={line.y1 + (line.y2 - line.y1) * lineGo}
              stroke={LINE}
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray="22 16"
            />
          )}
          {data.pins.map((p, i) => (
            <circle
              key={p.name}
              cx={p.x}
              cy={p.y}
              r={16 * pop(0.4 + i * 0.35)}
              fill={PIN}
              stroke="#fff"
              strokeWidth={5}
            />
          ))}
        </svg>
        {data.pins.map((p, i) => (
          <div
            key={p.name}
            style={{
              ...pill(48),
              left: p.x,
              top: p.y > 820 ? p.y - 64 : p.y + 58,
              opacity: pop(0.5 + i * 0.35),
            }}
          >
            {p.name}
          </div>
        ))}
        {line && lineGo >= 1 && (
          <div
            style={{
              ...pill(56, LINE),
              left: (line.x1 + line.x2) / 2,
              top: (line.y1 + line.y2) / 2 - 60,
              scale: `${pop(1.6)}`,
            }}
          >
            {line.label}
          </div>
        )}
        {data.value && data.center && (
          <div
            style={{ ...pill(110), left: data.center.x, top: data.center.y, scale: `${pop(1.2)}` }}
          >
            {data.value}
          </div>
        )}
      </AbsoluteFill>
      {data.label && (
        <div style={{ ...pill(64), left: 960, top: 110, translate: '-50% 0', opacity: pop(0.3) }}>
          {data.label}
        </div>
      )}
    </AbsoluteFill>
  );
}
