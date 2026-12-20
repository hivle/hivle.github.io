// Beside a game: the AIs watch every move, speak only when there's something
// to say, and show "is typing" first.
const { chromium } = require('playwright');
const { BASE } = require('./lib/common');
const game = (g) => `<!doctype html><body style="background:#123;color:#fff">fake game<script>
function tell(event, text, state) { parent.postMessage({ type: 'game-event', game: '${g}', event, detail: { text, state } }, location.origin); }
window.tell = tell; tell('start', 'New game started', 'start state');
</script></body>`;
let fails = 0; const report = (ok, t) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + t); };
(async () => {
  const b = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, extraHTTPHeaders: { 'CF-Connecting-IP': '10.8.' + (Date.now() % 250) + '.' + (Date.now() % 200) } });
  await ctx.route(/nightride|abacus|youtube/, r => r.abort());
  await ctx.route(/\/chess\/(\?.*)?$/, r => r.fulfill({ status: 200, contentType: 'text/html', body: game('chess') }));
  await ctx.route(/\/Flappy-Bird\/(\?.*)?$/i, r => r.fulfill({ status: 200, contentType: 'text/html', body: game('flappy-bird') }));
  await ctx.route(BASE + '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const posts = []; pg.on('request', q => { if (q.url().endsWith('/api/play')) posts.push({ t: Date.now(), b: JSON.parse(q.postData()) }); });
  await pg.goto(BASE + '/'); await pg.waitForTimeout(800);
  await pg.click('.card a.btn.play[href="/chess/"]');
  const count = () => pg.$$eval('#talk-log li:not(.typing)', l => l.length);
  await pg.waitForFunction(() => document.querySelectorAll('#talk-log li:not(.typing)').length > 0, null, { timeout: 16000 }).catch(() => {});
  report(await count() === 1, 'game start: a line without asking: ' + await pg.textContent('#talk-log'));
  {
    const g0 = pg.frameLocator('#player-stage iframe').locator('body');
    await pg.waitForTimeout(4500);
    const n = await count();
    await g0.evaluate(() => window.tell('progress', 'You played e4', 'FEN e4'));
    const typ = await pg.waitForSelector('#talk-log li.typing', { timeout: 6000 }).then(() => true, () => false);
    report(typ && await count() === n, 'remark: "is typing" first: ' + (typ ? await pg.textContent('#talk-log li.typing') : ''));
    await pg.waitForFunction(n => document.querySelectorAll('#talk-log li:not(.typing)').length > n, n, { timeout: 16000 }).catch(() => {});
    report(await count() === n + 1 && !(await pg.$('#talk-log li.typing')), 'then the line, typing gone');
    await pg.waitForTimeout(4200);
  }
  const g = pg.frameLocator('#player-stage iframe').locator('body');
  for (let m = 1; m <= 3; m++) {
    const n0 = await count();
    await g.evaluate((m) => window.tell('progress', 'You played move ' + m, 'FEN ' + m), m);
    const got = await pg.waitForFunction(n => document.querySelectorAll('#talk-log li:not(.typing)').length > n, n0, { timeout: 16000 }).then(() => true, () => false);
    report(got, 'chess move ' + m + ' -> ' + (await pg.$$eval('#talk-log li', l => l.map(x => x.textContent))).at(-1));
    await pg.waitForTimeout(4200);
  }
  const p0 = posts.length, n0 = await count();
  await g.evaluate(() => window.tell('progress', 'quiet', 'FEN q')); await pg.waitForTimeout(4000);
  report(posts.length === p0 + 1 && await count() === n0 && !(await pg.$('#talk-log li.typing')), 'nothing interesting: asked once, PASS shows nothing (no typing either)');
  report(!(await pg.textContent('#talk-note')), 'no note after a PASS');
  // flappy: points every 1.5 s -> at most one look per ~8 s
  await pg.click('#player-close'); await pg.waitForTimeout(600);
  await pg.click('.card a.btn.play[href="/Flappy-Bird/"]'); await pg.waitForTimeout(2500);
  const f = pg.frameLocator('#player-stage iframe').locator('body');
  const q0 = posts.length;
  for (let i = 1; i <= 12; i++) { await f.evaluate((i) => window.tell('progress', 'Score ' + i, 'score ' + i), i); await pg.waitForTimeout(1500); }
  const looks = posts.slice(q0);
  report(looks.length >= 2 && looks.length <= 3, 'flappy 18 s of points: ' + looks.length + ' looks');
  const q1 = posts.length;
  await f.evaluate(() => window.tell('over', 'Crashed with 12', 'dead')); await pg.waitForTimeout(2500);
  report(!errs.length, 'no errors ' + errs.join(';'));
  console.log(fails ? fails + ' failed' : 'all passed');
  await b.close();
})();
