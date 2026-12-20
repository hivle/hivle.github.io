// With nobody on the site, some of the AIs still talk among themselves now
// and then, and whoever comes by later finds it in the chat. (The test site
// runs their slow clocks fast: see TEST_SPEED in run.js.)
const { check, done, chat, sleep, asked, promptOf, until } = require('./lib/common');
(async () => {
  const v = chat(7);
  await v.open;
  await v.wait((m) => m.type === 'hello');
  v.ws.send(JSON.stringify({ type: 'now', video: 'nightTEST01', advert: false, t: 10, length: 100 }));
  await sleep(1500);
  v.close();
  const from = asked().length;
  const night = await until(() => asked(from).map(promptOf).find((p) => /Nobody's watching just now/.test(p)), 150000, 1000);
  check(!!night, 'with no one about, they talk among themselves');
  if (night) {
    check(/<on_tv_now>Not known just now\.<\/on_tv_now>/.test(night), 'they are not told a stale "what\'s on"');
    check(/<your_day>/.test(night), 'they have their day to talk about');
    const room = +(/in the chat of channel (\d+)/.exec(night) || [])[1];
    await sleep(9000);
    const back = chat(room);
    await back.open;
    const hello = await back.wait((m) => m.type === 'hello');
    check(hello && hello.log.some((m) => m.bot), 'someone coming by later finds it in that channel\'s chat', hello && hello.log.length);
    back.close();
  }
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
