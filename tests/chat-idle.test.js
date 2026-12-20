// Someone watching who says nothing still gets company: within a minute or
// so one of the AIs comes over and speaks up about what's on.
const { check, done, chat, sleep, asked, promptOf } = require('./lib/common');
(async () => {
  const from = asked().length;
  const v = chat(6);
  await v.open;
  await v.wait((m) => m.type === 'hello');
  v.ws.send(JSON.stringify({ type: 'now', video: 'dQw4w9WgXcQ', advert: false, t: 100, length: 212 }));
  const spoke = await v.wait((m) => m.type === 'message' && m.message.bot, 75000);
  check(!!spoke, 'an AI speaks up by itself to a silent watcher');
  const sent = asked(from).map(promptOf).filter((p) => /channel 6/.test(p)).pop() || '';
  check(/gone quiet|next message/.test(sent), 'it was asked for a remark, not an answer', sent.slice(-200));
  check(/<on_tv_now>/.test(sent), 'and told what is on');
  v.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
