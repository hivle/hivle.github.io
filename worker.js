// The site on Cloudflare: its own files, served as they are (the ASSETS
// binding), and two things that live elsewhere, sent there without the
// visitor ever seeing where:
//  - the games, each a Cloudflare project of its own: /chess/... is passed to
//    the chess project as /..., and so on (see "services" in wrangler.jsonc);
//  - the desktop apps' downloads, fetched from their latest release and
//    handed over as if they were the site's own files.
// It also keeps the footer's visitor count itself, at /api/visits, and the
// TV's chat rooms, one for each channel, at /api/chat/<channel number>,
// with their made-up regulars (characters.js).
import { DurableObject } from 'cloudflare:workers';
import { ROOMS, isCharacterName, speak } from './characters.js';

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
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426, headers: { 'X-Characters': env.ANTHROPIC_API_KEY ? 'on' : 'off' } });   // (whether the key is set: never the key itself)
      const room = env.CHAT.get(env.CHAT.idFromName('channel-' + number));
      const inner = new Request(request);
      inner.headers.set('X-Channel', String(number));   // (which room it is: set here, never by the visitor)
      return room.fetch(inner);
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
//                         { type: 'now', video, advert } (what the TV is showing)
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
const PER_VISITOR = 4;       // answers to one visitor's messages in 10 minutes
const QUIET = 90000;         // a room quiet this long, with someone watching: one of them speaks up
const LONELY = 360000;       // ...or this long, once no visitor has spoken for LONELY_AFTER
const LONELY_AFTER = 1200000;
const BANTER = [0.65, 0.4, 0.25];   // the chance of each further message in a back-and-forth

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
    if (number && (await this.ctx.storage.get('number')) !== number) await this.ctx.storage.put('number', number);
    this.ctx.acceptWebSocket(server, [address]);
    server.serializeAttachment({ last: 0, recent: [], said: '' });
    if (this.env.ANTHROPIC_API_KEY && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + QUIET + Math.random() * 60000);
    const log = (await this.ctx.storage.get('log')) || [];
    // (whether the AIs are on, i.e. the key is set: never the key itself, nor who they are)
    server.send(JSON.stringify({ type: 'hello', log, watching: this.watching(), ai: !!this.env.ANTHROPIC_API_KEY, room: number }));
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
    if (word && word.type === 'now') return this.showing(ws, word);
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
    const address = this.ctx.getTags(ws)[0] || 'unknown';
    const asked = ((await this.ctx.storage.get('asked:' + address)) || []).filter((t) => now - t < 600000);
    if (asked.length < PER_VISITOR) this.ctx.waitUntil(this.answer(message.text, address, asked));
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
    await this.ctx.storage.put('on', { video, advert: !!word.advert, title: title.title, by: title.by });
  }

  // ---- The AIs who live here
  async regulars() {
    const room = ROOMS[(await this.ctx.storage.get('number')) || 0];
    return room ? room.regulars : [];
  }
  // someone said something: one of them may answer (always, if named)
  async answer(text, address, asked) {
    if (!this.env.ANTHROPIC_API_KEY) return;
    const regulars = await this.regulars();
    const named = regulars.find((n) => new RegExp('(^|[^\\p{L}\\p{N}])' + escapeRe(n) + '($|[^\\p{L}\\p{N}])', 'iu').test(text));
    if (!named && Math.random() > ANSWER) return;
    const tried = await this.character(named || (await this.nextUp(regulars)), 'reply');
    if (tried) {
      asked.push(Date.now());
      await this.ctx.storage.put('asked:' + address, asked);
    }
  }
  // the one of them who didn't speak last
  async nextUp(regulars) {
    const log = (await this.ctx.storage.get('log')) || [];
    const last = [...log].reverse().find((m) => m.bot);
    const others = regulars.filter((n) => !last || n !== last.name);
    return others[Math.floor(Math.random() * others.length)] || regulars[0];
  }
  // (true if it went to Claude, whether or not anything came of it)
  async character(who, why) {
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
      const text = await speak(this.env, number, who, before, await this.ctx.storage.get('on'), why);
      if (!text) return true;
      const message = { name: who, text: text.replace(BLOCKED_RE, (w) => '*'.repeat(w.length)), at: Date.now(), bot: true };
      const log = (await this.ctx.storage.get('log')) || [];
      log.push(message);
      await this.ctx.storage.put('log', log.slice(-KEEP));
      this.everyone({ type: 'message', message });
      posted = true;
      return true;
    } finally {
      this.busy = false;
      if (typing && !posted) this.everyone({ type: 'typing', name: who, done: true });
    }
  }
  // every two minutes or so while someone is watching: if it has gone quiet,
  // one of them speaks up, and the other may talk back, and so on for a few
  // messages, unless a visitor says something meanwhile (then they answer
  // that as usual)
  async alarm() {
    if (!this.env.ANTHROPIC_API_KEY || !this.watching()) return;   // (no one: it waits for the next to join)
    try {
      const log = (await this.ctx.storage.get('log')) || [];
      const last = log[log.length - 1];
      const visitor = [...log].reverse().find((m) => !m.bot);
      const lonely = !visitor || Date.now() - visitor.at >= LONELY_AFTER;
      if (last && Date.now() - last.at < (lonely ? LONELY : QUIET)) return;
      const regulars = await this.regulars();
      let who = await this.nextUp(regulars);
      if (!(await this.said(who, 'idle'))) return;
      for (const chance of BANTER) {
        if (Math.random() >= chance || !this.watching()) return;
        await new Promise((r) => setTimeout(r, GAP + 2000 + Math.random() * 10000));
        const before = (await this.ctx.storage.get('log')) || [];
        const latest = before[before.length - 1];
        if (!latest || !latest.bot || latest.name !== who) return;   // (a visitor spoke: that comes first)
        who = regulars.find((n) => n !== who);
        if (!(await this.said(who, 'banter'))) return;
      }
    } finally {
      await this.ctx.storage.setAlarm(Date.now() + QUIET + Math.random() * 90000);
    }
  }
  // (true if `who` got a message into the chat)
  async said(who, why) {
    if (!who || !(await this.character(who, why))) return false;
    const log = (await this.ctx.storage.get('log')) || [];
    const last = log[log.length - 1];
    return !!(last && last.bot && last.name === who);
  }

  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) {}
    this.everyone({ type: 'watching', watching: this.watching(ws) }, ws);
  }

  async webSocketError(ws) {
    this.everyone({ type: 'watching', watching: this.watching(ws) }, ws);
  }
}
