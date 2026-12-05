/** How the stall looks at each sign level: nothing changes in play, only what you see. */
export interface ShopLook {
  /** A string of lights along the top. */
  lights: boolean;
  sign: { text: string; kind: 'wood' | 'neon' } | null;
  /** A striped awning (it carries its own bulbs). */
  awning: boolean;
  /** 0.55 is the plain oven glow; more is a brighter, warmer shop. */
  glow: number;
}

export const SIGN_COLORS = {
  wood: { fill: '#8a5a2b', ink: '#fff1d6' },
  neon: { fill: '#2a1020', ink: '#ffd1e6' },
} as const;

export function shopLook(sign: number): ShopLook {
  const l = Math.max(0, Math.min(6, Math.floor(sign)));
  return {
    lights: l >= 1 && l < 4,
    sign:
      l >= 5
        ? { text: '줄 서는 맛집', kind: 'neon' }
        : l >= 3
          ? { text: '붕어빵 가게', kind: 'wood' }
          : null,
    awning: l >= 4,
    glow: Math.round((0.55 + 0.075 * l) * 1000) / 1000,
  };
}
