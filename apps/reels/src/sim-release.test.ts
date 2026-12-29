import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ClockScript } from './clock.ts';
import { readMeta, releaseTag, simCaption, simReleaseBody } from './release.ts';
import { seedCommentText, uploadMetadata } from './youtube.ts';

const births = JSON.parse(readFileSync('sims/0002-births.json', 'utf8')) as ClockScript;

describe('a sim as a release (#1023)', () => {
  const body = simReleaseBody(births, 58.04);
  it('is tagged and read back as sim, so the upload and the stats treat it like any reel', () => {
    expect(releaseTag(new Date('2026-12-30T00:30:00Z'), 'sim')).toBe('reels/20261230-0930-sim');
    expect(readMeta(body)).toEqual({ format: 'sim', seconds: 58 });
  });
  it('says where the numbers come from and what was staged', () => {
    for (const s of [...births.sources, ...births.assume]) expect(simCaption(births)).toContain(s);
  });
  it('goes up with the question as the first comment and no hidden lines', () => {
    expect(seedCommentText(body)).toContain(births.ask);
    const { snippet } = uploadMetadata(births.title, body);
    expect(snippet.title).toBe(`${births.title} #Shorts`);
    expect(snippet.description).not.toContain('<!--');
    expect(snippet.tags.length).toBeGreaterThan(1);
  });
});
