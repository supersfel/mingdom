/**
 * Titles, views and age of YouTube search results, read from the page (#1054): for when the search API
 * is out of quota (429). Search results lean to what did well, so this is not an expectation.
 *   echo "아파트 정전,전기실 화재" > C:/Users/jmg08/ego/bench/search.txt
 *   ego-browser nodejs -e "await import('file:///…/apps/reels/scripts/bench/search.mjs')"
 */
const { readFile } = await import('node:fs/promises');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');

const words = (await readFile('C:/Users/jmg08/ego/bench/search.txt', 'utf8'))
  .split(',')
  .map((w) => w.trim())
  .filter(Boolean);
const task = await taskSpace('유튜브 검색 결과 읽기');
const page = task.page('p1');
try {
  for (const word of words) {
    await page.goto(`https://www.youtube.com/results?search_query=${encodeURIComponent(word)}`);
    await quiet(page);
    await page
      .waitForFunction(
        () => document.querySelectorAll('ytd-video-renderer').length > 5,
        undefined,
        { timeout: 12000 },
      )
      .catch(() => {});
    for (const y of [4000, 12000]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(1500);
    }
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('ytd-video-renderer')].slice(0, 40).map((v) => {
        const text = (q) => v.querySelector(q)?.textContent.trim().split('\n')[0].trim() ?? '';
        const meta = [...v.querySelectorAll('#metadata-line span')].map((s) =>
          s.textContent.trim(),
        );
        return [meta.join(' '), text('#video-title'), text('#channel-name')].join(' | ');
      }),
    );
    console.log(`## ${word} (${rows.length})\n${rows.join('\n')}`);
  }
} finally {
  await task.finish({ keep: [] });
}
