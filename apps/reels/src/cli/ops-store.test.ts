import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_STRATEGY } from '../ops.ts';
import {
  listReleases,
  loadHistory,
  loadStrategy,
  readAsset,
  saveBody,
  strategyToUpdate,
  writeAsset,
} from './ops-store.ts';

// Keep test data out of out/ops: the skills read those files.
vi.mock('node:fs/promises', () => ({ mkdir: vi.fn(), writeFile: vi.fn() }));

const notFound = () =>
  Object.assign(new Error('Command failed'), { stderr: 'gh: Not Found (HTTP 404)' });
const offline = async (): Promise<string> => {
  throw Object.assign(new Error('Command failed'), {
    stderr: 'error connecting to api.github.com',
  });
};
/** A release holding these assets (name → content), as `gh api` shows it. */
const holding = (files: Record<string, string>) => async (args: string[]) => {
  const names = Object.keys(files);
  const at = args.find((a) => a.includes('releases/assets/'));
  if (at) return files[names[Number(at.split('/').at(-1)) - 1]!]!;
  return names.map((n, i) => `${i + 1} ${n}\n`).join('');
};

// #616: cloud sessions cannot use `gh release download` (GraphQL is blocked there), only REST.
describe('readAsset (#616)', () => {
  it('reads the asset through the REST API: release by tag → asset id → raw bytes', async () => {
    const calls: string[][] = [];
    const gh = vi.fn(async (args: string[]) => {
      calls.push(args);
      return args.some((a) => a.includes('releases/tags/')) ? '42 strategy.json\n' : '{"perDay":2}';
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

  it('returns null when there is no release yet', async () => {
    const gh = vi.fn(async () => {
      throw notFound();
    });
    expect(await readAsset('strategy.json', gh)).toBeNull();
  });

  // #732: "could not read" must never look like "nothing there yet".
  it('throws when GitHub cannot be read', async () => {
    await expect(readAsset('ops.json', offline)).rejects.toThrow(/ops\.json/);
  });

  it('throws when the asset is listed but its download fails, even with a 404', async () => {
    const gh = async (args: string[]) => {
      if (args.some((a) => a.includes('releases/assets/'))) throw notFound();
      return '42 ops.json\n';
    };
    await expect(readAsset('ops.json', gh)).rejects.toThrow(/ops\.json/);
  });

  it('throws when the file is cut off', async () => {
    await expect(readAsset('ops.json', holding({ 'ops.json': '{"hist' }))).rejects.toThrow(
      /ops\.json/,
    );
  });

  it('uses the backup when an upload was cut off after the old file was deleted', async () => {
    expect(await readAsset('ops.json', holding({ 'ops.json.bak': '{"v":2}' }))).toEqual({ v: 2 });
  });

  it('prefers the file over its backup, whatever the order', async () => {
    const gh = holding({ 'ops.json.bak': '{"v":1}', 'ops.json': '{"v":2}' });
    expect(await readAsset('ops.json', gh)).toEqual({ v: 2 });
  });
});

describe('writeAsset (#732)', () => {
  const uploads = (calls: string[][]) => calls.filter((a) => a[1] === 'upload').map((a) => a[3]);

  it('uploads a backup first: --clobber deletes the old file before sending the new one', async () => {
    const calls: string[][] = [];
    await writeAsset('ops.json', { v: 1 }, async (args) => {
      calls.push(args);
      return '';
    });
    expect(uploads(calls)).toEqual(['out/ops/ops.json.bak', 'out/ops/ops.json']);
  });

  it('leaves the file alone when the backup cannot be uploaded', async () => {
    const calls: string[][] = [];
    const gh = async (args: string[]) => {
      calls.push(args);
      return args[1] === 'upload' ? offline() : '';
    };
    await expect(writeAsset('ops.json', { v: 1 }, gh)).rejects.toThrow();
    expect(uploads(calls)).toEqual(['out/ops/ops.json.bak']);
  });
});

describe('what gets written back (#732)', () => {
  it('loadHistory: empty only when there is no file yet, otherwise the stored days', async () => {
    const day = { date: '2026-12-22', subs: 2, views: 10, views90: 10 };
    expect(await loadHistory(holding({}))).toEqual([]);
    expect(await loadHistory(holding({ 'ops.json': JSON.stringify({ history: [day] }) }))).toEqual([
      day,
    ]);
  });

  it('loadHistory: refuses an unreadable or odd file instead of starting over', async () => {
    await expect(loadHistory(offline)).rejects.toThrow();
    await expect(loadHistory(holding({ 'ops.json': '{"history":null}' }))).rejects.toThrow(
      /history/,
    );
  });

  it('strategyToUpdate: the default only when there is no file yet', async () => {
    expect(await strategyToUpdate(holding({}))).toEqual(DEFAULT_STRATEGY);
    expect((await strategyToUpdate(holding({ 'strategy.json': '{"perDay":3}' }))).perDay).toBe(3);
  });

  it('strategyToUpdate: refuses an unreadable or broken file, so the decision log survives', async () => {
    await expect(strategyToUpdate(offline)).rejects.toThrow();
    await expect(strategyToUpdate(holding({ 'strategy.json': '{"perDay":99}' }))).rejects.toThrow(
      /perDay/,
    );
  });
});

describe('listReleases (#730)', () => {
  it('reads every page, not just the newest 100', async () => {
    const gh = vi.fn(async (_args: string[]) => '[[{"tag_name":"a"}],[{"tag_name":"b"}]]');
    expect(await listReleases(gh)).toEqual([{ tag_name: 'a' }, { tag_name: 'b' }]);
    expect(gh.mock.calls[0]![0]).toEqual(expect.arrayContaining(['--paginate', '--slurp']));
  });
});

describe('loadStrategy (#616)', () => {
  it('says so on stderr when it falls back to the default strategy', async () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await loadStrategy(offline)).toEqual(DEFAULT_STRATEGY);
    expect(warn.mock.calls.flat().join(' ')).toMatch(/strategy\.json.*기본/);
    warn.mockRestore();
  });
});

describe('saveBody (#735)', () => {
  const wait = vi.fn(async (_ms: number) => {});

  it('tries again when GitHub fails for a moment', async () => {
    let n = 0;
    const gh = vi.fn(async (_args: string[]) => (++n < 3 ? offline() : ''));
    await saveBody(7, 'text', gh, wait);
    expect(gh).toHaveBeenCalledTimes(3);
    expect(gh.mock.calls[2]![0]).toEqual(
      expect.arrayContaining(['repos/supersfel/mingdom/releases/7', 'body=text']),
    );
  });

  it('gives up loudly after 4 tries', async () => {
    const gh = vi.fn(offline);
    await expect(saveBody(7, 'text', gh, wait)).rejects.toThrow();
    expect(gh).toHaveBeenCalledTimes(4);
  });
});
