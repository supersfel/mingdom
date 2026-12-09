import { describe, expect, it } from 'vitest';
import { tripAddress, tripFromAddress } from './trip-address.ts';

describe('trip address (#347)', () => {
  it('writes the open trip, view and day after #projects/travel', () => {
    expect(tripAddress(null)).toBe('#projects/travel');
    expect(tripAddress({ id: 'nagoya-2027', view: 'plan', day: 0 })).toBe(
      '#projects/travel/nagoya-2027/plan/1',
    );
    expect(tripAddress({ id: 'nagoya-2027', view: 'places', day: 2 })).toBe(
      '#projects/travel/nagoya-2027/places/3',
    );
  });

  it('reads it back, falling back to the plan and no day', () => {
    expect(tripFromAddress('#projects/travel/nagoya-2027/places/3')).toEqual({
      id: 'nagoya-2027',
      view: 'places',
      day: 2,
    });
    // No day: the screen picks (today, during the trip).
    expect(tripFromAddress('#projects/travel/nagoya-2027')).toEqual({
      id: 'nagoya-2027',
      view: 'plan',
      day: null,
    });
    expect(tripFromAddress('#projects/travel/nagoya-2027/oops/x')).toEqual({
      id: 'nagoya-2027',
      view: 'plan',
      day: null,
    });
  });

  it('is empty outside a trip', () => {
    expect(tripFromAddress('#projects/travel')).toBeNull();
    expect(tripFromAddress('#projects/reels/x')).toBeNull();
    expect(tripFromAddress('')).toBeNull();
  });
});
