// Bad reception and the snow: about one flip in four a channel comes in
// poorly for a moment (the picture torn and bent by a filter over it, snow
// blended into it), then clears completely. And the snow of a channel
// locking in is blended into the picture, not laid over it.
const playwright = require('playwright');
const { check, done, browser, sleep, until } = require('./lib/common');
const { STUB } = require('./lib/youtube-stub');
const state = (pg) => pg.evaluate(() => {
  const tv = document.getElementById('tv'), snow = document.getElementById('tv-static'), layer = document.getElementById('tv-glitch');
  const px = snow.getContext('2d').getImageData(0, 0, snow.width, snow.height).data;
  let inked = 0, coloured = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 0) { inked++; if (Math.abs(px[i] - px[i + 2]) > 6) coloured++; }
  return { cls: tv.className, filter: layer.style.backdropFilter, blend: getComputedStyle(snow).mixBlendMode, opacity: getComputedStyle(snow).opacity, inked: inked / (px.length / 4), coloured: inked ? coloured / inked : 0, live: !!document.querySelector('#tv-frame iframe.live') };
});
(async () => {
  const b = await browser(playwright);
  // (the stand-in player with no button, so a flipped-to channel is up at once)
  const pg = await b.open('/tv/', { stub: () => STUB().replace('FADE = 2600', 'FADE = 0') });
  await pg.click('#tv-power');
  await pg.waitForSelector('#tv-frame iframe.live', { timeout: 30000 });
  await sleep(8000);
  let bad = null, tuned = null;
  for (let flip = 0; flip < 60 && !(bad && tuned); flip++) {
    await pg.click('#tv-ch-up', { force: true });
    const t0 = Date.now();
    while (Date.now() - t0 < 2500 && !(bad && tuned)) {
      const s = await state(pg);
      // (it comes and goes within the moment: caught while it is at its worst)
      if (!bad && /\bglitch\b/.test(s.cls) && !/tuning|snow|tuned/.test(s.cls) && /saturate\(0?\.\d/.test(s.filter) && s.inked > 0.01) bad = s;
      if (!tuned && /\btuned\b/.test(s.cls) && s.inked > 0) tuned = s;
      if (!/glitch|tuning|tuned/.test(s.cls) && s.live) break;
      await sleep(15);
    }
    await sleep(500);
  }
  check(!!bad, 'a channel comes in poorly now and then');
  if (bad) {
    check(/url\(["']?#tv-(?:zig|bar)\d+["']?\)/.test(bad.filter), 'the picture is torn by a filter over it', bad.filter);
    check(/saturate\(0?\.\d+\)/.test(bad.filter), 'and its colour washed out', bad.filter);
    check(bad.blend === 'hard-light' && bad.opacity === '1', 'the snow with it is blended into the picture', [bad.blend, bad.opacity]);
    check(bad.inked > 0.01 && bad.inked < 0.95, 'some snow, not a sheet of it', bad.inked);
    check(await until(async () => { const s = await state(pg); return !/glitch/.test(s.cls) && !s.filter; }, 6500), 'it clears completely within seconds');
    check(await pg.evaluate(() => document.querySelectorAll('filter[id^="tv-zig"]').length) >= 12, 'a set of tear patterns, drawn once');
    check(await pg.evaluate(() => document.querySelectorAll('filter[id^="tv-bar"]').length) >= 12, 'and a set for the thick rolling bar');
  }
  if (tuned) {
    check(tuned.blend === 'hard-light', 'locking in: the snow is blended into the picture', tuned.blend);
    check(tuned.coloured < 0.9, 'and is all but grey', tuned.coloured);
  } else console.log('     (no channel was caught locking in this time: every flip was instant)');
  // the dead channel: plain full snow, no blending
  let dead = null;
  for (let flip = 0; flip < 10 && !dead; flip++) {
    await pg.click('#tv-ch-up', { force: true });
    await sleep(700);
    const s = await state(pg);
    if (/\bsnow\b/.test(s.cls)) dead = s;
  }
  check(dead && dead.inked > 0.99 && dead.blend === 'normal', 'the dead channel: a full sheet of plain snow', dead);
  check(pg.errors.length === 0, 'no errors ' + pg.errors.join(' / '));
  await b.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
