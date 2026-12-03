import { GOOD_FROM, LEVEL_MAX, SPILL_FROM, levelZone } from './game/pour.ts';

/** A dented aluminium batter kettle, spout to the right (its tip at 104,20 in the viewBox). */
export function Kettle({ pouring = false }: { pouring?: boolean }) {
  return (
    <svg className={`kettle ${pouring ? 'is-pouring' : ''}`} viewBox="0 0 112 92" aria-hidden>
      <defs>
        <linearGradient id="kt-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f1f3f5" />
          <stop offset="0.45" stopColor="#b7bdc4" />
          <stop offset="1" stopColor="#6c737b" />
        </linearGradient>
        <linearGradient id="kt-batter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="1" stopColor="#efd59c" />
        </linearGradient>
      </defs>
      {/* handle */}
      <path
        d="M20 30 C2 30 0 62 22 66"
        fill="none"
        stroke="#4b5057"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {/* spout */}
      <path d="M74 52 C88 46 94 30 104 20 L107 24 C100 36 94 56 80 64 Z" fill="#9097a0" />
      {/* body */}
      <path
        d="M22 32 C22 18 36 12 52 12 C70 12 82 18 82 32 L86 74 C86 84 70 88 54 88 C38 88 20 84 20 74 Z"
        fill="url(#kt-body)"
        stroke="#5c6168"
        strokeWidth="1.5"
      />
      <ellipse cx="52" cy="14" rx="28" ry="6" fill="#5c6168" />
      <ellipse cx="52" cy="15" rx="24" ry="4" fill="url(#kt-batter)" />
      {/* shine and a dent */}
      <path
        d="M32 26 C30 44 30 62 34 76"
        stroke="#fff"
        strokeWidth="4"
        opacity=".55"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M64 58 q6 4 2 10" stroke="#7d848c" strokeWidth="2" fill="none" opacity=".6" />
      {/* a drip on the spout */}
      <path d="M104 22 q2 6 -1 9 q-3 -3 1 -9" fill="#fbe8c0" />
    </svg>
  );
}

/** A spoon heaped with filling. */
export function Spoon({ color }: { color: string }) {
  return (
    <svg className="spoon" viewBox="0 0 80 48" aria-hidden>
      <rect
        x="40"
        y="20"
        width="40"
        height="7"
        rx="3.5"
        fill="#bdb6ae"
        transform="rotate(18 40 24)"
      />
      <ellipse cx="22" cy="24" rx="20" ry="13" fill="#e2ddd7" stroke="#9c958e" strokeWidth="1.5" />
      <ellipse cx="22" cy="21" rx="15" ry="9" fill={color} />
      <circle cx="16" cy="18" r="3" fill="#fff" opacity=".35" />
    </svg>
  );
}

const pct = (level: number) => `${(Math.min(level, LEVEL_MAX) / LEVEL_MAX) * 100}%`;
const SAY = { thin: '조금 더', good: '딱 좋아요', wings: '넘쳐요! 테두리' } as const;

/** How full the cavity is while pouring, with the "just right" band marked. */
export function PourGauge({ level }: { level: number }) {
  const zone = levelZone(level);
  return (
    <span className={`gauge gauge--${zone}`} aria-hidden>
      <span className="gauge__bar">
        <span
          className="gauge__good"
          style={{ bottom: pct(GOOD_FROM), height: `calc(${pct(SPILL_FROM)} - ${pct(GOOD_FROM)})` }}
        />
        <span className="gauge__fill" style={{ height: pct(level) }} />
      </span>
      <span className="gauge__say">{SAY[zone]}</span>
    </span>
  );
}
