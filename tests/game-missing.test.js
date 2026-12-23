// A game that isn't there (404) says so in the player; the site never opens
// inside its own game window, and the game can be tried again.
const { chromium } = require('playwright');
const { BASE } = require('./lib/common');
let fails = 0; const report = (ok, t) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + t); };
(async () => {
  const b = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, extraHTTPHeaders: { 'CF-Connecting-IP': '10.7.' + (Date.now() % 250) + '.' + (Date.now() % 199) } });
  let there = false;
  await ctx.route(/nightride|abacus|youtube/, r => r.abort());
  await ctx.route(/\/backrooms\/(\?.*)?$/, async r => { if (there) return r.fulfill({ status: 200, contentType: 'text/html', body: '<p>the game</p>' }); const lost = await r.fetch({ url: BASE + '/no-such-page' }); r.fulfill({ response: lost }); });
  await ctx.route(BASE + '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
  const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(BASE + '/'); await pg.waitForTimeout(800);
  const play = () => pg.click('.card a.btn.play[href="/backrooms/"]');
  await play(); await pg.waitForTimeout(1200);
  report(await pg.isVisible('#player-note') && /404/.test(await pg.textContent('#player-note')), 'says the game is missing: ' + await pg.textContent('#player-note'));
  report(await pg.locator('#player-stage iframe').count() === 0, 'nothing is opened in the game window');
  await pg.click('#player-restart').catch(() => {}); await pg.click('#player-close'); await pg.waitForTimeout(300);
  report(!(await pg.locator('.card.kept').count()), 'closing it leaves no "Paused" game');
  there = true; await play(); await pg.waitForTimeout(1200);
  report(/the game/.test(await pg.frameLocator('#player-stage iframe').locator('body').textContent()), 'the game opens once it is there');
  // the "not found" page itself, inside a window of the site
  await pg.goto(BASE + '/no-such-page'); report(await pg.getAttribute('.lost a', 'target') === '_top', 'its way back leaves the game window');
  report(!errs.length, 'no errors ' + errs.join('; '));
  console.log(fails ? fails + ' failed' : 'all passed'); await b.close(); process.exit(fails ? 1 : 0);
})();
