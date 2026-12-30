/**
 * How this month's 4~20 minute videos on a subject did, read from the YouTube search page (#1054):
 * for when the search API is out of quota (429). About 10 seconds for 8 words. Search still leans to
 * what did well and shows no subscriber counts, so it rules subjects out; it does not promise views.
 *   echo "아파트 정전,전기실 화재" > C:/Users/jmg08/ego/bench/search.txt
 *   ego-browser nodejs -e "await import('file:///…/apps/reels/scripts/bench/search.mjs')"
 */
import { searchUrl, summary } from './search-parse.mjs';
const { readFile } = await import('node:fs/promises');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');

const TABS = 4;
const words = (await readFile('C:/Users/jmg08/ego/bench/search.txt', 'utf8'))
  .split(',')
  .map((w) => w.trim())
  .filter(Boolean);
const task = await taskSpace('유튜브 검색 결과 읽기');

const rowsOf = async (page, word) => {
  await page.goto(searchUrl(word));
  await quiet(page);
  await page
    .waitForFunction(() => document.querySelectorAll('ytd-video-renderer').length > 5, undefined, {
      timeout: 12000,
    })
    .catch(() => {});
  for (const y of [4000, 12000]) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(1500);
  }
  return page.evaluate(() =>
    [...document.querySelectorAll('ytd-video-renderer')].slice(0, 40).map((v) => {
      const text = (q) => v.querySelector(q)?.textContent.trim().split('\n')[0].trim() ?? '';
      const [views = '', age = ''] = [...v.querySelectorAll('#metadata-line span')].map((s) =>
        s.textContent.trim(),
      );
      return { views, age, title: text('#video-title'), channel: text('#channel-name') };
    }),
  );
};

const left = [...words];
try {
  await Promise.all(
    Array.from({ length: Math.min(TABS, words.length) }, async (_, i) => {
      const page = i ? await task.newPage() : task.page('p1');
      for (let word = left.shift(); word; word = left.shift()) {
        const rows = await rowsOf(page, word);
        const lines = rows.map((r) => [r.views, r.age, r.title, r.channel].join(' | '));
        console.log(`## ${word}: ${summary(rows.map((r) => r.views))}\n${lines.join('\n')}`);
      }
    }),
  );
} finally {
  await task.finish({ keep: [] });
}
