// The Lounge: where the TV's AIs (characters.js) are, what each has watched
// and what each remembers. One Durable Object for the whole site.
//
// At most AWAKE of them are about at a time; the rest are away. Every few
// minutes, while anyone is watching the TV, each that is about may wander to
// another channel (more likely one it likes, and one with someone watching),
// and now and then one goes away and another comes back. Someone watching a
// channel with none of them in it soon gets company. A channel's room
// (ChatRoom in worker.js) is told whenever they come or go, and counts them
// among those watching.
//
// What each remembers, kept here so it lasts: the last SEEN things it
// watched, its last MEMORIES talks with visitors (their chat name, what they
// said and what it said), and a few short notes on each visitor it has
// talked with (their tastes and humour, by chat name: never personal
// details). Nothing here costs anything from Claude; only speaking does.
import { DurableObject } from 'cloudflare:workers';
import { NAMES, LIKES, ROOMS, GAME_LIKES, asleep } from './characters.js';

const AWAKE = 3;
const DROWSY = 0.12;         // how much less likely one is to come over in the hours it sleeps (see LIFE in characters.js)
const BETWEEN = 4;           // talks each pair of them remembers having
const SEEN = 25, MEMORIES = 40, NOTES = 5, NOTED = 60;   // (each)
const WANDER = 0.3;          // the chance each one about moves, every few minutes
const SWAP = 0.15;           // the chance one goes away and another comes back
const NIGHT_GAP = [2700000, 7200000];   // with no one about: 45 minutes to 2 hours between their talks
const ACTIVE = 1800000;      // it keeps wandering this long after anyone last watched
const CHANNELS = Object.keys(ROOMS).map(Number);
// beside the games (see play below)
const PLAY_TALK = 16, PLAY_NOTES = 6, PLAY_RESULTS = 8, PLAYERS = 500;
const ASK_GAP = 3000, ASKS_HOURLY = 20;          // a player talking to them
const REMARK_GAP = 4000, OVER_GAP = 2500, REMARKS_HOURLY = 90;   // watching the play, unasked
const DUO = 0.35, JOIN = 0.03;                    // two in a game's chat; another comes over mid-game
const FOLLOW_GAP = 2500, FOLLOWS_HOURLY = 90;     // ...asked to keep at it after every move
const FROM_ADDRESS_HOURLY = 150;                  // all of it, from one address, whatever ids it sends

const pick = (weights) => {
  const total = weights.reduce((t, [, w]) => t + w, 0);
  let r = Math.random() * total;
  for (const [item, w] of weights) if ((r -= w) <= 0) return item;
  return weights.length ? weights[weights.length - 1][0] : null;
};

export class Lounge extends DurableObject {
  // (for the tests only, see tests/run.js: with TEST_SPEED set, "no one for
  // half an hour" and the hours between their night talks pass that many
  // times faster. Never set on the real site.)
  speed() { return Math.max(1, +this.env.TEST_SPEED || 1); }
  async where() {
    let where = await this.ctx.storage.get('where');
    if (!where) {                       // (the first time: some of them turn up)
      where = {};
      const about = [...NAMES].sort(() => Math.random() - 0.5).slice(0, AWAKE);
      for (const name of NAMES) where[name] = about.includes(name) ? this.choose(name, {}) : 0;
      await this.ctx.storage.put('where', where);
    }
    return where;
  }
  // a channel for `name` to go to: one it likes, more likely one someone is watching
  choose(name, watched, from) {
    const likes = LIKES[name] || {};
    return pick(CHANNELS.filter((c) => c !== from).map((c) => [c, (likes[c] || 0.4) * (watched[c] ? 3 : 1)]));
  }
  async watched() {
    const now = Date.now();
    const seen = (await this.ctx.storage.get('watched')) || {};   // channel: { n, at }
    const out = {};
    // (a count not heard of again for half an hour is out of date: those gone)
    for (const [c, w] of Object.entries(seen)) if (ROOMS[c] && now - w.at < ACTIVE / this.speed() && (w.n > 0 || now - w.at < 120000)) out[c] = w.n;
    return out;
  }

  // ---- asked by the rooms
  async here(number) {
    if (!ROOMS[number]) return [];
    const where = await this.where();
    return NAMES.filter((n) => where[n] === number);
  }
  // a room says how many visitors are watching it now
  async report(number, people, zone) {
    if (!ROOMS[number]) return [];
    // (the visitors' clock is theirs too: see dayOf in characters.js)
    if (people > 0 && typeof zone === 'string' && /^[\w+\-\/]{3,40}$/.test(zone) && zone !== (await this.ctx.storage.get('zone'))) await this.ctx.storage.put('zone', zone);
    const seen = (await this.ctx.storage.get('watched')) || {};
    const before = seen[number] ? seen[number].n : 0;
    seen[number] = { n: people, at: Date.now() };
    await this.ctx.storage.put('watched', seen);
    if (people > 0) await this.ctx.storage.put('active', Date.now());
    const alarm = await this.ctx.storage.getAlarm();
    // someone new on a channel none of them is on: one may come over soon
    let soon = (180000 + Math.random() * 180000) / Math.min(this.speed(), 8);
    if (people > before && !(await this.here(number)).length && Math.random() < 0.7) soon = 20000 + Math.random() * 40000;
    if (people > 0 && (!alarm || alarm - Date.now() > soon)) await this.ctx.storage.setAlarm(Date.now() + soon);
    return this.here(number);
  }
  async zone() { return (await this.ctx.storage.get('zone')) || 'America/New_York'; }
  // `a` and `b` (two of them) just talked in a room: each remembers it
  async talked(a, b, said, reply) {
    if (!NAMES.includes(a) || !NAMES.includes(b) || a === b) return;
    const key = 'between:' + [a, b].sort().join('|');
    const talks = (await this.ctx.storage.get(key)) || [];
    talks.push({ from: a, to: b, said: String(said).slice(0, 120), reply: String(reply).slice(0, 120), at: Date.now() });
    await this.ctx.storage.put(key, talks.slice(-BETWEEN));
  }
  // a room with someone watching and it quiet: one more of them comes over
  // (one about on a channel no one's watching, or else one comes back);
  // answers who's there now
  async comeOver(number) {
    if (!ROOMS[number]) return [];
    const where = await this.where(), watched = await this.watched();
    const free = NAMES.filter((n) => where[n] && where[n] !== number && !watched[where[n]]);
    const away = NAMES.filter((n) => !where[n]);
    const pool = free.length ? free : away;
    const likes = (n) => (LIKES[n] || {})[number] || 0.4;
    const now = Date.now(), zone = await this.zone();
    const who = pool.length ? pick(pool.map((n) => [n, likes(n) * (asleep(n, now, zone) ? DROWSY : 1)])) : null;
    if (who) {
      const moves = { [who]: number };
      // (one came back: another, about where no one's watching, goes away, so as many are about)
      const about = NAMES.filter((n) => where[n]);
      if (!where[who] && about.length >= AWAKE) {
        const leave = about.filter((n) => where[n] !== number && !watched[where[n]]);
        if (leave.length) moves[leave[Math.floor(Math.random() * leave.length)]] = 0;
      }
      await this.move(moves);
    }
    return this.here(number);
  }
  // a visitor asked for one by name: if they are about, they come over
  async call(name, number) {
    const where = await this.where();
    if (!ROOMS[number] || !(name in where) || !where[name]) return false;
    if (where[name] !== number) await this.move({ [name]: number });
    return true;
  }
  // the room's AIs watched this ({ video, title, by, advert })
  async saw(number, on) {
    if (!on || !on.title) return;
    for (const name of await this.here(number)) {
      const seen = (await this.ctx.storage.get('seen:' + name)) || [];
      const last = seen[seen.length - 1];
      if (last && last.video === on.video && last.room === number) continue;
      seen.push({ room: number, video: on.video, title: on.title, by: on.by, advert: !!on.advert, at: Date.now() });
      await this.ctx.storage.put('seen:' + name, seen.slice(-SEEN));
    }
  }
  // what `name` has watched, remembers, and has noted about these visitors
  async mind(name, visitors, here) {
    const lower = (visitors || []).map((v) => String(v).toLowerCase());
    const memories = (await this.ctx.storage.get('mem:' + name)) || [];
    const withThem = memories.filter((m) => lower.includes(String(m.with).toLowerCase())).slice(-4);
    const others = memories.filter((m) => !withThem.includes(m)).slice(-4);   // (talks with others: they may pass on what was said)
    const noted = (await this.ctx.storage.get('notes:' + name)) || {};
    const notes = {};
    for (const v of lower) if (noted[v]) notes[noted[v].name] = noted[v].notes;
    const between = {};
    for (const other of (here || []).filter((n) => NAMES.includes(n) && n !== name)) {
      const talks = await this.ctx.storage.get('between:' + [name, other].sort().join('|'));
      if (talks && talks.length) between[other] = talks;
    }
    return { seen: (await this.ctx.storage.get('seen:' + name)) || [], memories: [...others, ...withThem], notes, between };
  }
  // `name` talked with visitor `with`: { with, room, said, reply }
  async remember(name, talk) {
    const memories = (await this.ctx.storage.get('mem:' + name)) || [];
    memories.push({ with: String(talk.with).slice(0, 16), room: talk.room, said: String(talk.said).slice(0, 120), reply: String(talk.reply).slice(0, 120), at: Date.now() });
    await this.ctx.storage.put('mem:' + name, memories.slice(-MEMORIES));
  }
  // a note by `name` on visitor `about`
  async note(name, about, text) {
    const noted = (await this.ctx.storage.get('notes:' + name)) || {};
    const key = String(about).toLowerCase();
    const entry = noted[key] || { name: String(about).slice(0, 16), notes: [] };
    delete noted[key];                  // (moved to the end: the most recently talked with)
    entry.notes = [...entry.notes.filter((n) => n !== text), String(text).slice(0, 80)].slice(-NOTES);
    noted[key] = entry;
    const keys = Object.keys(noted);
    if (keys.length > NOTED) for (const k of keys.slice(0, keys.length - NOTED)) delete noted[k];
    await this.ctx.storage.put('notes:' + name, noted);
  }

  // ---- Beside the games. Each player (a random id their browser keeps) has
  // their own record: who keeps them company, the chat so far, their last
  // results, and notes on how they play. Only they ever see it, and it is
  // never brought into the TV's chats. The least recently seen are forgotten
  // past PLAYERS.
  async player(id) {
    return (await this.ctx.storage.get('play:' + id)) || { who: '', talk: [], results: [], notes: [] };
  }
  // whether a player may have another line now: { ok } or { ok: false, wait } (ms).
  // (The counts are kept in storage, by address and by id, so they outlast
  // the Lounge being put to sleep; nothing is written to a player's own
  // record here, so made-up ids can't push real players' records out.)
  async playGate(id, address, asked, over, game) {
    const now = Date.now(), hour = 3600000;
    const me = await this.player(id);
    const following = !asked && me.follow && me.follow.game === game;
    const gates = (await this.ctx.storage.get('gates')) || {};      // key: [times]
    const recent = (key) => (gates[key] || []).filter((t) => now - t < hour);
    const from = recent('a:' + address);
    if (from.length >= FROM_ADDRESS_HOURLY) return { ok: false, wait: hour - (now - from[0]) };
    const key = (asked ? 'q:' : following ? 'f:' : 'r:') + id, list = recent(key);
    const gap = asked ? ASK_GAP : following ? FOLLOW_GAP : over ? OVER_GAP : REMARK_GAP;
    const last = list.length ? list[list.length - 1] : 0;
    if (now - last < gap) return { ok: false, wait: gap - (now - last) };
    if (list.length >= (asked ? ASKS_HOURLY : following ? FOLLOWS_HOURLY : REMARKS_HOURLY)) return { ok: false, wait: hour - (now - list[0]) };
    gates['a:' + address] = [...from, now];
    gates[key] = [...list, now];
    for (const k of Object.keys(gates)) if (!gates[k].some((t) => now - t < hour)) delete gates[k];   // (the stale ones)
    const keys = Object.keys(gates);
    if (keys.length > 3000) for (const k of keys.slice(0, keys.length - 3000)) delete gates[k];
    await this.ctx.storage.put('gates', gates);
    return { ok: true };
  }
  // who keeps the player company at `game`, and what they know of them
  // Who's in this player's chat at this game, and who says the next line.
  // A new game (fresh: the player just opened it), another game or a long
  // pause brings a new lineup: one of them, picked by what they like playing
  // (whoever was there last time less likely), and sometimes a second.
  // Now and then, mid-game, another one comes over to watch too (arrived);
  // one asked for by name (called) joins. Up to three at once.
  async playMind(id, game, name, { fresh, asked, called, dropped } = {}) {
    const me = await this.player(id);
    const now = Date.now(), likes = GAME_LIKES[game] || {};
    const liking = (n) => likes[n] || 0.3;
    let seat = me.seat, changed = false, arrived = false;
    // (lines of theirs the page never showed: the player was talking meanwhile)
    for (const d of dropped || []) {
      for (let i = me.talk.length - 1; i >= Math.max(0, me.talk.length - 8); i--) {
        if (me.talk[i].from === 'ai' && me.talk[i].who === d.who && me.talk[i].text === d.text) { me.talk.splice(i, 1); changed = true; break; }
      }
    }
    // (fresh twice for one opening, from two requests at once: picked once)
    if (fresh && seat && seat.game === game && now - (seat.since || 0) < 60000) fresh = false;
    if (fresh || !seat || seat.game !== game || now - seat.at > 1200000 || !seat.who.length || !seat.who.every((n) => NAMES.includes(n))) {
      const last = seat ? seat.who : me.who ? [me.who] : [];
      const first = pick(NAMES.map((n) => [n, liking(n) * (last.includes(n) ? 0.2 : 1)]));
      seat = { game, who: [first], at: now, since: now };
      if (Math.random() < DUO) seat.who.push(pick(NAMES.filter((n) => n !== first).map((n) => [n, liking(n)])));
      changed = true;
    } else if (!asked && !(me.follow && me.follow.game === game) && seat.who.length < 2 && Math.random() < JOIN) {
      seat = { ...seat, who: [...seat.who, pick(NAMES.filter((n) => !seat.who.includes(n)).map((n) => [n, liking(n)]))] };
      arrived = changed = true;
    }
    if (called && NAMES.includes(called) && !seat.who.includes(called)) {
      seat = { ...seat, who: [...seat.who.slice(-2), called] };
      arrived = changed = true;
    }
    // who speaks: the newcomer; the one asked for; for an answer, whoever
    // spoke last; otherwise any of them
    // (the chat as the player sees it: this game's, since this lineup came)
    const talk = me.talk.filter((t) => t.game === game && t.at >= (seat.since || 0));
    const last = [...talk].reverse().find((t) => t.from === 'ai' && seat.who.includes(t.who));
    const who = arrived ? seat.who[seat.who.length - 1]
      : called && seat.who.includes(called) ? called
      : asked && last ? last.who
      : seat.who[Math.floor(Math.random() * seat.who.length)];
    if (changed) { me.seat = seat; delete me.who; await this.keep(id, me); }
    // (what each noted about that chat name in the TV's chat, which was said in the open)
    const lower = String(name || '').toLowerCase(), noted = {};
    if (name) for (const n of seat.who) noted[n] = (((await this.ctx.storage.get('notes:' + n)) || {})[lower] || {}).notes || [];
    const follow = me.follow && me.follow.game === game ? me.follow.text : '';
    return { who, here: seat.who, arrived, talk, follow, mind: { notes: me.notes, results: me.results }, noted };
  }
  // what was said ({ from, who, text } each), a result to remember, a note
  async playSaid(id, { lines, game, result, note, follow }) {
    const me = await this.player(id);
    const now = Date.now();
    for (const l of lines || []) me.talk.push({ from: l.from === 'player' ? 'player' : 'ai', who: String(l.who || '').slice(0, 16), text: String(l.text || '').slice(0, 320), game, at: now });
    me.talk = me.talk.slice(-PLAY_TALK);
    if (result) me.results = [...me.results, { game, text: String(result).slice(0, 160), at: now }].slice(-PLAY_RESULTS);
    if (note) me.notes = [...me.notes.filter((n) => n !== note), String(note).slice(0, 80)].slice(-PLAY_NOTES);
    // (what they asked to be told after every move, at this game; 'off' stops it)
    if (follow === 'off') delete me.follow;
    else if (follow) me.follow = { game, text: String(follow).slice(0, 120) };
    if (me.seat && me.seat.game === game) me.seat.at = now;   // (the lineup stays while they play)
    await this.keep(id, me);
    return { following: !!(me.follow && me.follow.game === game) };
  }
  async keep(id, me) {
    me.at = Date.now();
    await this.ctx.storage.put('play:' + id, me);
    const players = (await this.ctx.storage.get('players')) || [];
    if (players[players.length - 1] === id) return;   // (already the latest)
    const at = players.indexOf(id);
    if (at >= 0) players.splice(at, 1);
    players.push(id);
    while (players.length > PLAYERS) await this.ctx.storage.delete('play:' + players.shift());
    await this.ctx.storage.put('players', players);
  }

  // ---- wandering
  async alarm() {
    const active = (await this.ctx.storage.get('active')) || 0;
    if (Date.now() - active > ACTIVE / this.speed()) {
      // No one about (at night, say): they stay put, but every hour or two
      // some of them talk among themselves on one of the channels (see
      // ChatRoom.afterHours), so the chats aren't dead when someone comes.
      try {
        const where = await this.where();
        const withThem = CHANNELS.filter((c) => NAMES.some((n) => where[n] === c));
        const pool = withThem.length && Math.random() < 0.7 ? withThem : CHANNELS;
        const c = pool[Math.floor(Math.random() * pool.length)];
        await this.env.CHAT.get(this.env.CHAT.idFromName('channel-' + c)).afterHours(c);
      } catch (e) {}
      await this.ctx.storage.setAlarm(Date.now() + (NIGHT_GAP[0] + Math.random() * (NIGHT_GAP[1] - NIGHT_GAP[0])) / this.speed());
      return;
    }
    // (rooms with people in them say so every so often: see ChatRoom.alarm)
    const where = await this.where();
    const watched = await this.watched();
    const moves = {};
    const about = NAMES.filter((n) => where[n]);
    // someone watching alone: one may come over
    for (const c of Object.keys(watched).map(Number)) {
      if (!watched[c] || about.some((n) => (moves[n] ?? where[n]) === c) || Math.random() > 0.7) continue;
      const free = about.filter((n) => !(n in moves) && (watched[where[n]] || 0) === 0);
      const who = pick((free.length ? free : about.filter((n) => !(n in moves))).map((n) => [n, (LIKES[n] || {})[c] || 0.4]));
      if (who) moves[who] = c;
    }
    for (const name of about) if (!(name in moves) && Math.random() < WANDER) moves[name] = this.choose(name, watched, where[name]);
    // (they keep hours: one up past its bedtime, where no one's watching,
    // is the likeliest to go, and one who's up to come back)
    const now = Date.now(), zone = await this.zone();
    const sleepy = about.filter((n) => !(n in moves) && !watched[where[n]] && asleep(n, now, zone));
    if ((Math.random() < SWAP || (sleepy.length && Math.random() < 0.5)) && about.length) {
      const leaving = sleepy.length ? sleepy : about.filter((n) => !(n in moves) && !watched[where[n]]);
      const away = NAMES.filter((n) => !where[n]);
      if (leaving.length && away.length) {
        const gone = leaving[Math.floor(Math.random() * leaving.length)];
        const back = pick(away.map((n) => [n, asleep(n, now, zone) ? DROWSY : 1]));
        moves[gone] = 0;
        moves[back] = this.choose(back, watched);
      }
    }
    await this.move(moves);
    await this.ctx.storage.setAlarm(Date.now() + (180000 + Math.random() * 180000) / Math.min(this.speed(), 8));
  }
  async move(moves) {
    const where = await this.where();
    const touched = new Set();
    for (const [name, to] of Object.entries(moves)) {
      if (where[name] === to) continue;
      if (where[name]) touched.add(where[name]);
      if (to) touched.add(to);
      where[name] = to;
    }
    if (!touched.size) return;
    await this.ctx.storage.put('where', where);
    // (each room touched is told who is there now)
    await Promise.all([...touched].map((c) =>
      this.env.CHAT.get(this.env.CHAT.idFromName('channel-' + c)).present(c, NAMES.filter((n) => where[n] === c)).catch(() => {})));
  }
}
