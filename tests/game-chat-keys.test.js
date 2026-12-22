// Beside a game: typing stays in the chat box (never reaches the game), and
// arrow keys in an empty box go to the game.
const { chromium } = require('playwright');
const { BASE } = require('./lib/common');
const GAME = `<!doctype html><body style="background:#123;color:#fff">fake game<script>
window.keys = []; window.late = []; addEventListener('keydown', e => keys.push(e.key));
setTimeout(() => { addEventListener('keydown', e => late.push(e.key)); }, 600);   // (a game that starts listening once it has loaded)
parent.postMessage({ type: 'game-event', game: 'chess', event: 'start', detail: { text: 'New game', state: 'FEN' } }, location.origin);
</script></body>`;
let fails = 0; const report = (ok, t) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + t); };
(async () => {
  const b = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, extraHTTPHeaders: { 'CF-Connecting-IP': '10.9.' + (Date.now() % 250) + '.' + (Date.now() % 199) } });
  await ctx.route(/nightride|abacus|youtube/, r => r.abort());
  await ctx.route(/\/chess\/(\?.*)?$/, r => r.fulfill({ status: 200, contentType: 'text/html', body: GAME }));
  await ctx.route(BASE + '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(BASE + '/'); await pg.waitForTimeout(800);
  await pg.click('.card a.btn.play[href="/chess/"]'); await pg.waitForTimeout(1200);
  const game = pg.frameLocator('#player-stage iframe').locator('body');
  report(!(await pg.$('#talk-follow')), 'no "on it after every move" bar');
  await pg.click('#talk-input');
  await pg.keyboard.type('tell me the best move every move'); await pg.keyboard.press('Enter');
  await pg.waitForTimeout(300);
  await pg.keyboard.type('so is this safe'); 
  report(JSON.stringify(await game.evaluate(() => keys)) === '[]', 'typing after sending: game got nothing ' + JSON.stringify(await game.evaluate(() => keys)));
  report(await pg.inputValue('#talk-input') === 'so is this safe', 'text stayed in the box: ' + await pg.inputValue('#talk-input'));
  await pg.fill('#talk-input', '');
  await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('ArrowRight');
  report(JSON.stringify(await game.evaluate(() => keys)) === '["ArrowLeft","ArrowRight"]', 'empty box arrows reach the game');
  report(await pg.evaluate(() => document.activeElement.id) === 'talk-input', 'keyboard still in the box');
  await pg.keyboard.type('s');
  report(!(await game.evaluate(() => keys)).includes('s'), 's after arrows stays in the box');
  await pg.waitForTimeout(3000);
  report(!(await pg.textContent('#player')).includes('after every move'), 'no "after every move" text in the player');
  await game.click(); await pg.keyboard.press('w');
  report((await game.evaluate(() => late)).includes('w'), 'keys reach a game that began listening late');
  report(!errs.length, 'no errors ' + errs.join(';'));
  console.log(fails ? fails + ' failed' : 'all passed');
  await b.close();
})();
