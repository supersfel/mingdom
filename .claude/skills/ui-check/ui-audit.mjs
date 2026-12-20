// Readability audit for mingdom apps. Runs inside `ego-browser nodejs` (see SKILL.md).
// For every screen × light/dark × Fold8 unfolded/cover: screenshot + list of text whose contrast
// is below WCAG AA (4.5:1, large text 3:1). Uses @mingdom/utils' tested auditContrast.
const { contrastAuditSource } =
  await import('file:///C:/dev/mingdom/packages/utils/src/contrast.ts');

export const SIZES = [
  { name: 'wide', width: 940, height: 705 },
  { name: 'cover', width: 475, height: 751 },
];
export const SCHEMES = ['light', 'dark'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param page   an ego Page
 * @param opts.url      app address
 * @param opts.screens  [{ name, prepare?: async (page) => void }] — prepare runs after load
 * @param opts.out      folder for screenshots (forward slashes)
 * @param opts.before   optional async (page) => void, runs before every load (seed storage etc.)
 * @returns problems: [{ screen, scheme, size, text, where, ratio, color, background }]
 */
export async function auditScreens(page, { url, screens, out, before, settleMs = 1200 }) {
  const source = contrastAuditSource();
  const problems = [];
  for (const scheme of SCHEMES) {
    await page.cdp('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: scheme },
        // Finish animations at once so nothing is caught mid-fade.
        { name: 'prefers-reduced-motion', value: 'reduce' },
      ],
    });
    for (const size of SIZES) {
      await page.cdp('Emulation.setDeviceMetricsOverride', {
        width: size.width,
        height: size.height,
        deviceScaleFactor: 1,
        mobile: size.width < 600,
      });
      for (const screen of screens) {
        // A real load every time: going to the same address with a #hash only scrolls, so the
        // page keeps the old theme and the "dark" shots come out light (#684).
        await page.goto('about:blank');
        await page.goto(url);
        if (before) {
          await before(page);
          await page.reload();
        }
        await sleep(settleMs);
        if (screen.prepare) await screen.prepare(page);
        await sleep(600);
        // Audit twice and keep what shows both times: text caught mid-animation is not a problem.
        const run = () =>
          page.evaluate(`(() => { ${source}\n return auditContrast(document); })()`);
        const key = (p) => `${p.where}|${p.text}|${p.color}|${p.background}`;
        const first = await run();
        await sleep(800);
        const again = new Set((await run()).map(key));
        const found = first.filter((p) => again.has(key(p)));
        for (const p of found)
          problems.push({ screen: screen.name, scheme, size: size.name, ...p });
        await page.screenshot({ path: `${out}/${screen.name}-${scheme}-${size.name}.png` });
      }
    }
  }
  await page.cdp('Emulation.setEmulatedMedia', { features: [] });
  await page.cdp('Emulation.clearDeviceMetricsOverride', {});
  return problems;
}
