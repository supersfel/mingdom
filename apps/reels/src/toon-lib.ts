/**
 * The toon panel library (#633). Every panel we draw is kept (GitHub release `reels-toon-lib`), named
 * by who is in it, how they feel and where. When the free image quota (Workers AI, about 7 panels a
 * day) is spent, a toon is made from the closest stored panels instead of waiting a day, and the
 * speech bubbles and captions (laid over the video, not drawn) carry the new story.
 */
import type { Art, CastId } from './toon.ts';

export const LIB_TAG = 'reels-toon-lib';

export type Feel = 'angry' | 'sad' | 'nervous' | 'shock' | 'smug' | 'happy' | 'calm';
export type Place =
  'office' | 'cafe' | 'restaurant' | 'home' | 'school' | 'street' | 'car' | 'store' | 'any';

// Order matters: the first match wins, strong feelings before mild ones.
const FEELS: [Feel, RegExp][] = [
  ['angry', /\b(anger|angry|pout|furious|mad|glare|fum)/i],
  ['sad', /\b(sad|tear|cry|crying|sob|gloomy|droop)/i],
  ['shock', /\b(stun|shock|wide eyes|gasp|jaw|surpris|frozen)/i],
  ['nervous', /\b(sweat|nervous|awkward|anxious|panic|flustered)/i],
  ['smug', /\b(smug|confident|cheeky|hands on hips|smirk)/i],
  ['happy', /\b(happy|smil|grin|laugh|excited|sparkle|cheer|thumbs up|joy)/i],
];

const PLACES: [Place, RegExp][] = [
  ['office', /\b(office|desk|meeting|company|work)/i],
  ['cafe', /\b(cafe|coffee shop)/i],
  ['restaurant', /\b(restaurant|barbecue|bbq|dinner table|bar|pub)/i],
  ['school', /\b(school|classroom|campus)/i],
  ['car', /\b(car|taxi|bus|train|subway)/i],
  ['store', /\b(store|shop|mart|market)/i],
  ['home', /\b(home|living room|kitchen|bedroom|apartment|sofa)/i],
  ['street', /\b(street|outside|park|road|sidewalk)/i],
];

export const feelOf = (scene: string): Feel =>
  FEELS.find(([, re]) => re.test(scene))?.[0] ?? 'calm';
export const placeOf = (scene: string): Place =>
  PLACES.find(([, re]) => re.test(scene))?.[0] ?? 'any';

export interface LibPanel {
  name: string;
  cast: CastId[];
  feel: Feel;
  place: Place;
}

/** `p_<cast…>_<feel>_<place>_<stamp>-<i>.jpg`, e.g. `p_carrot-potato_nervous_office_202612181140-2.jpg`. */
export function libName(art: Pick<Art, 'cast' | 'scene'>, stamp: string, i: number): string {
  return `p_${art.cast.join('-')}_${feelOf(art.scene)}_${placeOf(art.scene)}_${stamp}-${i}.jpg`;
}

export function parseLibName(name: string): LibPanel | null {
  const m = name.match(/^p_([a-z-]+)_([a-z]+)_([a-z]+)_[\w-]+\.jpg$/);
  if (!m) return null;
  return { name, cast: m[1]!.split('-') as CastId[], feel: m[2] as Feel, place: m[3] as Place };
}

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** How well a stored panel stands in for the one the script asks for; null if it can't at all. */
function score(p: LibPanel, art: Pick<Art, 'cast' | 'scene'>): number | null {
  if (!sameSet(p.cast, art.cast)) return null;
  const sameOrder = p.cast.every((c, i) => c === art.cast[i]);
  return (
    (sameOrder ? 4 : 2) +
    (p.feel === feelOf(art.scene) ? 2 : 0) +
    (p.place === placeOf(art.scene) ? 1 : 0)
  );
}

/**
 * The best stored panel for each needed one (null where none has those characters). A video never
 * shows the same stored panel twice; ties go to the newer panel (later in the list).
 */
export function pickPanels(
  names: string[],
  arts: Pick<Art, 'cast' | 'scene'>[],
): (string | null)[] {
  const lib = names.map(parseLibName).filter((p): p is LibPanel => p !== null);
  const used = new Set<string>();
  let prev: string | null = null;
  return arts.map((art) => {
    let best: LibPanel | null = null;
    let bestScore = -1;
    for (const p of lib) {
      if (used.has(p.name)) continue;
      const s = score(p, art);
      if (s !== null && s >= bestScore) [best, bestScore] = [p, s];
    }
    // Short library (#663): reuse the best matching panel, but never the one just shown.
    if (!best)
      for (const p of lib) {
        if (p.name === prev) continue;
        const s = score(p, art);
        if (s !== null && s >= bestScore) [best, bestScore] = [p, s];
      }
    if (best) used.add(best.name);
    prev = best?.name ?? null;
    return prev;
  });
}

/** The pairs our stories use most (roles in `CAST`), drawn before anything else (#633). */
export const GROW_PAIRS: CastId[][] = [
  ['strawberry', 'broccoli'], // couple
  ['carrot', 'potato'], // boss / junior
  ['onion', 'peach'], // mother-in-law / daughter-in-law
  ['tangerine', 'avocado'], // friends
  ['peach', 'broccoli'], // wife / husband
  ['potato', 'carrot'],
  ['broccoli', 'strawberry'],
  ['avocado', 'carrot'],
];

const GROW_FEELS: [Feel, string][] = [
  ['angry', 'look angry, one with an anger mark and puffed cheeks'],
  ['shock', 'are shocked with wide eyes and open mouths'],
  ['sad', 'look sad, one with a tiny tear'],
  ['nervous', 'sweat nervously with awkward smiles'],
  ['smug', 'look smug and confident, hands on hips'],
  ['happy', 'laugh happily together with sparkles'],
];

const GROW_PLACES = [
  'In a bright office',
  'In a cozy living room at home',
  'At a cozy cafe table',
  'At a busy restaurant table',
  'Outside on a snowy street',
];

/**
 * Up to `n` panels to draw with leftover quota: every common pair gets each feeling once, pairs
 * first, then the next feeling; places rotate so reused panels don't all look alike.
 */
export function growPlan(
  names: string[],
  n: number,
): (Pick<Art, 'cast' | 'scene'> & { feel: Feel })[] {
  const have = new Set(
    names
      .map(parseLibName)
      .filter((p): p is LibPanel => p !== null)
      .map((p) => `${p.cast.join('-')}_${p.feel}`),
  );
  const plan: (Pick<Art, 'cast' | 'scene'> & { feel: Feel })[] = [];
  let k = names.length;
  for (const [feel, act] of GROW_FEELS)
    for (const cast of GROW_PAIRS) {
      if (plan.length >= n) return plan;
      if (have.has(`${cast.join('-')}_${feel}`)) continue;
      const place = GROW_PLACES[k++ % GROW_PLACES.length]!;
      plan.push({ cast: [...cast], feel, scene: `${place}. Both characters ${act}.` });
    }
  return plan;
}
