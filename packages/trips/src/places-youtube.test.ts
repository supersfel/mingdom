import { describe, expect, it } from 'vitest';
import { PLACES } from './places-data.ts';
import { placeStatus, youtubeUrl } from './places.ts';
import { PLACE_YOUTUBE } from './places-youtube.ts';

const byId = (id: string) => PLACES.find((p) => p.id === id)!;

describe('유튜브픽 (#564, 사용자 2026-12-17 "후보에 다 넣어놔 유튜브픽 이란 라벨로")', () => {
  const ids = [
    'yabaton',
    'hanaoka',
    'ibasho',
    'moumoutei',
    'ebisoba-hiiro',
    'tomoyoshi',
    'fille-de-vincennes',
    'harbs-sakae',
    'mitsukoshi-dango',
    'osu-sushi',
    'shibafukuya',
    'sakateba',
  ];

  it('puts every shop from the video in the candidates, with the label', () => {
    for (const id of ids) expect(byId(id)?.youtube, id).toBeTruthy();
    expect(Object.keys(PLACE_YOUTUBE).sort()).toEqual([...ids].sort());
  });

  it('writes what the YouTuber said, in short lines, and links the moment in the video', () => {
    for (const [id, pick] of Object.entries(PLACE_YOUTUBE)) {
      expect(pick.channel, id).toBeTruthy();
      expect(pick.said.length, id).toBeGreaterThan(0);
      for (const line of pick.said) expect(line.length, id).toBeLessThan(90);
      expect(pick.checked, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(youtubeUrl(pick), id).toMatch(/^https:\/\/youtu\.be\/qWfwRNz65yI\?t=\d+$/);
    }
    expect(youtubeUrl(PLACE_YOUTUBE['moumoutei']!)).toBe('https://youtu.be/qWfwRNz65yI?t=1016');
  });

  it('says when the YouTuber planned a shop but could not get in', () => {
    expect(byId('ibasho').youtube?.missed).toMatch(/못 갔/);
  });

  it('knows the eel shop is closed on Tuesdays and on the 2nd Wednesday, 1/13', () => {
    const shiba = byId('shibafukuya');
    expect(placeStatus(shiba, '2027-01-12').kind).toBe('closed');
    expect(placeStatus(shiba, '2027-01-13').kind).toBe('closed');
    expect(placeStatus(shiba, '2027-01-15').kind).toBe('open');
  });

  it('pins the new shops from their address (GSI), never guessed', () => {
    for (const id of ids.filter((i) => i !== 'yabaton'))
      expect(byId(id).coord?.source, id).toMatch(/^https:\/\/msearch\.gsi\.go\.jp\//);
  });
});
