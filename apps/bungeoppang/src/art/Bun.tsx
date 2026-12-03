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
  pumpkin: { base: '#f0a020', bits: '#c97a10', shine: '#fff' },
  greenTea: { base: '#8fbf6a', bits: '#5f9a48', shine: '#fff' },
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
  hollow = false,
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
  /** Baked with no filling: it caves in the middle. */
  hollow?: boolean;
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
        {baked(look) && !open && !hollow && (
          // A dab of the filling's color on the back, so kinds tell apart without opening them.
          <g className="bun__tag" transform="translate(84 48)">
            <ellipse rx="17" ry="9.5" fill="#fff8ec" opacity=".85" />
            <ellipse rx="14" ry="7.2" fill={f.base} />
            <circle cx="-5" cy="-1.5" r="2.2" fill={f.bits} />
            <circle cx="4" cy="1.5" r="2.4" fill={f.bits} />
            <circle cx="-6" cy="-2.6" r="1" fill={f.shine} opacity=".6" />
          </g>
        )}
        {baked(look) && <Mistake look={look} hollow={hollow} />}
        <Face look={look} />
      </g>
      {look === 'burnt' && (
        <g
          className="bun__smoke"
          fill="none"
          stroke="#cfc6bf"
          strokeWidth="3"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M58 28 q-7 -7 0 -14 q7 -7 0 -14" />
          <path d="M84 24 q-6 -6 0 -12 q6 -6 0 -12" />
          <path d="M108 30 q-6 -6 0 -12 q6 -6 0 -12" />
        </g>
      )}
    </svg>
  );
}

/**
 * What went wrong, drawn so anyone can tell at a glance (no "실수" badge, #157):
 * burnt is cracked with embers (and smokes, drawn above), raw drips pale batter,
 * overdone has scorch spots, hollow caves in where the filling should be.
 */
function Mistake({ look, hollow }: { look: BunLook; hollow: boolean }) {
  return (
    <>
      {hollow && (
        <g className="bun__dent">
          <ellipse cx="80" cy="52" rx="32" ry="15" fill="#3d1c06" opacity=".5" />
          <ellipse cx="80" cy="49" rx="26" ry="9" fill="#1f0d02" opacity=".35" />
          <path
            d="M50 60 q30 12 60 0"
            fill="none"
            stroke="#fff3d6"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity=".55"
          />
          <path
            d="M62 46 l6 4 l-3 5 M96 44 l-5 5 l4 5"
            fill="none"
            stroke="#000"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity=".35"
          />
        </g>
      )}
      {look === 'burnt' && (
        <path
          className="bun__cracks"
          d="M48 26 l9 11 l-5 9 l10 10 M90 20 l-6 13 l8 7 l-3 9 M106 56 l-9 7 l4 11 M70 66 l-6 8"
          fill="none"
          stroke="#e0612a"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity=".85"
        />
      )}
      {look === 'raw' && (
        <g className="bun__drip" fill="#fbeccb" stroke="#e6c98d" strokeWidth="1">
          <path d="M40 78 q2 12 -2 16 q-6 3 -6 -4 q0 -6 8 -12z" />
          <path d="M78 86 q3 9 0 12 q-6 2 -5 -4 q1 -5 5 -8z" />
          <path d="M108 76 q2 10 -1 13 q-5 3 -6 -3 q0 -5 7 -10z" />
          <ellipse cx="70" cy="34" rx="16" ry="5" fill="#fffaf0" stroke="none" opacity=".7" />
          <ellipse cx="100" cy="52" rx="9" ry="3.5" fill="#fffaf0" stroke="none" opacity=".6" />
        </g>
      )}
      {look === 'overdone' && (
        <g className="bun__char" fill="#160903" opacity=".55">
          <ellipse cx="60" cy="30" rx="7" ry="4" />
          <ellipse cx="98" cy="64" rx="9" ry="5" />
          <ellipse cx="114" cy="40" rx="5" ry="3" />
          <ellipse cx="44" cy="70" rx="6" ry="3.5" />
        </g>
      )}
    </>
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
