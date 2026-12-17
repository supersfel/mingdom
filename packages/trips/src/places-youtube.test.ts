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

describe('일정 식사마다 유튜브픽 추천 (#568, 사용자 2026-12-17 "언제 먹으면 좋을지 일정마다 추천")', () => {
  it('puts the first open YouTube pick of the area first under a Nagoya lunch and dinner', async () => {
    const { mealIdeas } = await import('./schedule.ts');
    for (const title of ['점심 · 사카에', '저녁 · 나고야역']) {
      const ideas = mealIdeas(PLACES, [], 'nagoya', '2027-01-12', title);
      expect(ideas).toHaveLength(3);
      expect(ideas[0]!.youtube, title).toBeDefined();
      expect(ideas.filter((p) => p.youtube)).toHaveLength(1);
    }
  });
  it('never suggests Shibafukuya on a day it is closed', async () => {
    const { mealIdeas } = await import('./schedule.ts');
    const ideas = mealIdeas(PLACES, [], 'nagoya', '2027-01-13', '저녁 · 나고야역', 20);
    expect(ideas.map((p) => p.id)).not.toContain('shibafukuya');
  });
});

describe('식사 옆 유튜브픽 한 줄 (#568)', () => {
  it('picks the YouTube pick closest to where the meal is, open that day', async () => {
    const { youtubeNear } = await import('./schedule.ts');
    const osu = PLACES.find((p) => p.id === 'osu')!;
    expect(youtubeNear(PLACES, '2027-01-15', '저녁', osu)?.id).toBe('osu-sushi');
    // A lunch near Nagoya Station on a day Shibafukuya is closed never names it.
    const station = PLACES.find((p) => p.id === 'compal-meichika')!;
    expect(youtubeNear(PLACES, '2027-01-13', '점심', station)?.id).not.toBe('shibafukuya');
  });
  it('says nothing for the inn meals or a meal that already is a YouTube pick', async () => {
    const { youtubeNear } = await import('./schedule.ts');
    expect(youtubeNear(PLACES, '2027-01-14', '료칸 저녁 · 후가쿠')).toBeUndefined();
    expect(youtubeNear(PLACES, '2027-01-15', '저녁 · 오스즈시 (초밥)')).toBeUndefined();
  });
});

describe('식사 옆엔 식당만 (#568 화면 확인)', () => {
  it('offers a restaurant, not a cafe, beside a lunch near Sakae', async () => {
    const { youtubeNear } = await import('./schedule.ts');
    const houraiken = PLACES.find((p) => p.id === 'houraiken-matsuzakaya')!;
    expect(youtubeNear(PLACES, '2027-01-15', '점심', houraiken)?.category).toBe('food');
  });
});

describe('그날 이미 가는 유튜브픽은 다시 추천하지 않음 (#568)', () => {
  it('skips Yabaton at lunch when dinner is Yabaton', async () => {
    const { youtubeNear } = await import('./schedule.ts');
    const houraiken = PLACES.find((p) => p.id === 'houraiken-matsuzakaya')!;
    expect(youtubeNear(PLACES, '2027-01-15', '점심', houraiken, ['yabaton'])?.id).not.toBe(
      'yabaton',
    );
  });
});

describe('이미 유튜브픽인 식사 (#568 화면 확인)', () => {
  it('stays quiet beside the Yabaton dinner even when Yabaton is skipped as part of the day', async () => {
    const { youtubeNear } = await import('./schedule.ts');
    expect(
      youtubeNear(PLACES, '2027-01-15', '저녁 · 야바톤 야바초 본점 (미소카쓰)', undefined, [
        'yabaton',
      ]),
    ).toBeUndefined();
  });
});

describe('유튜브픽 사진 (사용자 2026-12-17 "유튜브픽은 사진도 없고")', () => {
  it('gives every 유튜브픽 a free-license photo, marked when it is not the shop itself', () => {
    for (const p of PLACES.filter((x) => x.youtube)) {
      expect(p.photo, p.id).toBeDefined();
      expect(p.photo!.license, p.id).toMatch(/^CC/);
      if (p.id !== 'yabaton') expect(p.photo!.subject, p.id).toMatch(/음식 · /);
    }
  });
});
