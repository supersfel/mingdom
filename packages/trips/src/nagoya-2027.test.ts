import { describe, expect, it } from 'vitest';
import { NAGOYA_2027 as TRIP } from './nagoya-2027.ts';

describe('the Nagoya trip', () => {
  it('runs five days in a row from Jan 12 to Jan 16, 2027', () => {
    const dates = TRIP.days.map((d) => d.date);
    expect(dates).toEqual(['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16']);
  });

  it('has the booked flights on the first and last day', () => {
    expect(TRIP.days[0]!.plan[0]).toMatchObject({ time: '08:00', kind: 'flight' });
    expect(TRIP.days[4]!.plan.some((p) => p.time === '10:55' && p.kind === 'flight')).toBe(true);
  });

  it('gives days 1 to 4 one time slot with 2 to 3 tagged swap options', () => {
    for (const day of TRIP.days.slice(0, 4)) {
      const slots = day.plan.filter((p) => p.options?.length);
      expect(slots.length, day.date).toBe(1);
      const options = slots[0]!.options!;
      expect(options.length, day.date).toBeGreaterThanOrEqual(2);
      expect(options.length, day.date).toBeLessThanOrEqual(3);
      for (const option of options) expect(option.tags.length, option.title).toBeGreaterThan(0);
      expect(slots[0]!.optionsWhen, day.date).toBeTruthy();
    }
  });

  it('keeps plan times in order within each day', () => {
    for (const day of TRIP.days) {
      const times = day.plan.map((p) => p.time).filter(Boolean);
      expect([...times].sort(), day.date).toEqual(times);
    }
  });

  it('marks only the booked flights as fixed for now', () => {
    const fixed = TRIP.days.flatMap((d) => d.plan.filter((p) => p.fixed));
    expect(fixed.map((p) => p.time)).toEqual(['08:00', '10:55']);
    expect(fixed.every((p) => p.kind === 'flight')).toBe(true);
  });

  it('can open every place and option on Google Maps', () => {
    for (const day of TRIP.days) {
      for (const p of day.plan) if (p.kind === 'sight') expect(p.map, p.title).toBeTruthy();
      for (const o of day.plan.flatMap((p) => p.options ?? [])) expect(o.map, o.title).toBeTruthy();
    }
  });

  it('has unique option ids', () => {
    const ids = TRIP.days.flatMap((d) => d.plan.flatMap((p) => p.options ?? []).map((o) => o.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('히쓰마부시 (사용자 2026-12-10 "장어덮밥도 먹어야 하는데")', () => {
  it('is in the first plan for 1/15 lunch, on a day the shop is open, before 오스', async () => {
    const { NAGOYA_2027 } = await import('./nagoya-2027.ts');
    const { recommendedPlaces } = await import('./schedule.ts');
    const { PLACES } = await import('./places-data.ts');
    const { placeStatus } = await import('./places.ts');
    const day = NAGOYA_2027.days.find((d) => d.date === '2027-01-15')!;
    expect(recommendedPlaces(day).slice(0, 2)).toEqual(['houraiken-matsuzakaya', 'osu']);
    const shop = PLACES.find((p) => p.id === 'houraiken-matsuzakaya')!;
    expect(placeStatus(shop, day.date).kind).toBe('open');
  });
});
