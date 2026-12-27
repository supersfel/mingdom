/**
 * Impressions, click rate and traffic sources of every uploaded long video, from Studio (#916).
 * YouTube's API does not give the first two. Read-only, about 50 seconds:
 *   ego-browser nodejs -e "await import('file:///…/apps/reels/scripts/studio/reach.mjs')"
 */
const { readdir, readFile } = await import('node:fs/promises');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');
const { onOurChannel } = await import('./channel.mjs');
const { parseReach, reachLine } = await import('./reach-parse.mjs');

const DIR = new URL('../../long/', import.meta.url);
const videos = [];
for (const f of (await readdir(DIR)).filter((n) => /^\d{8}-.*\.md$/.test(n)).sort()) {
  const id = /^업로드: https:\/\/youtu\.be\/([\w-]{11})/m.exec(
    await readFile(new URL(f, DIR), 'utf8'),
  )?.[1];
  if (id) videos.push({ name: f.replace(/\.md$/, ''), id });
}
if (!videos.length) console.log('올린 롱폼이 아직 없어요');
else {
  const task = await taskSpace('롱폼 노출 읽기');
  const page = task.page('p1');
  try {
    await onOurChannel(page, async () => {
      for (const { name, id } of videos) {
        await page.goto(
          `https://studio.youtube.com/video/${id}/analytics/tab-reach_viewers/period-default`,
        );
        // The traffic card comes in last; a video nobody was shown never gets one.
        await page
          .waitForFunction(
            () => /시청자가 이 동영상을 찾은 경로/.test(document.body.innerText),
            undefined,
            { timeout: 15000 },
          )
          .catch(() => {});
        await page.waitForTimeout(1500);
        await quiet(page);
        const reach = parseReach(await page.evaluate(() => document.body.innerText));
        console.log(reach ? reachLine(name, reach) : `${name}: 노출 화면을 못 읽었어요`);
      }
    });
  } finally {
    await task.finish({ keep: [] });
  }
}
