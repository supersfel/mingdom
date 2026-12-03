import type { Doneness, Filling } from '../game/types.ts';
import { SPILL_FROM } from '../game/pour.ts';
import { BODY, FINS, GILL, RAYS, SCALES, TAIL, VIEWBOX, WING } from './shapes.ts';

export type BunLook = 'batter' | 'filled' | 'topped' | Doneness;

const LOOK: Record<BunLook, { fill: string; wing: string; edge: string; hi: string; lo: string }> =
  {
    batter: {
      fill: 'url(#bp-batter)',
      wing: 'url(#bp-wing-batter)',
      edge: '#e2c48a',
      hi: '#fffaf0',
      lo: '#dcbf86',
    },
    filled: {
      fill: 'url(#bp-batter)',
      wing: 'url(#bp-wing-batter)',
      edge: '#e2c48a',
      hi: '#fffaf0',
      lo: '#dcbf86',
    },
    topped: {
      fill: 'url(#bp-batter)',
      wing: 'url(#bp-wing-batter)',
      edge: '#e2c48a',
      hi: '#fffaf0',
      lo: '#dcbf86',
    },
    raw: {
      fill: 'url(#bp-raw)',
      wing: 'url(#bp-wing-batter)',
      edge: '#c99a52',
      hi: '#fff3d4',
      lo: '#c99a52',
    },
    perfect: {
      fill: 'url(#bp-perfect)',
      wing: 'url(#bp-wing-baked)',
      edge: '#8f4d15',
      hi: '#ffd88f',
      lo: '#9a5418',
    },
    overdone: {
      fill: 'url(#bp-overdone)',
      wing: 'url(#bp-wing-dark)',
      edge: '#4a2409',
      hi: '#d9995a',
      lo: '#4a2409',
    },
    burnt: {
      fill: 'url(#bp-burnt)',
      wing: 'url(#bp-wing-dark)',
      edge: '#0d0806',
      hi: '#5c4436',
      lo: '#0d0806',
    },
  };

const FILLING_ART: Record<Filling, { base: string; bits: string; shine: string }> = {
  redBean: { base: '#6e2a1e', bits: '#8c3b2a', shine: '#fff' },
  custard: { base: '#f3c24f', bits: '#ffe08a', shine: '#fff' },
  sweetPotato: { base: '#e8a33c', bits: '#8e4a6e', shine: '#fff' },
  choco: { base: '#3f2216', bits: '#6b3b25', shine: '#fff' },
  pizza: { base: '#d9542f', bits: '#f7d36b', shine: '#fff' },
  cheese: { base: '#f8dc72', bits: '#fff6c9', shine: '#fff' },
};

/** Scales around the middle of the fish. */
const around = (k: number) => `translate(80 50) scale(${k}) translate(-80 -50)`;

const baked = (look: BunLook) =>
  look === 'raw' || look === 'perfect' || look === 'overdone' || look === 'burnt';

/**
 * A realistic bungeoppang with just a touch of cuteness (small eyes, blush) once it is baked.
 * Drawn on the same grid as the iron cavity so it sits exactly inside it.
 */
export function Bun({
  look,
  filling = 'redBean',
  label,
  fill = 1,
  wings = false,
  thin = false,
  open = false,
}: {
  look: BunLook;
  filling?: Filling;
  label?: string | undefined;
  /** Batter level while pouring (1 = to the brim, past SPILL_FROM it spills over into the square edge). */
  fill?: number;
  /** Baked with a crispy square edge (batter ran over the cavity). */
  wings?: boolean;
  /** Baked from too little batter: smaller and flatter. */
  thin?: boolean;
  /** Baked without the top layer: the filling shows through a hole. */
  open?: boolean;
}) {
  const c = LOOK[look];
  // Raw batter grows with its level; a spill spreads into a square sheet around the fish.
  const grow = baked(look) ? (thin ? 0.86 : 1) : 0.45 + 0.55 * Math.min(1, fill);
  const wing = baked(look) ? (wings ? 1 : 0) : Math.min(1, Math.max(0, (fill - SPILL_FROM) / 0.3));
  const f = FILLING_ART[filling];
  const crusty = look === 'perfect' || look === 'overdone' || look === 'burnt';
  return (
    <svg
      className={`bun bun--${look}`}
      viewBox={VIEWBOX}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {wing > 0 && (
        <g className="bun__wing" opacity={wing} transform={around(0.7 + 0.3 * wing)}>
          <path d={WING} fill={c.wing} opacity={baked(look) ? 0.95 : 0.88} />
          {crusty && <path d={WING} fill="#000" filter="url(#bp-crust)" />}
        </g>
      )}
      <g transform={grow === 1 ? undefined : around(grow)}>
        <g fill={c.fill} stroke={c.edge} strokeWidth="1.6" filter="url(#bp-drop)">
          <path d={FINS} />
          <path d={TAIL} />
          <path d={BODY} />
        </g>
        {crusty && (
          <g filter="url(#bp-crust)">
            <path d={BODY} fill="#000" />
            <path d={TAIL} fill="#000" />
          </g>
        )}
        <g fill="none" strokeLinecap="round" strokeWidth="2.6">
          <g stroke={c.lo}>
            <path d={SCALES} />
            <path d={GILL} />
            <path d={RAYS} />
          </g>
          <g stroke={c.hi} opacity=".85" transform="translate(0 -1.4)">
            <path d={SCALES} />
            <path d={GILL} />
            <path d={RAYS} />
          </g>
        </g>
        {(look === 'filled' || (open && baked(look))) && (
          <g transform="translate(80 50)">
            <ellipse rx="30" ry="17" fill={f.base} />
            <g fill={f.bits}>
              <circle cx="-12" cy="-4" r="5" />
              <circle cx="2" cy="4" r="5.5" />
              <circle cx="14" cy="-3" r="4.5" />
              <circle cx="-2" cy="-9" r="3.5" />
            </g>
            <g fill={f.shine} opacity=".45">
              <circle cx="-14" cy="-6" r="1.4" />
              <circle cx="0" cy="2" r="1.5" />
              <circle cx="12" cy="-5" r="1.2" />
            </g>
          </g>
        )}
        {look === 'topped' && (
          <ellipse cx="80" cy="50" rx="28" ry="15" fill={f.base} opacity=".18" />
        )}
        {look === 'perfect' && (
          <ellipse cx="62" cy="26" rx="34" ry="8" fill="#fff2c8" opacity=".35" />
        )}
        <Face look={look} />
      </g>
    </svg>
  );
}

function Face({ look }: { look: BunLook }) {
  if (!baked(look)) return <circle cx="24" cy="44" r="4" fill="#dcbf86" opacity=".6" />;
  if (look === 'burnt') {
    return (
      <g stroke="#c9b3a3" strokeWidth="2.4" strokeLinecap="round">
        <path d="M20 40 l8 8 M28 40 l-8 8" />
        <path d="M14 58 h8" />
      </g>
    );
  }
  const ink = look === 'overdone' ? '#1e0f05' : '#3a1f0f';
  return (
    <g>
      <circle cx="24" cy="44" r="4.6" fill={ink} />
      <circle cx="25.6" cy="42.4" r="1.6" fill="#fff" />
      <ellipse
        cx="25"
        cy="58"
        rx="6"
        ry="3.4"
        fill="#ff7a5a"
        opacity={look === 'perfect' ? 0.38 : 0.2}
      />
      <path
        d={look === 'perfect' ? 'M14 55 q4 3.5 8 0' : 'M14 56 h8'}
        fill="none"
        stroke={ink}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}
