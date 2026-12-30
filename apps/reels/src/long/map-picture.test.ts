import { describe, expect, it, vi } from 'vitest';
import { askJpeg, isJpeg } from './map-picture.ts';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
const XML = Buffer.from('<?xml version="1.0"?><ServiceExceptionReport>IReadBlock failed</…>');

describe('map pictures from the server (#1065)', () => {
  it('tells a picture from an error page sent with status 200', () => {
    expect(isJpeg(JPEG)).toBe(true);
    expect(isJpeg(XML)).toBe(false);
    expect(isJpeg(Buffer.alloc(0))).toBe(false);
  });

  it('asks again when the server answers with an error page', async () => {
    const ask = vi.fn().mockResolvedValueOnce(XML).mockResolvedValueOnce(JPEG);
    expect(await askJpeg(ask, [0, 0])).toBe(JPEG);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('gives up with the reason instead of handing over the error page', async () => {
    const ask = vi.fn().mockResolvedValue(XML);
    await expect(askJpeg(ask, [0, 0])).rejects.toThrow(/지도 그림.*IReadBlock failed/);
    expect(ask).toHaveBeenCalledTimes(3);
  });
});
