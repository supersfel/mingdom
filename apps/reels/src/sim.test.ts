import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fmtCount, fmtHeight, heightAt, planSim, simErrors, type SimScript } from './sim.ts';

const ramen = JSON.parse(readFileSync('sims/0001-ramen.json', 'utf8')) as SimScript;

describe('fmtCount', () => {
  it('reads like Korean numbers, in 만 and 억', () => {
    expect(fmtCount(48)).toBe('48');
    expect(fmtCount(6629)).toBe('6,629');
    expect(fmtCount(15857)).toBe('1만 5,857');
    expect(fmtCount(4_098_000_000)).toBe('40억 9,800만');
    expect(fmtCount(300_000_000)).toBe('3억');
  });
});

describe('fmtHeight', () => {
  it('switches cm → m → km', () => {
    expect(fmtHeight(0.035)).toBe('3.5cm');
    expect(fmtHeight(1.7)).toBe('1.7m');
    expect(fmtHeight(232.4)).toBe('232m');
    expect(fmtHeight(8849)).toBe('8.8km');
    expect(fmtHeight(143_430_000)).toBe('14만 3,430km');
  });
});

describe('planSim', () => {
  const p = planSim(ramen);
  it('fits a Short and keeps the phases in order', () => {
    expect(p.total).toBeGreaterThan(50);
    expect(p.total).toBeLessThan(62);
    expect(p.climbStart).toBeLessThan(p.climbEnd);
    expect(p.climbEnd).toBeLessThan(p.twistStart);
    expect(p.twistEnd).toBeLessThan(p.askStart);
  });

  it('climbs from one item to the whole stack, never down', () => {
    const top = ramen.climb.count * ramen.item.size;
    expect(heightAt(p.climb, p.climbStart)).toBeCloseTo(ramen.item.size, 6);
    expect(heightAt(p.climb, p.climbEnd)).toBeCloseTo(top, 0);
    let last = 0;
    for (let t = p.climbStart; t <= p.climbEnd; t += 0.1) {
      const h = heightAt(p.climb, t);
      expect(h).toBeGreaterThanOrEqual(last - 1e-9);
      last = h;
    }
  });

  it('stops at each landmark it passes', () => {
    for (const stop of ramen.climb.stops) {
      const key = p.climb.find((k) => Math.abs(k.h - stop.at) < 1e-6);
      expect(key, stop.label).toBeTruthy();
    }
  });
});

describe('simErrors', () => {
  it('passes every stocked sim', () => {
    for (const f of readdirSync('sims').filter((x) => x.endsWith('.json'))) {
      const s = JSON.parse(readFileSync(`sims/${f}`, 'utf8')) as SimScript;
      if (s.kind === 'sim') expect(simErrors(s), f).toEqual([]);
    }
  });

  it('wants sources, assumptions and climbing landmarks', () => {
    const bad: SimScript = {
      ...ramen,
      question: ['아주아주아주아주 긴 첫 줄입니다요', '둘'],
      sources: ['하나'],
      assume: [],
      climb: {
        ...ramen.climb,
        stops: [
          ramen.climb.stops[1]!,
          ramen.climb.stops[0]!,
          { at: 1e9, label: '아주 긴 랜드마크 이름' },
        ],
      },
    };
    const errs = simErrors(bad);
    expect(errs.some((e) => e.includes('질문'))).toBe(true);
    expect(errs.some((e) => e.includes('출처'))).toBe(true);
    expect(errs.some((e) => e.includes('가정'))).toBe(true);
    expect(errs.some((e) => e.includes('순서'))).toBe(true);
    expect(errs.some((e) => e.includes('자를 넘어요'))).toBe(true);
  });
});
