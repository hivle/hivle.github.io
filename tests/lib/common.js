// Shared by the tests: where the site under test is, and small helpers.
const BASE = process.env.BASE || 'http://127.0.0.1:8793';
const WS = BASE.replace(/^http/, 'ws');

let fails = 0, passes = 0;
function check(ok, text, detail) {
  if (ok) passes++; else fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${!ok && detail !== undefined ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
  return !!ok;
}
function done() {
  console.log(fails ? `${fails} FAILED, ${passes} passed` : `all ${passes} passed`);
  process.exit(fails ? 1 : 0);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 10000, every = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = await fn(); if (v) return v; await sleep(every); }
  return false;
}
// a chat connection: { ws, got: [messages], say(name, text), wait(fn, ms), close() }
function chat(room) {
  const ws = new WebSocket(WS + '/api/chat/' + room), got = [];
  ws.onmessage = (e) => { try { got.push(JSON.parse(e.data)); } catch (err) {} };
  const open = new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('chat ' + room + ' did not open')); });
  return {
    ws, got, open,
    say: (name, text) => ws.send(JSON.stringify({ type: 'say', name, text })),
    wait: (fn, ms = 8000) => until(() => got.find(fn), ms, 50),
    close: () => { try { ws.close(); } catch (e) {} },
  };
}
// a browser for the page tests: the stand-in YouTube player, no radio, no outside counter
async function browser(playwright, more) {
  const { STUB } = require('./youtube-stub');
  const b = await playwright.chromium.launch({ args: ['--site-per-process', '--autoplay-policy=no-user-gesture-required', '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessChecks'] });
  b.open = async (path, o = {}) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }, o.ctx || {}));
    await ctx.route(/nightride|abacus/, (r) => r.abort());
    await ctx.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: (o.stub || STUB)() }));
    if (o.nolock) await ctx.route(BASE + '/', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
    if (o.init) await ctx.addInitScript(o.init);
    const pg = await ctx.newPage();
    pg.errors = [];
    pg.on('pageerror', (e) => pg.errors.push(e.message));
    await pg.goto(BASE + path);
    return pg;
  };
  return b;
}
module.exports = { BASE, WS, check, done, sleep, until, chat, browser };
