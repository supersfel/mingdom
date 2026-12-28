/** Free disk space, checked before a render: a full C: drive breaks the whole PC, not just the video. */
import { statfs } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const GB = 1024 ** 3;
/** Room a render needs left on the disk. */
const MIN_FREE_GB = 10;

/** Why a render must not start with this much space, or null. */
export function roomError(free: number): string | null {
  if (free >= MIN_FREE_GB * GB) return null;
  return `디스크 여유가 ${(free / GB).toFixed(1)}GB뿐이라 렌더하지 않아요 (${MIN_FREE_GB}GB 필요). 무엇이 차지했는지 먼저 봐요`;
}

/** Bytes free on the disk of `dir`, which may not exist yet. */
export async function freeBytes(dir: string): Promise<number> {
  const at = resolve(dir);
  try {
    const s = await statfs(at);
    return s.bavail * s.bsize;
  } catch (e) {
    const up = dirname(at);
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT' || up === at) throw e;
    return freeBytes(up);
  }
}

/** Throws when `dir`'s disk is too full to render. Unreadable space does not stop the work. */
export async function needRoom(dir: string, free: typeof freeBytes = freeBytes): Promise<void> {
  const bytes = await free(dir).catch(() => null);
  const err = bytes === null ? null : roomError(bytes);
  if (err) throw new Error(err);
}
