import { beforeEach, describe, expect, it, vi } from 'vitest';

const renderStill = vi.hoisted(() => vi.fn());
vi.mock('@remotion/bundler', () => ({ bundle: async () => 'url' }));
vi.mock('@remotion/renderer', () => ({
  renderMedia: async () => undefined,
  renderStill,
  selectComposition: async ({ inputProps }: { inputProps: object }) => ({
    durationInFrames: 300,
    fps: 30,
    props: inputProps,
  }),
}));
const { render, thumbnail } = await import('./render.ts');

describe('the cover frame of a render', () => {
  beforeEach(() => renderStill.mockClear());
  it('draws with its own props: Remotion takes them from the composition, not inputProps', async () => {
    await render('Long', 'o.mp4', { a: 1 }, undefined, {
      file: 't.jpg',
      at: 3,
      props: { still: true },
      scale: 2 / 3,
    });
    expect(renderStill.mock.lastCall![0]).toMatchObject({
      composition: { props: { a: 1, still: true } },
      frame: 90,
      scale: 2 / 3,
    });
  });
  it('is half size with the same props unless told otherwise', async () => {
    await render('Reel', 'o.mp4', { a: 1 }, undefined, { file: 't.jpg', at: 1 });
    expect(renderStill.mock.lastCall![0]).toMatchObject({
      composition: { props: { a: 1 } },
      scale: 0.5,
    });
  });
});

describe('a thumbnail without the video (#1032)', () => {
  beforeEach(() => renderStill.mockClear());
  it('draws the same frame the render would have saved', async () => {
    const thumb = { file: 't.jpg', at: 1, props: { still: true }, scale: 2 / 3 };
    await render('Long', 'o.mp4', { a: 1 }, undefined, thumb);
    const withVideo = renderStill.mock.lastCall![0];
    expect(await thumbnail('Long', { a: 1 }, undefined, thumb)).toBe('t.jpg');
    expect(renderStill.mock.lastCall![0]).toEqual(withVideo);
  });
});
