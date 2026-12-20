// Switching tabs: the cards crumble from the top right into Matrix
// characters (drawn on a canvas over the page), which fall into a pile at
// the bottom and rise into the other section's cards. It is over in about
// two seconds, leaves nothing behind, can be cut short by another click,
// and is skipped altogether when less motion is asked for.
const playwright = require('playwright');
const { check, done, browser, sleep, until } = require('./lib/common');
const tidy = (pg, tab) => pg.evaluate((tab) => document.querySelectorAll('.card.breaking, .card.forming, .letters, .card[style*="clip-path"]').length === 0 &&
  getComputedStyle(document.getElementById(tab)).display === 'block' &&
  [...document.querySelectorAll('#' + tab + ' .card h3')].every((h) => /^[\x20-\x7e]+$/.test(h.textContent)), tab);
(async () => {
  const b = await browser(playwright);
  for (const [name, viewport, most] of [['desktop', { width: 1280, height: 800 }, 1100], ['phone', { width: 390, height: 780 }, 420]]) {
    const pg = await b.open('/', { nolock: true, ctx: { viewport } });
    await sleep(1200);
    const before = await pg.evaluate(() => [...document.querySelectorAll('#tools .card h3')].map((h) => h.textContent));
    await pg.evaluate(() => document.getElementById('tab-tools').click());
    await sleep(250);
    const crumbling = await pg.evaluate(() => { const c = [...document.querySelectorAll('#games .card')]; return [c[0].style.clipPath, c[c.length - 1].style.clipPath]; });
    check(/polygon|inset/.test(crumbling.join()), name + ': the cards are cut away bit by bit', crumbling);
    await sleep(750);
    const mid = await pg.evaluate(() => {
      const c = document.querySelector('canvas.letters');
      if (!c) return null;
      const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let inked = 0, low = 0;
      for (let i = 3; i < px.length; i += 4) if (px[i] > 40) { inked++; if (i / 4 / c.width > c.height * 0.6) low++; }
      return { inked: inked / (px.length / 4), low: low / (inked || 1), events: getComputedStyle(c).pointerEvents };
    });
    check(mid && mid.inked > 0.002 && mid.low > 0.8 && mid.events === 'none', name + ': the characters are in a pile at the bottom, not in the way of clicks', mid);
    check(await until(() => tidy(pg, 'tools'), 2200), name + ': over within about two seconds, nothing left behind');
    check(JSON.stringify(await pg.evaluate(() => [...document.querySelectorAll('#tools .card h3')].map((h) => h.textContent))) === JSON.stringify(before), name + ': the words are as they were');
    // cut short
    await pg.evaluate(() => { document.getElementById('tab-games').click(); });
    await sleep(120);
    await pg.evaluate(() => { document.getElementById('tab-tools').click(); });
    await sleep(60);
    await pg.evaluate(() => { document.getElementById('tab-games').click(); });
    check(await until(() => tidy(pg, 'games'), 3000), name + ': clicked back and forth quickly, it ends on the last one picked');
    check(pg.errors.length === 0, name + ': no errors ' + pg.errors.join(' / '));
    await pg.context().close();
  }
  const still = await b.open('/', { nolock: true, ctx: { reducedMotion: 'reduce' } });
  await sleep(1000);
  await still.evaluate(() => document.getElementById('tab-tools').click());
  check(await still.evaluate(() => !document.querySelector('.letters') && getComputedStyle(document.getElementById('tools')).display === 'block'), 'less motion asked for: switched at once, no show');
  await b.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
