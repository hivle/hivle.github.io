// With a game open, the mouse wheel never moves the page behind it; a menu
// inside the game still scrolls, and so does the page once the game is closed.
const { chromium } = require('playwright');
const { BASE } = require('./lib/common');
const GAME = '<!doctype html><style>html,body{margin:0;height:100%;overflow:hidden}.menu{height:50%;overflow:auto}</style><div class="menu"><div style="height:3000px">menu</div></div>';
let fails = 0; const report = (ok, t) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + t); };
(async () => {
  const b = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  for (const [width, height] of [[1366, 768], [390, 780]]) {
    const ctx = await b.newContext({ viewport: { width, height }, extraHTTPHeaders: { 'CF-Connecting-IP': '10.8.' + (Date.now() % 250) + '.' + (Date.now() % 199) } });
    await ctx.route(/nightride|abacus|youtube/, r => r.abort());
    await ctx.route(/\/backrooms\/(\?.*)?$/, r => r.fulfill({ status: 200, contentType: 'text/html', body: GAME }));
    await ctx.route(BASE + '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
    const pg = await ctx.newPage(); await pg.goto(BASE + '/'); await pg.waitForTimeout(800);
    const at = () => pg.evaluate(() => window.scrollY), wheel = async (x, y, by) => { await pg.mouse.move(x, y); for (let i = 0; i < 4; i++) await pg.mouse.wheel(0, by); await pg.waitForTimeout(400); };
    const play = pg.locator('.card a.btn.play[href="/backrooms/"]'); await pg.evaluate(() => window.scrollTo(0, 150)); await play.scrollIntoViewIfNeeded(); await play.click(); await pg.waitForTimeout(1000);
    const from = await at(), f = await pg.locator('#player-stage iframe').boundingBox();
    report(from > 0, width + ': the page is scrolled down before the game opens (' + from + ')');
    await wheel(f.x + f.width / 2, f.y + f.height * 0.8, -150); report(await at() === from, width + ': wheel over the game leaves the page alone');
    await wheel(4, height - 6, -150); report(await at() === from, width + ': wheel beside the game leaves the page alone');
    await wheel(f.x + f.width / 2, f.y + f.height * 0.2, 60); report(await pg.frameLocator('#player-stage iframe').locator('.menu').evaluate(m => m.scrollTop) > 0, width + ': a menu inside the game still scrolls');
    await pg.click('#player-close'); await pg.waitForTimeout(300); report(await at() === from, width + ': closing the game keeps your place');
    await wheel(width / 2, height / 2, -150); report(await at() < from, width + ': the page scrolls again afterwards');
    await ctx.close();
  }
  console.log(fails ? fails + ' failed' : 'all passed');
  await b.close(); process.exit(fails ? 1 : 0);
})();
