const fs = await import('node:fs');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');
const id = fs.readFileSync('C:/Users/jmg08/ego/bench/id.txt', 'utf8').trim();
const task = await taskSpace('롱폼 벤치마크');
const page = (await task.pages())[0];
if (!String(await page.url()).includes('watch?v=' + id)) {
  await page.goto(`https://www.youtube.com/watch?v=${id}`);
  await page.waitForTimeout(7000);
}
await page.evaluate(() => window.scrollTo(0, 500));
await page.waitForTimeout(1500);
await quiet(page);
await page.evaluate(() => {
  document
    .querySelector('#description-inline-expander #expand, tp-yt-paper-button#expand')
    ?.click();
});
await page.waitForTimeout(1500);
const clicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button, yt-button-shape button')].find((x) =>
    /스크립트 표시|Show transcript/.test(x.textContent + (x.getAttribute('aria-label') ?? '')),
  );
  b?.click();
  return !!b;
});
let segs = [];
for (let i = 0; i < 15 && !segs.length; i++) {
  await page.waitForTimeout(1500);
  segs = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        'ytd-transcript-segment-renderer, transcript-segment-view-model',
      ),
    ].map((s) => (s.innerText || '').replace(/\s*\n\s*/g, ' ').trim()),
  );
}
await quiet(page);
fs.writeFileSync(`C:/Users/jmg08/ego/bench/${id}/transcript.txt`, segs.join('\n'));
console.log(JSON.stringify({ clicked, n: segs.length, first: segs.slice(0, 3) }));
