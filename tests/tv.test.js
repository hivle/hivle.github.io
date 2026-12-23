// The TV, end to end, in a real browser against the stand-in player: switching
// on and off, flipping channels, the little set and the big one, phone and
// desktop, the password screen, the tabs, keyboard use.
const { chromium } = require('playwright');
const { BASE } = require('./lib/common');
const { STUB } = require('./lib/youtube-stub');
// (pictures of each step, to look at when something fails)
const SHOTS = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'tv-shots-'));

let fails = 0;
function report(ok, text) { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); }
(async () => {
  const b = await chromium.launch({ args: ['--site-per-process', '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  async function open(o = {}) {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }, o.ctx || {}));
    await ctx.route(/nightride|abacus/, r => r.abort());
    await ctx.route('https://www.youtube-nocookie.com/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: STUB() }));
    if (o.nolock) await ctx.route(BASE + '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
    if (o.lock) await ctx.route(BASE + '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock="1000:a1b2c3d4e5f60718:0cd6eb6233966b21bdfcf36b5b7be3851157d7bf453d35c55e92098b25836ab0"') }); });
    if (o.init) await ctx.addInitScript(o.init);
    const pg = await ctx.newPage();
    pg.errors = [];
    pg.on('pageerror', e => pg.errors.push(e.message));
    await pg.goto(BASE + (o.path || '/tv/'));
    return { ctx, pg };
  }
  const text = (pg, sel) => pg.$eval(sel, e => e.textContent);
  const lines = pg => pg.$$eval('#chat-log li', ls => ls.map(l => l.textContent));
  async function until(fn, ms = 10000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } return false; }



  for (const [nm, vp] of [['desk', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]]) {
  const M = await open({ path: '/', nolock: true, ctx: { viewport: vp } });
  const pg = M.pg;
  pg.on('websocket', ws => { ws.on('framereceived', f => { if (/hello/.test(f.payload)) pg.hello = (pg.hello || 0) + 1; }); ws.on('socketerror', e => console.log('ws error', e)); });
  pg.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()); });
  await pg.keyboard.press('Space'); await pg.waitForTimeout(1200);
  const s0 = await pg.evaluate(() => ({ hidden: document.getElementById('tv').hidden, frames: document.querySelectorAll('#tv-frame iframe').length, quiet: !!document.getElementById('gate-quiet') }));
  report(s0.hidden && s0.frames === 0 && !s0.quiet, nm + ' main page: TV put away, nothing playing, no quiet button ' + JSON.stringify(s0));
  await pg.click('#tv-logo');
  for (let i = 0; i < 5; i++) { await pg.screenshot({ path: SHOTS + '/pk-' + nm + '-out' + i + '.png' }); await pg.waitForTimeout(150); }
  report(await until(() => pg.evaluate(() => !!document.querySelector('#tv-frame iframe.live') && document.getElementById('tv').classList.contains('lit')), 15000), nm + ' small: TV out and on, picture up');
  report(await until(() => pg.evaluate(() => /watching/.test(document.getElementById('chat-watching').textContent)), 8000), nm + ' small: chat joined');
  await pg.waitForTimeout(800);
  const geo = () => pg.evaluate(() => { const r = document.getElementById('tv-set').getBoundingClientRect(), w = document.querySelector('.tv-window').getBoundingClientRect(), c = document.getElementById('chat').getBoundingClientRect(); return { url: location.pathname, cls: document.documentElement.className, set: [r.left, r.top, r.width, r.height].map(Math.round), win: [w.left, w.top, w.width, w.height].map(Math.round), chat: [c.left, c.top, c.width, c.height].map(Math.round), focus: document.activeElement.id, leave: document.getElementById('tv-leave').textContent }; });
  const s1 = await geo();
  report(s1.cls.includes('tv-out') && !s1.cls.includes('tv-in') && s1.url === '/' && s1.set[0] >= s1.win[0] && s1.set[0] + s1.set[2] <= s1.win[0] + s1.win[2] + 1, nm + ' small state ' + JSON.stringify(s1));
  await pg.screenshot({ path: SHOTS + '/pk-' + nm + '-small.png' });
  await pg.click('#tv-grow');
  for (let i = 0; i < 4; i++) { await pg.screenshot({ path: SHOTS + '/pk-' + nm + '-in' + i + '.png' }); await pg.waitForTimeout(150); }
  await pg.waitForTimeout(1000);
  const s2 = await geo();
  report(s2.url === '/tv/' && s2.cls.includes('tv-in') && await pg.evaluate(() => !!document.querySelector('#tv-frame iframe.live')), nm + ' big ' + JSON.stringify(s2));
  report(/watching/.test(await pg.$eval('#chat-watching', e => e.textContent)), nm + ' big: still in the chat');
  await pg.screenshot({ path: SHOTS + '/pk-' + nm + '-big.png' });
  await pg.goBack(); await pg.waitForTimeout(1200);
  const s3 = await geo();
  report(s3.url === '/' && !s3.cls.includes('tv-in') && s3.cls.includes('tv-out'), nm + ' Back: small again ' + JSON.stringify(s3));
  await pg.click('#tv-grow'); await pg.waitForTimeout(900);
  await pg.click('#tv-leave');
  for (let i = 0; i < 4; i++) { await pg.screenshot({ path: SHOTS + '/pk-' + nm + '-back' + i + '.png' }); await pg.waitForTimeout(180); }
  await pg.waitForTimeout(1000);
  const s4 = await pg.evaluate(() => ({ url: location.pathname, cls: document.documentElement.className, hidden: document.getElementById('tv').hidden, frames: document.querySelectorAll('#tv-frame iframe').length, watching: document.getElementById('chat-watching').textContent }));
  report(s4.url === '/' && s4.hidden && s4.frames === 0 && !s4.watching, nm + ' main page from big: TV away, chat left ' + JSON.stringify(s4));
  await pg.click('#tv-logo'); await pg.waitForTimeout(900); await pg.keyboard.press('Escape'); await pg.waitForTimeout(1200);
  report(await pg.evaluate(() => document.getElementById('tv').hidden), nm + ' Esc closes the small window');
  await pg.click('#tv-logo'); await pg.waitForTimeout(250);
  const ghost = await pg.evaluate(() => !!document.querySelector('.tv-logo-ghost'));
  await pg.screenshot({ path: SHOTS + '/pk-' + nm + '-morph.png' });
  await pg.waitForTimeout(900);
  const lg = await pg.evaluate(() => { const l = document.getElementById('tv-logo'); return { op: getComputedStyle(l).opacity, inert: l.inert, ghost: !!document.querySelector('.tv-logo-ghost') }; });
  report(ghost && lg.op === '0' && lg.inert && !lg.ghost, nm + ' the little set turned into the TV ' + JSON.stringify(lg));
  await pg.click('#tv-leave'); await pg.waitForTimeout(1300);
  const lg2 = await pg.evaluate(() => { const l = document.getElementById('tv-logo'); return { hidden: document.getElementById('tv').hidden, op: getComputedStyle(l).opacity, inert: l.inert }; });
  report(lg2.hidden && lg2.op === '1' && !lg2.inert, nm + ' close: back in the little set ' + JSON.stringify(lg2));
  const r = await pg.evaluate(() => { const h = document.getElementById('radio-hide').getBoundingClientRect(); return { open: document.getElementById('radio').classList.contains('open'), arrow: [h.left, h.top, h.bottom].map(Math.round), vh: innerHeight }; });
  report(true, nm + ' radio ' + JSON.stringify(r));
  if (r.open) { await pg.click('#radio-hide'); await pg.waitForTimeout(500); }
  await pg.screenshot({ path: SHOTS + '/pk-' + nm + '-main.png' });
  report(pg.errors.length === 0, nm + ' no errors ' + pg.errors.join(' / '));
  await M.ctx.close();
  }
  {
  const M = await open({ path: '/', nolock: true });
  const pg = M.pg;
  await pg.keyboard.press('Space'); await pg.waitForTimeout(1200);
  // close while it is still growing: it should land in the logo
  await pg.click('#tv-logo'); await pg.waitForTimeout(150); await pg.keyboard.press('Escape');
  const path = [];
  for (let i = 0; i < 8; i++) { path.push(await pg.evaluate(() => { const r = document.getElementById('tv-set').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })); await pg.waitForTimeout(90); }
  const lg = await pg.evaluate(() => { const r = document.getElementById('tv-logo').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; });
  await pg.waitForTimeout(600);
  const before = path[path.length - 2];
  report(Math.abs(path[path.length - 1][0] - lg[0]) < 40 && Math.abs(path[path.length - 1][1] - lg[1]) < 40 && await pg.evaluate(() => document.getElementById('tv').hidden), 'closed mid-grow: lands in the logo ' + JSON.stringify({ path, lg }));
  // turned round while leaving
  await pg.click('#tv-logo'); await pg.waitForTimeout(1200); await pg.click('#tv-leave'); await pg.waitForTimeout(250);
  await pg.evaluate(() => document.getElementById('tv-grow').click());
  await pg.waitForTimeout(1500);
  const tr = await pg.evaluate(() => { const r = document.getElementById('tv-set').getBoundingClientRect(), s = document.getElementById('tv-room-spot').getBoundingClientRect(); return { cls: document.documentElement.className, url: location.pathname, hidden: document.getElementById('tv').hidden, off: [Math.round(r.left - s.left), Math.round(r.top - s.top)], tf: document.getElementById('tv-set').style.transform }; });
  report(!tr.hidden && tr.cls.includes('tv-in') && tr.off[0] === 0 && tr.off[1] === 0 && !tr.tf, 'bigger pressed while leaving: comes back, over its spot ' + JSON.stringify(tr));
  // Tab stays in the window (filling the tab)
  const seen = [];
  for (let i = 0; i < 14; i++) { await pg.keyboard.press('Tab'); seen.push(await pg.evaluate(() => { const a = document.activeElement; return (a.closest('#tv-room') ? 'room' : a.closest('#tv') ? 'tv' : 'PAGE') + ':' + (a.id || a.tagName); })); }
  report(!seen.some(x => x.startsWith('PAGE:') && x !== 'PAGE:BODY'), 'Tab stays with the TV ' + seen.join(' '));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(900); await pg.keyboard.press('Escape'); await pg.waitForTimeout(1300);
  report(await pg.evaluate(() => document.getElementById('tv').hidden && !document.querySelector('main').inert && location.pathname === '/'), 'Esc, Esc: back on the page, page reachable again');
  // tab back quickly
  await pg.click('#tab-tools'); await pg.waitForTimeout(80); await pg.click('#tab-games'); await pg.waitForTimeout(900);
  await pg.waitForTimeout(1000);
  report(await pg.evaluate(() => document.querySelectorAll('.card.breaking, .card.forming, .letters').length === 0 && getComputedStyle(document.getElementById('games')).display === 'block' && [...document.querySelectorAll('#games h3')].map(h => h.textContent).join('|') === 'Chess|Plane War|Flappy Bird|Hurdle|Room Tone|STAT'), 'tab picked back at once: games shown, words right');
  report(pg.errors.length === 0, 'edge cases: no errors ' + pg.errors.join(' / '));
  await M.ctx.close();
  }
  // locked page: no TV
  const L = await open({ path: '/', lock: true });
  await L.pg.waitForTimeout(1000);
  const l0 = await L.pg.evaluate(() => ({ hidden: document.getElementById('tv').hidden, gatetv: !!document.getElementById('gate-tv'), frames: document.querySelectorAll('#tv-frame iframe').length }));
  report(l0.hidden && !l0.gatetv && l0.frames === 0, 'password screen: no TV ' + JSON.stringify(l0));
  await L.pg.screenshot({ path: SHOTS + '/pk-locked.png' });
  const l1 = await L.pg.evaluate(() => ({ cls: document.documentElement.className, gate: getComputedStyle(document.getElementById('gate')).display, line: !!document.getElementById('gate-line'), pass: document.activeElement && document.activeElement.id }));
  report(/gated/.test(l1.cls) && /locked/.test(l1.cls) && l1.gate !== 'none' && !l1.line && l1.pass === 'gate-pass', 'locked: password screen, no jack-in line ' + JSON.stringify(l1));
  await L.pg.fill('#gate-pass', 'wrong'); await L.pg.keyboard.press('Enter'); await L.pg.waitForTimeout(1500);
  report(/denied/.test(await L.pg.textContent('#gate-ask')), 'wrong password: access denied');
  report(L.pg.errors.length === 0, 'locked: no errors ' + L.pg.errors.join(' / '));
  // unlocked device: straight in, prompt types, lock button brings the password back
  const U = await open({ path: '/', nolock: true });
  await U.pg.waitForTimeout(2500);
  const u0 = await U.pg.evaluate(() => ({ cls: document.documentElement.className, gate: getComputedStyle(document.getElementById('gate')).display, typed: document.querySelector('#prompt').textContent.length }));
  report(!/gated/.test(u0.cls) && u0.gate === 'none' && u0.typed > 3, 'unlocked: no enter screen, prompt typing ' + JSON.stringify(u0));
  await U.pg.keyboard.press('a'); await U.pg.mouse.click(700, 300); await U.pg.waitForTimeout(400);
  report(U.pg.errors.length === 0, 'unlocked: no errors ' + U.pg.errors.join(' / '));
  await U.ctx.close();
  // let in before (key kept): straight in, then the lock button brings the password screen back
  const K = await open({ path: '/', lock: true, init: "localStorage.setItem('siteKey','1000:a1b2c3d4e5f60718:0cd6eb6233966b21bdfcf36b5b7be3851157d7bf453d35c55e92098b25836ab0')" });
  await K.pg.waitForTimeout(1500);
  const k0 = await K.pg.evaluate(() => ({ cls: document.documentElement.className, gate: getComputedStyle(document.getElementById('gate')).display, btn: !document.getElementById('lock-again').hidden }));
  report(!/gated/.test(k0.cls) && k0.gate === 'none' && k0.btn, 'kept key: straight in, lock button there ' + JSON.stringify(k0));
  await K.pg.click('#lock-again'); await K.pg.waitForTimeout(120); await K.pg.screenshot({ path: SHOTS + '/pk-lock-on.png' }); await K.pg.waitForTimeout(780);
  const k1 = await K.pg.evaluate(() => ({ cls: document.documentElement.className, gate: getComputedStyle(document.getElementById('gate')).display, op: getComputedStyle(document.getElementById('gate')).opacity, f: document.activeElement.id, reloaded: !!window.__mark }));
  report(/gated locked|locked/.test(k1.cls) && k1.gate !== 'none' && k1.op === '1' && k1.f === 'gate-pass', 'lock button: password screen back ' + JSON.stringify(k1));
  await K.pg.fill('#gate-pass', 'test'); await K.pg.keyboard.press('Enter');
  await until(() => K.pg.evaluate(() => /granted/.test(document.getElementById('gate-ask').textContent)), 5000);
  const g0 = await K.pg.evaluate(() => ({ ask: document.getElementById('gate-ask').textContent, cls: document.documentElement.className }));
  await K.pg.waitForTimeout(900); await K.pg.screenshot({ path: SHOTS + '/pk-lock-off.png' });
  await K.pg.waitForTimeout(900);
  const g1 = await K.pg.evaluate(() => ({ cls: document.documentElement.className, gate: getComputedStyle(document.getElementById('gate')).display, main: getComputedStyle(document.querySelector('main')).visibility }));
  report(/granted/.test(g0.ask) && /locked/.test(g0.cls) && !/gated|locked/.test(g1.cls) && g1.gate === 'none' && g1.main === 'visible', 'unlock: access granted, then the screen goes out ' + JSON.stringify([g0, g1]));
  report(K.pg.errors.length === 0, 'kept key: no errors ' + K.pg.errors.join(' / '));
  await K.ctx.close();
  // the TV's own page
  const T = await open({ path: '/tv/' });
  await T.pg.mouse.click(600, 300); 
  report(await until(() => T.pg.evaluate(() => !!document.querySelector('#tv-frame iframe.live')), 15000), '/tv/ page: on');
  await T.pg.waitForTimeout(1500); await T.pg.screenshot({ path: SHOTS + '/pk-tvpage.png' });
  report(T.pg.errors.length === 0, '/tv/ no errors ' + T.pg.errors.join(' / '));
  console.log(fails ? fails + ' FAILED' : 'all passed');
  await b.close();
})();
