// A program's own page opens in a window over the home page, not instead of
// it: from the picture and the Info button of its card.
const { chromium } = require('playwright');
const { BASE, check, done } = require('./lib/common');
(async () => {
  const b = await chromium.launch();
  for (const [size, options] of [['computer', { viewport: { width: 1366, height: 768 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const ctx = await b.newContext(options);
    await ctx.route(/nightride|youtube/, (r) => r.abort());
    await ctx.route(BASE + '/', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/data-lock="[^"]*"/, 'data-lock=""') }); });
    const pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(BASE + '/#tools');
    await pg.waitForTimeout(1200);
    const shown = () => pg.evaluate(() => {
      const d = document.getElementById('page-window'), f = d.querySelector('iframe');
      if (!d.open || !f || !f.classList.contains('ready')) return null;
      const r = d.getBoundingClientRect(), p = f.contentDocument.documentElement;
      return { title: document.getElementById('page-window-title').textContent, links: f.contentDocument.querySelectorAll('a[href^="/download/"]').length,
        fits: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, sideways: p.scrollWidth > p.clientWidth };
    });
    for (const [name, href] of [['YT Downloader', '/yt-downloader/'], ['WinPlayer', '/winplayer/']]) {
      for (const link of size === 'phone' ? ['a.shot'] : ['a.shot', 'a.btn']) {
        await pg.click(`${link}[href="${href}"]`);
        await pg.waitForSelector('#page-window iframe.ready', { timeout: 6000 }).catch(() => {});
        const s = await shown();
        check(s && s.title === name && s.links === 3 && s.fits && !s.sideways && new URL(pg.url()).pathname === '/', `${size}: ${name} (${link}): in a window, its three downloads there, the site still behind it`, s);
        if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/win-${size}-${name.split(' ')[0]}.png` });
        if (link === 'a.shot') {
          await pg.frameLocator('#page-window iframe').locator('h2').first().click();     // (the keyboard in the page)
          await pg.keyboard.press('Escape');
        } else await pg.click('#page-window-close');
        await pg.waitForTimeout(200);
        check(await pg.evaluate(() => !document.getElementById('page-window').open && !document.querySelector('#page-window iframe')), `${size}: ${link === 'a.shot' ? 'Esc' : 'X'} closes it, the page dropped`);
      }
    }
    await pg.click('a.shot[href="/winplayer/"]');
    await pg.mouse.click(4, 400);
    await pg.waitForTimeout(200);
    check(await pg.evaluate(() => !document.getElementById('page-window').open), size + ': a click beside it closes it');
    check(!errs.length, size + ': no errors', errs);
    await ctx.close();
  }
  await b.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
