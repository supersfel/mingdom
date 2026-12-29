import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkScript, type Script } from './script.ts';
import { nextStock } from './stock.ts';

const item = (file: string, title: string) => ({ file, title });

describe('nextStock (#749)', () => {
  const list = [item('0002-b.json', '둘'), item('0001-a.json', '하나'), item('0003-c.json', '셋')];
  it('takes the oldest story that never went out, and counts what is left', () => {
    expect(nextStock(list, [])).toEqual({ next: '0001-a.json', left: 3 });
    expect(nextStock(list, ['하나', '다른 릴스'])).toEqual({ next: '0002-b.json', left: 2 });
  });
  it('compares titles without caring about spaces', () => {
    expect(nextStock([item('1.json', '한  번 ')], ['한 번'])).toEqual({ next: null, left: 0 });
  });
  it('leaves out what is on hold (#1023)', () => {
    const held = { ...item('0001.json', '라면'), hold: '어림 크기' };
    expect(nextStock([held, item('0002.json', '출생')], [])).toEqual({
      next: '0002.json',
      left: 1,
    });
  });
  it('has none when empty', () => expect(nextStock([], [])).toEqual({ next: null, left: 0 }));
});

describe('stock/', () => {
  const dir = new URL('../stock/', import.meta.url);
  const all = readdirSync(dir).filter((f) => f.endsWith('.json'));
  const read = (f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Script;
  it.each(all)('%s can be made as it is', (f) => {
    expect(read(f).format).toBe('life');
    expect(checkScript(read(f))).toEqual([]);
  });
  it('tells each person once', () => {
    const who = all.map((f) => read(f).who);
    expect(new Set(who).size).toBe(who.length);
  });
});
