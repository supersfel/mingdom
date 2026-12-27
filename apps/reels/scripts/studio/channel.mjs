/**
 * Runs `work` with YouTube switched to the 밍덤 channel, then goes back to the account it was on
 * (the user's own channel) whatever happened (#885, #916). Only for ego-browser scripts.
 */
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');
const OURS = '@밍덤-n3j';

export async function onOurChannel(page, work) {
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
  if (before !== OURS) await switchTo('밍덤');
  try {
    return await work();
  } finally {
    if (before && before !== OURS) {
      await menu();
      // The other row shows a name without its handle.
      await switchTo(before.slice(1).split('-')[0]);
      const back = (await menu()) === before;
      console.log(back ? '원래 채널로 되돌렸어요' : '원래 채널로 못 되돌렸어요. 계정 메뉴를 봐요');
    }
  }
}
