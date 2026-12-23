// Nothing works for nobody: the pictures of a card's slideshow are only
// fetched with the mouse on it, a game that is closed but kept stops drawing
// (and goes on when resumed), and the TV's sound engine rests once it's off.
const { chromium } = require('playwright');
const { STUB } = require('./lib/youtube-stub');
const { BASE, check, done, until } = require('./lib/common');
const GAME = `<!doctype html><body>fake game<script>
window.frames_ = 0; window.wrong = 0;
(function run() { frames_++; requestAnimationFrame(run); })();
window.stopOne = function () { cancelAnimationFrame(requestAnimationFrame(function () { wrong++; })); };
</script></body>`;
(async () => {
  const b = await chromium.launch({ args: ['--site-per-process', '--autoplay-policy=no-user-gesture-required', '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => {
    const Real = window.AudioContext; window.sounds = [];
    window.AudioContext = function () { const a = new Real(); window.sounds.push(a); return a; };
  });
  await ctx.route(/nightride/, (r) => r.abort());
  await ctx.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: STUB() }));
  await ctx.route(/\/chess\/(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: GAME }));
  await ctx.route(BASE + '/', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
  const pg = await ctx.newPage(), errs = [], pictures = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  pg.on('request', (r) => { if (/\/assets\//.test(r.url())) pictures.push(r.url().split('/').pop()); });
  await pg.goto(BASE + '/');
  await pg.waitForTimeout(1500);

  // ---- the slideshow
  const later = await pg.evaluate(() => [...document.querySelectorAll('.shot img[data-src]')].map((i) => i.dataset.src.split('/').pop()));
  check(later.length > 10 && !later.some((name) => pictures.includes(name)), 'the slideshows\' other pictures are not fetched with the page', pictures);
  await pg.hover('.card:has(a[href="/chess/"])');
  check(await until(() => pg.evaluate(() => { const on = document.querySelector('.shot img.on'); return on && on.naturalWidth > 0; }), 4000), 'the mouse on a card: the next picture comes');
  check(!(await pg.evaluate(() => [...document.querySelectorAll('.shot img')].filter((i) => i.src && i.complete && !i.naturalWidth && i.offsetParent).length)), 'no broken pictures');

  // ---- a kept game
  await pg.click('.card a.btn.play[href="/chess/"]');
  await pg.waitForTimeout(1000);
  const game = pg.frames().find((f) => /\/chess\//.test(f.url()));
  const drawn = async (ms) => { const a = await game.evaluate(() => frames_); await pg.waitForTimeout(ms); return (await game.evaluate(() => frames_)) - a; };
  check(await drawn(700) > 5, 'an open game draws');
  await pg.click('#player-close');
  await pg.waitForTimeout(200);
  check(await drawn(700) === 0, 'closed but kept: it stops drawing');
  await game.evaluate(() => stopOne());
  await pg.click('.card a.btn.play[href="/chess/"]');
  await pg.waitForTimeout(300);
  check(await drawn(700) > 5, 'resumed: it draws again');
  check(await game.evaluate(() => wrong) === 0, 'a frame it called off while kept never comes');
  await pg.click('#player-close');

  // ---- the TV's sound
  const running = () => pg.evaluate(() => window.sounds.some((a) => a.state === 'running'));
  await pg.click('#tv-logo');
  check(await until(running, 5000), 'the TV on: its sound engine runs');
  await pg.waitForTimeout(3000);
  await pg.keyboard.press('Escape');
  await pg.waitForTimeout(3000);
  check(await running(), 'just off: still running (its last sounds are to end by themselves)');
  check(await until(async () => !(await running()), 9000), 'off a while: it rests');
  await pg.click('#tv-logo');
  check(await until(running, 5000), 'on again: it runs again');
  check(!errs.length, 'no errors', errs);
  await b.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
