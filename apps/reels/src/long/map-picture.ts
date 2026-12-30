/**
 * The map server (NASA GIBS) sometimes answers 200 with an XML error page. It used to be kept as
 * the map's .jpg, so every later render of that place failed (#1065).
 */
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export const isJpeg = (b: Uint8Array): boolean => b[0] === 0xff && b[1] === 0xd8;

/** Asks until a picture comes, once more after each of `waits` (ms). */
export async function askJpeg(
  ask: () => Promise<Buffer>,
  waits: readonly number[] = [2_000, 5_000],
): Promise<Buffer> {
  for (let i = 0; ; i++) {
    const got = await ask();
    if (isJpeg(got)) return got;
    const next = waits[i];
    if (next === undefined) {
      const why = got
        .toString('utf8')
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      throw new Error(`지도 그림 대신 오류가 왔어요: ${why.slice(0, 200)}`);
    }
    await wait(next);
  }
}
