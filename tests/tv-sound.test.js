// The set's own sounds when it is switched on, measured from what the page
// really sends to the speakers: the button's clack at once, then silence,
// then the loud buzz of the tube clearing itself, about two thirds of a
// second long, and quiet after. And the steady whistle: one pitch from the
// start.
const playwright = require('playwright');
const { check, done, browser, sleep } = require('./lib/common');
// (every sound goes through here on its way out: its loudness and its
// strongest pitch are noted 20-odd times a second)
const TAP = () => {
  const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'destination').get;
  Object.defineProperty(BaseAudioContext.prototype, 'destination', { get() {
    if (this instanceof OfflineAudioContext) return real.call(this);
    if (!this.__tap) {
      const tap = this.createGain(), meter = this.createAnalyser(), ctx = this;
      meter.fftSize = 2048;
      AudioNode.prototype.connect.call(tap, real.call(this));
      AudioNode.prototype.connect.call(tap, meter);
      const wave = new Float32Array(2048), bins = new Uint8Array(1024);
      window.__heard = [];
      setInterval(() => {
        meter.getFloatTimeDomainData(wave);
        meter.getByteFrequencyData(bins);
        let sum = 0, top = 0;
        for (let i = 0; i < wave.length; i++) sum += wave[i] * wave[i];
        for (let i = 1; i < bins.length; i++) if (bins[i] > bins[top]) top = i;
        window.__heard.push({ t: performance.now(), rms: Math.sqrt(sum / wave.length), hz: top * ctx.sampleRate / 2048, high: bins[Math.round(15625 * 2048 / ctx.sampleRate)] });
      }, 20);
      this.__tap = tap;
    }
    return this.__tap;
  } });
};
(async () => {
  const b = await browser(playwright);
  const pg = await b.open('/tv/', { init: TAP });
  await sleep(500);
  const t0 = await pg.evaluate(() => performance.now());
  await pg.click('#tv-power');
  await sleep(5000);
  const heard = (await pg.evaluate(() => window.__heard || [])).map((h) => ({ ...h, t: (h.t - t0) / 1000 }));
  check(heard.length > 100, 'the set makes sound when switched on', heard.length);
  const loud = (from, to) => Math.max(0, ...heard.filter((h) => h.t >= from && h.t < to).map((h) => h.rms));
  const quietest = (from, to) => Math.min(1, ...heard.filter((h) => h.t >= from && h.t < to).map((h) => h.rms));
  check(loud(0, 0.45) > 0.05, 'the button\'s clack, at once', loud(0, 0.45));
  check(quietest(0.45, 0.75) < 0.02, 'then a moment of near silence', quietest(0.45, 0.75));
  const buzz = heard.filter((h) => h.t >= 0.85 && h.t < 1.4);
  check(buzz.length > 10 && buzz.filter((h) => h.rms > 0.08).length >= buzz.length * 0.8, 'then the loud buzz, held', buzz.map((h) => +h.rms.toFixed(2)));
  check(buzz.filter((h) => h.hz >= 90 && h.hz <= 400).length >= buzz.length * 0.7, 'a low mains buzz (its strongest pitch 100 to 400)', buzz.map((h) => Math.round(h.hz)));
  check(loud(0.85, 1.4) > loud(0, 0.45) * 0.4, 'as loud as the clack, or near it');
  check(loud(1.7, 2.2) < loud(0.85, 1.4) * 0.5, 'over in under a second', [loud(1.7, 2.2), loud(0.85, 1.4)]);
  // the whistle: there from soon after the button, at one pitch (15.6 kHz), not sliding up to it
  const whistle = heard.filter((h) => h.t > 0.5 && h.t < 4.5 && h.high > 20);
  const sliding = heard.filter((h) => h.t > 0.4 && h.t < 4.5 && h.rms < 0.02 && h.hz > 1500 && h.hz < 14500);
  check(whistle.length > 20, 'the thin whistle is there', whistle.length);
  check(sliding.length <= 3, 'at one pitch: nothing sliding up through the middle', sliding.slice(0, 5));
  // switched off and straight on again: the clack and the buzz again, every time
  await pg.click('#tv-power'); await sleep(900);
  const t1 = await pg.evaluate(() => { window.__heard.length = 0; return performance.now(); });
  await pg.click('#tv-power'); await sleep(2200);
  const again = (await pg.evaluate(() => window.__heard)).map((h) => ({ ...h, t: (h.t - t1) / 1000 }));
  check(Math.max(0, ...again.filter((h) => h.t >= 0.85 && h.t < 1.4).map((h) => h.rms)) > 0.05, 'straight off and on: the buzz again');
  check(pg.errors.length === 0, 'no errors ' + pg.errors.join(' / '));
  await b.close();
  done();
})().catch((e) => { console.log('FAIL the test itself broke:', e && e.stack || e); process.exit(1); });
