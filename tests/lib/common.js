// Shared by the tests: where the site under test is, and small helpers.
const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8793';
const WS = BASE.replace(/^http/, 'ws');
const STUB_LOG = process.env.STUB_LOG || require('path').join(require('os').tmpdir(), 'stub-api.log');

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
// what the site has asked the stand-in API since `from` (a count from asked())
function asked(from = 0) {
  let lines = [];
  try { lines = fs.readFileSync(STUB_LOG, 'utf8').split('\n').filter(Boolean); } catch (e) {}
  return lines.slice(from).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
}
// the text of a request to the API (its prompt)
function promptOf(request) {
  const c = request.body && request.body.messages && request.body.messages[0] && request.body.messages[0].content;
  return Array.isArray(c) ? c.filter((p) => p.type === 'text').map((p) => p.text).join('\n') : String(c || '');
}
const randomId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
// POST to /api/play as the page does
async function play(body, headers) {
  const res = await fetch(BASE + '/api/play', { method: 'POST', headers: Object.assign({ Origin: BASE, 'Content-Type': 'application/json' }, headers || {}), body: typeof body === 'string' ? body : JSON.stringify(body) });
  let json = null;
  try { json = await res.clone().json(); } catch (e) {}
  return { status: res.status, json, res };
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
module.exports = { BASE, WS, STUB_LOG, check, done, sleep, until, asked, promptOf, randomId, play, chat, browser };
