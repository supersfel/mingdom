const fs = await import('node:fs');
const id = fs.readFileSync('C:/Users/jmg08/ego/bench/id.txt', 'utf8').trim();
const dir = `C:/Users/jmg08/ego/bench/${id}`;
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.jpg'))
  .sort();
fs.writeFileSync(
  `${dir}/sheet.html`,
  '<body style="margin:0;background:#000;color:#ff0;font:bold 16px sans-serif;display:grid;grid-template-columns:repeat(5,320px);gap:3px;width:1612px">' +
    files
      .map(
        (f) =>
          `<div style="position:relative"><img src="${f}" width=320><span style="position:absolute;left:4px;top:2px;background:#000">${+f.slice(0, 5)}s</span></div>`,
      )
      .join('') +
    '</body>',
);
const task = await taskSpace('롱폼 벤치마크');
const page = (await task.pages())[0];
await page.goto(`file:///${dir}/sheet.html`);
await page.setViewportSize?.({ width: 1612, height: 900 }).catch?.(() => {});
await page.waitForTimeout(800);
await page.screenshot({ path: `${dir}/sheet.png`, fullPage: true });
console.log('ok');
