import { describe, expect, it } from 'vitest';
import { TRIPS } from './index.ts';

describe('TRIPS', () => {
  it('has the Nagoya trip', () => {
    expect(TRIPS.map((t) => t.id)).toContain('nagoya-2027');
  });

  it('gives every trip a unique id, a title and at least one day', () => {
    expect(new Set(TRIPS.map((t) => t.id)).size).toBe(TRIPS.length);
    for (const t of TRIPS) {
      expect(t.title).toBeTruthy();
      expect(t.days.length).toBeGreaterThan(0);
    }
  });
});
