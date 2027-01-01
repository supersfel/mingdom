import { describe, expect, it, vi } from 'vitest';
import { renewing } from './renewing.ts';

describe('renewing: a dropped connection is opened again (#1165)', () => {
  const setup = (tries = 4) => {
    let n = 0;
    const open = vi.fn(async () => ++n);
    const close = vi.fn();
    const sleep = vi.fn(async () => {});
    return { open, close, sleep, line: renewing(open, close, { tries, wait: 100, sleep }) };
  };

  it('opens once and reuses it while it works', async () => {
    const { open, close, sleep, line } = setup();
    expect(await line.run(async (c) => `a${c}`)).toBe('a1');
    expect(await line.run(async (c) => `b${c}`)).toBe('b1');
    expect(open).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    line.close();
    expect(close.mock.calls).toEqual([[1]]);
  });

  it('tries again over a new connection, waiting longer each time', async () => {
    const { close, sleep, line } = setup();
    const got = await line.run(async (c, attempt) => {
      if (c < 3) throw new Error('closed');
      return [c, attempt];
    });
    expect(got).toEqual([3, 2]);
    expect(close.mock.calls).toEqual([[1], [2]]);
    expect(sleep.mock.calls).toEqual([[100], [200]]);
  });

  it('gives up with the last error, and never closes the same one twice', async () => {
    const { open, close, line } = setup(3);
    const fail = async (c: number) => Promise.reject(new Error(`closed ${c}`));
    await expect(line.run(fail)).rejects.toThrow('closed 3');
    line.close();
    expect(open).toHaveBeenCalledTimes(3);
    expect(close.mock.calls).toEqual([[1], [2], [3]]);
  });

  it('tries again when opening itself fails', async () => {
    const open = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('no'));
    open.mockResolvedValue('ok');
    const line = renewing(open, () => {}, { tries: 2, wait: 0, sleep: async () => {} });
    expect(await line.run(async (c) => c)).toBe('ok');
  });
});
