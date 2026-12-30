import { describe, expect, it } from 'vitest';
import type { LonLat } from './geo.ts';
import { checkLong, SAMPLE_LONG } from './long.ts';
import { mapCredits, roadPairs, roadPath, roadsOf, simplify } from './roads.ts';

const box = { west: 127, east: 129, south: 37, north: 38 };

describe('simplify', () => {
  it('drops points on a straight stretch and keeps the bends and both ends', () => {
    const line: LonLat[] = [
      [0, 0],
      [1, 0.0001],
      [2, 0],
      [2, 2],
    ];
    expect(simplify(line, 0.01)).toEqual([
      [0, 0],
      [2, 0],
      [2, 2],
    ]);
  });
  it('leaves two points alone', () => {
    expect(
      simplify(
        [
          [0, 0],
          [1, 1],
        ],
        5,
      ),
    ).toHaveLength(2);
  });
});

describe('roadsOf', () => {
  const way = (ref: string, geometry: { lat: number; lon: number }[], highway = 'trunk') => ({
    type: 'way',
    tags: { ref, highway },
    geometry,
  });
  const g = [
    { lat: 37.5, lon: 127.123456 },
    { lat: 37.6, lon: 128 },
  ];
  it('takes the ways of one road number, also where two roads share the way', () => {
    const lines = roadsOf([way('44;46', g), way('60', g), way('446', g)], '46');
    expect(lines).toEqual([
      [
        [127.1235, 37.5],
        [128, 37.6],
      ],
    ]);
  });
  it('leaves ramps out', () => {
    expect(roadsOf([way('60', g, 'motorway_link')], 'E60')).toEqual([]);
  });
  it('tells expressway 60 from another road with that number', () => {
    const ways = [way('60', g, 'motorway'), way('60', g, 'primary'), way('60', g, 'primary')];
    expect(roadsOf(ways, 'E60')).toHaveLength(1);
    expect(roadsOf(ways, '60')).toHaveLength(2);
  });
});

describe('roads that are not built yet', () => {
  const g = [
    { lat: 35, lon: 128.6 },
    { lat: 35.1, lon: 128.7 },
  ];
  const way = (highway: string) => ({ type: 'way', tags: { ref: '5', highway }, geometry: g });
  const ways = [way('trunk'), way('trunk'), way('proposed'), way('construction')];
  it('are never drawn as a road one can drive', () => {
    expect(roadsOf(ways, '5')).toHaveLength(2);
    expect(roadsOf([way('proposed')], '5')).toEqual([]);
  });
  it('can be asked for on their own', () => {
    expect(roadsOf(ways, 'P5')).toHaveLength(2);
    expect(roadsOf([way('trunk')], 'P5')).toEqual([]);
    expect(roadPairs(['P5', '35,128,36,129'])).toEqual([{ ref: 'P5', box: '35,128,36,129' }]);
  });
});

describe('roadPath', () => {
  it('draws open lines in the frame', () => {
    expect(
      roadPath(
        box,
        [
          [
            [127, 38],
            [129, 37],
          ],
        ],
        200,
        100,
      ),
    ).toBe('M0 0L200 100');
  });
  it('skips lines that are out of the frame', () => {
    expect(
      roadPath(
        box,
        [
          [
            [120, 30],
            [121, 31],
          ],
        ],
        200,
        100,
      ),
    ).toBe('');
  });
});

describe('mapCredits', () => {
  const view = { lat: 37.9, lon: 128, span: 2 };
  it('names only the sources a video really used', () => {
    const sat = mapCredits([{ kind: 'region', view, areas: ['KOR'] }]).join();
    expect(sat).toContain('Blue Marble');
    expect(sat).toContain('geoBoundaries');
    expect(sat).not.toContain('OpenStreetMap');
    const road = mapCredits([
      { kind: 'region', view, terrain: true, roads: [{ file: 'x' }] },
    ]).join();
    expect(road).toContain('OpenStreetMap');
    expect(road).toContain('ASTER GDEM');
    expect(road).not.toContain('Blue Marble');
    expect(road).not.toContain('geoBoundaries');
  });
});

describe('roads in a script', () => {
  const errors = (roads: unknown) => {
    const s = structuredClone(SAMPLE_LONG);
    s.chapters[0]!.lines[0] = {
      say: '가'.repeat(40),
      chart: { kind: 'region', view: { lat: 37.9, lon: 128, span: 2 }, terrain: true, roads },
    } as never;
    return checkLong(s).filter((e) => e.startsWith('1장 1줄'));
  };
  it('names files in long/roads and nothing else', () => {
    expect(errors([{ file: 'seoul-yangyang', color: 'old' }])).toEqual([]);
    expect(errors([{ file: 'masan-geoje-plan', color: 'plan' }])).toEqual([]);
    expect(errors([{ file: '../secrets' }]).join()).toContain('roads');
    expect(errors([{ file: 'a', color: 'pink' }]).join()).toContain('roads');
  });
});

describe('roadPairs', () => {
  it('reads one or more road numbers, each with its box', () => {
    expect(roadPairs(['44', '37.6,127.8,38.1,128.2', 'E60', '37,127,38,129'])).toEqual([
      { ref: '44', box: '37.6,127.8,38.1,128.2' },
      { ref: 'E60', box: '37,127,38,129' },
    ]);
  });
  it('refuses anything else, as it goes into a query', () => {
    expect(roadPairs([])).toBeNull();
    expect(roadPairs(['44'])).toBeNull();
    expect(roadPairs(['44"];out;', '37,127,38,129'])).toBeNull();
    expect(roadPairs(['44', '37,127,38'])).toBeNull();
  });
});
