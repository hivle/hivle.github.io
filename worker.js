// The site on Cloudflare: its own files, served as they are (the ASSETS
// binding), and two things that live elsewhere, sent there without the
// visitor ever seeing where:
//  - the games, each a Cloudflare project of its own: /chess/... is passed to
//    the chess project as /..., and so on (see "services" in wrangler.jsonc);
//  - the desktop apps' downloads, fetched from their latest release and
//    handed over as if they were the site's own files.
// It also keeps the footer's visitor count itself, at /api/visits, and the
// TV's chat rooms, one for each channel, at /api/chat/<channel number>.
import { DurableObject } from 'cloudflare:workers';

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

    // The visitor count: GET reads it, POST adds this visitor (the page posts
    // once a day per browser). Kept by the one Counter below.
    if (url.pathname === '/api/visits') {
      if (request.method !== 'GET' && request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
      const counter = env.COUNTER.get(env.COUNTER.idFromName('visitors'));
      const value = request.method === 'POST' ? await counter.hit() : await counter.read();
      if (value === null) return Response.json({ error: 'not ready' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
      return Response.json({ value }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // The TV's chat: a channel's room, joined over a WebSocket
    const chat = url.pathname.match(/^\/api\/chat\/(\d{1,2})$/);
    if (chat) {
      const number = +chat[1];
      if (number < 1 || number > 40) return new Response('No such channel', { status: 404 });
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const room = env.CHAT.get(env.CHAT.idFromName('channel-' + number));
      return room.fetch(request);
    }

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

// The visitor count, in Cloudflare's own storage (a Durable Object: one copy
// of the number, so two visitors at once can't both write the same count).
// The first time, it starts from the count the old counting service had, so
// the number carries on; until that is read it answers null (no counter shown).
const OLD_COUNT = 'https://abacus.jasoncameron.dev/get/hivle-github-io/visitors';

export class Counter extends DurableObject {
  async start() {
    let value = await this.ctx.storage.get('visits');
    if (typeof value === 'number') return value;
    try {
      const old = await fetch(OLD_COUNT);
      const data = old.ok ? await old.json() : null;
      if (!data || typeof data.value !== 'number') return null;
      // (another request may have started it meanwhile)
      value = await this.ctx.storage.get('visits');
      if (typeof value === 'number') return value;
      await this.ctx.storage.put('visits', data.value);
      return data.value;
    } catch (e) {
      return null;
    }
  }
  async read() {
    return this.start();
  }
  async hit() {
    const value = await this.start();
    if (value === null) return null;
    await this.ctx.storage.put('visits', value + 1);
    return value + 1;
  }
}

// ---- The TV's chat rooms. One Durable Object per channel holds everyone
// connected to it (as WebSockets, which Cloudflare keeps open while the
// object sleeps between messages) and the last 50 messages, so a newcomer
// sees the recent chat. It also tells everyone how many are watching.
//
// What a visitor sends:   { type: 'say', name, text }
// What they are sent:     { type: 'hello', log: [message...], watching }
//                         { type: 'message', message }   message: { name, text, at }
//                         { type: 'watching', watching }
//                         { type: 'refused', why }       (their message was not sent)
//
// Against spam and abuse, all checked here, where a visitor can't get round
// them: names of 2-16 letters, digits, spaces, _ or -; messages of at most
// 200 characters, cleaned of control and invisible characters; at most one
// message every 1.5 seconds and 6 in 20 seconds from each connection; the
// same message not twice in a row; at most 4 connections from one address
// per room; and the worst words starred out.
const KEEP = 50;
const NAME = /^[\p{L}\p{N} _-]{2,16}$/u;
const BLOCKED = ['nigger', 'nigga', 'faggot', 'fag', 'retard', 'kike', 'chink', 'spic', 'tranny', 'wetback', 'coon'];
const BLOCKED_RE = new RegExp('\\b(' + BLOCKED.join('|') + ')s?\\b', 'gi');

function clean(text) {
  return String(text || '')
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export class ChatRoom extends DurableObject {
  async fetch(request) {
    const address = request.headers.get('CF-Connecting-IP') || 'unknown';
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    if (this.ctx.getWebSockets(address).length >= 4) {
      server.accept();
      server.send(JSON.stringify({ type: 'refused', why: 'Too many windows open on this channel.' }));
      server.close(1008, 'too many connections');
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server, [address]);
    server.serializeAttachment({ last: 0, recent: [], said: '' });
    const log = (await this.ctx.storage.get('log')) || [];
    server.send(JSON.stringify({ type: 'hello', log, watching: this.watching() }));
    this.everyone({ type: 'watching', watching: this.watching() });
    return new Response(null, { status: 101, webSocket: client });
  }

  watching(leaving) {
    return this.ctx.getWebSockets().filter((ws) => ws !== leaving && ws.readyState === 1).length;
  }

  everyone(message, leaving) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === leaving) continue;
      try { ws.send(text); } catch (e) {}
    }
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 2000) return;
    let word;
    try { word = JSON.parse(data); } catch (e) { return; }
    if (!word || word.type !== 'say') return;
    const refuse = (why) => ws.send(JSON.stringify({ type: 'refused', why }));

    const name = clean(word.name);
    if (!NAME.test(name)) return refuse('Pick a name of 2 to 16 letters or numbers.');
    let text = clean(word.text);
    if (!text) return;
    if (text.length > 200) return refuse('Keep it under 200 characters.');

    const me = ws.deserializeAttachment() || { last: 0, recent: [], said: '' };
    const now = Date.now();
    me.recent = (me.recent || []).filter((t) => now - t < 20000);
    if (now - me.last < 1500 || me.recent.length >= 6) return refuse('Slow down a little.');
    if (text.toLowerCase() === me.said) return refuse('You just said that.');
    me.last = now;
    me.recent.push(now);
    me.said = text.toLowerCase();
    ws.serializeAttachment(me);

    text = text.replace(BLOCKED_RE, (w) => '*'.repeat(w.length));
    const message = { name: name.replace(BLOCKED_RE, (w) => '*'.repeat(w.length)), text, at: now };
    const log = (await this.ctx.storage.get('log')) || [];
    log.push(message);
    await this.ctx.storage.put('log', log.slice(-KEEP));
    this.everyone({ type: 'message', message });
  }

  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) {}
    this.everyone({ type: 'watching', watching: this.watching(ws) }, ws);
  }

  async webSocketError(ws) {
    this.everyone({ type: 'watching', watching: this.watching(ws) }, ws);
  }
}
