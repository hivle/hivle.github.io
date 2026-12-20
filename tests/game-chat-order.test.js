// Beside a game: the player's questions come first and are answered in
// order; a game switch clears the chat.
const { chromium } = require('playwright');
const { BASE } = require('./lib/common');
const GAME = `<!doctype html><body style="background:#123;color:#fff">fake game<script>
function tell(event, text, state) { parent.postMessage({ type: 'game-event', game: 'chess', event, detail: { text, state } }, location.origin); }
window.tell = tell;
</script></body>`;
let fails = 0; const report = (ok, t) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + t); };
(async () => {
  const b = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, extraHTTPHeaders: { 'CF-Connecting-IP': '10.6.' + (Date.now() % 250) + '.' + (Date.now() % 199) } });
  await ctx.route(/nightride|abacus|youtube/, r => r.abort());
  await ctx.route(/\/chess\/(\?.*)?$/, r => r.fulfill({ status: 200, contentType: 'text/html', body: GAME }));
  await ctx.route(BASE + '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const posts = []; pg.on('request', q => { if (q.url().endsWith('/api/play')) posts.push({ t: Date.now(), b: JSON.parse(q.postData()) }); });
  await pg.goto(BASE + '/'); await pg.waitForTimeout(800);
  await pg.click('.card a.btn.play[href="/chess/"]'); await pg.waitForTimeout(1500);
  const g = pg.frameLocator('#player-stage iframe').locator('body');
  const log = () => pg.$$eval('#talk-log li', l => l.map(x => x.className + ':' + x.textContent));
  // 1. a look is "being typed" when the player asks: the look's line never shows, the answer does
  await g.evaluate(() => window.tell('progress', 'You played e4', 'FEN e4'));
  await pg.waitForSelector('#talk-log li.typing', { timeout: 6000 });
  report(posts.length === 1 && posts[0].b.fresh === true, 'first look sent with fresh');
  const t0 = Date.now();
  await pg.fill('#talk-input', 'what do you think?'); await pg.press('#talk-input', 'Enter');
  report(posts.length === 2 && posts[1].b.ask === 'what do you think?', 'question sent at once');
  const typ = await pg.textContent('#talk-log li.typing').catch(() => '');
  report(/is typing/.test(typ), 'typing shown for the answer: ' + typ);
  await pg.waitForFunction(() => /answering what do you think/.test(document.getElementById('talk-log').textContent), null, { timeout: 15000 }).catch(() => {});
  const dt = Date.now() - t0;
  await pg.waitForTimeout(12000);
  let l = await log();
  report(!l.some(x => / on - /.test(x)), 'the old look never showed: ' + JSON.stringify(l));
  report(l.some(x => /answering what do you think/.test(x)), 'answer showed after ' + dt + ' ms (about typing time of a ~70-letter line)');
  // 2. two questions quickly: both answered, in order, merged into one ask while the first is out
  await pg.fill('#talk-input', 'first q'); await pg.press('#talk-input', 'Enter');
  await pg.waitForTimeout(100);
  await pg.fill('#talk-input', 'second q'); await pg.press('#talk-input', 'Enter');
  await pg.fill('#talk-input', 'third q'); await pg.press('#talk-input', 'Enter');
  report(!(await pg.textContent('#talk-note')), 'no "slow down" for quick messages: ' + await pg.textContent('#talk-note') + ' / ' + JSON.stringify(await log()) + ' / box ' + await pg.inputValue('#talk-input'));
  await pg.waitForFunction(() => /answering second q third q/.test(document.getElementById('talk-log').textContent), null, { timeout: 30000 }).catch(() => {});
  l = (await log()).filter(x => !/typing/.test(x));
  const i1 = l.findIndex(x => /answering first q/.test(x)), i2 = l.findIndex(x => /answering second q third q/.test(x));
  report(i1 >= 0 && i2 > i1, 'answered in order: ' + JSON.stringify(l.slice(-6)));
  report(!(await pg.$('#talk-log li.typing')), 'no typing left over');
  report(/with /.test(await pg.textContent('#talk-who')), 'header: ' + await pg.textContent('#talk-who'));
  // 3. switch games while a question is on its way: the new game's chat works at once
  await ctx.route(/\/Flappy-Bird\/(\?.*)?$/i, r => r.fulfill({ status: 200, contentType: 'text/html', body: GAME.replace("game: 'chess'", "game: 'flappy-bird'") }));
  await pg.waitForTimeout(3500);
  await pg.fill('#talk-input', 'old game question'); await pg.press('#talk-input', 'Enter');
  await pg.click('#player-close'); await pg.waitForTimeout(300);
  await pg.click('.card a.btn.play[href="/Flappy-Bird/"]'); await pg.waitForTimeout(800);
  await pg.fill('#talk-input', 'hi flappy'); await pg.press('#talk-input', 'Enter');
  await pg.waitForFunction(() => /answering hi flappy/.test(document.getElementById('talk-log').textContent), null, { timeout: 20000 }).catch(() => {});
  l = await log();
  report(l.some(x => /answering hi flappy/.test(x)) && !l.some(x => /old game question/.test(x)), 'new game answered, nothing from the old: ' + JSON.stringify(l));
  report(!errs.length, 'no errors ' + errs.join(';'));
  console.log(fails ? fails + ' failed' : 'all passed');
  await b.close();
})();
