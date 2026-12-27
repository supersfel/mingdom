/**
 * Picks one of YouTube's three frames as a video's cover, in Studio (#885).
 * For use while the channel is unverified; see long:cover for which frame is which.
 *   1. write "<video id> <1-3>" to C:/Users/jmg08/ego/cover-pick.txt
 *   2. ego-browser nodejs -e "await import('file:///…/apps/reels/scripts/studio/pick-cover.mjs')"
 * Switches YouTube to the 밍덤 channel and back to the account it was on.
 */
const { readFile } = await import('node:fs/promises');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');
const [id, n] = (await readFile('C:/Users/jmg08/ego/cover-pick.txt', 'utf8')).trim().split(/\s+/);
if (!/^[\w-]{11}$/.test(id ?? '') || !/^[123]$/.test(n ?? ''))
  throw new Error('cover-pick.txt: "<video id> <1-3>"');

const OURS = '@밍덤-n3j';
const task = await taskSpace(`롱폼 표지 고르기 ${id}`);
const page = task.page('p1');

/** The account menu, open. Returns the handle of the channel in use. */
async function menu() {
  await page.goto('https://www.youtube.com/account');
  await page.waitForTimeout(4000);
  await quiet(page);
  await page.click('loc=css:button[aria-label="계정 메뉴"]');
  await page.waitForTimeout(2500);
  const lines = (await page.snapshot()).split('\n');
  const end = lines.findIndex((l) => /계정 전환/.test(l));
  return lines
    .slice(0, end)
    .findLast((l) => /text "@/.test(l))
    ?.match(/"(@[^"]+)"/)?.[1];
}

/** Clicks the account row holding this text: rows have no stable selector, so by position. */
async function switchTo(text) {
  await page.click('text="계정 전환"');
  await page.waitForTimeout(3500);
  const at = await page.evaluate((t) => {
    const row = [...document.querySelectorAll('ytd-account-item-renderer')].find(
      (r) => r.offsetParent && r.innerText.includes(t),
    );
    const b = row?.getBoundingClientRect();
    return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
  }, text);
  if (!at) throw new Error(`계정 목록에 ${text}가 없어요`);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(7000);
  await quiet(page);
}

const before = await menu();
console.log('처음 채널', before);
if (before !== OURS) await switchTo('밍덤');
try {
  await page.goto(`https://studio.youtube.com/video/${id}/edit`);
  await page.waitForTimeout(8000);
  await quiet(page);
  // Hidden once a frame was picked: Studio then shows the picture in its place.
  await page.click('text="동영상에서 선택"').catch(() => {
    throw new Error('표지를 이미 고른 편이거나 화면이 바뀌었어요. long:cover로 지금 표지를 봐요');
  });
  await page.waitForTimeout(3000);
  const frame = `button[aria-label="자동 생성된 미리보기 이미지 ${n}"]`;
  await page.click(`loc=css:${frame}`);
  await page.waitForTimeout(1000);
  const done = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button[aria-label="완료"]')].find(
      (x) => x.offsetParent,
    );
    return !!b && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
  });
  if (!done) console.log('이미 그 장면이에요');
  else {
    await page.click('loc=css:button[aria-label="완료"]');
    await page.waitForTimeout(2500);
    await page.click('loc=css:button[aria-label="저장"]');
    await page.waitForTimeout(6000);
    const saved = /변경사항이 저장/.test(await page.snapshot({ scope: 'full_page' }));
    console.log(saved ? '저장했어요' : '저장됐다는 말이 안 보여요. long:cover로 확인해요');
  }
} finally {
  // The user's own channel comes back whatever happened above.
  if (before && before !== OURS) {
    await menu();
    // The other row shows a name without its handle ("정민규 · 구독자 없음").
    await switchTo(before.slice(1).split('-')[0]);
    console.log('되돌린 채널', await menu());
  }
  await task.finish({ keep: [] });
}
