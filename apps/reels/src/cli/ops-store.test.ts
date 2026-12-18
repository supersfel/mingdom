import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_STRATEGY } from '../ops.ts';
import { loadStrategy, readAsset } from './ops-store.ts';

// #616: cloud sessions cannot use `gh release download` (GraphQL is blocked there), only REST.
describe('readAsset (#616)', () => {
  it('reads the asset through the REST API: release by tag → asset id → raw bytes', async () => {
    const calls: string[][] = [];
    const gh = vi.fn(async (args: string[]) => {
      calls.push(args);
      return args.some((a) => a.includes('releases/tags/')) ? '42\n' : '{"perDay":2}';
    });
    expect(await readAsset('strategy.json', gh)).toEqual({ perDay: 2 });
    expect(calls[0]).toContain('repos/supersfel/mingdom/releases/tags/reels-ops');
    expect(calls[1]).toContain('repos/supersfel/mingdom/releases/assets/42');
    expect(calls[1]).toContain('Accept: application/octet-stream');
  });

  it('returns null when the release has no such asset yet', async () => {
    const gh = vi.fn(async () => '');
    expect(await readAsset('strategy.json', gh)).toBeNull();
    expect(gh).toHaveBeenCalledTimes(1);
  });

  it('returns null when gh fails', async () => {
    const gh = vi.fn(async () => {
      throw new Error('HTTP 403');
    });
    expect(await readAsset('strategy.json', gh)).toBeNull();
  });
});

describe('loadStrategy (#616)', () => {
  it('says so on stderr when it falls back to the default strategy', async () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gh = vi.fn(async () => {
      throw new Error('HTTP 403');
    });
    expect(await loadStrategy(gh)).toEqual(DEFAULT_STRATEGY);
    expect(warn.mock.calls.flat().join(' ')).toMatch(/strategy\.json.*기본/);
    warn.mockRestore();
  });
});
