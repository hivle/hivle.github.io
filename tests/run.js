#!/usr/bin/env node
// Runs the site's tests. It starts the site on this machine (wrangler dev,
// with fresh, empty storage) and a stand-in for Anthropic's API (so nothing
// is spent and no key is needed), runs each *.test.* file in this folder,
// and stops what it started.
//
//   node tests/run.js              every test
//   node tests/run.js chat api     only the tests whose file name has "chat" or "api"
//
// Needs wrangler and playwright (npm install in this folder gets both; then
// "npx playwright install chromium" once). WRANGLER=/path/to/wrangler uses
// another wrangler.
const { spawn, spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');

const here = __dirname, root = path.join(here, '..');
const PORT = +process.env.PORT || 8793, STUB_PORT = +process.env.STUB_PORT || 8199;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'site-tests-'));
const env = Object.assign({}, process.env, { BASE: 'http://127.0.0.1:' + PORT, STUB_PORT: String(STUB_PORT), STUB_LOG: path.join(tmp, 'stub-api.log') });
const local = path.join(here, 'node_modules', '.bin', 'wrangler');
const wrangler = process.env.WRANGLER || (fs.existsSync(local) ? local : 'npx');
const started = [];
function start(cmd, args, log) {
  const out = fs.openSync(path.join(tmp, log), 'w');
  const child = spawn(cmd, args, { cwd: root, env, stdio: ['ignore', out, out], detached: true });
  started.push(child);
  return child;
}
function stop() {
  for (const child of started) { try { process.kill(-child.pid, 'SIGTERM'); } catch (e) {} }
}
const up = (port) => new Promise((ok) => { const r = http.get({ host: '127.0.0.1', port, path: '/', timeout: 1500 }, (res) => { res.resume(); ok(true); }); r.on('error', () => ok(false)); r.on('timeout', () => { r.destroy(); ok(false); }); });
async function waitFor(port, what, seconds) {
  for (let i = 0; i < seconds * 2; i++) { if (await up(port)) return; await new Promise((r) => setTimeout(r, 500)); }
  throw new Error(what + ' did not start (see ' + tmp + ')');
}

(async () => {
  const only = process.argv.slice(2);
  const tests = fs.readdirSync(here).filter((f) => /\.test\.m?js$/.test(f) && (!only.length || only.some((o) => f.includes(o)))).sort();
  if (!tests.length) { console.log('no tests match'); process.exit(1); }
  if (await up(PORT) || await up(STUB_PORT)) { console.log(`Something is already running on port ${PORT} or ${STUB_PORT}: stop it, or set PORT / STUB_PORT.`); process.exit(1); }
  start(process.execPath, [path.join(here, 'lib', 'stub-api.js')], 'stub.out');
  // (TEST_SPEED: the AIs' slow clocks, like "nobody for half an hour", run this many times faster)
  start(wrangler, [...(wrangler === 'npx' ? ['wrangler'] : []), 'dev', '--port', String(PORT), '--persist-to', path.join(tmp, 'state'),
    '--var', 'ANTHROPIC_API_KEY:test-key', '--var', 'ANTHROPIC_BASE_URL:http://127.0.0.1:' + STUB_PORT, '--var', 'TEST_SPEED:120'], 'site.out');
  await waitFor(STUB_PORT, 'the stand-in API', 15);
  await waitFor(PORT, 'the site', 60);
  const results = [];
  for (const test of tests) {
    console.log('\n=== ' + test);
    const t0 = Date.now();
    const run = spawnSync(process.execPath, [path.join(here, test)], { cwd: here, env, encoding: 'utf8', timeout: 900000 });
    const out = (run.stdout || '') + (run.stderr || '');
    process.stdout.write(out);
    const failed = run.status !== 0 || /^FAIL/m.test(out) || /\bFAILED\b|^\d+ failed/m.test(out);
    results.push({ test, failed, seconds: Math.round((Date.now() - t0) / 1000), oks: (out.match(/^ok/gm) || []).length });
  }
  console.log('\n=== summary');
  for (const r of results) console.log(`${r.failed ? 'FAIL' : 'ok  '} ${r.test}  (${r.oks} checks, ${r.seconds}s)`);
  const bad = results.filter((r) => r.failed).length;
  console.log(bad ? `${bad} of ${results.length} test files failed. Logs: ${tmp}` : `all ${results.length} test files passed`);
  stop();
  if (!bad) fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(String(e && e.message || e)); stop(); process.exit(1); });
process.on('SIGINT', () => { stop(); process.exit(130); });
