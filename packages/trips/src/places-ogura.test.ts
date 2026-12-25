import { describe, expect, it } from 'vitest';
import { PLACES } from './places-data.ts';

describe('오구라 토스트 (#569, 사용자 2026-12-17 "오구라 토스트도 한번 먹고 싶다")', () => {
  const ogura = PLACES.filter((p) => /오구라 토스트/.test(p.name));
  it('offers a place on the Osu day and one by Nagoya Station', () => {
    expect(ogura.map((p) => p.id).sort()).toEqual(['compal-meichika', 'compal-osu']);
    expect(ogura.find((p) => p.id === 'compal-osu')!.slot).toBe('morning');
  });
  it('names a branch that is open: 메이치카점 closed for good (#778)', () => {
    expect(ogura.map((p) => p.ja).join()).toContain('サンロード店');
    expect(PLACES.some((p) => /メイチカ店|메이치카점/.test(p.ja + p.name))).toBe(false);
  });
  it('gives each one hours, an official or guide source, and a GSI or OpenStreetMap coordinate', () => {
    for (const p of ogura) {
      expect(p.hours).toMatch(/8:00/);
      expect(p.sources?.length).toBeGreaterThan(0);
      expect(p.coord?.source).toMatch(/gsi\.go\.jp|openstreetmap\.org/);
    }
  });
});

describe('오구라 토스트를 언제 먹을지', () => {
  it('suggests it on 1/15 at the Osu shopping street, after lunch', async () => {
    const { NAGOYA_2027 } = await import('./nagoya-2027.ts');
    const { recommendedPlaces } = await import('./schedule.ts');
    const day = NAGOYA_2027.days.find((d) => d.date === '2027-01-15')!;
    expect(recommendedPlaces(day)).toContain('compal-osu');
  });
});
