// The TV's chat rooms, over the same connection the page uses: what a
// newcomer is sent, the rules on names and messages, and the counts of
// those watching.
// (Each part uses a room of its own: at most 4 connections from one address
// to a room, and on this machine every connection is from the same one.)
const { check, done, chat, sleep } = require('./lib/common');
(async () => {
  const tag = String(Date.now()).slice(-6);
  // ---- room 3: joining, the rules, what everyone sees
  const a = chat(3);
  await a.open;
  const hello = await a.wait((m) => m.type === 'hello');
  check(hello && Array.isArray(hello.log) && hello.watching === 1, 'hello: the recent chat, how many watching (visitors only)', hello && { ...hello, log: hello.log.length });
  const refusedWith = async (c, name, text) => { const n = c.got.length; c.say(name, text); await sleep(400); return (c.got.slice(n).find((m) => m.type === 'refused') || {}); };
  check(/name/i.test((await refusedWith(a, 'x', 'hi')).why || ''), 'a one-letter name is refused');
  check(/name/i.test((await refusedWith(a, 'bad<name>', 'hi')).why || ''), 'a name with symbols is refused');
  check(/200/.test((await refusedWith(a, 'tester', 'x'.repeat(201))).why || ''), 'over 200 characters is refused');
  const b = chat(3);
  await b.open;
  const seen = await a.wait((m) => m.type === 'watching' && m.watching >= hello.watching + 1);
  check(!!seen, 'someone else joins: the count goes up for those already here');
  a.say('tester', `hello\u200b   there ${tag} <b>`);
  const mine = await b.wait((m) => m.type === 'message' && m.message.text.includes(tag));
  check(mine && mine.message.name === 'tester' && mine.message.text === `hello there ${tag} <b>`, 'a message reaches the others, tidied (hidden characters and runs of spaces gone)', mine && mine.message);
  const fast = await refusedWith(a, 'tester', 'again ' + tag);
  check(/slow/i.test(fast.why || '') && fast.wait > 0 && fast.wait <= 1500, 'a second one at once: slow down, with how long to wait', fast);
  await sleep(1600);
  check(/just said/i.test((await refusedWith(a, 'tester', `HELLO there ${tag} <b>`)).why || ''), 'the same message again (any case) is refused');
  await sleep(1600);
  a.say('tester', 'what a faggot of a day ' + tag);
  const starred = await b.wait((m) => m.type === 'message' && /of a day/.test(m.message.text) && m.message.text.includes(tag));
  check(starred && /\*{6}/.test(starred.message.text) && !/faggot/i.test(starred.message.text), 'the worst words are starred out', starred && starred.message.text);
  const late = chat(3);
  await late.open;
  const hello2 = await late.wait((m) => m.type === 'hello');
  check(hello2 && hello2.log.some((m) => m.text.includes(tag)), 'a newcomer is sent what was said before');
  const c4 = chat(3), c5 = chat(3);
  await c4.open; await c5.open;
  const full = await c5.wait((m) => m.type === 'refused', 3000);
  check(full && /too many/i.test(full.why), 'a fifth connection from one address is refused');
  const n = a.got.length;
  b.close(); late.close(); c4.close(); c5.close();
  await sleep(800);
  const counts = a.got.slice(n).filter((m) => m.type === 'watching').map((m) => m.watching);
  check(counts.length && counts[counts.length - 1] < seen.watching, 'they leave: the count comes down', counts);
  // junk on the line is ignored, and the room carries on
  a.ws.send('not json'); a.ws.send(JSON.stringify({ type: 'nope' })); a.ws.send('x'.repeat(3000));
  await sleep(1600);
  a.say('tester', 'still here ' + tag);
  check(await a.wait((m) => m.type === 'message' && m.message.text === 'still here ' + tag, 3000), 'junk sent to the room is ignored');
  a.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
