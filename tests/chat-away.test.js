// A tab left in the background a long while (tv/chat.js says so after 20
// minutes) isn't talked to, so it doesn't use up the AIs' day; looked at
// again, one of them speaks up.
const { check, done, chat, sleep } = require('./lib/common');
(async () => {
  const w = chat(7);
  await w.open;
  await w.wait((m) => m.type === 'hello');
  w.ws.send(JSON.stringify({ type: 'away', away: true }));
  await sleep(50000);
  check(!w.got.some((m) => m.type === 'message' && m.message.bot), 'nothing is said to a tab left in the background');
  w.ws.send(JSON.stringify({ type: 'away', away: false }));
  check(!!(await w.wait((m) => m.type === 'message' && m.message.bot, 75000)), 'looked at again: an AI speaks up');
  w.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
