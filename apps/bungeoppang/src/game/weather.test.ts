import { describe, expect, it, vi } from 'vitest';
vi.unmock('./weather.ts');
import { payFor } from './economy.ts';
import { WEATHERS, weatherOf } from './weather.ts';
import { customerEveryMs, newGame } from './state.ts';
import type { Bread, Order } from './types.ts';

const days = Array.from({ length: 120 }, (_, i) =>
  new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
);

describe('weather', () => {
  it('is the same all day, and decided by the date alone', () => {
    expect(weatherOf('2026-12-03')).toBe(weatherOf('2026-12-03'));
  });

  it('every kind shows up over time, sunny most often', () => {
    const count = new Map<string, number>();
    for (const d of days) count.set(weatherOf(d).id, (count.get(weatherOf(d).id) ?? 0) + 1);
    for (const w of WEATHERS) expect(count.get(w.id) ?? 0).toBeGreaterThan(0);
    const sunny = count.get('sunny') ?? 0;
    for (const w of WEATHERS)
      if (w.id !== 'sunny') expect(sunny).toBeGreaterThan(count.get(w.id) ?? 0);
  });

  it('rain slows customers down and a festival brings them sooner', () => {
    const at = (id: string) => {
      const g = newGame();
      const day = days.find((d) => weatherOf(d).id === id)!;
      return customerEveryMs({ ...g, stats: { ...g.stats, day } });
    };
    expect(at('rain')).toBeGreaterThan(at('sunny'));
    expect(at('festival')).toBeLessThan(at('sunny'));
  });

  it('a cold snap makes breads sell for more', () => {
    const order: Order = {
      id: 1,
      filling: 'redBean',
      count: 1,
      arrivedAt: 0,
      patienceMs: 1,
      face: 0,
    };
    const b: Bread[] = [{ id: 1, filling: 'redBean', doneness: 'perfect' }];
    const normal = payFor(order, b).pay;
    expect(payFor(order, b, 0, 0, 1.15).pay).toBeGreaterThan(normal);
  });
});

describe('weather and the till', () => {
  it('a cold-day sale pays more than a sunny-day sale', async () => {
    const { serve } = await import('./state.ts');
    const cold = days.find((d) => weatherOf(d).id === 'cold')!;
    const sunny = days.find((d) => weatherOf(d).id === 'sunny')!;
    const run = (day: string) => {
      const g = newGame();
      const order: Order = {
        id: 1,
        filling: 'pizza',
        count: 1,
        arrivedAt: 0,
        patienceMs: 1,
        face: 0,
      };
      const bread: Bread = { id: 1, filling: 'pizza', doneness: 'perfect' };
      return serve({ ...g, stats: { ...g.stats, day }, customers: [order], tray: [bread] }, 1, [1])
        .money;
    };
    expect(run(cold)).toBeGreaterThan(run(sunny));
  });
});
