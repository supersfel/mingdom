// Watches one video muted: captions + a frame signature every second (cuts) + frames for viewing.
const fs = await import('node:fs');
const { quiet } = await import('file:///C:/Users/jmg08/ego/quiet.mjs');
const id = fs.readFileSync('C:/Users/jmg08/ego/bench/id.txt', 'utf8').trim();
const task = await taskSpace('롱폼 벤치마크');
const page = (await task.pages())[0];
await page.goto(`https://www.youtube.com/watch?v=${id}`);
await quiet(page);
// A paused ad never ends, and its frames look like the video's own (#1160): let it run muted, and go
// on only when the picture on screen is as long as the video itself.
let ready = false;
for (let i = 0; i < 90 && !ready; i++) {
  ready = await page.evaluate(() => {
    const video = document.querySelector('video');
    const long = document.querySelector('#movie_player')?.getDuration?.() || 0;
    if (!video) return false;
    video.muted = true;
    const ad =
      !!document.querySelector('.ad-showing') || !long || Math.abs(video.duration - long) > 2;
    if (ad) video.play().catch(() => {});
    return !ad;
  });
  if (!ready) await page.waitForTimeout(1000);
}
if (!ready) throw new Error('광고가 끝나지 않아 영상을 못 봤어요. 다시 돌려요');
await quiet(page);
await page.evaluate(() => {
  window.__benchR = null;
  window.__benchP = 0;
  (async () => {
    const mp = document.querySelector('#movie_player');
    const v = document.querySelector('video');
    v.muted = true;
    v.pause();
    const dur = mp.getDuration() || v.duration; // the player API answers 0 since 2026-12 (#1015)
    const pr = mp.getPlayerResponse();
    const tracks = pr?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    const t =
      tracks.find((x) => x.languageCode === 'ko' && !x.kind) ??
      tracks.find((x) => x.languageCode === 'ko') ??
      tracks[0];
    let caps = [];
    let capErr = '';
    if (t) {
      try {
        const txt = await (await fetch(t.baseUrl + '&fmt=json3')).text();
        const j = JSON.parse(txt);
        caps = (j.events ?? [])
          .filter((e) => e.segs)
          .map((e) => [
            Math.round(e.tStartMs / 100) / 10,
            e.segs
              .map((s) => s.utf8)
              .join('')
              .replace(/\n/g, ' '),
          ]);
      } catch (e) {
        capErr = String(e).slice(0, 100);
      }
    }
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 18;
    const x = c.getContext('2d', { willReadFrequently: true });
    const big = document.createElement('canvas');
    big.width = 320;
    big.height = 180;
    const bx = big.getContext('2d');
    const seek = (s) =>
      new Promise((ok) => {
        const done = () => {
          v.removeEventListener('seeked', done);
          setTimeout(ok, 60);
        };
        v.addEventListener('seeked', done);
        v.currentTime = s;
        setTimeout(ok, 2500);
      });
    const times = [];
    for (let s = 0; s < Math.min(dur, 180); s += 1) times.push(s);
    for (let s = 180; s < dur - 1; s += 4) times.push(s);
    const keep = new Set(
      [0, 2, 4, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 90, 120].concat(
        [0.25, 0.5, 0.75].map((f) => Math.round((dur * f) / 4) * 4),
      ),
    );
    const diffs = [];
    const frames = {};
    let prev = null;
    let err = '';
    for (const s of times) {
      await seek(s);
      window.__benchP = s;
      try {
        x.drawImage(v, 0, 0, 32, 18);
        const d = x.getImageData(0, 0, 32, 18).data;
        if (prev) {
          let sum = 0;
          for (let i = 0; i < d.length; i += 4)
            sum +=
              Math.abs(d[i] - prev[i]) +
              Math.abs(d[i + 1] - prev[i + 1]) +
              Math.abs(d[i + 2] - prev[i + 2]);
          diffs.push([s, Math.round(sum / (32 * 18 * 3))]);
        }
        prev = d;
        if (keep.has(s)) {
          bx.drawImage(v, 0, 0, 320, 180);
          frames[s] = big.toDataURL('image/jpeg', 0.7);
        }
      } catch (e) {
        err = String(e).slice(0, 120);
        break;
      }
    }
    window.__benchR = {
      id: location.search,
      title: document.title,
      dur,
      tracks: tracks.map((x) => x.languageCode + (x.kind ? ':' + x.kind : '')),
      capErr,
      caps,
      diffs,
      frames,
      err,
    };
  })().catch((e) => {
    window.__benchR = { err: String(e), caps: [], diffs: [], frames: {} };
  });
});
let r = null;
for (let i = 0; i < 400 && !r; i++) {
  await page.waitForTimeout(3000);
  r = await page.evaluate(() => window.__benchR);
}
if (!r) throw new Error('timeout');
const dir = `C:/Users/jmg08/ego/bench/${id}`;
fs.mkdirSync(dir, { recursive: true });
for (const [s, url] of Object.entries(r.frames))
  fs.writeFileSync(
    `${dir}/${String(s).padStart(5, '0')}.jpg`,
    Buffer.from(url.split(',')[1], 'base64'),
  );
delete r.frames;
fs.writeFileSync(`${dir}/data.json`, JSON.stringify(r));
const cuts = r.diffs.filter(([, d]) => d > 18).map(([s]) => s);
console.log(
  JSON.stringify({
    title: r.title,
    dur: r.dur,
    tracks: r.tracks,
    capErr: r.capErr,
    caps: r.caps.length,
    err: r.err,
    cutsFirst60: cuts.filter((s) => s <= 60).length,
    cuts180: cuts.filter((s) => s <= 180).length,
  }),
);
