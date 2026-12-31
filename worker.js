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
import { retry } from './retry.js';
import { versionFile } from './winplayer-version.js';

const GAMES = { chess: 'CHESS', 'plane-war': 'PLANE_WAR', hurdle: 'HURDLE', 'flappy-bird': 'FLAPPY_BIRD', backrooms: 'BACKROOMS' };
const PATHS = { chess: 'chess', 'plane-war': 'plane-war', hurdle: 'hurdle', 'flappy-bird': 'Flappy-Bird', backrooms: 'backrooms' };   // (as the page links them)
const RELEASES = 'https://github.com/hivle/';
const DOWNLOADS = {
  'chess-windows.zip': 'chess/releases/latest/download/Chess-windows.zip',
  'chess-mac.zip': 'chess/releases/latest/download/Chess-mac.zip',
  'chess-linux.tar.gz': 'chess/releases/latest/download/Chess-linux.tar.gz',
  'RedditArchiver.zip': 'reddit-history-manager/archive/refs/heads/main.zip',
  'WinPlayer.exe': 'music_player/releases/latest/download/WinPlayer.exe',
  'WinPlayer-macos.zip': 'music_player/releases/latest/download/WinPlayer-macos.zip',
  'WinPlayer-linux-x86_64.tar.gz': 'music_player/releases/latest/download/WinPlayer-linux-x86_64.tar.gz',
  'WinPlayer-linux-x86_64.AppImage': 'music_player/releases/latest/download/WinPlayer-linux-x86_64.AppImage',
  'YtDownloader-windows.exe': 'yt-downloader/releases/latest/download/YtDownloader.exe',
  'YtDownloader-macos-arm64.zip': 'yt-downloader/releases/latest/download/YtDownloader-macOS.zip',
  'YtDownloader-linux-x64.tar.gz': 'yt-downloader/releases/latest/download/YtDownloader-Linux.tar.gz',
};

// The pages' own scripts and stylesheets, each numbered by what is in it
// (?v=..., from the ETag Cloudflare gives a file: a new one only when the file
// changes). So browsers may keep them for a year without asking again. (A new
// file goes here and in run_worker_first in wrangler.jsonc; one left out
// still works, but is asked about on every visit.)
const FILES = ['/style.css', '/script.js', '/games.js', '/radio.js', '/lock.js', '/tv/tv.css', '/tv/set.js', '/tv/chat.js'];
const markOf = (response) => (response.headers.get('ETag') || '').replace(/^W\//, '').replace(/[^\w]/g, '').slice(0, 10);
let marks = null;       // (once found; never kept while still being looked up: a look-up ends with the visit that began it)
async function marksOf(env, url) {
  const all = {};
  await Promise.all(FILES.map(async (file) => {
    const mark = markOf(await env.ASSETS.fetch(new Request(new URL(file, url), { method: 'HEAD' })));
    if (mark) all[file] = mark;
  }));
  return all;
}
let stamp = '';         // this version of the site: for a file whose own number isn't known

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
      const value = request.method === 'POST' ? await counter.hit(request.headers.get('CF-Connecting-IP') || '') : await counter.read();
      return Response.json({ value }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // The TV's chat: a channel's room, joined over a WebSocket
    const chat = url.pathname.match(/^\/api\/chat\/(\d{1,2})$/);
    if (chat) {
      const number = +chat[1];
      if (number < 1 || number > CHANNELS) return new Response('No such channel', { status: 404 });   // (the TV's channels only)
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const room = env.TV_CHAT.get(env.TV_CHAT.idFromName('channel-' + number));
      return room.fetch(request);
    }

    if (first === 'download' && parts.length === 3) {
      const name = decodeURIComponent(parts[2]);
      if (name === 'yt-downloader-version.txt') return ytDownloaderVersion();
      if (name === 'winplayer-version.txt') return winplayerVersion(url);
      if (!DOWNLOADS[name]) {
        const missing = await env.ASSETS.fetch(new Request(new URL('/404.html', url), request));
        return new Response(missing.body, { status: 404, headers: missing.headers });
      }
      const file = await retry(() => fetch(RELEASES + DOWNLOADS[name], { redirect: 'follow' }));
      if (!file || !file.ok) return new Response('This download is not available just now.', { status: 502, headers: { 'Cache-Control': 'no-store' } });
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
    // And each page's own scripts and stylesheets are given their numbers
    // (?v=..., see FILES), so a browser never goes on using a copy it kept
    // from before. (The numbers written in the pages themselves are only
    // what they'd have without this Worker.)
    const file = /\.(?:js|css)$/.test(url.pathname);
    const [response, known] = await Promise.all([env.ASSETS.fetch(request), file ? null : marks || marksOf(env, url).catch(() => ({}))]);
    if (known && !marks && Object.keys(known).length === FILES.length) marks = known;
    if (file) {
      // (kept for a year only when asked for by the number it has now)
      const asked = url.searchParams.get('v');
      if (response.status !== 200 || !asked || asked !== markOf(response)) return response;
      const kept = new Response(response.body, response);
      kept.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return kept;
    }
    if (!(response.headers.get('Content-Type') || '').includes('text/html')) return response;
    if (!stamp) stamp = String(env.VERSION && env.VERSION.id || '').replace(/[^\w]/g, '').slice(0, 10) || Date.now().toString(36);
    const versioned = (attribute) => ({
      element(el) {
        const at = el.getAttribute(attribute) || '';
        const own = /^(?!\/\/)(?![a-z][a-z0-9+.-]*:)([^?#]+\.(?:js|css))(?:\?[^#]*)?$/i.exec(at);   // (a file of this site's own)
        if (own) el.setAttribute(attribute, own[1] + '?v=' + (known[own[1]] || stamp));
      },
    });
    return new HTMLRewriter().on('a[href^="' + RELEASES + '"]', {
      element(a) {
        const href = a.getAttribute('href').slice(RELEASES.length);
        for (const name in DOWNLOADS) if (DOWNLOADS[name] === href) { a.setAttribute('href', '/download/' + name); return; }
      },
    }).on('script[src]', versioned('src')).on('link[rel="stylesheet"][href]', versioned('href')).transform(response);
  },
};

// What YT Downloader asks to find out whether it is out of date: the number of
// its latest release and nothing else ("36"). Read from the release that the
// downloads above come from, so the two always match.
async function ytDownloaderVersion() {
  const numberOf = (answer) => /\/releases\/tag\/rust-preview-(\d+)$/.exec(answer && answer.headers.get('Location') || '');
  const number = numberOf(await retry(() => fetch(RELEASES + 'yt-downloader/releases/latest', { redirect: 'manual' }), numberOf));
  if (!number) return new Response('Not available just now.', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  return new Response(number[1] + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}

// What WinPlayer asks once a day: its newest version (the version.txt of its
// latest release, so it always matches the downloads above), the page its
// "Download" link opens, and for each package it can install by itself where
// it is, its SHA-256 and its size (winplayer-version.js).
async function winplayerVersion(url) {
  const file = await retry(() => fetch(RELEASES + 'music_player/releases/latest/download/version.txt', { redirect: 'follow', signal: AbortSignal.timeout(2500) }));   // (the app waits 5 s at most: a stalled try is given up in time for another)
  const answer = file && file.ok && versionFile(await file.text(), url.origin, DOWNLOADS);
  if (!answer) return new Response('Not available just now.', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  return new Response(answer, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}

// The visitor count, in Cloudflare's own storage (a Durable Object: one copy
// of the number, so two visitors at once can't both write the same count).

export class Counter extends DurableObject {
  async start() { return (await this.ctx.storage.get('visits')) || 0; }
  async read() {
    return this.start();
  }
  // One visit a day from an address, however often it posts. (No address is
  // kept for that: only a scrambled form of each of today's, which can't be
  // turned back into it, and all of them are dropped when the day is over.)
  async hit(address) {
    const value = await this.start();
    if (address) {
      const day = new Date().toISOString().slice(0, 10);
      let today = await this.ctx.storage.get('today');
      if (!today || today.day !== day) today = { day, salt: crypto.randomUUID(), seen: {} };
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(today.salt + address));
      const key = [...new Uint8Array(hash).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (today.seen[key]) return value;
      if (Object.keys(today.seen).length < 5000) today.seen[key] = 1;   // (a very busy day: past that, every post counts)
      await this.ctx.storage.put('today', today);
    }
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
//                         { type: 'refused', why, wait } (their message was not sent; wait: ms
//                                                         till they may send again, if that was why)
//
// Against spam and abuse, all checked here, where a visitor can't get round
// them: names of 2-16 letters, digits, spaces, _ or -; messages of at most
// 200 characters, cleaned of control and invisible characters; at most one
// message every 1.5 seconds and 6 in 20 seconds from each connection; the
// same message not twice in a row; at most 4 connections from one address
// per room (known only while they are connected); and the worst words
// starred out.
const CHANNELS = 8;          // as many as the TV has (tv/set.js)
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

export class Room extends DurableObject {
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
    const refuse = (why, wait) => ws.send(JSON.stringify({ type: 'refused', why, wait }));   // wait: ms till they may send again

    const name = clean(word.name);
    if (!NAME.test(name)) return refuse('Pick a name of 2 to 16 letters or numbers.');
    let text = clean(word.text);
    if (!text) return;
    if (text.length > 200) return refuse('Keep it under 200 characters.');

    const me = ws.deserializeAttachment() || { last: 0, recent: [], said: '' };
    const now = Date.now();
    me.recent = (me.recent || []).filter((t) => now - t < 20000);
    if (now - me.last < 1500 || me.recent.length >= 6) {
      const wait = Math.max(1500 - (now - me.last), me.recent.length >= 6 ? 20000 - (now - me.recent[0]) : 0);
      return refuse('Slow down a little.', Math.max(0, Math.ceil(wait)));
    }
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

// (the old chat rooms and the AI characters' own store: nothing uses them any
// more; they go, with all they held, in the next deploy)
export class ChatRoom extends DurableObject { async alarm() {} }
export class Lounge extends DurableObject { async alarm() {} }
