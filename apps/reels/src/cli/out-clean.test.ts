import { describe, expect, it } from 'vitest';
import { toDelete } from './out-clean.ts';

const H = 3600_000;
const now = 100 * H;

describe('toDelete (#993)', () => {
  it('keeps the newest referenced render of each episode and anything from the last day', () => {
    const entries = [
      { name: 'long-sky-3', mtime: now - 90 * H },
      { name: 'long-sky-4', mtime: now - 50 * H },
      { name: 'long-sea', mtime: now - 80 * H },
      { name: 'long-cold', mtime: now - 70 * H },
      { name: 'long-cold-2', mtime: now - 60 * H },
      { name: 'scratch.mjs', mtime: now - 40 * H },
      { name: 'fresh', mtime: now - 2 * H },
    ];
    const gone = toDelete(
      entries,
      new Set(['long-sea', 'long-sky-3', 'long-sky-4', 'long-cold']),
      now,
    );
    expect(gone.sort()).toEqual(['long-cold-2', 'long-sky-3', 'scratch.mjs']);
  });
  it('treats -v2 as a version of the same episode', () => {
    const gone = toDelete(
      [
        { name: 'long-ginkgo', mtime: now - 90 * H },
        { name: 'long-ginkgo-v2', mtime: now - 80 * H },
      ],
      new Set(['long-ginkgo', 'long-ginkgo-v2']),
      now,
    );
    expect(gone).toEqual(['long-ginkgo']);
  });
});
