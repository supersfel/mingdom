/**
 * Photographs chosen pages of PDFs whose Korean does not come out of `pdftotext` (KDI reports, #1162).
 * About 3 seconds a page. Find the page first by its numbers: they do survive pdftotext, and every
 * form feed in that text is one page.
 *   echo "C:/…/report.pdf 70 437" > C:/Users/jmg08/ego/bench/pdf.txt      (one PDF per line)
 *   ego-browser nodejs -e "await import('file:///…/apps/reels/scripts/bench/pdf.mjs')"
 * Writes report-70.png next to the PDF.
 */
const { readFile } = await import('node:fs/promises');
const { pathToFileURL } = await import('node:url');

const lines = (await readFile('C:/Users/jmg08/ego/bench/pdf.txt', 'utf8')).trim().split(/\r?\n/);
const task = await taskSpace('PDF 쪽 읽기');
try {
  for (const line of lines) {
    const [, pdf, pages] = line.match(/^(.+\.pdf)((?:\s+\d+)+)\s*$/i) ?? [];
    if (!pdf) throw new Error(`"<파일>.pdf 70 437"처럼 적어요: ${line}`);
    for (const n of pages.trim().split(/\s+/)) {
      const page = await task.newPage();
      await page.goto(`${pathToFileURL(pdf).href}#page=${n}&zoom=100&toolbar=0`);
      await page.waitForTimeout(2500);
      // The viewer centres an A4 page 793px wide at the top of the window.
      const left = await page.evaluate(() => Math.max(0, (window.innerWidth - 793) / 2));
      const path = pdf.replace(/\.pdf$/i, `-${n}.png`);
      await page.screenshot({ path, clip: { x: left, y: 0, width: 810, height: 1125 } });
      await page.close();
      console.log(path);
    }
  }
} finally {
  await task.finish({ keep: [] });
}
