import { describe, expect, it } from 'vitest';
import { PLACES } from './places-data.ts';
import { PLACE_REVIEWS } from './places-reviews.ts';

describe('place reviews (#162)', () => {
  it('only covers places that exist', () => {
    const ids = new Set(PLACES.map((p) => p.id));
    for (const id of Object.keys(PLACE_REVIEWS)) expect(ids.has(id), id).toBe(true);
  });

  it('cites where each summary came from, with the date it was read', () => {
    for (const [id, r] of Object.entries(PLACE_REVIEWS)) {
      expect(r.good.length, id).toBeGreaterThan(0);
      expect(r.sources.length, id).toBeGreaterThan(0);
      for (const s of r.sources) expect(s.url, id).toMatch(/^https:\/\//);
      expect(r.checked, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const line of [...r.good, ...(r.watch ?? [])]) expect(line.length, id).toBeLessThan(90);
    }
  });

  it('is merged into the place, so the card can show it', () => {
    const castle = PLACES.find((p) => p.id === 'nagoya-castle');
    expect(castle?.reviews?.good.length).toBeGreaterThan(0);
    expect(Object.keys(PLACE_REVIEWS).length).toBeGreaterThanOrEqual(46);
  });
});
