// Radio: internet radio from Nightride FM (nightride.fm), played straight from
// their servers. Nothing is fetched from them until Play is pressed.
// To add or remove a station, edit this list: [name on screen, name in the
// stream's address]. The first one is where a new visitor starts.
(function () {
  var STATIONS = [
    ['Darksynth', 'darksynth'],      // dark, cyberpunk
    ['Datawave', 'datawave'],        // glitchy, retro computing
    ['Nightride', 'nightride'],      // classic synthwave
    ['Chillsynth', 'chillsynth'],    // slow and calm
    ['EBSM', 'ebsm']                 // industrial, club
  ];
  var SERVER = 'https://stream.nightride.fm/';

  var box = document.getElementById('radio');
  if (!box || !window.Audio) return;
  var device = document.getElementById('radio-device');
  var hideButton = document.getElementById('radio-hide');
  var playButton = document.getElementById('radio-play');
  var stateText = document.getElementById('radio-state');
  var numText = document.getElementById('radio-num');
  var nameText = document.getElementById('radio-name');
  var song = document.getElementById('radio-song');
  var icon = playButton.querySelector('use');
  box.hidden = false;

  var audio = new Audio();
  audio.preload = 'none';
  var playing = false, current = 0, format = 'mp3', timer = null, level = 60;
  var open = window.innerWidth >= 1100;      // big screens start with it out
  try {
    var saved = STATIONS.findIndex(function (s) { return s[1] === localStorage.getItem('radioStation'); });
    if (saved >= 0) current = saved;
    var stored = localStorage.getItem('radioVolume');
    if (stored !== null && !isNaN(stored)) level = +stored;
    var wasOpen = localStorage.getItem('radioOpen');
    if (wasOpen) open = wasOpen === 'yes';
  } catch (e) {}
  audio.volume = level / 100;

  // ---- The display: 160 x 38 dots. Letters are drawn dot by dot from this
  // old 5 x 7 dot font (characters space to ~, five columns each, one hex
  // byte a column), so they look like a real little display, not web text.
  var FONT = '000000000000005F00000007000700147F147F14242A7F2A12231308646236495620500008070300001C2241000041221C00' +
    '2A1C7F1C2A08083E080800807030000808080808000060600020100804023E5149453E00427F400072494949462141494D33' +
    '1814127F1027454545393C4A49493141211109073649494936464949291E0000140000004034000000081422411414141414' +
    '004122140802015909063E415D594E7C1211127C7F494949363E414141227F4141413E7F494949417F090909013E41415173' +
    '7F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E' +
    '7F09192946264949493203017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43007F414141' +
    '0204081020004141417F04020102044040404040000307080020545478407F284444383844444428384444287F3854545418' +
    '00087E090218A4A49C787F0804047800447D40002040403D007F1028440000417F40007C047804787C080404783844444438' +
    'FC1824241818242418FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C' +
    '4464544C440008364100000077000000413608000201020402';
  var lcd = document.getElementById('radio-lcd');
  var pen = lcd.getContext('2d');
  var W = lcd.width, H = lcd.height;
  // plain letters only: accents are dropped, anything unknown becomes "?"
  function plain(text) {
    text = String(text).replace(/…/g, '...').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-');
    if (text.normalize) text = text.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return text.replace(/[^ -~]/g, '?');
  }
  function write(text, x, y) {         // six dots across per letter
    for (var i = 0; i < text.length; i++, x += 6) {
      if (x <= -6 || x >= W) continue;
      var at = (text.charCodeAt(i) - 32) * 10;
      for (var col = 0; col < 5; col++) {
        var bits = parseInt(FONT.substr(at + col * 2, 2), 16);
        for (var row = 0; row < 8; row++) if (bits >> row & 1) pen.fillRect(x + col, y + row, 1, 1);
      }
    }
  }
  var songText = 'press play', slide = 0, slider = null;
  function line(text, y) {             // a line too long for the display slides along
    var wide = text.length * 6;
    if (wide <= W) { write(text, 0, y); return; }
    var loop = wide + 30;
    write(text, -(slide % loop), y);
    write(text, -(slide % loop) + loop, y);
  }
  function tooLong() { return songText.length * 6 > W; }
  function draw() {
    pen.clearRect(0, 0, W, H);
    pen.fillStyle = '#d9ecff';
    line(plain(STATIONS[current][0].toUpperCase()), 2);
    line(songText, 15);
    // bottom line: play or stop mark, station number, volume
    if (playing) { for (var i = 0; i < 4; i++) pen.fillRect(i, 28 + i, 1, 7 - 2 * i); }
    else pen.fillRect(0, 29, 5, 5);
    write((current + 1) + '/' + STATIONS.length, 9, 28);
    // the jumping bars, in the gap on the bottom line (still with it stopped)
    for (var b = 0; b < EQ; b++) {
      var tall = playing ? Math.max(1, Math.round(bars[b] * 7)) : 1;
      pen.fillRect(38 + b * 5, 35 - tall + 1, 4, tall);
    }
    write('VOL', 100, 28);
    var x = 121;                       // an outlined bar that fills up
    pen.fillRect(x, 28, 36, 1);
    pen.fillRect(x, 35, 36, 1);
    pen.fillRect(x, 28, 1, 8);
    pen.fillRect(x + 35, 28, 1, 8);
    pen.fillRect(x + 36, 30, 2, 4);
    for (var v = 0; v < Math.round(level / 10); v++) pen.fillRect(x + 3 + v * 3, 30, 2, 4);
  }
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function say(text) {
    song.textContent = text;
    songText = plain(text);
    slide = 0;
    clearInterval(slider);
    slider = null;
    if (open && !still && tooLong()) {
      slider = setInterval(function () { if (document.hidden || !open) return; slide++; draw(); }, 60);
    }
    draw();
  }
  function show() {
    box.classList.toggle('on', playing);
    box.classList.toggle('open', open);
    hideButton.setAttribute('aria-expanded', open);
    hideButton.textContent = '\u203A';     // (one arrow: style.css turns it round)
    hideButton.title = open ? 'Tuck away' : 'Slide out';
    // tucked away: the keys are off-screen, so keep the keyboard off them
    [].forEach.call(device.querySelectorAll('.transport, .domes'), function (part) { part.inert = !open; });
    icon.setAttribute('href', playing ? '#i-stop' : '#i-play');
    playButton.setAttribute('aria-label', playing ? 'Stop radio' : 'Play radio');
    stateText.textContent = playing ? 'PLAY' : 'STOP';
    numText.textContent = (current + 1) + '/' + STATIONS.length;
    nameText.textContent = STATIONS[current][0].toUpperCase();
    draw();
  }
  function setOpen(on) {
    open = on;
    try { localStorage.setItem('radioOpen', on ? 'yes' : 'no'); } catch (e) {}
    show();
    say(song.textContent);
  }
  // The arrow on the round end slides it in and out; while it is tucked
  // away, clicking any part that still shows slides it out too.
  device.addEventListener('click', function (event) {
    if (docked.dragged) return;                    // that was a drag, not a click
    if (!open) setOpen(true);
    else if (event.target === hideButton) setOpen(false);
  });

  // It can be dragged up and down the left edge (see leftDock at the top).
  hideButton.classList.add('dock-handle');
  var docked = leftDock.add(box, device, 'radioSpot3', 1, 1);    // (at the bottom to start with, easy to reach)

  // ---- The jumping bars on the display, while it plays: the real sound,
  // split into bands by the browser (the station lets pages read it), or,
  // where that isn't safe (Safari can go silent on a live stream read that
  // way) or doesn't work, a made-up dance to a steady beat.
  var EQ = 11, bars = [], eqTimer = null, meter = null, bins = null, meterAudio = null, heard = 0;
  for (var e = 0; e < EQ; e++) bars.push(0);
  // (on an iPhone or iPad every browser is Safari underneath, whatever it says)
  var safariLike = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent) ||
    /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (!safariLike) audio.crossOrigin = 'anonymous';
  function hookMeter() {                // (on the press of Play: a browser wants one for sound)
    if (meter !== null) { if (meterAudio && meterAudio.state === 'suspended') meterAudio.resume(); return; }
    meter = false;
    if (safariLike) return;
    try {
      var Context = window.AudioContext || window.webkitAudioContext;
      meterAudio = new Context();
      var source = meterAudio.createMediaElementSource(audio);
      meter = meterAudio.createAnalyser();
      meter.fftSize = 64;
      meter.smoothingTimeConstant = 0.6;
      source.connect(meter);
      meter.connect(meterAudio.destination);
      bins = new Uint8Array(meter.frequencyBinCount);
    } catch (err) { meter = false; }
  }
  var beat = 0;
  function dance() {
    var real = false;
    if (meter && !audio.paused) {
      meter.getByteFrequencyData(bins);
      for (var i = 0; i < EQ; i++) {
        // (the low bands are bunched up, as the ear hears them)
        var from = Math.floor(Math.pow(i / EQ, 1.6) * 22), to = Math.max(from + 1, Math.floor(Math.pow((i + 1) / EQ, 1.6) * 22));
        var top = 0;
        for (var k = from; k < to; k++) top = Math.max(top, bins[k]);
        bars[i] = top / 255;
        if (top > 8) real = true;
      }
      if (real) heard = Date.now();
    }
    if (!real && Date.now() - heard > 1500) {        // nothing to read: the made-up dance
      beat = (beat + 1) % 8;
      var kick = beat === 0 || beat === 4 ? 1 : 0.55;
      for (var j = 0; j < EQ; j++) {
        var want = audio.paused || audio.readyState < 3 ? 0 : Math.min(1, (0.35 + Math.random() * 0.6) * (j < 3 ? kick : 0.5 + 0.5 * Math.random()) * (1 - j / (EQ * 1.6)));
        bars[j] += (want - bars[j]) * 0.6;
      }
    }
    draw();
  }
  function eqOn(yes) {
    clearInterval(eqTimer);
    eqTimer = null;
    if (yes && !still) eqTimer = setInterval(function () { if (!document.hidden && open) dance(); }, 80);
  }

  function start() {
    playing = true;
    say('tuning in…');
    hookMeter();
    audio.src = SERVER + STATIONS[current][1] + '.' + format;
    var promise = audio.play();
    if (promise) promise.catch(function () {});
    eqOn(true);
    clearInterval(timer);
    timer = setInterval(nowPlaying, 20000);
    nowPlaying();
    show();
  }
  function stop() {
    playing = false;
    eqOn(false);
    clearInterval(timer);
    audio.removeAttribute('src');     // really hang up, not just pause
    audio.load();
    show();
  }

  // A station sometimes has only one of its two formats on air: try the other
  // once, then give up quietly.
  audio.addEventListener('error', function () {
    if (!playing) return;
    if (format === 'mp3') { format = 'ogg'; start(); return; }
    format = 'mp3';
    stop();
    say('station is off air');
  });

  // The song title comes from the station's public status page.
  function nowPlaying() {
    var name = STATIONS[current][1];
    fetch(SERVER + 'status-json.xsl').then(function (r) { return r.json(); }).then(function (data) {
      if (!playing || name !== STATIONS[current][1]) return;
      var sources = [].concat(data.icestats.source || []);
      var title = '';
      ['.mp3', '.ogg'].forEach(function (end) {
        sources.forEach(function (s) {
          if (!title && s.listenurl && s.listenurl.slice(-(name.length + 5)) === '/' + name + end && s.title) {
            title = (s.artist && s.title.indexOf(' - ') < 0 ? s.artist + ' - ' : '') + s.title;
          }
        });
      });
      if ((title || 'live') !== song.textContent) say(title || 'live');
    }).catch(function () {});
  }

  playButton.addEventListener('click', function () {
    backAfterTV = false;
    if (playing) { stop(); say('press play'); } else { format = 'mp3'; start(); }
  });
  function tune(step) {
    current = (current + step + STATIONS.length) % STATIONS.length;
    try { localStorage.setItem('radioStation', STATIONS[current][1]); } catch (e) {}
    format = 'mp3';
    if (playing) start(); else { show(); say('press play'); }
  }
  document.getElementById('radio-prev').addEventListener('click', function () { tune(-1); });
  document.getElementById('radio-next').addEventListener('click', function () { tune(1); });
  function turn(step) {
    level = Math.max(0, Math.min(100, level + step));
    audio.volume = level / 100;
    try { localStorage.setItem('radioVolume', level); } catch (e) {}
    show();
  }
  document.getElementById('radio-up').addEventListener('click', function () { turn(10); });
  document.getElementById('radio-down').addEventListener('click', function () { turn(-10); });

  // While a game is open the radio tucks itself in so it doesn't cover the
  // game (it keeps playing and can be slid out); afterwards it comes back.
  var wasOut = null;
  document.addEventListener('player-open', function () { if (wasOut === null) { wasOut = open; open = false; show(); } });
  document.addEventListener('player-close', function () { if (wasOut !== null) { open = wasOut; wasOut = null; show(); say(song.textContent); } });
  // Locked again (see the lock button), the radio goes behind the password
  // screen with the rest of the page, so it stops.
  document.addEventListener('locked', function () { backAfterTV = false; if (playing) { stop(); say('press play'); } });
  // The TV brought out of its corner takes over the sound; put away again,
  // the radio comes back on.
  var backAfterTV = false;
  document.addEventListener('tv-out', function () { if (playing) { backAfterTV = true; stop(); say('the TV is on'); } });
  document.addEventListener('tv-away', function () {
    if (!backAfterTV) return;
    backAfterTV = false;
    if (!playing && !document.documentElement.classList.contains('locked')) { format = 'mp3'; start(); }
  });
  show();
})();
