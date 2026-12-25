import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { sceneImage, sceneName } from './long-art.ts';

describe('AI scenes for long-form (#780)', () => {
  it('names a scene by its prompt, so a redraw is never needed', () => {
    expect(sceneName('a b')).toBe(sceneName('a b'));
    expect(sceneName('a b')).not.toBe(sceneName('a c'));
    expect(sceneName('a b')).toMatch(/^[0-9a-f]{16}\.jpg$/);
  });
  it('draws only what is not drawn yet (the next round picks up after the daily limit)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'scene-'));
    const draw = vi.fn(async () => Buffer.from('new'));
    await writeFile(join(dir, sceneName('old')), 'old');
    expect(await readFile(await sceneImage('old', { dir, draw }), 'utf8')).toBe('old');
    expect(await readFile(await sceneImage('fresh', { dir, draw }), 'utf8')).toBe('new');
    expect(draw).toHaveBeenCalledTimes(1);
  });
});
