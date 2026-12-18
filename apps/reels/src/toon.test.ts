import { describe, expect, it } from 'vitest';
import { checkScript, SAMPLES } from './script.ts';
import { artPrompt, CAST, castOf, isCastId, toonErrors, toonView, voteSides } from './toon.ts';

describe('cast (#545: 귀여운 과일·야채 캐릭터를 썰마다 골라 쓴다)', () => {
  it('has the eight characters the user picked, each with a Korean name and a fixed look', () => {
    expect(Object.keys(CAST).sort()).toEqual(
      [
        'avocado',
        'broccoli',
        'carrot',
        'onion',
        'peach',
        'potato',
        'strawberry',
        'tangerine',
      ].sort(),
    );
    for (const c of Object.values(CAST)) {
      expect(c.name).toMatch(/[가-힣]/);
      expect(c.look).toMatch(/^[ -~]+$/);
      expect(c.persona).toMatch(/[가-힣]/);
    }
    expect(isCastId('potato')).toBe(true);
    expect(isCastId('banana')).toBe(false);
    expect(castOf('strawberry').name).toBe('딸기');
  });
});

describe('artPrompt', () => {
  it('names each character by its fixed look, left to right, and asks for no text', () => {
    const p = artPrompt({ cast: ['strawberry', 'broccoli'], scene: 'at a cafe table, she pouts' });
    expect(p).toContain(CAST.strawberry.look);
    expect(p).toContain(CAST.broccoli.look);
    expect(p.indexOf('LEFT')).toBeLessThan(p.indexOf('RIGHT'));
    expect(p.indexOf(CAST.strawberry.look)).toBeLessThan(p.indexOf(CAST.broccoli.look));
    expect(p).toContain('at a cafe table, she pouts');
    expect(p).toMatch(/no text/i);
    // 12/18 회식 컷: 간판에 엉터리 한글이 그려짐 → 간판·화면은 비워 두라고 한다
    expect(p).toMatch(/signs?[^.]*blank/i);
  });

  it('puts a single character in the center', () => {
    const p = artPrompt({ cast: ['potato'], scene: 'sweating at his desk' });
    expect(p).toContain('CENTER');
    expect(p).not.toContain('LEFT');
  });
});

describe('toon scripts', () => {
  it('the sample passes every check', () => {
    expect(checkScript(SAMPLES.toon)).toEqual([]);
  });

  it('needs art on every line, a known cast and short bubbles from someone in the panel', () => {
    const s = structuredClone(SAMPLES.toon);
    delete s.lines[0]!.art;
    expect(toonErrors(s).join()).toMatch(/컷마다 그림/);

    const t = structuredClone(SAMPLES.toon);
    t.lines[1]!.art!.cast = ['banana' as never];
    expect(toonErrors(t).join()).toMatch(/캐릭터/);

    const u = structuredClone(SAMPLES.toon);
    u.lines[1]!.art!.bubbles = [{ who: 'onion', text: '안녕' }];
    expect(toonErrors(u).join()).toMatch(/말풍선/);

    const v = structuredClone(SAMPLES.toon);
    v.lines[1]!.art!.bubbles = [{ who: v.lines[1]!.art!.cast[0]!, text: '가'.repeat(30) }];
    expect(toonErrors(v).join()).toMatch(/말풍선/);
  });

  it('keeps the scene in English (the drawing model reads English) and 3~5 panels', () => {
    const s = structuredClone(SAMPLES.toon);
    s.lines[0]!.art!.scene = '카페에서 삐짐';
    expect(toonErrors(s).join()).toMatch(/영어/);

    const t = structuredClone(SAMPLES.toon);
    t.lines = t.lines.slice(0, 2);
    expect(toonErrors(t).join()).toMatch(/3~5컷/);
  });
});

describe('toonView / voteSides', () => {
  it('hook shows the first panel, take keeps the last, vote and outro show the vote board', () => {
    expect(toonView(3, 'hook')).toEqual({ panel: 0 });
    expect(toonView(3, 'line1')).toEqual({ panel: 1 });
    expect(toonView(3, 'take')).toEqual({ panel: 2 });
    expect(toonView(3, 'vote')).toEqual({ vote: true });
    expect(toonView(3, 'outro')).toEqual({ vote: true });
  });

  it('puts the first panel’s two characters on the 1 and 2 cards', () => {
    expect(voteSides(SAMPLES.toon)).toEqual(['strawberry', 'broccoli']);
    const one = structuredClone(SAMPLES.toon);
    one.lines[0]!.art!.cast = ['potato'];
    expect(voteSides(one)).toEqual([]);
  });
});
