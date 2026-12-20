// A stand-in for YouTube's player, served in place of the real one in the
// tests (which can't reach YouTube, and shouldn't lean on it). It speaks the
// same messages as the real player: it loads for a moment, plays, keeps a
// clock, and, like the real one, shows its red button for FADE ms after it
// starts playing (#btn), over a striped "picture" (#vid). SLOW (env) makes
// jumps back load for a moment, as on a slow connection.
const STUB = () => `<!doctype html><body style="margin:0;background:#000">
<div id="vid" style="display:none;position:absolute;inset:0;background:repeating-linear-gradient(90deg,#c33 0 40px,#36c 40px 80px,#ec3 80px 120px,#3a5 120px 160px)"></div>
<div id="btn" style="position:absolute;left:50%;top:50%;width:68px;height:48px;margin:-24px 0 0 -34px;background:#f00;border-radius:12px"></div>
<script>var q = new URLSearchParams(location.search), id = location.pathname.split('/').pop();
var auto = q.get('autoplay') === '1', st = -1, t = +(q.get('start') || 0), vol = 100, muted = false, tick = 0;
var bufFrom = +(q.get('start') || 0), SLOW = ${+(process.env.SLOW || 0)}, FADE = 2600, LOAD = 300, loadAt = 0, listening = false, drawn = 0, pending = false, fadeUntil = 0, told = [];
function send(info) { if (listening) parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: info }), '*'); }
function setState(s) { var was = st; st = s; if (s == 1 && was != 1) pending = true; send({ playerState: s }); }
var perSec = [], lastDrawn = 0; setInterval(function () { perSec.push(drawn - lastDrawn); lastDrawn = drawn; }, 1000);
(function frame() {            /* (only while the browser is drawing this frame) */
  drawn++;
  if (pending) { pending = false; fadeUntil = Date.now() + FADE; }
  vid.style.display = st == 1 ? 'block' : 'none';
  btn.style.display = (st != 1 || Date.now() < fadeUntil) ? 'block' : 'none';
  requestAnimationFrame(frame);
})();
window.HICCUP = function () { if (st != 1) return; setState(3); setTimeout(function () { setState(1); }, 300); };   /* it stops to load for a moment, by itself */
function play() { var w = loadAt - Date.now(); if (w > 0) { setTimeout(play, Math.min(w, 100)); return; }
  if (st == 1) return; setState(3); setTimeout(function () { setState(1); }, 400); }
addEventListener('message', function (e) { var d = JSON.parse(e.data);
  if (d.event == 'listening') { listening = true; send({ playerState: st, currentTime: t, duration: 3000, volume: vol, muted: muted });
    loadAt = Date.now() + LOAD; if (auto) play();
    if (!tick) tick = setInterval(function () { if (st != 1) return; t += 0.25; send({ currentTime: t }); }, 250); }
  if (d.event == 'command') { var f = d.func, a = d.args || []; told.push(f);
    if (f == 'playVideo') play(); if (f == 'pauseVideo') setState(2);
    if (f == 'setVolume') { vol = a[0]; send({ volume: vol, muted: muted }); }
    if (f == 'mute') { muted = true; send({ volume: vol, muted: true }); }
    if (f == 'unMute') { muted = false; send({ volume: vol, muted: false }); }
    if (f == 'seekTo') { var inBuf = a[0] >= bufFrom && a[0] <= t && !(SLOW === 2 && t - a[0] > 3); if (SLOW && !inBuf && st == 1) { t = a[0]; bufFrom = t; setState(3); setTimeout(function () { setState(1); }, 600); } else { if (!inBuf) bufFrom = a[0]; t = a[0]; } }
    if (f == 'loadVideoById') { id = a[0]; t = a[1] || 0; bufFrom = t; setState(3); setTimeout(function () { setState(1); }, 800); } }
});</script>`;
module.exports = { STUB };
