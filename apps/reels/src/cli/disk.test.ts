import { expect, it } from 'vitest';
import { needRoom, roomError } from './disk.ts';

const GB = 1024 ** 3;

// 2026-12-29: Windows' page file grew as a game started, 16 GB free became 8.2 within the hour.
it('stops a render when less than 10 GB is free, and says how much is left', () => {
  expect(roomError(8.2 * GB)).toContain('8.2GB');
});

it('lets a render start from 10 GB up', () => {
  expect(roomError(10 * GB)).toBeNull();
  expect(roomError(16 * GB)).toBeNull();
});

it('checks the disk the output goes to', async () => {
  const asked: string[] = [];
  const free = async (dir: string) => {
    asked.push(dir);
    return 2 * GB;
  };
  await expect(needRoom('D:/out/long-x', free)).rejects.toThrow('2.0GB');
  expect(asked).toEqual(['D:/out/long-x']);
});

it('does not block a render when free space cannot be read', async () => {
  const free = async () => {
    throw new Error('EPERM');
  };
  await expect(needRoom('out', free)).resolves.toBeUndefined();
});

it('reads the free space of a folder that does not exist yet', async () => {
  const { freeBytes } = await import('./disk.ts');
  expect(await freeBytes('out/not-made-yet/deeper')).toBeGreaterThan(0);
});
