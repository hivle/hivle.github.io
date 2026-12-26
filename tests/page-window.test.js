// A program's own page opens in a window over the home page, not instead of
// it: from the picture and the lower half of its card.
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
    for (const [name, href, files] of [['YT Downloader', '/yt-downloader/', 3], ['Reddit Archiver', '/reddit-archiver/', 1], ['WinPlayer', '/winplayer/', 3], ['Chess for desktop', '/chess-desktop/', 3]]) {
      const game = href === '/chess-desktop/';          // (its picture starts the game: only the card's lower half, and not on a phone)
      if (game && size === 'phone') continue;
      if (game) { await pg.evaluate(() => { location.hash = '#games'; }); await pg.waitForTimeout(2500); }
      for (const link of game ? ['h3 a'] : ['a.shot', 'h3 a']) {
        if (process.env.SHOTS && link === 'h3 a') await pg.screenshot({ path: `${process.env.SHOTS}/card-${name.split(' ')[0]}.png` });
        if (link === 'a.shot') await pg.click(`a.shot[href="${href}"]`);
        else await pg.locator('.body', { has: pg.locator(`h3 a[href="${href}"]`) }).locator('> p').click({ force: true });   // (on the text, not just the title: the link lies over it)
        await pg.waitForSelector('#page-window iframe.ready', { timeout: 6000 }).catch(() => {});
        if (process.env.SHOTS) await pg.waitForTimeout(300);
        const s = await shown();
        check(s && s.title === name && s.links === files && s.fits && !s.sideways && new URL(pg.url()).pathname === '/', `${size}: ${name} (${link}): in a window, its downloads there, the site still behind it`, s);
        if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/win-${size}-${name.split(' ')[0]}.png` });
        if (link === 'a.shot') {
          await pg.frameLocator('#page-window iframe').locator('h2').first().click();     // (the keyboard in the page)
          await pg.keyboard.press('Escape');
        } else await pg.click('#page-window-close');
        await pg.waitForTimeout(200);
        check(await pg.evaluate(() => !document.getElementById('page-window').open && !document.querySelector('#page-window iframe')), `${size}: ${link === 'a.shot' ? 'Esc' : 'X'} closes it, the page dropped`);
      }
    }
    const under = await pg.evaluate(() => [...document.querySelectorAll('.body:has(h3 a) .buttons a, .body:has(h3 a) summary')].filter((e) => e.offsetWidth).map((e) => {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return e.contains(hit) ? '' : e.textContent.trim();
    }).filter(Boolean));
    check(!under.length, size + ': the buttons on the cards still work as buttons', under);
    if (size === 'computer') { await pg.evaluate(() => { location.hash = '#tools'; }); await pg.waitForTimeout(2500); }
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
