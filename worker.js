// The site on Cloudflare: its own files, served as they are (the ASSETS
// binding), and two things that live elsewhere, sent there without the
// visitor ever seeing where:
//  - the games, each a Cloudflare project of its own: /chess/... is passed to
//    the chess project as /..., and so on (see "services" in wrangler.jsonc);
//  - the desktop apps' downloads, fetched from their latest release and
//    handed over as if they were the site's own files.
const GAMES = { chess: 'CHESS', 'plane-war': 'PLANE_WAR', hurdle: 'HURDLE', 'flappy-bird': 'FLAPPY_BIRD' };
const PATHS = { chess: 'chess', 'plane-war': 'plane-war', hurdle: 'hurdle', 'flappy-bird': 'Flappy-Bird' };   // (as the page links them)
const RELEASES = 'https://github.com/hivle/';
const DOWNLOADS = {
  'chess-windows.zip': 'chess/releases/latest/download/Chess-windows.zip',
  'chess-mac.zip': 'chess/releases/latest/download/Chess-mac.zip',
  'chess-linux.tar.gz': 'chess/releases/latest/download/Chess-linux.tar.gz',
  'WinPlayer.exe': 'music_player/releases/latest/download/WinPlayer.exe',
  'YtDownloader-windows.exe': 'yt-downloader/releases/latest/download/YtDownloader-rust-windows.exe',
  'YtDownloader-macos-arm64.zip': 'yt-downloader/releases/latest/download/YtDownloader-rust-macos-arm64.zip',
  'YtDownloader-linux-x64.tar.gz': 'yt-downloader/releases/latest/download/YtDownloader-rust-linux-x64.tar.gz',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split('/');            // ['', first, ...rest]
    const first = (parts[1] || '').toLowerCase();

    if (first === 'download' && parts.length === 3) {
      const name = decodeURIComponent(parts[2]);
      if (!DOWNLOADS[name]) {
        const missing = await env.ASSETS.fetch(new Request(new URL('/404.html', url), request));
        return new Response(missing.body, { status: 404, headers: missing.headers });
      }
      const file = await fetch(RELEASES + DOWNLOADS[name], { redirect: 'follow' });
      if (!file.ok) return new Response('This download is not available just now.', { status: 502 });
      const headers = new Headers({
        'Content-Type': file.headers.get('Content-Type') || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'public, max-age=600',
      });
      if (file.headers.get('Content-Length')) headers.set('Content-Length', file.headers.get('Content-Length'));
      return new Response(file.body, { status: 200, headers });
    }

    if (GAMES[first]) {
      // /chess (no slash) and other spellings go to the address the page uses
      if (parts.length === 2 || parts[1] !== PATHS[first]) {
        const to = new URL(url);
        to.pathname = '/' + PATHS[first] + '/' + parts.slice(2).join('/');
        return Response.redirect(to.toString(), 301);
      }
      const inner = new URL(url);
      inner.pathname = '/' + parts.slice(2).join('/');
      return env[GAMES[first]].fetch(new Request(inner, request));
    }

    // The site's own files. On a page, the download buttons are pointed at
    // this site's own /download/ addresses (the page itself still has the
    // releases' own, for wherever else it is served).
    const response = await env.ASSETS.fetch(request);
    if (!(response.headers.get('Content-Type') || '').includes('text/html')) return response;
    return new HTMLRewriter().on('a[href^="' + RELEASES + '"]', {
      element(a) {
        const href = a.getAttribute('href').slice(RELEASES.length);
        for (const name in DOWNLOADS) if (DOWNLOADS[name] === href) { a.setAttribute('href', '/download/' + name); return; }
      },
    }).transform(response);
  },
};
