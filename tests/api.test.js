// The site's own addresses, asked directly: the visitor count, the
// downloads, and what must never be served (the server's code, these tests).
const { BASE, check, done } = require('./lib/common');
(async () => {
  // ---- pages and what is kept private
  for (const path of ['/', '/tv/', '/lock/', '/winplayer/', '/script.js', '/games.js', '/radio.js', '/lock.js', '/tv/set.js', '/tv/chat.js', '/style.css']) check((await fetch(BASE + path)).status === 200, 'served: ' + path);
  for (const path of ['/worker.js', '/retry.js', '/winplayer-version.js', '/wrangler.jsonc', '/package.json', '/tests/run.js', '/tests/lib/stub-api.js', '/.dev.vars', '/.gitignore', '/_headers'])
    check((await fetch(BASE + path)).status === 404, 'not served: ' + path);
  const missing = await fetch(BASE + '/no-such-page');
  check(missing.status === 404 && /html/.test(missing.headers.get('content-type') || ''), 'a missing page: the 404 page');
  check((await fetch(BASE + '/download/not-a-file.zip')).status === 404, 'an unknown download: 404');
  // (a button the Worker doesn't know keeps its release's own address: the two lists must say the same)
  const home = (await (await fetch(BASE + '/')).text()).replace(/<!--[\s\S]*?-->/g, '');   // (without the template card)
  const left = [...home.matchAll(/href="([^"]*\/releases\/[^"]*)"/g)].map((m) => m[1]);
  check(!left.length, 'every download button on the home page goes through /download/', left);
  for (const name of ['YtDownloader-windows.exe', 'YtDownloader-macos-arm64.zip', 'YtDownloader-linux-x64.tar.gz'])
    check(home.includes('href="/download/' + name + '"'), 'on the home page: /download/' + name);
  // (YT Downloader's own page: public, and with nothing on it that says where the files really are)
  const page = await fetch(BASE + '/yt-downloader/'), text = await page.text();
  check(page.status === 200 && !/github|hivle/i.test(text), 'served: /yt-downloader/, with no GitHub address');
  const buttons = [...text.matchAll(/href="\/download\/([^"]+)"/g)].map((m) => m[1]);
  check(buttons.length === 3 && buttons.every((name) => home.includes('href="/download/' + name + '"')), 'its three downloads are the card\'s', buttons);
  // (the number itself comes from GitHub: without a connection, a plain 502)
  for (const [path, file] of [['/reddit-archiver/', 'RedditArchiver.zip'], ['/chess-desktop/', 'chess-windows.zip']]) {
    const page = await (await fetch(BASE + path)).text(), zip = await fetch(BASE + '/download/' + file, { headers: { Range: 'bytes=0-3' } });
    const first = zip.body && (await zip.body.getReader().read()).value;
    check(page.includes('/download/' + file) && !/github|hivle/i.test(page), path + ': no GitHub address');
    check(zip.ok && first && first[0] === 0x50 && first[1] === 0x4b, file + ' is a real ZIP', zip.status);
  }
  const player = await (await fetch(BASE + '/winplayer/')).text();
  check(/\/download\/WinPlayer\.exe/.test(player) && !/github|hivle/i.test(player), '/winplayer/: no GitHub address');
  const newest = await fetch(BASE + '/download/winplayer-version.txt'), told = await newest.text();
  check(newest.status === 200 ? /^version=\d+(\.\d+)+\nurl=\S+\/winplayer\/\n/.test(told) && !/github|hivle|\.file=/i.test(told) : newest.status === 502 && newest.headers.get('cache-control') === 'no-store', 'WinPlayer\'s newest version: with no GitHub address, or not available', { status: newest.status, told });
  const version = await fetch(BASE + '/download/yt-downloader-version.txt'), number = await version.text();
  check(version.status === 200 ? /^\d+\n$/.test(number) : version.status === 502 && version.headers.get('cache-control') === 'no-store', 'YT Downloader\'s newest version: a number, or not available', { status: version.status, number });
  // (every page's own files carry a version, so a browser never keeps an old copy: see the Worker)
  for (const path of ['/', '/tv/', '/lock/']) {
    const html = await (await fetch(BASE + path)).text();
    const own = [...html.matchAll(/(?:src|href)="((?:\.\.\/|\/)?[\w\/.-]+\.(?:js|css))(\?v=[\w.-]+)?"/g)];
    check(own.length >= 2 && own.every((m) => m[2]), path + ': every script and stylesheet has a version', own.filter((m) => !m[2]).map((m) => m[1]));
    for (const [, file, v] of own) {
      const kept = async (at) => /immutable/.test((await fetch(BASE + at)).headers.get('cache-control') || '');
      check(await kept(file + v) && !(await kept(file + '?v=wrong')) && !(await kept(file)), path + ': ' + file + ' is kept by the browser, under its own number only', v);
    }
  }

  // ---- the visitor count
  const got = await fetch(BASE + '/api/visits');
  check([200, 503].includes(got.status) && got.headers.get('cache-control') === 'no-store', 'visits: read (or not ready), never cached');
  check((await fetch(BASE + '/api/visits', { method: 'DELETE' })).status === 405, 'visits: only GET and POST');
  if (got.status === 200) {
    const a = (await (await fetch(BASE + '/api/visits', { method: 'POST' })).json()).value;
    const b = (await (await fetch(BASE + '/api/visits', { method: 'POST' })).json()).value;
    check(b === a, 'visits: a second post from the same address the same day does not count', { a, b });
  } else console.log('     (the count has no starting number on this machine: its counting is not checked)');

  // ---- the TV's chat address
  check((await fetch(BASE + '/api/chat/99')).status === 404, 'chat: no such channel');
  const plain = await fetch(BASE + '/api/chat/1');
  check(plain.status === 426, 'chat: a plain request is refused');
  check((await fetch(BASE + '/api/chat/0')).status === 404 && (await fetch(BASE + '/api/chat/9')).status === 404, 'chat: only the TV\'s eight channels');

  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
