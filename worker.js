// The site on Cloudflare: its own files, served as they are (the ASSETS
// binding), and two things that live elsewhere, sent there without the
// visitor ever seeing where:
//  - the games, each a Cloudflare project of its own: /chess/... is passed to
//    the chess project as /..., and so on (see "services" in wrangler.jsonc);
//  - the desktop apps' downloads, fetched from their latest release and
//    handed over as if they were the site's own files.
// It also keeps the footer's visitor count itself, at /api/visits, and the
// TV's chat rooms, one for each channel, at /api/chat/<channel number>,
// with the AIs who live in the TV (characters.js, lounge.js), who also keep
// a player company beside a game, at /api/play (see play below).
import { DurableObject } from 'cloudflare:workers';
import { NAMES, ROOMS, GAME_NAMES, isCharacterName, speak, coach } from './characters.js';
import { retry } from './retry.js';
import { versionFile } from './winplayer-version.js';
export { Lounge } from './lounge.js';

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
const FILES = ['/style.css', '/script.js', '/games.js', '/game-chat.js', '/radio.js', '/lock.js', '/tv/tv.css', '/tv/set.js', '/tv/chat.js'];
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
      if (!ROOMS[number]) return new Response('No such channel', { status: 404 });   // (the TV's channels only)
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426, headers: { 'X-Characters': env.ANTHROPIC_API_KEY ? 'on' : 'off' } });   // (whether the key is set: never the key itself)
      const room = env.CHAT.get(env.CHAT.idFromName('channel-' + number));
      const inner = new Request(request);
      inner.headers.set('X-Channel', String(number));   // (which room it is: set here, never by the visitor)
      return room.fetch(inner);
    }

    if (url.pathname === '/api/play') return play(request, env);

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

// ---- Beside a game: one of the AIs remarks on how it's going, or answers
// the player, in a chat only they see (characters.js: coach). The page posts
//   { id, game, name, events: [{ event, text, at }], state, ask }
// id: a random id the player's browser keeps (their private memory goes by
// it); name: their chat name, if they have one; events: what just happened,
// oldest first; state: the game as it stands; ask: what they just said ('' for
// a remark on the play); fresh: true when the game was just opened (someone
// new keeps them company). It answers { who, text, lines: [{ who, text }],
// here, following } (lines: what each said, in order: with two or three of
// them in the chat another may answer the first; here: who's in the chat),
// or { wait } (ms: too soon), or { quiet: true, here, following } (nothing
// to say just now).
// following: the player asked them to keep at something after every move
// (like "tell me the best move each turn"): the page then asks after each
// thing that happens, until they say stop.
// The page asks after each move (every few seconds at most in the fast
// games); a remark is '' (PASS) when there's nothing interesting to say.
// To keep the cost down, all checked here: a look at the play at most every
// 4 s (2.5 s after a game ends) and 90 an hour for a player, or, asked to
// keep at it after every move, every 2.5 s and 90 an hour; an answer at most
// every 3 s and 20 an hour; 150 an hour from one address, whatever ids it sends; and
// on the whole site at most PLAY_HOURLY an hour and PLAY_DAY a day.
const PLAY_DAY = 500, PLAY_HOURLY = 150;
const CHIME = 0.4;     // with others in the chat: the chance another answers a line
const PLAYER_ID = /^[0-9a-f]{32}$/;
async function play(request, env) {
  const headers = { 'Cache-Control': 'no-store' };
  const quiet = (more) => Response.json(Object.assign({ quiet: true }, more || {}), { headers });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  // (only this site's own pages)
  const origin = request.headers.get('Origin');
  let host = '';
  try { host = new URL(origin).host; } catch (e) {}
  if (!host || host !== new URL(request.url).host) return new Response('Forbidden', { status: 403 });
  if (!env.ANTHROPIC_API_KEY) return quiet({ off: true });
  if (+(request.headers.get('Content-Length') || 0) > 8000) return new Response('Too big', { status: 413 });
  let body = '';
  const reader = request.body ? request.body.getReader() : null, decoder = new TextDecoder();
  for (let size = 0; reader;) {           // (read no more than 8000 bytes, whatever it says)
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 8000) { reader.cancel().catch(() => {}); return new Response('Too big', { status: 413 }); }
    body += decoder.decode(value, { stream: true });
  }
  body += decoder.decode();
  let word;
  try { word = JSON.parse(body); } catch (e) { return new Response('Bad request', { status: 400 }); }
  const id = String(word && word.id || '');
  const game = String(word && word.game || '');
  if (!PLAYER_ID.test(id) || !Object.hasOwn(GAME_NAMES, game)) return new Response('Bad request', { status: 400 });
  let name = clean(word.name);
  if (!NAME.test(name) || isCharacterName(name)) name = '';
  const ask = clean(word.ask).slice(0, 200).replace(BLOCKED_RE, (w) => '*'.repeat(w.length));
  const now = Date.now();
  const events = (Array.isArray(word.events) ? word.events : []).slice(-8).map((e) => ({
    event: ['start', 'progress', 'over'].includes(e && e.event) ? e.event : 'progress',
    text: clean(e && e.text).slice(0, 200),
    at: Math.min(now, Math.max(now - 3600000, +(e && e.at) || now)),
  })).filter((e) => e.text);
  const state = clean(word.state).slice(0, 600);
  if (!ask && !events.length) return new Response('Bad request', { status: 400 });
  const over = !ask && events[events.length - 1].event === 'over';

  const lounge = env.LOUNGE.get(env.LOUNGE.idFromName('lounge'));
  const address = request.headers.get('CF-Connecting-IP') || 'unknown';
  let who, here, arrived, talk, mind, noted, follow, budget;
  try {
    const gate = await lounge.playGate(id, address, !!ask, over, game);
    if (!gate.ok) return Response.json({ wait: Math.ceil(gate.wait) }, { status: 429, headers });
    budget = env.COUNTER.get(env.COUNTER.idFromName('play'));
    if (!(await budget.spend(PLAY_DAY, PLAY_HOURLY))) return quiet();
    // (asked for one of them by name: they come over)
    const called = ask ? NAMES.find((n) => new RegExp('(^|[^\\p{L}])' + escapeRe(n) + '($|[^\\p{L}])', 'iu').test(ask)) : null;
    // (lines of theirs the page dropped unseen: forgotten)
    const dropped = (Array.isArray(word.dropped) ? word.dropped : []).slice(-4)
      .map((d) => ({ who: String(d && d.who || ''), text: String(d && d.text || '').slice(0, 320) }))
      .filter((d) => NAMES.includes(d.who) && d.text);
    ({ who, here, arrived, talk, mind, noted, follow } = await lounge.playMind(id, game, name, { fresh: word.fresh === true, asked: !!ask, called, dropped }));
  } catch (e) {
    console.log('play failed:', e && e.message);
    return quiet();
  }
  const others = (n) => here.filter((h) => h !== n);
  const zone = request.cf && typeof request.cf.timezone === 'string' ? request.cf.timezone : '';
  const line = await coach(env, { who, others: others(who), arrived, game, name, events, state, talk, ask, mind: { ...mind, public: noted[who] || [] }, follow, zone });
  const lines = ask ? [{ from: 'player', text: ask }] : [];
  if (line && line.text) lines.push({ from: 'ai', who, text: line.text });
  // with two (or three) in the chat, now and then another answers a remark
  // on the game (not an answer to the player: that would hold it up)
  let notes = line && line.note ? [line.note] : [];
  const other = line && line.text && !ask ? others(who)[Math.floor(Math.random() * others(who).length)] : null;
  if (other && Math.random() < (follow ? CHIME / 3 : CHIME)) {
    try {
      if (await budget.spend(PLAY_DAY, PLAY_HOURLY)) {
        const more = await coach(env, { who: other, others: others(other), game, name, events, state, talk: [...talk, ...lines], mind: { ...mind, public: noted[other] || [] }, chime: { who, text: line.text }, zone });
        if (more && more.text) lines.push({ from: 'ai', who: other, text: more.text });
        if (more && more.note) notes.push(more.note);
      }
    } catch (e) {
      console.log('play chime failed:', e && e.message);
    }
  }
  let following = !!follow;
  try {
    following = (await lounge.playSaid(id, { lines, game, result: over ? events[events.length - 1].text : '', note: notes[notes.length - 1], follow: line && line.follow })).following;
  } catch (e) {
    console.log('play not kept:', e && e.message);   // (the answer still goes back)
  }
  const said = lines.filter((l) => l.from === 'ai').map((l) => ({ who: l.who, text: l.text }));
  if (!said.length) return quiet({ here, following });
  return Response.json({ who: said[0].who, text: said[0].text, lines: said, here, following }, { headers });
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
  // (another of these, named 'characters', keeps the chat characters' count
  // for the day: true while it is under the limit, counting this one)
  async spend(limit, hourly) {
    const now = new Date().toISOString();
    const day = now.slice(0, 10), hour = now.slice(0, 13);
    const spent = (await this.ctx.storage.get('spent')) || { day, n: 0 };
    if (spent.day !== day) { spent.day = day; spent.n = 0; }
    if (spent.hour !== hour) { spent.hour = hour; spent.h = 0; }
    if (spent.n >= limit || spent.h >= hourly) return false;
    spent.n++;
    spent.h++;
    await this.ctx.storage.put('spent', spent);
    return true;
  }
}

// ---- The TV's chat rooms. One Durable Object per channel holds everyone
// connected to it (as WebSockets, which Cloudflare keeps open while the
// object sleeps between messages) and the last 50 messages, so a newcomer
// sees the recent chat. It also tells everyone how many are watching.
//
// What a visitor sends:   { type: 'say', name, text }
//                         { type: 'now', video, advert, t, length } (what the TV is showing,
//                                                         t seconds into its length)
// What they are sent:     { type: 'hello', log: [message...], watching, ai, room }
//                         { type: 'message', message }   message: { name, text, at, bot }
//                         { type: 'watching', watching }
//                         { type: 'typing', name, done } (one of the AIs is writing)
//                         { type: 'refused', why, wait } (their message was not sent; wait: ms
//                                                         till they may send again, if that was why)
//
// The AIs who live in the rooms (characters.js; bot: true on their
// messages) answer now and then when someone says something, always when one
// is named, and when a room someone is watching has gone quiet one of them
// speaks up, often with the other talking back for a few messages (less
// often once no visitor has said anything for a while). To keep the cost down: one message at a
// time per room, at least 8 seconds apart, at most 30 an hour in a room, 4
// answers in 10 minutes to any one visitor's messages, and on the whole site
// at most 40 an hour and 200 a day (tries that fail count too).
//
// Against spam and abuse, all checked here, where a visitor can't get round
// them: names of 2-16 letters, digits, spaces, _ or -; messages of at most
// 200 characters, cleaned of control and invisible characters; at most one
// message every 1.5 seconds and 6 in 20 seconds from each connection; the
// same message not twice in a row; at most 4 connections from one address
// per room; and the worst words starred out.
const KEEP = 50;
const ANSWER = 0.6;          // how often they answer something not said to them
const GAP = 8000;            // milliseconds at least between two of theirs
const PER_HOUR = 30;         // at most, in a room
const PER_DAY = 200;         // at most, on the whole site
const SITE_HOURLY = 40;      // at most, on the whole site in an hour
const PER_VISITOR = 12;      // answers to one visitor's messages in 10 minutes
const QUIET = 40000;         // a room quiet this long, with someone watching: one of them speaks up
const LONELY = 120000;       // ...or this long, once no visitor has spoken for LONELY_AFTER
const COMPANY = 0.35;        // the chance another comes over to one alone (then they talk)
const LONELY_AFTER = 1200000;
const BANTER = [0.65, 0.4, 0.25];   // the chance of each further message in a back-and-forth
// how long till they next think of speaking, like real regulars: usually a
// minute or a few, now and then longer
function lull() {
  const r = Math.random();
  const minutes = r < 0.5 ? 1 + Math.random() * 1.5 : r < 0.88 ? 2.5 + Math.random() * 2.5 : 5 + Math.random() * 3;
  return minutes * 60000;
}

// What a video is called, from YouTube's public oEmbed address: { title, by }
async function titleOf(video) {
  try {
    const url = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + video);
    const answer = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!answer.ok) return null;
    const data = await answer.json();
    return { title: clean(data.title).slice(0, 150), by: clean(data.author_name).slice(0, 60) };
  } catch (e) {
    return null;
  }
}
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
    const number = +request.headers.get('X-Channel') || 0;
    // (their time zone, as the network gives it: the AIs keep the visitors' clock. Nothing else of theirs.)
    const zone = request.cf && typeof request.cf.timezone === 'string' ? request.cf.timezone : '';
    if (zone && zone !== (await this.ctx.storage.get('zone'))) await this.ctx.storage.put('zone', zone);
    if (number && (await this.ctx.storage.get('number')) !== number) await this.ctx.storage.put('number', number);
    this.ctx.acceptWebSocket(server, [address]);
    server.serializeAttachment({ last: 0, recent: [], said: '' });
    await this.tellLounge();
    if (this.env.ANTHROPIC_API_KEY) {      // (someone new: one of them speaks up soon)
      const alarm = await this.ctx.storage.getAlarm(), soon = Date.now() + 20000 + Math.random() * 25000;
      if (!alarm || alarm > soon + 30000) await this.ctx.storage.setAlarm(soon);
    }
    const log = (await this.ctx.storage.get('log')) || [];
    // (whether the AIs are on, i.e. the key is set: never the key itself, nor who they are)
    server.send(JSON.stringify({ type: 'hello', log, watching: this.watching(), ai: !!this.env.ANTHROPIC_API_KEY, room: number }));
    this.everyone({ type: 'watching', watching: this.watching() });
    return new Response(null, { status: 101, webSocket: client });
  }

  // those watching: the visitors connected, and the AIs here (this.ais)
  people(leaving) {
    return this.ctx.getWebSockets().filter((ws) => ws !== leaving && ws.readyState === 1).length;
  }
  watching(leaving) {
    return this.people(leaving) + (this.ais || []).length;
  }
  lounge() {
    return this.env.LOUNGE.get(this.env.LOUNGE.idFromName('lounge'));
  }
  // tells the Lounge how many visitors are here, and hears which AIs are
  async tellLounge(leaving) {
    const number = await this.ctx.storage.get('number');
    if (!number || !this.env.ANTHROPIC_API_KEY) { this.ais = []; return; }
    try {
      this.ais = await this.lounge().report(number, this.people(leaving), await this.ctx.storage.get('zone'));
      await this.ctx.storage.put('ais', this.ais);
    } catch (e) {
      this.ais = (await this.ctx.storage.get('ais')) || [];
    }
  }
  // the Lounge says who of the AIs is here now (some came or went)
  async present(number, ais) {
    if (!(await this.ctx.storage.get('number'))) await this.ctx.storage.put('number', number);
    const before = this.ais || (await this.ctx.storage.get('ais')) || [];
    this.ais = Array.isArray(ais) ? ais.filter((n) => NAMES.includes(n)) : [];
    await this.ctx.storage.put('ais', this.ais);
    this.everyone({ type: 'watching', watching: this.watching() });
    // (those who just came in see what's on: told once the Lounge is done moving them)
    const on = await this.ctx.storage.get('on');
    if (on && on.title && this.ais.some((n) => !before.includes(n))) this.ctx.waitUntil(this.lounge().saw(number, on).catch(() => {}));
  }
  async aisHere() {
    if (!this.ais) this.ais = (await this.ctx.storage.get('ais')) || [];
    return this.ais;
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
    if (word && word.type === 'now') return this.showing(ws, word);
    // (its tab put out of sight for a while, or looked at again: then one of the AIs may speak up soon)
    if (word && word.type === 'away') {
      const mine = ws.deserializeAttachment() || { last: 0, recent: [], said: '' };
      const was = !!mine.away;
      mine.away = word.away === true;
      ws.serializeAttachment(mine);
      if (was && !mine.away && this.env.ANTHROPIC_API_KEY) {
        const alarm = await this.ctx.storage.getAlarm(), soon = Date.now() + 20000 + Math.random() * 25000;
        if (!alarm || alarm > soon) await this.ctx.storage.setAlarm(soon);
      }
      return;
    }
    if (!word || word.type !== 'say') return;
    const refuse = (why, wait) => ws.send(JSON.stringify({ type: 'refused', why, wait }));   // wait: ms till they may send again

    const name = clean(word.name);
    if (!NAME.test(name)) return refuse('Pick a name of 2 to 16 letters or numbers.');
    if (isCharacterName(name)) return refuse('That name belongs to one of the AIs who live here. Pick another with /name.');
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
    // (one of them may answer, unless this visitor has had their share lately)
    const visitor = await this.visitorKey(this.ctx.getTags(ws)[0] || 'unknown');
    const asked = (await this.askedLately(now))[visitor] || [];
    if (asked.length < PER_VISITOR) this.ctx.waitUntil(this.answer(message.text, visitor, asked));
  }
  // How many answers each visitor has had lately (see PER_VISITOR). No
  // address is kept for it: each goes by a scrambled form of theirs (which
  // can't be turned back into it), and a count is dropped once it is ten
  // minutes old. (The addresses an earlier version kept are deleted.)
  async visitorKey(address) {
    let salt = await this.ctx.storage.get('salt');
    if (!salt) { salt = crypto.randomUUID(); await this.ctx.storage.put('salt', salt); }
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + address));
    return [...new Uint8Array(hash).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  async askedLately(now) {
    if (!this.swept) {
      this.swept = true;
      const old = await this.ctx.storage.list({ prefix: 'asked:' });
      for (let keys = [...old.keys()]; keys.length; keys = keys.slice(100)) await this.ctx.storage.delete(keys.slice(0, 100));
    }
    const all = (await this.ctx.storage.get('asked')) || {}, out = {};
    for (const [key, times] of Object.entries(all)) {
      const recent = times.filter((t) => now - t < 600000);
      if (recent.length) out[key] = recent;
    }
    return out;
  }

  // ---- What the TV is showing, as told by those watching (all see the same,
  // by the TV's timetable), with its title from YouTube, for the characters.
  async showing(ws, word) {
    const me = ws.deserializeAttachment() || {};
    const now = Date.now();
    if (now - (me.told || 0) < 5000) return;
    me.told = now;
    ws.serializeAttachment(me);
    const video = String(word.video || '');
    if (!/^[\w-]{6,20}$/.test(video)) return;
    const on = (await this.ctx.storage.get('on')) || {};
    if (on.video === video) return;
    const titles = (await this.ctx.storage.get('titles')) || {};
    let title = titles[video];
    if (!title) {
      title = await titleOf(video);
      if (title) {                      // (kept only when found: a failed look-up is tried again next time)
        const keys = Object.keys(titles);
        if (keys.length >= 200) delete titles[keys[0]];
        titles[video] = title;
        await this.ctx.storage.put('titles', titles);
      } else title = { title: '', by: '' };
    }
    const playing = { video, advert: !!word.advert, title: title.title, by: title.by };
    // (when it began, if they said how far in it is: for which still of it the AIs see)
    const t = +word.t, length = +word.length;
    if (t >= 0 && length > 0 && t <= length && length < 86400) { playing.began = Date.now() - t * 1000; playing.length = length; }
    await this.ctx.storage.put('on', playing);
    if (this.env.ANTHROPIC_API_KEY && (await this.aisHere()).length) {
      try { await this.lounge().saw(await this.ctx.storage.get('number'), playing); } catch (e) {}
    }
  }

  // ---- The AIs who live here
  // someone said something: one of those here may answer (always, if named;
  // one named who is about elsewhere comes over)
  async answer(text, address, asked) {
    if (!this.env.ANTHROPIC_API_KEY) return;
    let absent = null;
    let named = NAMES.find((n) => new RegExp('(^|[^\\p{L}\\p{N}])' + escapeRe(n) + '($|[^\\p{L}\\p{N}])', 'iu').test(text));
    if (named && !(await this.aisHere()).includes(named)) {
      let came = false;
      try { came = await this.lounge().call(named, await this.ctx.storage.get('number')); } catch (e) {}
      if (!came) { absent = named; named = null; }
      else if (!this.ais.includes(named)) this.ais = [...this.ais, named];   // (in case its word from the Lounge is still on the way)
    }
    const here = await this.aisHere();
    if (!here.length || (!named && !absent && Math.random() > ANSWER)) return;
    const tried = await this.character(named || (await this.nextUp(here)), 'reply', absent);
    if (tried) {
      const all = await this.askedLately(Date.now());
      all[address] = [...(all[address] || []), Date.now()];
      await this.ctx.storage.put('asked', all);
    }
  }
  // one of those here, not the one who spoke last if there's a choice
  async nextUp(here) {
    const log = (await this.ctx.storage.get('log')) || [];
    const last = [...log].reverse().find((m) => m.bot);
    const others = here.filter((n) => !last || n !== last.name);
    return others[Math.floor(Math.random() * others.length)] || here[0];
  }
  // (true if it went to Claude, whether or not anything came of it)
  async character(who, why, absent) {
    if (!who || this.busy) return false;
    const now = Date.now();
    if (now - (this.lastSpoke || 0) < GAP) return false;
    const times = ((await this.ctx.storage.get('characterTimes')) || []).filter((t) => now - t < 3600000);
    if (times.length >= PER_HOUR) return false;
    this.busy = true;
    let typing = false, posted = false;
    try {
      const budget = this.env.COUNTER.get(this.env.COUNTER.idFromName('characters'));
      if (!(await budget.spend(PER_DAY, SITE_HOURLY))) return false;
      // (counted before it is tried, so a failing API can't be asked over and over)
      this.lastSpoke = now;
      times.push(now);
      await this.ctx.storage.put('characterTimes', times);
      this.everyone({ type: 'typing', name: who });
      typing = true;
      const number = await this.ctx.storage.get('number');
      const before = (await this.ctx.storage.get('log')) || [];
      const visitors = [...new Set(before.slice(-20).filter((m) => !m.bot).map((m) => m.name))];
      // (no one watching: what was last on here is long over)
      const on = why === 'night' || this.night ? null : await this.ctx.storage.get('on');
      let mind = null;
      try {
        if (on && on.title) await this.lounge().saw(number, on);   // (in case it came in after this began)
        mind = await this.lounge().mind(who, visitors, await this.aisHere());
      } catch (e) {}
      const here = (await this.aisHere()).filter((n) => n !== who);
      const began = Date.now();
      const out = await speak(this.env, { number, who, log: before, on, here, why, mind, zone: await this.ctx.storage.get('zone'), absent });
      if (!out) return true;
      // (nobody types a line the instant they think of it: the longer it is, the longer it takes)
      const typed = Math.min(7000, 700 + out.text.length * 55 + Math.random() * 600) - (Date.now() - began);
      if (typed > 0) await new Promise((r) => setTimeout(r, typed));
      const message = { name: who, text: out.text.replace(BLOCKED_RE, (w) => '*'.repeat(w.length)), at: Date.now(), bot: true };
      const log = (await this.ctx.storage.get('log')) || [];
      log.push(message);
      await this.ctx.storage.put('log', log.slice(-KEEP));
      this.everyone({ type: 'message', message });
      posted = true;
      // (remembered: the talk with the visitor it answered, and any note on them)
      const asker = [...before].reverse().find((m) => !m.bot);
      try {
        // (two of them talking: each remembers it, to pick up another day)
        const prior = before[before.length - 1];
        if (why === 'banter' && prior && prior.bot && prior.name !== who) await this.lounge().talked(prior.name, who, prior.text, message.text);
        if (why === 'reply' && asker) await this.lounge().remember(who, { with: asker.name, room: number, said: asker.text, reply: message.text });
        if (out.note) await this.lounge().note(who, out.note.about, out.note.text);
      } catch (e) {}
      return true;
    } finally {
      this.busy = false;
      if (typing && !posted) this.everyone({ type: 'typing', name: who, done: true });
    }
  }
  // every so often while someone is watching (see lull: irregular, usually a
  // minute or a few): if it has gone quiet, one of them speaks up (none of
  // them here: one comes over; one alone: now and then another joins), or
  // comes back to something said earlier, and another may talk back, and so on for a
  // few messages, unless a visitor says something meanwhile (then they answer
  // that as usual)
  async alarm() {
    if (!this.env.ANTHROPIC_API_KEY || !this.people()) return;   // (no one: it waits for the next to join)
    try {
      await this.tellLounge();          // (still here: keeps the AIs wandering, and this room's count fresh)
      // (only tabs nobody has looked at for a while, see tv/chat.js: nothing is said to them)
      if (this.ctx.getWebSockets().every((ws) => (ws.deserializeAttachment() || {}).away)) return;
      const log = (await this.ctx.storage.get('log')) || [];
      const last = log[log.length - 1];
      const visitor = [...log].reverse().find((m) => !m.bot);
      const lonely = !visitor || Date.now() - visitor.at >= LONELY_AFTER;
      if (last && Date.now() - last.at < (lonely ? LONELY : QUIET)) return;
      // (none of them here: one comes over; one alone: now and then another
      // joins them, so they can talk)
      let here = await this.aisHere();
      if (!here.length || (here.length === 1 && Math.random() < COMPANY)) {
        try { here = this.ais = await this.lounge().comeOver(await this.ctx.storage.get('number')); } catch (e) {}
      }
      if (!here.length) return;           // (none of them about just now)
      let who = await this.nextUp(here);
      // (now and then, one comes back to something a visitor said a while ago)
      const later = visitor && Date.now() - visitor.at < 1800000 && Math.random() < 0.35;
      if (!(await this.said(who, later ? 'later' : 'idle'))) return;
      for (const chance of BANTER) {
        if (Math.random() >= chance || !this.people()) return;
        await new Promise((r) => setTimeout(r, GAP + 2000 + Math.random() * 10000));
        const before = (await this.ctx.storage.get('log')) || [];
        const latest = before[before.length - 1];
        if (!latest || !latest.bot || latest.name !== who) return;   // (a visitor spoke: that comes first)
        const others = (await this.aisHere()).filter((n) => n !== who);
        if (!others.length) return;       // (the other wandered off)
        who = others[Math.floor(Math.random() * others.length)];
        if (!(await this.said(who, 'banter'))) return;
      }
    } finally {
      await this.ctx.storage.setAlarm(Date.now() + lull());
    }
  }
  // With no one watching anywhere (at night, say), the Lounge has them talk
  // among themselves here now and then, about the channel and what they've
  // watched: whoever comes by later finds it in the chat. A few messages.
  async afterHours(number) {
    if (!this.env.ANTHROPIC_API_KEY || this.people() || this.night) return;
    if (!(await this.ctx.storage.get('number'))) await this.ctx.storage.put('number', number);
    this.night = true;
    try {
      let here = await this.aisHere();
      for (let i = here.length; i < 2; i++) {
        try { here = this.ais = await this.lounge().comeOver(number); } catch (e) {}
      }
      if (!here.length) return;
      let who = await this.nextUp(here);
      if (!(await this.said(who, 'night'))) return;
      for (const chance of BANTER) {
        if (Math.random() >= chance + 0.2) return;
        await new Promise((r) => setTimeout(r, GAP + 2000 + Math.random() * 8000));
        const others = (await this.aisHere()).filter((n) => n !== who);
        if (!others.length || this.people()) return;   // (someone came: the usual way from here)
        who = others[Math.floor(Math.random() * others.length)];
        if (!(await this.said(who, 'banter'))) return;
      }
    } finally {
      this.night = false;
    }
  }
  // (true if `who` got a message into the chat)
  async said(who, why) {
    if (!who || !(await this.character(who, why))) return false;
    const log = (await this.ctx.storage.get('log')) || [];
    const last = log[log.length - 1];
    return !!(last && last.bot && last.name === who);
  }

  // (the last one gone: what was on is no longer known. Kept, the AIs would
  // "watch" a video from hours ago when they next wander in.)
  async emptied(leaving) {
    if (!this.people(leaving)) await this.ctx.storage.delete('on');
  }
  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) {}
    await this.emptied(ws);
    await this.tellLounge(ws);
    this.everyone({ type: 'watching', watching: this.watching(ws) }, ws);
  }

  async webSocketError(ws) {
    await this.emptied(ws);
    await this.tellLounge(ws);
    this.everyone({ type: 'watching', watching: this.watching(ws) }, ws);
  }
}
