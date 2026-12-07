import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { releaseBody, releaseTag } from '../release.ts';
import type { Script } from '../script.ts';

const run = promisify(execFile);
const REPO = 'supersfel/mingdom';

/**
 * Uploads a finished reel as a GitHub prerelease with the `gh` CLI already signed in on this PC
 * (no token in code or files). Returns the release page URL.
 */
export async function publish(
  script: Script,
  seconds: number,
  credits: string[],
  video: string,
  thumb: string,
): Promise<string> {
  const tag = releaseTag(new Date(), script.format);
  const notes = join(dirname(video), 'release.md');
  await writeFile(notes, releaseBody(script, seconds, credits));
  // Arguments go straight to gh (no shell), so titles with quotes or $ are safe.
  const { stdout } = await run(
    'gh',
    [
      'release',
      'create',
      tag,
      video,
      thumb,
      '--repo',
      REPO,
      '--prerelease',
      '--title',
      script.title,
      '--notes-file',
      notes,
    ],
    { timeout: 300_000 },
  );
  return stdout.trim();
}
