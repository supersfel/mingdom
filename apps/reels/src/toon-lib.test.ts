import { describe, expect, it } from 'vitest';
import {
  feelOf,
  GROW_PAIRS,
  growPlan,
  libName,
  parseLibName,
  pickPanels,
  placeOf,
} from './toon-lib.ts';

describe('toon panel library (#633: toon never stops on the free image quota)', () => {
  it('reads the feeling and the place from the English scene', () => {
    expect(feelOf('She crosses her arms and pouts with an anger mark.')).toBe('angry');
    expect(feelOf('He looks sad with a tiny tear.')).toBe('sad');
    expect(feelOf('stands holding a coffee, sweating nervously')).toBe('nervous');
    expect(feelOf('stunned with wide eyes')).toBe('shock');
    expect(feelOf('grins and gives a thumbs up, excited')).toBe('happy');
    expect(feelOf('puts hands on hips, confident and cheeky')).toBe('smug');
    expect(feelOf('sits on a bench')).toBe('calm');
    expect(placeOf('Bright office in the morning.')).toBe('office');
    expect(placeOf('At a cozy cafe table')).toBe('cafe');
    expect(placeOf('Outside a barbecue restaurant at night')).toBe('restaurant');
    expect(placeOf('floating in space')).toBe('any');
  });

  it('names a panel by cast, feeling and place, and reads it back', () => {
    const art = {
      cast: ['carrot', 'potato'] as const,
      scene: 'Bright office. He is sweating nervously.',
    };
    const name = libName({ ...art, cast: [...art.cast] }, '202612181140', 2);
    expect(name).toBe('p_carrot-potato_nervous_office_202612181140-2.jpg');
    expect(parseLibName(name)).toEqual({
      name,
      cast: ['carrot', 'potato'],
      feel: 'nervous',
      place: 'office',
    });
    expect(parseLibName('cast-carrot.jpg')).toBeNull();
  });

  it('picks the closest stored panel for each needed one, never the same twice', () => {
    const lib = [
      'p_carrot-potato_happy_street_1-0.jpg',
      'p_carrot-potato_nervous_office_1-1.jpg',
      'p_potato-carrot_sad_office_1-2.jpg',
      'p_strawberry-broccoli_angry_cafe_2-0.jpg',
      'p_potato_sad_home_3-0.jpg',
    ];
    const picks = pickPanels(lib, [
      { cast: ['carrot', 'potato'], scene: 'In the office, he sweats nervously.' },
      { cast: ['carrot', 'potato'], scene: 'In the office, he sweats nervously.' },
      { cast: ['potato'], scene: 'At home, sad with a tear.' },
    ]);
    expect(picks).toEqual([
      'p_carrot-potato_nervous_office_1-1.jpg',
      'p_carrot-potato_happy_street_1-0.jpg',
      'p_potato_sad_home_3-0.jpg',
    ]);
  });

  it('gives null for a panel whose characters are not in the library', () => {
    const lib = ['p_carrot-potato_happy_street_1-0.jpg'];
    expect(pickPanels(lib, [{ cast: ['peach'], scene: 'crying at home' }])).toEqual([null]);
  });
});

describe('growing the library with leftover quota (#633)', () => {
  it('plans panels for the pairs and feelings the library has least of', () => {
    const plan = growPlan([], 3);
    expect(plan).toHaveLength(3);
    // Different pairs first, so every common pair gets a panel before any gets a second.
    expect(new Set(plan.map((p) => p.cast.join('-'))).size).toBe(3);
    for (const p of plan) {
      expect(p.cast.length).toBeGreaterThanOrEqual(1);
      expect(feelOf(p.scene)).toBe(p.feel);
      expect(placeOf(p.scene)).not.toBe('any');
    }
  });

  it('skips what is already stored and moves on to a new feeling', () => {
    const first = growPlan([], 1)[0]!;
    const name = libName(first, '202612190000', 0);
    const next = growPlan([name], GROW_PAIRS.length);
    expect(
      next.some((p) => p.cast.join('-') === first.cast.join('-') && p.feel === first.feel),
    ).toBe(false);
  });
});

describe('short library (#663: onion-peach had 2 panels, the toon needed 3 and failed)', () => {
  it('reuses a matching panel rather than giving up, never twice in a row', () => {
    const names = [
      'p_onion-peach_angry_home_202612200000-0.jpg',
      'p_onion-peach_shock_home_202612200000-1.jpg',
    ];
    const arts = [
      { cast: ['onion', 'peach'], scene: 'angry at home' },
      { cast: ['onion', 'peach'], scene: 'shocked at home' },
      { cast: ['onion', 'peach'], scene: 'angry at home again' },
    ] as Parameters<typeof pickPanels>[1];
    const picked = pickPanels(names, arts);
    expect(picked.every(Boolean)).toBe(true);
    expect(picked[2]).not.toBe(picked[1]);
  });
});
