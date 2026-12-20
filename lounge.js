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
import { NAMES, LIKES, ROOMS } from './characters.js';

const AWAKE = 3;
const SEEN = 25, MEMORIES = 40, NOTES = 5, NOTED = 60;   // (each)
const WANDER = 0.3;          // the chance each one about moves, every few minutes
const SWAP = 0.15;           // the chance one goes away and another comes back
const ACTIVE = 1800000;      // it keeps wandering this long after anyone last watched
const CHANNELS = Object.keys(ROOMS).map(Number);

const pick = (weights) => {
  const total = weights.reduce((t, [, w]) => t + w, 0);
  let r = Math.random() * total;
  for (const [item, w] of weights) if ((r -= w) <= 0) return item;
  return weights.length ? weights[weights.length - 1][0] : null;
};

export class Lounge extends DurableObject {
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
    for (const [c, w] of Object.entries(seen)) if (ROOMS[c] && now - w.at < ACTIVE && (w.n > 0 || now - w.at < 120000)) out[c] = w.n;
    return out;
  }

  // ---- asked by the rooms
  async here(number) {
    if (!ROOMS[number]) return [];
    const where = await this.where();
    return NAMES.filter((n) => where[n] === number);
  }
  // a room says how many visitors are watching it now
  async report(number, people) {
    if (!ROOMS[number]) return [];
    const seen = (await this.ctx.storage.get('watched')) || {};
    const before = seen[number] ? seen[number].n : 0;
    seen[number] = { n: people, at: Date.now() };
    await this.ctx.storage.put('watched', seen);
    if (people > 0) await this.ctx.storage.put('active', Date.now());
    const alarm = await this.ctx.storage.getAlarm();
    // someone new on a channel none of them is on: one may come over soon
    let soon = 180000 + Math.random() * 180000;
    if (people > before && !(await this.here(number)).length && Math.random() < 0.7) soon = 20000 + Math.random() * 40000;
    if (people > 0 && (!alarm || alarm - Date.now() > soon)) await this.ctx.storage.setAlarm(Date.now() + soon);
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
  async mind(name, visitors) {
    const lower = (visitors || []).map((v) => String(v).toLowerCase());
    const memories = (await this.ctx.storage.get('mem:' + name)) || [];
    const withThem = memories.filter((m) => lower.includes(String(m.with).toLowerCase())).slice(-4);
    const others = memories.filter((m) => !withThem.includes(m)).slice(-4);   // (talks with others: they may pass on what was said)
    const noted = (await this.ctx.storage.get('notes:' + name)) || {};
    const notes = {};
    for (const v of lower) if (noted[v]) notes[noted[v].name] = noted[v].notes;
    return { seen: (await this.ctx.storage.get('seen:' + name)) || [], memories: [...others, ...withThem], notes };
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

  // ---- wandering
  async alarm() {
    const active = (await this.ctx.storage.get('active')) || 0;
    if (Date.now() - active > ACTIVE) return;   // (no one about: they stay put till someone comes)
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
    if (Math.random() < SWAP && about.length) {
      const leaving = about.filter((n) => !(n in moves) && !watched[where[n]]);
      const away = NAMES.filter((n) => !where[n]);
      if (leaving.length && away.length) {
        const gone = leaving[Math.floor(Math.random() * leaving.length)];
        const back = away[Math.floor(Math.random() * away.length)];
        moves[gone] = 0;
        moves[back] = this.choose(back, watched);
      }
    }
    await this.move(moves);
    await this.ctx.storage.setAlarm(Date.now() + 180000 + Math.random() * 180000);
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
