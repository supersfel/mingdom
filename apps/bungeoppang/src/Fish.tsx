/** A cute fish-shaped bungeoppang. Colours follow how well it is baked. */
import type { Doneness } from './game/types.ts';

export type FishLook = Doneness | 'batter';

const COLORS: Record<FishLook, { body: string; edge: string; mark: string }> = {
  batter: { body: '#fbeccd', edge: '#ecd3a4', mark: '#e3c48e' },
  raw: { body: '#f7e2b5', edge: '#e2c286', mark: '#d6b071' },
  perfect: { body: '#e9a646', edge: '#c47a25', mark: '#b26a1c' },
  overdone: { body: '#b86b2b', edge: '#8a4918', mark: '#7a3d12' },
  burnt: { body: '#3d2a22', edge: '#241712', mark: '#1a100c' },
};

export function Fish({
  doneness = 'perfect',
  size = 120,
  label,
  face: showFace = true,
}: {
  doneness?: FishLook;
  size?: number;
  label?: string | undefined;
  /** Raw batter in the mold has no face yet. */
  face?: boolean;
}) {
  const c = COLORS[doneness];
  const face = doneness === 'burnt' ? 'dizzy' : doneness === 'perfect' ? 'happy' : 'calm';
  return (
    <svg
      viewBox="0 0 160 100"
      width={size}
      height={(size * 100) / 160}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* tail */}
      <path
        d="M128 50 L156 26 Q150 50 156 74 Z"
        fill={c.body}
        stroke={c.edge}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* body */}
      <ellipse cx="74" cy="50" rx="62" ry="38" fill={c.body} stroke={c.edge} strokeWidth="3" />
      {/* fins */}
      <path
        d="M70 13 Q84 2 96 15"
        fill="none"
        stroke={c.edge}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M70 87 Q82 97 94 86"
        fill="none"
        stroke={c.edge}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* scales */}
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <path
            key={`${row}${col}`}
            d={`M${66 + col * 16} ${36 + row * 12} q6 6 12 0`}
            fill="none"
            stroke={c.mark}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )),
      )}
      {/* gill */}
      <path
        d="M44 30 Q36 50 44 70"
        fill="none"
        stroke={c.mark}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* face */}
      {!showFace ? null : face === 'dizzy' ? (
        <g stroke="#f4e7dc" strokeWidth="2.6" strokeLinecap="round">
          <path d="M23 38 l8 8 M31 38 l-8 8" />
        </g>
      ) : (
        <circle cx="27" cy="42" r={face === 'happy' ? 4.5 : 4} fill="#2b1d16" />
      )}
      {showFace && (
        <>
          {face === 'happy' && <circle cx="28.6" cy="40.4" r="1.4" fill="#fff" />}
          <ellipse
            cx="30"
            cy="57"
            rx="7"
            ry="4"
            fill="#ff8c7a"
            opacity={doneness === 'burnt' ? 0 : 0.45}
          />
          <path
            d={face === 'happy' ? 'M16 52 q5 5 10 0' : 'M17 54 h8'}
            fill="none"
            stroke={doneness === 'burnt' ? '#f4e7dc' : '#2b1d16'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
