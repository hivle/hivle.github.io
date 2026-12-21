// A channel left while its snow was still up: come back to soon, the snow
// covers the rest of its wait (so YouTube's button is never seen); come back
// to after that, its picture is there at once.
const { chromium } = require('playwright');
const { STUB } = require('./lib/youtube-stub');
const { BASE } = require('./lib/common');
(async () => {
  const b = await chromium.launch({ args: ['--site-per-process'] });
  let fails = 0;
  for (let rep = 0; rep < 6; rep++) {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.route(/nightride|abacus/, (r) => r.abort());
    await ctx.route('https://www.youtube-nocookie.com/**', async (r) => {
      await new Promise((z) => setTimeout(z, 300 + Math.random() * 800));
      r.fulfill({ status: 200, contentType: 'text/html', body: STUB() });
    });
    const pg = await ctx.newPage();
    await pg.goto(BASE + '/tv/');
    await pg.click('#tv-power');
    await pg.waitForSelector('#tv-frame iframe.live', { timeout: 30000 });
    const liveId = () => pg.evaluate(() => { const f = document.querySelector('#tv-frame iframe.live'); return f ? f.src.split('/embed/')[1].slice(0, 11) : null; });
    // flip up: wait for snow (the channel not ready yet), then up again and back down during it
    let snowy = false;
    for (let k = 0; k < 4 && !snowy; k++) {
      await pg.click('#tv-ch-up', { force: true });
      await pg.waitForTimeout(500);
      snowy = await pg.evaluate(() => /tuning/.test(document.getElementById('tv').className) && !document.querySelector('#tv-frame iframe.live'));
    }
    if (!snowy) { console.log('rep', rep, '(no snow seen: skipped)'); await ctx.close(); continue; }
    await pg.waitForTimeout(800);
    // (its picture came up in the meantime: then it wasn't left in its snow)
    if (await pg.evaluate(() => !!document.querySelector('#tv-frame iframe.live'))) { console.log('rep', rep, '(its picture was up by then: skipped)'); await ctx.close(); continue; }
    await pg.click('#tv-ch-up', { force: true });
    const late = rep % 2 === 1;
    await pg.waitForTimeout(late ? 7500 : 1000);
    const back = Date.now();
    await pg.click('#tv-ch-down', { force: true });
    await pg.waitForSelector('#tv-frame iframe.live', { timeout: 20000 });
    const took = Date.now() - back;
    const ok = late ? took < 1000 : took >= 2700;
    if (!ok) fails++;
    console.log((ok ? 'ok   ' : 'FAIL ') + 'rep ' + rep + ': back to the channel left in its snow ' + (late ? 'after a while' : 'at once') + ': picture after ' + took + ' ms');
    await ctx.close();
  }
  console.log(fails ? fails + ' failed' : 'done');
  await b.close();
})();
