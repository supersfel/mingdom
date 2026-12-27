/**
 * Picks one of YouTube's three frames as a video's cover, in Studio (#885).
 * For use while the channel is unverified; see long:cover for which frame is which.
 *   1. write "<video id> <1-3>" to C:/Users/jmg08/ego/cover-pick.txt
 *   2. ego-browser nodejs -e "await import('file:///…/apps/reels/scripts/studio/pick-cover.mjs')"
 * Switches YouTube to the 밍덤 channel and back to the account it was on.
 */
const { readFile } = await import('node:fs/promises');
const { onOurChannel } = await import('./channel.mjs');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');
const [id, n] = (await readFile('C:/Users/jmg08/ego/cover-pick.txt', 'utf8')).trim().split(/\s+/);
if (!/^[\w-]{11}$/.test(id ?? '') || !/^[123]$/.test(n ?? ''))
  throw new Error('cover-pick.txt: "<video id> <1-3>"');

const task = await taskSpace(`롱폼 표지 고르기 ${id}`);
const page = task.page('p1');

try {
  await onOurChannel(page, async () => {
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
  });
} finally {
  await task.finish({ keep: [] });
}
