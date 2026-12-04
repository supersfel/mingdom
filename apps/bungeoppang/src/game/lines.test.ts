import { describe, expect, it } from 'vitest';
import { FAREWELLS, farewell } from './lines.ts';

const base = {
  face: 0,
  regular: 0,
  perfect: false,
  bulk: false,
  edgeMatched: false,
  weather: 'sunny',
} as const;
const seq = (...n: number[]) => {
  let i = 0;
  return () => n[i++ % n.length]!;
};

describe('farewell lines', () => {
  it('has plenty of plain thank-yous so they do not repeat quickly', () => {
    expect(FAREWELLS.plain.length).toBeGreaterThanOrEqual(40);
    expect(new Set(FAREWELLS.plain).size).toBe(FAREWELLS.plain.length);
  });

  it('every group is big and has no duplicate lines', () => {
    const groups: (readonly string[])[] = [
      FAREWELLS.perfect,
      FAREWELLS.bulk,
      FAREWELLS.edge,
      FAREWELLS.angry,
      ...Object.values(FAREWELLS.weather),
      ...FAREWELLS.regular,
    ];
    for (const g of groups) {
      expect(g.length).toBeGreaterThanOrEqual(6);
      expect(new Set(g).size).toBe(g.length);
    }
  });

  it('picks a different line for a different roll', () => {
    const a = farewell({ ...base }, () => 0);
    const b = farewell({ ...base }, () => 0.99);
    expect(a).not.toBe(b);
  });

  it('an unhappy customer grumbles instead of thanking', () => {
    const t = farewell({ ...base, angry: true }, () => 0.3);
    expect(FAREWELLS.angry as readonly string[]).toContain(t);
  });

  it('a regular sometimes says something only they would', () => {
    const lines = new Set<string>();
    for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.99])
      lines.add(farewell({ ...base, face: 2, regular: 1 }, seq(r, 0)));
    expect([...lines].some((l) => (FAREWELLS.regular[2] as readonly string[]).includes(l))).toBe(
      true,
    );
  });

  it('a big order, a just-right bread and a matched edge each have their own line', () => {
    expect(FAREWELLS.bulk as readonly string[]).toContain(
      farewell({ ...base, bulk: true }, seq(0, 0)),
    );
    expect(FAREWELLS.edge as readonly string[]).toContain(
      farewell({ ...base, edgeMatched: true }, seq(0, 0)),
    );
    expect(FAREWELLS.perfect as readonly string[]).toContain(
      farewell({ ...base, perfect: true }, seq(0, 0)),
    );
  });

  it('weather gets a mention now and then', () => {
    expect(FAREWELLS.weather.cold as readonly string[]).toContain(
      farewell({ ...base, weather: 'cold' }, seq(0, 0)),
    );
  });

  it('always returns a non-empty line', () => {
    for (let i = 0; i < 200; i++) {
      const t = farewell(
        { ...base, face: i % 4, regular: i % 4, perfect: i % 2 === 0 },
        Math.random,
      );
      expect(t.length).toBeGreaterThan(0);
    }
  });
});
