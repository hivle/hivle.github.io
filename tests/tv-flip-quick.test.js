// Flipping away from a channel whose picture was up, and straight back,
// shows it again at once: no snow. (It once counted every channel left as
// "left in its snow", and kept it back for the full wait.)
const playwright = require('playwright');
const { check, done, browser, sleep } = require('./lib/common');
const { STUB } = require('./lib/youtube-stub');
(async () => {
  const b = await browser(playwright);
  const pg = await b.open('/tv/?tvdebug', { stub: () => STUB(), ctx: { viewport: { width: 1100, height: 760 } } });
  await pg.click('#tv-power');
  await pg.waitForSelector('#tv-frame iframe.live', { timeout: 30000 });
  await sleep(14000);                    // (the channels out of sight get going)
  const notes = () => pg.evaluate(() => (document.querySelector('pre') || {}).textContent || '');
  for (const gap of [800, 2500]) {
    for (const btn of ['#tv-ch-up', '#tv-ch-down', '#tv-ch-up', '#tv-ch-down']) { await pg.click(btn, { force: true }); await sleep(gap); }
  }
  const lines = (await notes()).split('\n').filter((l) => / ch \d/.test(l) && !/recheck/.test(l));   // (not the switching on)
  check(lines.length >= 8, 'eight flips, each noted', lines.length);
  check(lines.every((l) => /at once/.test(l)), 'forward and straight back: the picture at once every time', lines.filter((l) => !/at once/.test(l)));
  check(await pg.evaluate(() => !/tuning|snow/.test(document.getElementById('tv').className)), 'no snow up at the end');
  check(pg.errors.length === 0, 'no errors ' + pg.errors.join(' / '));
  await b.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
