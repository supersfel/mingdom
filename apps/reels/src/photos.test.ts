import { describe, expect, it } from 'vitest';
import {
  credit,
  fillHook,
  simplerQueries,
  photoAt,
  photoQueries,
  pickPhoto,
  searchUrl,
  thumbUrl,
  type Found,
} from './photos.ts';
import { SAMPLES } from './script.ts';

const found = (over: Partial<Found> = {}): Found => ({
  url: 'https://upload.wikimedia.org/wikipedia/commons/2/2f/A_b.jpg',
  license: 'by',
  creator: 'Kim',
  width: 2000,
  height: 1500,
  mature: false,
  ...over,
});

describe('searchUrl', () => {
  it('asks Openverse for free-to-reuse photos only', () => {
    const u = new URL(searchUrl('subway crowd'));
    expect(u.origin).toBe('https://api.openverse.org');
    expect(u.searchParams.get('q')).toBe('subway crowd');
    expect(u.searchParams.get('license')).toBe('cc0,pdm,by');
    expect(u.searchParams.get('mature')).toBe('false');
  });
});

describe('pickPhoto', () => {
  it('takes the first big enough, reusable, safe photo', () => {
    const list = [
      found({ width: 400, height: 300 }),
      found({ license: 'by-nd' }),
      found({ mature: true }),
      found({ creator: 'Lee' }),
    ];
    expect(pickPhoto(list)?.creator).toBe('Lee');
  });
  it('accepts the usual 1024×683 Flickr size', () => {
    expect(pickPhoto([found({ width: 1024, height: 683 })])).toBeDefined();
  });
  it('skips photos already used in the same reel', () => {
    const a = found({ url: 'https://x/a.jpg' });
    const b = found({ url: 'https://x/b.jpg' });
    expect(pickPhoto([a, b], new Set(['https://x/a.jpg']))).toBe(b);
  });
  it('gives nothing when nothing fits', () => {
    expect(pickPhoto([found({ license: 'by-sa' })])).toBeUndefined();
  });
  // #494: public-domain marks are mostly archive scans (100-year-old black-and-white street
  // shots) that make a reel look old; a modern CC0/CC BY photo further down wins.
  it('passes over public-domain archive photos when a modern one fits', () => {
    const old = found({ license: 'pdm', creator: 'Queensland State Archives' });
    const modern = found({ license: 'by', creator: 'oatsy40' });
    expect(pickPhoto([old, modern])).toBe(modern);
    expect(pickPhoto([old, found({ license: 'cc0', creator: null })])?.license).toBe('cc0');
  });
  it('still takes a public-domain photo when it is the only one', () => {
    const old = found({ license: 'pdm' });
    expect(pickPhoto([found({ width: 400, height: 300 }), old])).toBe(old);
  });
});

describe('credit', () => {
  it('names the author and license', () => {
    expect(credit(found())).toBe('사진: Kim · CC BY');
    expect(credit(found({ license: 'cc0', creator: null }))).toBe('사진: CC0');
  });
});

describe('thumbUrl', () => {
  it('asks Wikimedia for a 960px copy instead of the full file', () => {
    expect(thumbUrl('https://upload.wikimedia.org/wikipedia/commons/2/2f/A_b.jpg')).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/A_b.jpg/960px-A_b.jpg',
    );
  });
  it('leaves other hosts alone', () => {
    expect(thumbUrl('https://cdn.example/a.jpg')).toBe('https://cdn.example/a.jpg');
  });
});

describe('photoQueries', () => {
  it('lists each beat that asks for a photo, keyed like the voice clips', () => {
    expect(photoQueries(SAMPLES.top3).map((q) => q.key)).toEqual([
      'hook',
      'item1',
      'item2',
      'item3',
    ]);
    expect(photoQueries(SAMPLES.card)[0]).toEqual({ key: 'hook', query: 'subway commuters' });
  });
});

describe('photoAt', () => {
  const photos = {
    hook: { file: 'img/0.jpg', credit: 'a' },
    line2: { file: 'img/2.jpg', credit: 'b' },
  };
  const order = ['hook', 'line0', 'line1', 'line2', 'outro'];
  it('keeps the last photo shown until a beat brings a new one', () => {
    expect(photoAt(photos, order, 'line1')?.file).toBe('img/0.jpg');
    expect(photoAt(photos, order, 'line2')?.file).toBe('img/2.jpg');
    expect(photoAt(photos, order, 'outro')?.file).toBe('img/2.jpg');
  });
  it('gives nothing when there are no photos', () => {
    expect(photoAt({}, order, 'line1')).toBeUndefined();
  });
});

describe('simplerQueries (#309: slow or empty multi-word searches)', () => {
  it('tries the full query, then shorter ones, ending with single words', () => {
    expect(simplerQueries('apartment keys handover')).toEqual([
      'apartment keys handover',
      'keys handover',
      'apartment keys',
      'handover',
      'keys',
      'apartment',
    ]);
  });
  it('keeps a one-word query as it is', () => {
    expect(simplerQueries('couple')).toEqual(['couple']);
  });
});

describe('fillHook (#309: never open a reel on an empty frame)', () => {
  const p = (file: string) => ({ file, credit: 'x' });
  it('moves the first photo found up to the hook when the hook has none', () => {
    const out = fillHook({ line1: p('a'), line2: p('b') }, ['hook', 'line0', 'line1', 'line2']);
    expect(out.hook).toEqual(p('a'));
    expect(out.line1).toEqual(p('a'));
  });
  it('leaves the photos alone when the hook already has one or nothing was found', () => {
    const has = { hook: p('h'), line1: p('a') };
    expect(fillHook(has, ['hook', 'line1'])).toEqual(has);
    expect(fillHook({}, ['hook'])).toEqual({});
  });
});

describe('simplerQueries skips filler words (#313)', () => {
  it('never searches for "on table" or a lone "on"', () => {
    const q = simplerQueries('house keys on table');
    expect(q[0]).toBe('house keys on table');
    expect(q.slice(1)).not.toContain('on table');
    expect(q.slice(1)).not.toContain('on');
    expect(q[1]).toBe('house keys');
  });
});

describe('previewSummary (#708: 클라우드에서도 그림 미리 보기)', () => {
  it('장면마다 한 줄씩, 맨 위에 제목을 붙인다', async () => {
    const { previewSummary } = await import('./photos.ts');
    const text = previewSummary(['hook: 騒音 → 騒音のイラスト', 'b1: 札束 → 札束のイラスト']);
    expect(text).toContain('### 그림 미리 보기');
    expect(text).toContain('- hook: 騒音 → 騒音のイラスト');
    expect(text).toContain('- b1: 札束 → 札束のイラスト');
    expect(text).toContain('문제 0개');
  });

  it('그림 주소를 함께 적어 글씨가 있는 그림인지 열어 볼 수 있다 (#741)', async () => {
    const { previewLine } = await import('./photos.ts');
    const url = 'https://blogger.googleusercontent.com/img/b/x/s72-c/oseibo_man.png';
    expect(previewLine('hook', 'お歳暮', { title: 'お歳暮を渡す人のイラスト', url })).toBe(
      'hook: お歳暮 → お歳暮を渡す人のイラスト https://blogger.googleusercontent.com/img/b/x/s800/oseibo_man.png',
    );
    expect(previewLine('b1', '投票')).toBe('b1: 投票 → 맞는 그림 없음 → 검색어를 바꿔 주세요');
  });

  it('그림이 없거나 검색이 실패한 장면 수를 센다', async () => {
    const { previewSummary } = await import('./photos.ts');
    const text = previewSummary([
      'hook: 投票 → 맞는 그림 없음 → 검색어를 바꿔 주세요',
      'b1: 寒い → 검색 실패: fetch failed',
      'b2: 謝る → 謝る人のイラスト',
    ]);
    expect(text).toContain('문제 2개');
  });
});
