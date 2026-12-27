/**
 * Watches Shorts muted, three at a time: a frame every 2.5s, cuts, and the transcript (#937).
 * Write the ids (space separated) to C:/Users/jmg08/ego/bench/shorts.txt, then
 *   ego-browser nodejs -e "await import('file:///…/apps/reels/scripts/bench/shorts.mjs')"
 * Results: C:/Users/jmg08/ego/bench/<id>/ short.jpg (one sheet) and short.json.
 */
const fs = await import('node:fs');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');
const ROOT = 'C:/Users/jmg08/ego/bench';
const ids = fs.readFileSync(`${ROOT}/shorts.txt`, 'utf8').trim().split(/\s+/);
const task = await taskSpace('쇼츠 벤치마크');

async function watch(page, id) {
  await page.goto(`https://www.youtube.com/watch?v=${id}`);
  await quiet(page);
  for (let i = 0; i < 20; i++) {
    const ready = await page.evaluate(
      () =>
        (document.querySelector('#movie_player')?.getDuration?.() ?? 0) > 0 &&
        !document.querySelector('.ad-showing'),
    );
    if (ready) break;
    await page.waitForTimeout(1000);
  }
  await quiet(page);
  await page.evaluate(() => {
    window.__short = null;
    (async () => {
      const v = document.querySelector('video');
      v.muted = true;
      v.pause();
      const dur = v.duration;
      const W = 180;
      const H = 320;
      const times = [];
      for (let s = 0; s < dur - 0.3; s += 0.5) times.push(s);
      const shown = times.filter((s) => s % 2.5 === 0);
      const sheet = document.createElement('canvas');
      sheet.width = W * 9;
      sheet.height = H * Math.ceil(shown.length / 9);
      const sx = sheet.getContext('2d');
      sx.font = 'bold 16px sans-serif';
      const small = document.createElement('canvas');
      small.width = 18;
      small.height = 32;
      const x = small.getContext('2d', { willReadFrequently: true });
      let prev = null;
      const diffs = [];
      for (const s of times) {
        await new Promise((ok) => {
          v.addEventListener('seeked', () => setTimeout(ok, 30), { once: true });
          v.currentTime = s + 0.05;
          setTimeout(ok, 2000);
        });
        x.drawImage(v, 0, 0, 18, 32);
        const d = x.getImageData(0, 0, 18, 32).data;
        if (prev) {
          let sum = 0;
          for (let i = 0; i < d.length; i++) if (i % 4 < 3) sum += Math.abs(d[i] - prev[i]);
          diffs.push([s, Math.round(sum / (18 * 32 * 3))]);
        }
        prev = d;
        const n = shown.indexOf(s);
        if (n >= 0) {
          const [cx, cy] = [(n % 9) * W, Math.floor(n / 9) * H];
          sx.drawImage(v, cx, cy, W, H);
          sx.fillStyle = '#000';
          sx.fillRect(cx, cy, 44, 20);
          sx.fillStyle = '#ff0';
          sx.fillText(`${s}s`, cx + 3, cy + 15);
        }
      }
      window.__short = { dur, diffs, sheet: sheet.toDataURL('image/jpeg', 0.8) };
    })().catch((e) => (window.__short = { err: String(e) }));
  });
  let r = null;
  for (let i = 0; i < 90 && !r; i++) {
    await page.waitForTimeout(1000);
    r = await page.evaluate(() => window.__short);
  }
  await page.evaluate(() => {
    document.querySelector('#description-inline-expander #expand')?.click();
  });
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((b) =>
        /스크립트 표시|Show transcript/.test(b.textContent + (b.getAttribute('aria-label') ?? '')),
      )
      ?.click();
  });
  let lines = [];
  for (let i = 0; i < 8 && !lines.length; i++) {
    await page.waitForTimeout(1000);
    lines = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'ytd-transcript-segment-renderer, transcript-segment-view-model',
        ),
      ].map((s) => (s.innerText || '').replace(/\s*\n\s*/g, ' ').trim()),
    );
  }
  await quiet(page);
  const dir = `${ROOT}/${id}`;
  fs.mkdirSync(dir, { recursive: true });
  if (r?.sheet) fs.writeFileSync(`${dir}/short.jpg`, Buffer.from(r.sheet.split(',')[1], 'base64'));
  const cuts = (r?.diffs ?? []).filter(([, d]) => d > 18).map(([s]) => s);
  const out = { id, dur: r?.dur, err: r?.err ?? (r ? '' : 'timeout'), cuts, lines };
  fs.writeFileSync(`${dir}/short.json`, JSON.stringify(out, null, 1));
  console.log(
    id,
    `${Math.round(out.dur ?? 0)}초 컷 ${cuts.length} 대본 ${lines.length}줄 ${out.err}`,
  );
}

try {
  const pages = [task.page('p1')];
  while (pages.length < Math.min(3, ids.length)) pages.push(await task.newPage());
  const queue = [...ids];
  await Promise.all(
    pages.map(async (page) => {
      for (let id = queue.shift(); id; id = queue.shift())
        await watch(page, id).catch((e) => console.log(id, '못 봤어요:', String(e).slice(0, 200)));
    }),
  );
} finally {
  await task.finish({ keep: [] });
}
