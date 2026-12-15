const { chromium } = require('playwright');
(async () => {
  const [inp, pdf, shots] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + inp); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
  // overflow check: any page whose content exceeds its box
  const over = await p.evaluate(() => [...document.querySelectorAll('.page')].map((el, i) => [i + 1, el.scrollHeight - el.clientHeight]).filter(x => x[1] > 1));
  console.log('pages', await p.evaluate(() => document.querySelectorAll('.page').length), 'overflow', JSON.stringify(over));
  if (shots) { await p.setViewportSize({ width: 816, height: 1056 });
    const n = await p.evaluate(() => document.querySelectorAll('.page').length);
    for (const i of shots.split(',').map(Number)) { if (i > n) continue; const el = (await p.$$('.page'))[i - 1]; await el.screenshot({ path: pdf.replace('.pdf', `-p${i}.png`) }); } }
  await b.close();
})();
