// The TV room: the settings and the chat of the channel the set is on, on
// the TV's own page (tv/index.html, where the first click or key switches it
// on) and in the TV's window on the main page (#tv-room, open while <html>
// has tv-out). The set itself is run by tv/set.js, which says which channel
// it is on with a 'tv-channel' event (and window.tvNow), and 'tv-room' when
// that window opens or closes.
(function () {
  var root = document.documentElement;
  if (!document.getElementById('chat-form')) return;
  var paged = root.classList.contains('tv-app');
  function inRoom() { return paged || root.classList.contains('tv-out'); }

  // ---- Switching on: on the TV's own page, the first click or key anywhere
  // (a browser lets a page play sound only after one). Till then the set sits
  // switched off and the channels get ready out of sight.
  if (paged) startUp();
  function startUp() {
    var power = document.getElementById('tv-power');
    function begin(event) {
      if (root.classList.contains('started')) return;
      root.classList.add('started');
      window.removeEventListener('click', begin, true);
      window.removeEventListener('keydown', onKey, true);
      document.dispatchEvent(new Event('entered'));
      // (a first click on the power button itself switches it on as usual)
      if (!(event.type === 'click' && power && power.contains(event.target))) document.dispatchEvent(new Event('tv-start'));
    }
    function onKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^(Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(event.key)) return;
      begin(event);
    }
    window.addEventListener('click', begin, true);
    window.addEventListener('keydown', onKey, true);
  }

  // ---- Settings: the tube's high whine, on or off (remembered by tv/set.js)
  var whine = document.getElementById('tv-whine-on');
  try { whine.checked = localStorage.getItem('tvWhine') !== 'off'; } catch (e) { whine.checked = true; }
  whine.addEventListener('change', function () {
    document.dispatchEvent(new CustomEvent('tv-whine', { detail: whine.checked }));
  });

  // ---- The chat: one room for each channel, on the site's Worker
  // (worker.js, ChatRoom), joined while the set is on.
  var log = document.getElementById('chat-log');
  var note = document.getElementById('chat-note');
  var head = document.getElementById('chat-channel');
  var watching = document.getElementById('chat-watching');
  var form = document.getElementById('chat-form');
  var nameBox = document.getElementById('chat-name');
  var textBox = document.getElementById('chat-text');
  var NAME = /^[\p{L}\p{N} _-]{2,16}$/u;
  var name = '';
  try { name = localStorage.getItem('chatName') || ''; } catch (e) {}
  if (!NAME.test(name)) name = '';
  function showName() {
    nameBox.value = name;
    nameBox.classList.toggle('set', !!name);
    textBox.placeholder = name ? 'say something, ' + name + '...' : 'say something...';
  }
  showName();

  var socket = null, room = 0, retry = 0, retryTimer = null, noteTimer = null;
  function say(text, quiet) {             // a line of its own in the chat
    var line = document.createElement('li');
    line.className = 'quiet';
    line.textContent = text;
    add(line);
  }
  function add(line) {
    var atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.appendChild(line);
    while (log.children.length > 200) log.removeChild(log.firstChild);
    if (atBottom || line.classList.contains('mine')) log.scrollTop = log.scrollHeight;
  }
  function message(m) {
    var line = document.createElement('li');
    var who = document.createElement('span');
    who.className = 'who';
    who.textContent = m.name;
    line.appendChild(who);
    if (m.bot) {                          // one of the AIs who live in the channel (worker.js);
      line.classList.add('bot');          // no badge: the line under the header says some are AIs
      typing(m.name, true);
    }
    line.appendChild(document.createTextNode(m.text));
    if (m.name === name && !m.bot) line.classList.add('mine');
    line.title = new Date(m.at).toLocaleTimeString();
    add(line);
  }
  // "Gus is typing...", while one of the AIs writes
  function typing(who, done) {
    [].forEach.call(log.querySelectorAll('.typing'), function (l) { if (l.dataset.who === who) l.remove(); });
    if (done) return;
    var line = document.createElement('li');
    line.className = 'quiet typing';
    line.dataset.who = who;
    line.textContent = who + ' is typing...';
    add(line);
  }
  // what's on, told to the room when it changes (for the AIs)
  var toldOn = '', onTimer = null;
  function tellOn() {
    var on = window.tvWhatsOn && window.tvWhatsOn();
    if (!on || !on.video || !socket || socket.readyState !== 1) return;
    var key = on.video + (on.advert ? '+' : '');
    if (key === toldOn) return;
    toldOn = key;
    socket.send(JSON.stringify({ type: 'now', video: on.video, advert: on.advert, t: on.t, length: on.length }));
  }
  function tell(text) {                   // a short note under the chat (a refusal, say)
    note.textContent = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { note.textContent = ''; }, 4000);
  }
  // Too fast: the same limits as the room (worker.js: one message every 1.5
  // seconds, 6 in 20 seconds) are kept here too, so the message stays in the
  // box and a countdown shows till it can go.
  var sentAt = [], lastSent = '', holdUntil = 0, holdTimer = null;
  var sendButton = form.querySelector('button');
  function waitLeft() {
    var now = Date.now();
    sentAt = sentAt.filter(function (t) { return now - t < 20000; });
    var wait = Math.max(0, holdUntil - now);
    if (sentAt.length) wait = Math.max(wait, 1500 - (now - sentAt[sentAt.length - 1]));
    if (sentAt.length >= 6) wait = Math.max(wait, 20000 - (now - sentAt[0]));
    return wait > 0 ? wait + 100 : 0;
  }
  function hold(ms) {
    holdUntil = Math.max(holdUntil, Date.now() + ms);
    clearInterval(holdTimer);
    clearTimeout(noteTimer);
    function tick() {
      var left = Math.ceil((holdUntil - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(holdTimer);
        holdUntil = 0;
        sendButton.textContent = 'send';
        form.classList.remove('waiting');
        if (/^slow down/.test(note.textContent)) note.textContent = '';
        return;
      }
      sendButton.textContent = left + 's';
      form.classList.add('waiting');
      note.textContent = 'slow down: you can send again in ' + left + 's';
    }
    tick();
    holdTimer = setInterval(tick, 200);
  }
  function count(n) { watching.textContent = n === 1 ? '1 watching' : n + ' watching'; }

  function leave() {
    clearTimeout(retryTimer);
    clearInterval(onTimer);
    if (socket) { socket.onclose = null; socket.close(); socket = null; }
    watching.textContent = '';
  }
  // A tab left in the background for 20 minutes says so, and the AIs stop
  // talking to it until it is looked at again (see alarm in worker.js).
  var away = false, awayTimer = null;
  function tellAway() { if (socket && socket.readyState === 1) socket.send(JSON.stringify({ type: 'away', away: away })); }
  function lookedAway() {
    clearTimeout(awayTimer);
    if (document.hidden) awayTimer = setTimeout(function () { away = true; tellAway(); }, 1200000);
    else if (away) { away = false; tellAway(); }
  }
  document.addEventListener('visibilitychange', lookedAway);
  lookedAway();
  function join(number) {
    leave();
    room = number;
    log.textContent = '';
    if (!window.WebSocket) { say('This browser can\'t chat.'); return; }
    var s = socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/chat/' + number);
    s.onmessage = function (event) {
      var word;
      try { word = JSON.parse(event.data); } catch (e) { return; }
      if (word.type === 'hello') {
        retry = 0;
        log.textContent = '';
        word.log.forEach(message);
        if (!word.log.length) say('No one has said anything on this channel yet.');
        count(word.watching);
        log.scrollTop = log.scrollHeight;
        toldOn = '';
        tellOn();
        if (away) tellAway();
        clearInterval(onTimer);
        onTimer = setInterval(tellOn, 15000);
      } else if (word.type === 'message') message(word.message);
      else if (word.type === 'typing') typing(word.name, word.done);
      else if (word.type === 'watching') count(word.watching);
      else if (word.type === 'refused') {
        if (word.wait) { hold(word.wait); if (!textBox.value) textBox.value = lastSent; }   // (kept, to send when it may)
        else tell(word.why);
      }
    };
    s.onclose = function () {            // dropped: try again, waiting longer each time
      if (socket !== s) return;
      socket = null;
      watching.textContent = '';
      retry = Math.min(retry + 1, 6);
      retryTimer = setTimeout(function () { if (room === number) join(number); }, 1000 * Math.pow(2, retry - 1));
    };
  }
  function follow(now) {
    if (!now) return;
    head.textContent = 'CH ' + (now.number < 10 ? '0' : '') + now.number + '  ' + now.name.toUpperCase();
    if (!now.on || !inRoom()) {
      if (!room && log.children.length) return;
      room = 0;
      leave();
      log.textContent = '';
      say('Switch the TV on to join this channel\'s chat.');
      return;
    }
    if (now.number !== room || !socket) join(now.number);
  }
  document.addEventListener('tv-channel', function (event) { follow(event.detail); });
  document.addEventListener('tv-room', function () { follow(window.tvNow); });
  follow(window.tvNow);

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var text = textBox.value.trim();
    var change = text.match(/^\/name\s+(.+)$/i);
    if (change || !name) {
      var wanted = (change ? change[1] : nameBox.value).trim();
      if (!NAME.test(wanted)) { tell('Pick a name of 2 to 16 letters or numbers.'); (change ? textBox : nameBox).focus(); return; }
      name = wanted;
      try { localStorage.setItem('chatName', name); } catch (e) {}
      showName();
      if (change) { textBox.value = ''; tell('You are now ' + name + '.'); return; }
    }
    if (!text) return;
    if (!socket || socket.readyState !== 1) { tell(room ? 'Not connected yet, one moment...' : 'Switch the TV on first.'); return; }
    var wait = waitLeft();
    if (wait) { hold(wait); return; }     // (the message stays in the box)
    socket.send(JSON.stringify({ type: 'say', name: name, text: text }));
    sentAt.push(Date.now());
    lastSent = text;
    textBox.value = '';
  });
  // typing in the chat shouldn't work the TV's keys
  form.addEventListener('keydown', function (event) { event.stopPropagation(); });
})();
