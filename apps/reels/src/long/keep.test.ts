import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eachLimit, keep, lazyEach, noteKept } from './keep.ts';

let dir: string;
beforeEach(async () => void (dir = await mkdtemp(join(tmpdir(), 'keep-'))));
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('keep: downloads and voice clips are made once (#821)', () => {
  const make = (log: string[], body: string) => async () => {
    log.push(body);
    return { data: Buffer.from(body), ext: 'mp3', meta: { words: [body] } };
  };

  it('makes a thing once, then gives the kept file and its notes', async () => {
    const log: string[] = [];
    const a = await keep(dir, 'voice|안녕', make(log, 'one'));
    const b = await keep(dir, 'voice|안녕', make(log, 'two'));
    expect(log).toEqual(['one']);
    expect(b).toEqual(a);
    expect(b.meta).toEqual({ words: ['one'] });
    expect(await readFile(b.file, 'utf8')).toBe('one');
  });

  it('makes different keys apart', async () => {
    const log: string[] = [];
    await keep(dir, 'a', make(log, 'one'));
    await keep(dir, 'b', make(log, 'two'));
    expect(log).toEqual(['one', 'two']);
  });

  it('makes it again when the kept file is gone or the notes are broken', async () => {
    const log: string[] = [];
    const a = await keep(dir, 'a', make(log, 'one'));
    await rm(a.file);
    await keep(dir, 'a', make(log, 'two'));
    await writeFile(a.file.replace(/\.mp3$/, '.json'), '{');
    await keep(dir, 'a', make(log, 'three'));
    expect(log).toEqual(['one', 'two', 'three']);
  });

  it('keeps nothing when making fails', async () => {
    const log: string[] = [];
    await expect(keep(dir, 'a', () => Promise.reject(new Error('끊김')))).rejects.toThrow('끊김');
    await keep(dir, 'a', make(log, 'one'));
    expect(log).toEqual(['one']);
  });
});

describe('eachLimit', () => {
  it('runs at most n at once and keeps the order of results', async () => {
    let now = 0;
    let most = 0;
    const out = await eachLimit([30, 5, 20, 1, 10], 2, async (ms, i) => {
      most = Math.max(most, ++now);
      await new Promise((done) => setTimeout(done, ms));
      now--;
      return `${i}:${ms}`;
    });
    expect(most).toBe(2);
    expect(out).toEqual(['0:30', '1:5', '2:20', '3:1', '4:10']);
  });

  it('stops starting more after a failure', async () => {
    const seen: number[] = [];
    await expect(
      eachLimit([0, 1, 2, 3], 1, async (n) => {
        seen.push(n);
        if (n === 1) throw new Error('끊김');
      }),
    ).rejects.toThrow('끊김');
    expect(seen).toEqual([0, 1]);
  });
});

describe('noteKept: a wrong credit is corrected without a new download (#950)', () => {
  it('changes only the given note of a kept file', async () => {
    const made = async () => ({
      data: Buffer.from('p'),
      ext: 'jpg',
      meta: { credit: 'wrong', ratio: 1.5 },
    });
    await keep(dir, 'photo|a', made);
    expect(await noteKept(dir, 'photo|a', { credit: 'right' })).toBe(true);
    const again = vi.fn(made);
    const kept = await keep(dir, 'photo|a', again);
    expect(kept.meta).toEqual({ credit: 'right', ratio: 1.5 });
    expect(await readFile(kept.file, 'utf8')).toBe('p');
    expect(again).not.toHaveBeenCalled();
  });
  it('says so when nothing is kept', async () => {
    expect(await noteKept(dir, 'photo|b', { credit: 'x' })).toBe(false);
  });
});

describe('lazyEach: one connection per worker, opened when first needed', () => {
  it('opens each worker once', async () => {
    const open = vi.fn(async (w: number) => `c${w}`);
    const c = lazyEach(open);
    expect(await Promise.all([c.get(1), c.get(1), c.get(2)])).toEqual(['c1', 'c1', 'c2']);
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('lists only the opened ones when the first worker opened none (#844)', async () => {
    const c = lazyEach(async (w: number) => `c${w}`);
    await c.get(2);
    expect(await c.opened()).toEqual(['c2']);
  });

  it('leaves out the ones that failed to open', async () => {
    const c = lazyEach(async (w: number) => {
      if (w === 0) throw new Error('no');
      return `c${w}`;
    });
    await expect(c.get(0)).rejects.toThrow('no');
    await c.get(1);
    expect(await c.opened()).toEqual(['c1']);
  });
});
