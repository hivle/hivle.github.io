// The radio and the TV both live on the left edge of the window. Each can be
// dragged up and down, but they keep their order: the TV above, the radio
// below, never overlapping. The spot of each is remembered.
var leftDock = (function () {
  var items = [], GAP = 8;
  function height(item) { return item.body.offsetHeight; }
  function layout() {
    // (one standing somewhere else for now, like the TV on the password screen, is left out)
    var docked = items.filter(function (item) { return !item.box.classList.contains('centered'); });
    var i, room = window.innerHeight;
    for (i = 0; i < docked.length; i++) {           // nothing above the one before it
      var least = i ? docked[i - 1].top + height(docked[i - 1]) + GAP : GAP;
      docked[i].top = Math.max(docked[i].top, least);
    }
    for (i = docked.length - 1; i >= 0; i--) {      // nothing below the bottom or the one after it
      var most = (i < docked.length - 1 ? docked[i + 1].top - GAP : room - GAP) - height(docked[i]);
      docked[i].top = Math.min(docked[i].top, most);
    }
    for (i = 0; i < docked.length; i++) {           // a window too short: stack from the top anyway
      var floor = i ? docked[i - 1].top + height(docked[i - 1]) + GAP : GAP;
      docked[i].top = Math.max(docked[i].top, floor);
      docked[i].box.style.top = Math.round(docked[i].top) + 'px';
    }
  }
  window.addEventListener('resize', layout);
  return {
    layout: layout,
    // box: the fixed element; body: the part that is dragged; order: 0 is highest
    add: function (box, body, key, order, start) {
      var item = { box: box, body: body, order: order, top: 0, dragged: false }, grab = null;
      var share = start;
      try { var kept = parseFloat(localStorage.getItem(key)); if (kept >= 0 && kept <= 1) share = kept; } catch (e) {}
      item.top = share * window.innerHeight;
      items.push(item);
      items.sort(function (a, b) { return a.order - b.order; });
      body.addEventListener('pointerdown', function (event) {
        if (event.button || box.classList.contains('centered') || event.target.closest('button:not(.dock-handle), a, input')) return;
        grab = { y: event.clientY, top: item.top, moving: false };
      });
      window.addEventListener('pointermove', function (event) {
        if (!grab) return;
        var by = event.clientY - grab.y;
        if (!grab.moving && Math.abs(by) < 5) return;
        grab.moving = true;
        body.style.transition = 'none';
        var at = items.indexOf(item);
        var least = at ? items[at - 1].top + height(items[at - 1]) + GAP : GAP;
        var most = (at < items.length - 1 ? items[at + 1].top - GAP : window.innerHeight - GAP) - height(item);
        item.top = Math.max(least, Math.min(most, grab.top + by));
        box.style.top = Math.round(item.top) + 'px';
      });
      function letGo() {
        if (!grab) return;
        if (grab.moving) {
          item.dragged = true;                     // so the click that follows isn't taken as a press
          setTimeout(function () { item.dragged = false; }, 0);
          body.style.transition = '';
          try { localStorage.setItem(key, (item.top / window.innerHeight).toFixed(3)); } catch (e) {}
        }
        grab = null;
      }
      window.addEventListener('pointerup', letGo);
      window.addEventListener('pointercancel', letGo);
      layout();
      return item;
    }
  };
})();

// "Play" buttons: open the game in a pop-up player. The iframe is created on
// click (games are big downloads). Closing the player only hides the game, so
// opening it again carries on where you left off; Restart starts it afresh.
// Only one game is kept at a time: playing another one replaces it.
// Without JavaScript the buttons are plain links to the game's own page.
(function () {
  var dialog = document.getElementById('player');
  if (!dialog || !dialog.show) return;   // very old browser: keep plain links

  var stage = document.getElementById('player-stage');
  var note = document.getElementById('player-note');
  var title = document.getElementById('player-title');
  var openLink = document.getElementById('player-open');

  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[data-play]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();

    title.textContent = link.dataset.title || '';
    openLink.href = link.href;
    note.textContent = 'Loading' +
      (link.dataset.size ? ' (first time is about ' + link.dataset.size + ')' : '') + '…';
    // The game's size. A web-page game may give a second, taller size for phones.
    var narrow = link.dataset.narrow && window.innerWidth < 820 ? link.dataset.narrow.split('x') : null;
    gameSize = [+(narrow ? narrow[0] : link.dataset.width) || 800, +(narrow ? narrow[1] : link.dataset.height) || 600];
    dialog.style.setProperty('--w', gameSize[0]);
    dialog.style.setProperty('--h', gameSize[1]);
    stage.classList.toggle('page', link.hasAttribute('data-page'));
    zoomPage();

    // Controls guide: copied from the <template class="controls"> in the game's card
    var card = link.closest('.card');
    var controls = card && card.querySelector('template.controls');
    controlsList.textContent = '';
    if (controls) controlsList.appendChild(controls.content.cloneNode(true));
    dialog.classList.toggle('no-guide', !controls);
    // Phones start with the guide closed (it covers the game); computers
    // show it unless it was switched off last time.
    showGuide(wide.matches && guideWanted);

    var frame = stage.querySelector('iframe');
    // Coming back to a game that was sent to its own tab: ask it to pick up
    // from where that tab left it (the games save as they go).
    if (away === link.href && !(frame && frame.dataset.game === link.href)) askResume(link.href);
    away = null;
    markKept(false);        // being played again, or replaced by another game
    if (!frame || frame.dataset.game !== link.href) {
      frame = loadGame(link.href, link.dataset.title);
    }
    talkFor(link.href);

    var silent = card && card.dataset.sound === 'none';
    soundButton.hidden = silent;
    volumeSlider.hidden = silent;
    soundNote.textContent = silent ? 'No sound' : '';

    toast.classList.remove('show');
    openPlayer();
    applySound();           // un-mutes a game that was kept while closed
    frame.focus();
  });

  // Puts a fresh copy of a game in the player, throwing away any game already
  // there. The old one is removed rather than reloaded: reloading makes some
  // games ask "Leave site?", which freezes them with their music stuck.
  function loadGame(url, name) {
    var old = stage.querySelector('iframe');
    if (old) old.remove();
    hooked = [];
    var frame = document.createElement('iframe');
    frame.dataset.game = url;
    frame.title = name || 'Game';
    frame.allow = 'autoplay; fullscreen; gamepad';
    stage.appendChild(frame);
    // Ask the server for the game's page again before showing it, so a game
    // that was updated a moment ago isn't shown from the browser's old copy.
    var open = function () { if (frame.isConnected) { frame.src = url; watchSound(frame); } };
    fetch(url, { cache: 'reload' }).then(open, open);
    return frame;
  }

  document.getElementById('player-restart').addEventListener('click', function () {
    var frame = stage.querySelector('iframe');
    if (!frame) return;
    loadGame(frame.dataset.game, frame.title).focus();   // from the start
  });

  // A game that is an ordinary web page keeps its own layout size and is zoomed
  // to fill the stage (see #player-stage.page in style.css).
  var gameSize = [800, 600];
  function zoomPage() {
    if (!stage.classList.contains('page') || !stage.clientWidth) return;
    var zoom = Math.min(stage.clientWidth / gameSize[0], stage.clientHeight / gameSize[1]);
    stage.style.setProperty('--zoom', zoom);
    stage.style.setProperty('--page-w', stage.clientWidth / zoom + 'px');
    stage.style.setProperty('--page-h', stage.clientHeight / zoom + 'px');
  }
  if (window.ResizeObserver) new ResizeObserver(zoomPage).observe(stage);

  // Computers have room for a panel beside the game, so the sound controls and
  // the New tab link live there; on a phone they go back into the title bar.
  var wide = window.matchMedia('(min-width: 820px)');
  function placeControls() {
    var soundBox = document.getElementById('player-sound-box');
    var closeButton = document.getElementById('player-close');
    if (wide.matches) {
      var row = document.getElementById('player-sound-row');
      row.appendChild(soundBox);
      row.appendChild(openLink);
    } else {
      closeButton.parentNode.insertBefore(soundBox, closeButton);
      closeButton.parentNode.insertBefore(openLink, closeButton);
    }
  }
  placeControls();
  if (wide.addEventListener) wide.addEventListener('change', placeControls);

  // Small screens: the Controls button lays the guide over the game.
  var helpButton = document.getElementById('player-help');
  function showGuide(on) {
    dialog.classList.toggle('show-guide', on);
    helpButton.setAttribute('aria-pressed', on);
    if (on && !wide.matches) showTalk(false);   // (one sheet over the game at a time)
  }

  // ---- The chat beside the game. One of the AIs who live in the TV keeps
  // the player company: it watches the game all along, is asked after each
  // move or thing that happens whether there's anything to say (and says it
  // only when there's something interesting: the server's 'PASS' is no line),
  // and answers whenever the player says something, advice included. Only this
  // player sees it. The games tell the page what happens (a 'game-event'
  // message: start, progress or over, with a line of text and the game as it
  // stands); the AI's lines come from the server (worker.js: play), which
  // also keeps what was said, for this player alone, by a random id kept in
  // this browser. On a phone the chat opens over the game (the Chat button,
  // which lights up when something new is said).
  var TALK_GAMES = ['chess', 'plane-war', 'hurdle', 'flappy-bird'];
  var talkBox = document.getElementById('player-talk');
  var talkLog = document.getElementById('talk-log');
  var talkWho = document.getElementById('talk-who');
  var talkNote = document.getElementById('talk-note');
  var talkForm = document.getElementById('talk-form');
  var talkInput = document.getElementById('talk-input');
  var talkButton = document.getElementById('player-talk-open');
  var talkGame = null, happened = [], gameState = '', lastLine = 0, talkOff = false, remarkTimer = null, waitUntil = 0;
  // Asked to keep at something after every move ("tell me the best move each
  // turn"), they are asked again after each thing that happens, by
  // themselves, till the player says stop (the server says which: following)
  var following = false, followAgain = false, followTimer = null;
  // (watching unasked: Plane War and Flappy Bird happen fast, so not more
  // than every few seconds there; a chess move or a Hurdle guess, each one)
  var WATCH_GAP = { 'plane-war': 8000, 'flappy-bird': 8000 }, lastLook = 0;
  var newLineup = false;                    // (a game just opened: who's in the chat is picked afresh)
  var queued = null;                        // (said while their answer was on its way: [text, [lines]])
  function setFollowing(on) {                // (no sign of it in the chat: it's done quietly)
    following = !!on;
  }
  function followUp() {                     // a look at the game: what they say about it, if anything
    if (!dialog.open || document.hidden) return;
    if (looking || asking || showing.length) { followAgain = true; return; }    // (once what's on its way is in)
    talk('');
  }
  function gameOf(address) {
    var path = '';
    try { path = new URL(address, location.href).pathname.toLowerCase(); } catch (e) {}
    var m = /^\/([\w-]+)\//.exec(path);
    return m && TALK_GAMES.indexOf(m[1]) >= 0 ? m[1] : null;
  }
  function playerId() {
    var id = '';
    try { id = localStorage.getItem('playId') || ''; } catch (e) {}
    if (!/^[0-9a-f]{32}$/.test(id)) {
      var bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      id = Array.prototype.map.call(bytes, function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
      try { localStorage.setItem('playId', id); } catch (e) {}
    }
    return id;
  }
  function talkFor(address) {
    var game = gameOf(address);
    dialog.classList.toggle('no-talk', !game);
    if (game === talkGame) return;          // (the same game again: the chat carries on)
    talkGame = game;
    newLineup = true;
    happened = [];
    gameState = '';
    clearTimeout(remarkTimer);
    clearTimeout(followTimer);
    session++;                              // (answers still on their way are for the game before)
    looking = asking = followAgain = false;
    showing = [];
    dropped = [];
    clearTimeout(showTimer);
    typed = null;
    typing(false);
    talkLog.textContent = '';
    talkNote.textContent = '';
    talkWho.textContent = '';
    delete talkWho.dataset.who;
    delete talkWho.dataset.here;
    queued = null;
    setFollowing(false);
    showTalk(false);
  }
  function showTalk(on) {
    dialog.classList.toggle('show-talk', on);
    talkButton.setAttribute('aria-pressed', on);
    if (on) {
      talkButton.classList.remove('news');
      if (!wide.matches) dialog.classList.remove('show-guide'), helpButton.setAttribute('aria-pressed', false);
      talkLog.scrollTop = talkLog.scrollHeight;
    }
  }
  talkButton.addEventListener('click', function () {
    var on = !dialog.classList.contains('show-talk');
    showTalk(on);
    if (on) talkInput.focus();
    else { var frame = stage.querySelector('iframe'); if (frame) frame.focus(); }
  });
  function talkLine(who, text, mine) {
    var line = document.createElement('li');
    if (mine) line.className = 'mine';
    var name = document.createElement('span');
    name.className = 'who';
    name.textContent = who;
    line.appendChild(name);
    line.appendChild(document.createTextNode(text));
    talkLog.appendChild(line);
    while (talkLog.children.length > 60) talkLog.removeChild(talkLog.firstChild);
    talkLog.scrollTop = talkLog.scrollHeight;
    if (!mine && !wide.matches && !dialog.classList.contains('show-talk')) talkButton.classList.add('news');
    return line;
  }
  function typing(on, who) {
    var old = talkLog.querySelector('.typing');
    if (old) old.remove();
    if (!on || !who) return;                // (not known yet who'll answer: shown once it is)
    var line = document.createElement('li');
    line.className = 'typing';
    line.textContent = who + ' is typing...';
    talkLog.appendChild(line);
    talkLog.scrollTop = talkLog.scrollHeight;
  }
  function myName() {
    var name = '';
    try { name = localStorage.getItem('chatName') || ''; } catch (e) {}
    return name;
  }
  // How long a line takes to type: a moment to read and think, then about
  // eight letters a second, as a quick chatter types ("lol nice" is quick,
  // a long tip takes a while), and not much more than ten seconds
  function typeTime(text) {
    return Math.min(10000, 900 + Math.random() * 600 + String(text).length * 120);
  }
  // who's about to answer the player: the one they named, or whoever spoke last
  function answerer(ask) {
    var here = talkWho.dataset.here ? talkWho.dataset.here.split('|') : [];
    for (var i = 0; i < here.length; i++) if (ask.toLowerCase().indexOf(here[i].toLowerCase()) >= 0) return here[i];
    return talkWho.dataset.who || here[0] || '';
  }
  // The AIs' lines go out one at a time, in order, each "typed" first for as
  // long as it would take (for an answer, the time it took to come counts).
  // A look's lines not shown yet are dropped when the player says something,
  // so an old remark never turns up after their question (the server is
  // told, so they don't think they said it).
  var showing = [], showTimer = null, typed = null, dropped = [];
  function show(lines, since, look) {
    lines.forEach(function (one, i) {
      showing.push({ who: String(one.who || 'AI'), text: String(one.text || ''), since: i === 0 ? since : 0, look: look });
    });
    if (!typed) showNext();
  }
  function showNext() {
    typed = showing[0] || null;
    if (!typed) {                           // (all out: the player's answer, if on its way, or on with the game)
      typing(asking, asking && askWho);
      after();
      return;
    }
    var one = typed;
    var wait = typeTime(one.text) - (one.since ? Date.now() - one.since : 0);
    typing(wait > 0, one.who);
    showTimer = setTimeout(function () {
      showing.shift();
      typing(false);
      talkLine(one.who, one.text);
      talkWho.dataset.who = one.who;
      lastLine = Date.now();
      talkNote.textContent = '';
      showNext();
    }, Math.max(0, wait));
  }
  function dropLooks() {
    var kept = showing.filter(function (one) { return !one.look; });
    showing.forEach(function (one) { if (one.look) dropped.push({ who: one.who, text: one.text }); });
    dropped = dropped.slice(-4);
    if (kept.length === showing.length) return;
    showing = kept;
    clearTimeout(showTimer);
    typed = null;
    showNext();
  }
  // asks the server for the AI's next line: a look at the game (ask '') or
  // an answer. The player's own words come first: sent at once, even while
  // a look at the game is on its way (its lines are then dropped), and
  // answered in the order they were said (said meanwhile: sent together,
  // once the answer is in).
  var looking = false, asking = false, asked = 0, session = 0, askWho = '';
  function talk(ask, lines) {
    if (!talkGame || talkOff) return;
    var game = talkGame, mine = session, sent = Date.now(), turn = asked;
    if (ask) {
      turn = ++asked;
      asking = true;
      dropLooks();
      askWho = answerer(ask);
      if (!typed) typing(true, askWho);
    } else {
      looking = true;
      lastLook = sent;
    }
    var gone = dropped;                     // (lines of theirs the player never saw)
    dropped = [];
    fetch('/api/play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: playerId(), game: game, name: myName(), events: happened.slice(-8), state: gameState, ask: ask || '', fresh: newLineup, dropped: gone })
    }).then(function (answer) {
      return answer.json().catch(function () { return {}; });
    }).then(function (said) {
      if (mine !== session) return;         // (another game by now)
      if (ask) asking = false; else looking = false;
      if (said.here && said.here.length) {
        newLineup = false;
        talkWho.textContent = ' with ' + said.here.join(' & ');
        talkWho.dataset.here = said.here.join('|');
      }
      if (said.off) { talkOff = true; typing(false); talkNote.textContent = 'The AIs are away just now.'; return; }
      if (typeof said.following === 'boolean') setFollowing(said.following);
      var lines_ = said.lines || (said.text ? [{ who: said.who, text: said.text }] : []);
      if (ask) {
        if (said.wait && said.wait < 15000) {        // (a moment too soon after the last: sent again then)
          asking = true;
          setTimeout(function () { if (mine !== session) return; asking = false; talk(ask, lines); }, said.wait + 150);
          return;
        }
        if (lines_.length) show(lines_, sent, false);
        else {
          if (!typed) typing(false);
          if (said.wait) giveBack(ask, lines, said.wait);
          else talkNote.textContent = 'No answer just now. Try again in a bit.';
        }
      } else {
        // (the player has said something since: this look is out of date)
        if (turn !== asked || asking) lines_.forEach(function (one) { dropped.push({ who: one.who, text: one.text }); });
        else if (lines_.length) show(lines_, 0, true);
        if (said.wait && said.wait < 15000) { clearTimeout(followTimer); followTimer = setTimeout(followUp, said.wait + 100); }
      }
      if (!typed) after();
    }, function () {
      if (mine !== session) return;
      if (ask) asking = false; else looking = false;
      if (ask) {
        if (!typed) typing(false);
        talkNote.textContent = 'Couldn\'t reach them. Try again in a bit.';
      }
      followAgain = false;
      if (queued) setTimeout(function () { if (mine === session) after(); }, 1000);
    });
  }
  // not let through (too many lately): what they said goes back in the box,
  // with anything said meanwhile, to send later
  function giveBack(ask, lines, wait) {
    waitUntil = Date.now() + wait;
    var text = ask;
    if (queued) { text += ' ' + queued[0]; lines = (lines || []).concat(queued[1]); queued = null; }
    (lines || []).forEach(function (l) { l.remove(); });
    talkInput.value = (text + (talkInput.value ? ' ' + talkInput.value : '')).slice(0, 200);
    talkNote.textContent = wait > 60000 ? 'They need a break: try again later.' : 'Slow down a little.';
  }
  function after() {                        // what was said meanwhile, or the game since
    if (asking) return;
    if (queued) {
      var q = queued;
      queued = null;
      if (Date.now() < waitUntil) { giveBack(q[0], q[1], waitUntil - Date.now()); return; }
      talk(q[0], q[1]);
      return;
    }
    if (followAgain && !typed && !looking) { followAgain = false; clearTimeout(followTimer); followTimer = setTimeout(followUp, 300); }
  }
  talkForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var text = talkInput.value.replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text || !talkGame) return;
    if (talkOff) { talkNote.textContent = 'The AIs are away just now.'; return; }
    if (Date.now() < waitUntil) { talkNote.textContent = 'Slow down a little.'; return; }
    talkInput.value = '';
    talkNote.textContent = '';
    var line = talkLine(myName() || 'You', text, true);
    clearTimeout(remarkTimer);
    if (asking) {                           // (answered next, together with anything else said meanwhile)
      if (queued) queued = [(queued[0] + ' ' + text).slice(0, 200), queued[1].concat(line)];
      else queued = [text, [line]];
      dropLooks();
      return;
    }
    talk(text, [line]);
  });
  // The keyboard stays in the box (letters typed there never reach the game:
  // 's' is save in chess), but keys the box has no use for while it's empty
  // (arrows: undo and redo in chess, steering in Plane War...) are passed on
  // to the game, without moving the keyboard there.
  var PASS_ON = /^(Arrow(Up|Down|Left|Right)|PageUp|PageDown|Home|End)$/;
  talkInput.addEventListener('keydown', function (event) {
    var frame = stage.querySelector('iframe');
    if (event.key === 'Escape') {           // back to the game, rather than closing the player
      event.stopPropagation();
      if (frame) frame.focus();
      return;
    }
    if (talkInput.value || !frame || !PASS_ON.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    try {                                   // (the game is this site's own page, so it can be handed the key)
      var game = frame.contentWindow, target = game.document.activeElement || game.document.body;
      ['keydown', 'keyup'].forEach(function (type) {
        target.dispatchEvent(new game.KeyboardEvent(type, { key: event.key, code: event.code, keyCode: event.keyCode, bubbles: true, cancelable: true }));
      });
    } catch (e) {}
  });
  // What the game in the player says happened
  window.addEventListener('message', function (event) {
    var frame = stage.querySelector('iframe');
    var word = event.data;
    if (!frame || event.source !== frame.contentWindow || event.origin !== location.origin) return;
    if (!word || word.type !== 'game-event' || word.game !== talkGame) return;
    if (['start', 'progress', 'over'].indexOf(word.event) < 0) return;
    var detail = word.detail || {};
    var text = String(detail.text || '').slice(0, 200);
    if (!text) return;
    happened.push({ event: word.event, text: text, at: Date.now() });
    happened = happened.slice(-12);
    if (detail.state) gameState = String(detail.state).slice(0, 600);
    if (!dialog.open || document.hidden) return;      // (no remarks on a game kept out of sight)
    // a moment later, as a person would, and with whatever follows it (chess:
    // the computer's reply too); asked to keep at something, after every move
    clearTimeout(remarkTimer);
    clearTimeout(followTimer);
    var delay = talkGame === 'chess' ? 1600 : 900;
    if (!following && word.event !== 'over') delay = Math.max(delay, lastLook + (WATCH_GAP[talkGame] || 0) - Date.now());
    followTimer = setTimeout(followUp, delay);
  });
  var guideWanted = true;
  try { guideWanted = localStorage.getItem('playerGuide') !== 'off'; } catch (e) {}
  helpButton.addEventListener('click', function () {
    var on = !dialog.classList.contains('show-guide');
    showGuide(on);
    if (wide.matches) {
      guideWanted = on;
      try { localStorage.setItem('playerGuide', on ? 'on' : 'off'); } catch (e) {}
    }
    var frame = stage.querySelector('iframe');
    if (frame && wide.matches) frame.focus();
  });

  // Drag the title bar to move the player around the screen.
  var bar = dialog.querySelector('.player-bar');
  var moved = [0, 0], drag = null;
  var mainBox = dialog.querySelector('.player-main');
  function moveTo(x, y) {
    mainBox.style.transform = '';
    var box = mainBox.getBoundingClientRect();
    // keep the title bar reachable
    x = Math.max(60 - box.right, Math.min(window.innerWidth - 60 - box.left, x));
    y = Math.max(-box.top, Math.min(window.innerHeight - 40 - box.top, y));
    moved = [x, y];
    mainBox.style.transform = x || y ? 'translate(' + x + 'px,' + y + 'px)' : '';
  }
  bar.addEventListener('pointerdown', function (event) {
    if (event.button || event.target.closest('button, a, input')) return;
    drag = [event.clientX - moved[0], event.clientY - moved[1]];
    bar.setPointerCapture(event.pointerId);
  });
  bar.addEventListener('pointermove', function (event) {
    if (drag) moveTo(event.clientX - drag[0], event.clientY - drag[1]);
  });
  function drop() {
    if (!drag) return;
    drag = null;
    var frame = stage.querySelector('iframe');
    if (frame) frame.focus();
  }
  bar.addEventListener('pointerup', drop);
  bar.addEventListener('pointercancel', drop);
  bar.addEventListener('dblclick', function (event) {
    if (!event.target.closest('button, a, input')) moveTo(0, 0);      // back to the middle
  });
  window.addEventListener('resize', function () { moveTo(0, 0); });

  // Size buttons. The choice is remembered for next time.
  var guide = document.getElementById('player-guide');
  var controlsList = document.getElementById('player-controls');
  var sizeButtons = dialog.querySelectorAll('[data-scale]');

  function setScale(scale) {
    dialog.style.setProperty('--scale', scale);
    sizeButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', button.dataset.scale === String(scale));
    });
    try { localStorage.setItem('playerScale', scale); } catch (e) {}
  }
  sizeButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      setScale(button.dataset.scale);
      var frame = stage.querySelector('iframe');
      if (frame) frame.focus();          // keep the keyboard on the game
    });
  });
  var saved = null;
  try { saved = localStorage.getItem('playerScale'); } catch (e) {}
  setScale(dialog.querySelector('[data-scale="' + saved + '"]') ? saved : '1');

  // Sound on/off and volume. The games are pages of this same site, so this page can
  // reach into the game's window: every sound the game sends to the speakers
  // is passed through a volume control we own (see hookSound).
  var soundButton = document.getElementById('player-sound');
  var soundNote = document.getElementById('player-sound-note');
  var volumeSlider = document.getElementById('player-volume');
  var soundOn = true;
  var volume = 1;         // 0 to 1
  try {
    soundOn = localStorage.getItem('playerSound') !== 'off';
    var savedVolume = parseFloat(localStorage.getItem('playerVolume'));
    if (savedVolume >= 0 && savedVolume <= 1) volume = savedVolume;
  } catch (e) {}
  volumeSlider.value = Math.round(volume * 100);

  // How loud the game should be right now. A game kept while closed stays silent.
  function level() {
    return soundOn && dialog.open ? volume : 0;
  }
  var hooked = [];        // game windows whose sound we control

  function applySound() {
    soundButton.querySelector('use').setAttribute('href', soundOn ? '#i-sound' : '#i-mute');
    soundButton.setAttribute('aria-label', soundOn ? 'Sound is on. Turn sound off' : 'Sound is off. Turn sound on');
    hooked.forEach(function (win) {
      try {
        win.__gains.forEach(function (gain) { gain.gain.value = level(); });
        win.__media.forEach(win.__applyMedia);
      } catch (e) {}
    });
  }

  function hookSound(win) {
    if (win.__gains) return;
    win.__gains = [];
    win.__media = [];
    hooked.push(win);
    quietLeave(win);
    // Web Audio: anything connected to the speakers goes through our gain instead
    var connect = win.AudioNode && win.AudioNode.prototype.connect;
    if (connect) {
      win.AudioNode.prototype.connect = function (target) {
        var context = this.context;
        if (target === context.destination && this !== context.__master) {
          if (!context.__master) {
            context.__master = context.createGain();
            context.__master.gain.value = level();
            connect.call(context.__master, context.destination);
            win.__gains.push(context.__master);
          }
          arguments[0] = context.__master;
        }
        return connect.apply(this, arguments);
      };
    }
    // <audio> elements: the game sets the volume it wants; the element really
    // gets that multiplied by our level.
    var media = win.HTMLMediaElement && win.HTMLMediaElement.prototype;
    var real = media && Object.getOwnPropertyDescriptor(media, 'volume');
    win.__applyMedia = function (element) {
      if (element.__wanted === undefined) element.__wanted = real.get.call(element);
      real.set.call(element, element.__wanted * level());
    };
    if (real) {
      Object.defineProperty(media, 'volume', {
        configurable: true,
        get: function () { return this.__wanted === undefined ? real.get.call(this) : this.__wanted; },
        set: function (value) { this.__wanted = value; real.set.call(this, value * level()); }
      });
      var play = media.play;
      media.play = function () {
        if (win.__media.indexOf(this) < 0) win.__media.push(this);
        win.__applyMedia(this);
        return play.apply(this, arguments);
      };
    }
  }

  // Some games (the pygame ones) ask "Leave site? Changes may not be saved"
  // when this page is refreshed or closed, and freeze with their music stuck
  // while the question is up. Nothing here needs saving, so stop them asking.
  function quietLeave(win) {
    try {
      win.addEventListener('beforeunload', function (event) {
        event.stopImmediatePropagation();       // we were here first: later askers never run
      }, true);
      var add = win.addEventListener;
      win.addEventListener = function (type) {
        if (type === 'beforeunload') return;
        return add.apply(this, arguments);
      };
      Object.defineProperty(win, 'onbeforeunload', {
        configurable: true,
        get: function () { return null; },
        set: function () {}
      });
    } catch (e) {}
  }

  // The hook has to be in place before the game makes its first sound, so
  // keep checking from the moment the game's page starts to load.
  function watchSound(frame) {
    var timer = setInterval(function () {
      if (!frame.isConnected) { clearInterval(timer); return; }
      try {
        var win = frame.contentWindow;
        if (win && win.location.href !== 'about:blank') hookSound(win);
      } catch (e) {}          // a game on another site can't be reached
    }, 30);
  }

  volumeSlider.addEventListener('input', function () {
    volume = volumeSlider.value / 100;
    if (volume > 0) soundOn = true;       // moving the slider up turns sound back on
    try {
      localStorage.setItem('playerVolume', volume);
      localStorage.setItem('playerSound', soundOn ? 'on' : 'off');
    } catch (e) {}
    applySound();
  });

  soundButton.addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem('playerSound', soundOn ? 'on' : 'off'); } catch (e) {}
    applySound();
    var frame = stage.querySelector('iframe');
    if (frame) frame.focus();
  });
  applySound();

  // New tab: carry the game on in a tab of its own. A running game can't be
  // moved between tabs, so each game keeps its progress in the browser's
  // storage and picks it up again when it finds a fresh "resume" stamp, left
  // here. The copy in this window is then closed so only one is running.
  // Afterwards the game's card says so, and playing it here again picks up
  // from wherever the tab got to, whether or not that tab has been closed.
  var away = null;                       // address of the game sent to a tab
  function askResume(address) {
    try { localStorage.setItem('resume:' + new URL(address).pathname, Date.now()); } catch (e) {}
  }
  openLink.addEventListener('click', function () {
    var frame = stage.querySelector('iframe');
    if (!frame) return;
    askResume(openLink.href);
    setTimeout(function () {             // after the new tab has been opened
      away = frame.dataset.game;
      frame.remove();                    // (the game saves once more as it goes)
      hooked = [];
      markKept(false);
      dialog.close();
    }, 0);
  });

  var fullButton = document.getElementById('player-full');
  if (!stage.requestFullscreen) fullButton.hidden = true;
  fullButton.addEventListener('click', function () {
    stage.requestFullscreen();
    var frame = stage.querySelector('iframe');
    if (frame) frame.focus();
  });

  // The player is opened as an ordinary (not "modal") window so the radio and
  // TV beside it can still be used; the page behind is switched off by hand.
  function behind(off) {
    [].forEach.call(document.querySelectorAll('main, footer'), function (part) { part.inert = off; });
  }
  function openPlayer() {
    if (!dialog.open) dialog.show();
    behind(true);
    document.dispatchEvent(new Event('player-open'));      // the radio and TV step aside
  }
  dialog.addEventListener('close', function () { behind(false); document.dispatchEvent(new Event('player-close')); });
  document.getElementById('player-close').addEventListener('click', function () {
    dialog.close();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && dialog.open && !document.fullscreenElement) dialog.close();
  });

  // Show which game is being kept: its card gets a "Paused" label and its Play
  // button says "Resume"; a short message confirms it when the player closes.
  var toast = document.getElementById('toast');
  var toastTimer;

  function markKept(kept) {
    var frame = stage.querySelector('iframe');
    document.querySelectorAll('a[data-play]').forEach(function (link) {
      var gone = link.href === away;
      var on = gone || (kept && frame && link.href === frame.dataset.game);
      var card = link.closest('.card');
      if (card) card.classList.toggle('kept', !!on);
      var label = link.querySelector('.play-label');
      if (label) label.textContent = on ? 'Resume' : 'Play';
      var tag = link.querySelector('.tag');
      if (tag) {
        if (!tag.dataset.text) tag.dataset.text = tag.textContent;
        tag.textContent = gone ? 'Open in another tab' : on ? 'Paused - game kept' : tag.dataset.text;
      }
    });
  }

  // Each game card gets a small "Discard" button in its top corner, shown only
  // while that game is being kept. It throws the kept game away.
  document.querySelectorAll('a[data-play].btn').forEach(function (link) {
    var card = link.closest('.card');
    if (!card) return;
    var discard = document.createElement('button');
    discard.type = 'button';
    discard.className = 'discard';
    discard.textContent = '\u2715 Discard';
    discard.title = 'Throw away the paused game';
    discard.addEventListener('click', function () {
      var frame = stage.querySelector('iframe');
      if (link.href === away) away = null;
      else if (frame) frame.remove();
      hooked = [];
      markKept(!!stage.querySelector('iframe') && !dialog.open);
      toast.textContent = (link.dataset.title || 'Game') + ' discarded.';
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 3000);
    });
    card.appendChild(discard);
  });

  // Also runs when the dialog is closed with Esc. The game stays loaded, muted.
  dialog.addEventListener('close', function () {
    applySound();
    if (!stage.querySelector('iframe')) return;
    markKept(true);
    toast.textContent = title.textContent + ' kept. Press Resume to carry on.';
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 4000);
  });
})();

// Falling green code in the background. Paused while a game is open or the
// tab is hidden, and not drawn at all for people who ask for reduced motion.
(function () {
  var canvas = document.getElementById('rain');
  if (!canvas || !canvas.getContext) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var ctx = canvas.getContext('2d');
  var chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789';
  var size = 18;        // pixels per character
  var drops = [];       // for each column, the row its falling head is on

  function resize() {
    // Phones fire "resize" when the address bar hides while scrolling;
    // only start again when the window really got wider or taller.
    if (canvas.width === window.innerWidth && canvas.height >= window.innerHeight) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    var columns = Math.ceil(canvas.width / size);
    drops = [];
    for (var i = 0; i < columns; i++) drops.push(Math.random() * -50);
  }

  function draw() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';     // fades older characters
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = size + 'px monospace';
    for (var i = 0; i < drops.length; i++) {
      var y = drops[i] * size;
      ctx.fillStyle = Math.random() < 0.03 ? '#d0ffd8' : '#00ff41';
      ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * size, y);
      drops[i] = (y > canvas.height && Math.random() < 0.03) ? 0 : drops[i] + 1;
    }
  }

  resize();
  window.addEventListener('resize', resize);
  setInterval(function () {
    var player = document.getElementById('player');
    if (document.hidden || (player && player.open)) return;
    draw();
  }, 60);
})();

// Tabs: Games and Tools, one shown at a time. Which one is a class on
// <html> (tab-tools), set before the page shows by the little script in
// index.html, from the address (#tools) or the one last looked at; here
// the tabs switch it, keep the address and the memory in step, and can be
// worked with the arrow keys as well as clicked.
(function () {
  var tabs = [].slice.call(document.querySelectorAll('.tabs [role="tab"]'));
  if (!tabs.length) return;
  var root = document.documentElement;
  function current() { return root.classList.contains('tab-tools') ? 'tools' : 'games'; }
  var shown = current(), want = shown;     // (the one on the screen; the one picked)
  function mark() {
    var on = want;
    tabs.forEach(function (tab) {
      var mine = tab.getAttribute('aria-controls') === on;
      tab.setAttribute('aria-selected', mine);
      tab.tabIndex = mine ? 0 : -1;
    });
  }
  // (switched while scrolled down: back up to the start of the other section)
  function toTop() {
    var main = document.querySelector('main');
    if (main && window.scrollY > main.offsetTop) window.scrollTo(0, 0);
  }
  // ---- Switching: the cards on show break up into their letters, which
  // scatter, scrambling, and fly over into the other section's cards as
  // they form; there the words recombine out of them. Quick, so it never
  // holds anyone up; none of it with less motion asked for. (The page is in
  // one fixed-width font, so a scrambled word takes just the room of the
  // real one and nothing shifts.)
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=<>?/';
  function glyph() { return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]; }
  // the words in a card (not its pictures or icons), and what they really say
  var words = new Map();
  function textsOf(card) {
    var list = [], walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return /\S/.test(n.nodeValue) && !n.parentNode.closest('svg, template, .menu, .sr-only') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    while (walk.nextNode()) { if (!words.has(walk.currentNode)) words.set(walk.currentNode, walk.currentNode.nodeValue); list.push(walk.currentNode); }
    return list;
  }
  // the first `keep` letters as they are, the rest scrambled (or blank)
  function mix(text, keep, blank) {
    var out = '';
    for (var i = 0; i < text.length; i++) out += i < keep || /\s/.test(text[i]) ? text[i] : blank ? '\u00a0' : glyph();
    return out;
  }
  function restore() { words.forEach(function (text, node) { node.nodeValue = text; }); words.clear(); }
  function cardsOf(name) { var box = document.getElementById(name); return box ? [].slice.call(box.querySelectorAll('.card')) : []; }
  function inView(r) { return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight; }
  // spots among a card's words, for letters to leave from or land on
  function spotsIn(cards, most) {
    var spots = [];
    cards.forEach(function (card, c) {
      card.querySelectorAll('h3, .body p, .chips li, .buttons .btn, .tag').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (!inView(r)) return;
        var size = parseFloat(getComputedStyle(el).fontSize) || 14;
        var n = Math.max(1, Math.min(14, Math.round(el.textContent.trim().length / 6)));
        for (var i = 0; i < n; i++) spots.push({ x: r.left + Math.random() * Math.max(1, r.width - size * 0.6), y: r.top + Math.random() * Math.max(1, r.height - size), size: size, card: c });
      });
    });
    for (var j = spots.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), t = spots[j]; spots[j] = spots[k]; spots[k] = t; }
    return spots.slice(0, most);
  }
  var run = null;                       // the switch under way: { timers, layer, flicker }
  function finish() {                   // (straight to the end: another switch, say)
    if (!run) return;
    run.timers.forEach(clearTimeout);
    clearInterval(run.flicker);
    if (run.layer) run.layer.remove();
    [].forEach.call(document.querySelectorAll('.card.breaking, .card.forming'), function (c) { c.classList.remove('breaking', 'forming'); });
    restore();
    run = null;
  }
  function swap() {
    finish();
    if (want === shown) return;
    var old = cardsOf(shown).filter(function (c) { return c.offsetParent !== null; });
    if (still || !old.length || !document.body.animate) { show(); return; }
    // where the letters leave from, and (looked at for a moment, unseen) where they land
    var from = spotsIn(old, 150);
    root.classList.toggle('tab-tools', want === 'tools');
    var fresh = cardsOf(want);
    var to = spotsIn(fresh, 150);
    root.classList.toggle('tab-tools', shown === 'tools');
    if (!from.length || !to.length) { show(); return; }
    var r = run = { timers: [], layer: document.createElement('div') };
    r.layer.className = 'letters';
    r.layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(r.layer);
    // break up: the old cards scramble and fade as their letters come away
    var oldTexts = [];
    old.forEach(function (card) { oldTexts = oldTexts.concat(textsOf(card)); card.classList.add('breaking'); });
    var spans = from.map(function (f, i) {
      var span = document.createElement('span');
      span.textContent = glyph();
      span.style.fontSize = f.size + 'px';
      r.layer.appendChild(span);
      var t = to[i % to.length];
      var driftX = (Math.random() - 0.5) * 60, driftY = -10 - Math.random() * 40;
      var at = 'translate(' + f.x.toFixed(1) + 'px, ' + f.y.toFixed(1) + 'px)';
      var off = 'translate(' + (f.x + driftX).toFixed(1) + 'px, ' + (f.y + driftY).toFixed(1) + 'px) rotate(' + ((Math.random() - 0.5) * 90).toFixed(0) + 'deg)';
      var land = 'translate(' + t.x.toFixed(1) + 'px, ' + t.y.toFixed(1) + 'px)';
      var wait = Math.random() * 90;
      span.animate([
        { transform: at, opacity: 0, fontSize: f.size + 'px' },
        { transform: at, opacity: 1, offset: 0.08 },
        { transform: off, opacity: 1, offset: 0.32 },
        { transform: land, opacity: 1, fontSize: t.size + 'px', offset: 0.9 },
        { transform: land, opacity: 0, fontSize: t.size + 'px' }
      ], { duration: 820, delay: wait, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'both' });
      return span;
    });
    r.flicker = setInterval(function () {
      spans.forEach(function (span) { if (Math.random() < 0.5) span.textContent = glyph(); });
      oldTexts.forEach(function (node) { node.nodeValue = mix(words.get(node), 0); });
    }, 60);
    // the swap: the new cards form, their words blank till the letters land
    r.timers.push(setTimeout(function () {
      old.forEach(function (card) { card.classList.remove('breaking'); });
      oldTexts.forEach(function (node) { node.nodeValue = words.get(node); });
      oldTexts = [];
      show(true);
      var head = document.querySelector('#' + shown + ' h2');
      if (head) { var htext = head.getAttribute('data-text') || head.textContent, hn = 0; head.setAttribute('data-text', htext);
        var ht = setInterval(function () { hn++; head.textContent = hn >= 10 ? htext : mix(htext, Math.round(htext.length * hn / 10)); if (hn >= 10) clearInterval(ht); }, 50); }
      var texts = [];
      fresh.forEach(function (card, i) {
        card.style.setProperty('--i', i);
        card.classList.add('forming');
        textsOf(card).forEach(function (node) { texts.push(node); node.nodeValue = mix(words.get(node), 0, true); });
      });
      // as the letters arrive: scrambled first, then the real words, left to right
      var step = 0, steps = 10;
      r.timers.push(setTimeout(function () {
        clearInterval(r.flicker);
        r.flicker = setInterval(function () {
          spans.forEach(function (span) { if (Math.random() < 0.5) span.textContent = glyph(); });
          step++;
          texts.forEach(function (node) { var text = words.get(node); node.nodeValue = mix(text, Math.round(text.length * step / steps)); });
          if (step >= steps) finish();
        }, 40);
      }, 380));
    }, 300));
    r.timers.push(setTimeout(finish, 1600));      // (whatever happens, all is put right)
  }
  function show(quietly) {              // the picked section on the screen, at once
    shown = want;
    root.classList.toggle('tab-tools', shown === 'tools');
    if (quietly || still) return;
    var head = document.querySelector('#' + shown + ' h2');
    if (head) {
      var text = head.getAttribute('data-text') || head.textContent, n = 0;
      head.setAttribute('data-text', text);
      var t = setInterval(function () { n++; head.textContent = n >= 8 ? text : mix(text, Math.round(text.length * n / 8)); if (n >= 8) clearInterval(t); }, 40);
    }
  }
  function choose(name, focus) {
    want = name;
    swap();
    mark();
    try { localStorage.setItem('siteTab', name); } catch (e) {}
    if (history.replaceState) history.replaceState(null, '', name === 'tools' ? '#tools' : location.pathname + location.search);
    if (focus) document.getElementById('tab-' + name).focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function (event) {
      event.preventDefault();          // (no jump down to the section)
      toTop();
      choose(tab.getAttribute('aria-controls'));
    });
    tab.addEventListener('keydown', function (event) {
      if (event.key === ' ' || event.key === 'Spacebar') {       // Space picks the tab, as Enter does
        event.preventDefault();
        toTop();
        choose(tab.getAttribute('aria-controls'), true);
        return;
      }
      var to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      choose(tabs[(to + tabs.length) % tabs.length].getAttribute('aria-controls'), true);
    });
  });
  // the address changed by hand, or Back
  window.addEventListener('hashchange', function () {
    var h = location.hash;     // (no hash is Games: that is how choose() writes it)
    if (h === '' || h === '#tools' || h === '#games') { choose(h === '#tools' ? 'tools' : 'games'); window.scrollTo(0, 0); setTimeout(function () { window.scrollTo(0, 0); }, 0); }
  });
  // (opened at #tools: stay at the top, with the tabs, rather than jumping to the section)
  if (location.hash === '#tools' || location.hash === '#games') {
    var top = function () { window.scrollTo(0, 0); };
    top();
    requestAnimationFrame(top);
    window.addEventListener('load', function () { setTimeout(top, 0); });
  }
  mark();
})();

// Visitor counter in the footer, kept by the site's own Worker (worker.js,
// /api/visits). Each browser is counted once a day; other visits just read
// the number.
(function () {
  var box = document.getElementById('visitors');
  var out = document.getElementById('visitor-count');
  if (!box || !window.fetch) return;
  var today = new Date().toISOString().slice(0, 10);
  var counted = false;
  try { counted = localStorage.getItem('visitCounted') === today; } catch (e) {}

  fetch('/api/visits', { method: counted ? 'GET' : 'POST', cache: 'no-store' })
    .then(function (response) { return response.ok ? response.json() : null; })
    .then(function (data) {
      if (!data || typeof data.value !== 'number') return;
      try { localStorage.setItem('visitCounted', today); } catch (e) {}
      out.textContent = String(data.value).padStart(6, '0');
      box.hidden = false;
    })
    .catch(function () {});     // count unreachable: no counter shown
})();

// Download menus: one button for the visitor's own system where it is known;
// otherwise a menu that closes after a choice, a click elsewhere or Esc.
(function () {
  var agent = navigator.userAgent;
  var os = /Windows/.test(agent) ? 'win' : /Macintosh|Mac OS X/.test(agent) && !/iPhone|iPad/.test(agent) && !(navigator.maxTouchPoints > 1) ? 'mac' :   // an iPad calls itself a Mac but has a touch screen
          
           /Linux/.test(agent) && !/Android/.test(agent) ? 'linux' : '';
  // A visitor on Windows, Mac or Linux gets one Download button for their own
  // system in place of the menu. Anyone else (a phone, say) keeps the menu.
  document.querySelectorAll('.download').forEach(function (menu) {
    var link = os && menu.querySelector('a[data-os="' + os + '"]');
    if (!link) return;
    var button = document.createElement('a');
    button.className = menu.querySelector('summary').className;      // looks like the menu's own button
    button.classList.add('download-one');
    button.href = link.href;
    button.appendChild(link.querySelector('.ico').cloneNode(true));
    button.appendChild(document.createTextNode('Download'));
    // Which system and how big: a small tag that shows under the button on hover.
    button.dataset.note = link.textContent.trim() + (link.dataset.size ? ' \u00b7 ' + link.dataset.size : '');
    menu.replaceWith(button);
  });
  // Where the menu stays, each choice shows its size at the right.
  document.querySelectorAll('.download .menu a[data-size]').forEach(function (link) {
    var size = document.createElement('small');
    size.textContent = link.dataset.size;
    link.appendChild(size);
  });
  document.addEventListener('click', function (event) {
    document.querySelectorAll('.download[open]').forEach(function (menu) {
      if (!menu.contains(event.target) || event.target.closest('.menu a')) menu.open = false;
    });
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.download[open]').forEach(function (menu) { menu.open = false; });
  });
})();

// Screenshot slideshow: a card whose picture area holds several screenshots
// fades from one to the next while the mouse is on it (or it is tapped), and
// goes back to the first when the mouse leaves.
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.card').forEach(function (card) {
    var shot = card.querySelector('.shot');
    var slides = shot ? shot.querySelectorAll('img') : [];
    if (slides.length < 2) return;

    var dots = document.createElement('span');
    dots.className = 'dots';
    dots.setAttribute('aria-hidden', 'true');
    slides.forEach(function () { dots.appendChild(document.createElement('i')); });
    shot.appendChild(dots);

    var current = 0, timer = null;
    function show(index) {
      current = index;
      slides.forEach(function (slide, i) {
        if (i) slide.classList.toggle('on', i === index);   // the first one stays underneath
      });
      Array.prototype.forEach.call(dots.children, function (dot, i) { dot.classList.toggle('on', i === index); });
    }
    function start() {
      if (timer) return;
      timer = setInterval(function () { show((current + 1) % slides.length); }, reduce ? 3000 : 1500);
    }
    function stop() {
      clearInterval(timer);
      timer = null;
      show(0);
    }
    show(0);
    card.addEventListener('mouseenter', start);
    card.addEventListener('mouseleave', stop);
    card.addEventListener('focusin', start);
    card.addEventListener('focusout', stop);
  });
})();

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
      slider = setInterval(function () { slide++; draw(); }, 60);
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
    if (yes && !still) eqTimer = setInterval(function () { if (!document.hidden) dance(); }, 80);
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

// Prompt: the title line at the top types a few lines, like the green text at
// the start of The Matrix, then settles on the last one. It plays every time
// the page loads; clicking it skips to the end. Edit the wording here.
(function () {
  var LINES = [
    'wake up, player...',
    'the arcade has you...',
    'follow the white rabbit.',
    "jk. it's just some games."      // the one that stays
  ];
  var text = document.getElementById('prompt-text');
  if (!text) return;
  var last = LINES[LINES.length - 1];
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { text.textContent = last; return; }

  var line = 0, shown = 0, timer = null;
  function finish() { clearTimeout(timer); timer = null; text.textContent = last; }
  function type() {
    text.textContent = LINES[line].slice(0, ++shown);
    if (shown < LINES[line].length) { timer = setTimeout(type, 45 + Math.random() * 60); return; }
    if (line === LINES.length - 1) { timer = null; return; }
    timer = setTimeout(wipe, 1300);
  }
  function wipe() {
    text.textContent = LINES[line].slice(0, --shown);
    if (shown > 0) { timer = setTimeout(wipe, 18); return; }
    line++;
    timer = setTimeout(type, 350);
  }
  text.textContent = '';
  // start typing once the visitor is past the enter screen
  if (document.documentElement.classList.contains('gated')) {
    document.addEventListener('entered', function () { timer = setTimeout(type, 500); }, { once: true });
  } else timer = setTimeout(type, 600);
  document.getElementById('prompt').addEventListener('click', function () { if (timer) finish(); });
})();

// TV: a 90s television on the left edge that plays YouTube videos.
// Each channel is [name, YouTube link]. The link can be a video, a playlist
// or a live stream: paste it exactly as copied from the browser. A video
// also needs its length listed in LENGTHS, below.
// The channels start playing (silent, out of sight) as soon as the page has
// loaded, so the set comes on at once: see "Getting ready" below.
(function () {
  // Like real 90s TV, the adverts come in breaks between the programmes, and
  // each channel has its own: toys, cereal and snacks between the cartoons;
  // soda, sneakers, video games and films between the music videos. A BREAK
  // in a list below plays the next few of the channel's adverts, in turn, so
  // one break differs from the next and the adverts come round again, the
  // way they did.
  var BREAK = 'BREAK';
  function withBreaks(adverts, size, list) {
    var out = [], next = 0;
    list.forEach(function (link) {
      if (link !== BREAK) { out.push(link); return; }
      for (var k = 0; k < size; k++) out.push(adverts[next++ % adverts.length]);
    });
    return out;
  }
  var KIDS_ADS = [
    'https://www.youtube.com/watch?v=G0LWsL9UfAw',
    'https://www.youtube.com/watch?v=KogaICRbn7c',
    'https://www.youtube.com/watch?v=CYFma2IDwak',
    'https://www.youtube.com/watch?v=H7KNcfrhyzw',
    'https://www.youtube.com/watch?v=8EI02Ijlcww',
    'https://www.youtube.com/watch?v=xQip9oKTRik',
    'https://www.youtube.com/watch?v=qHxPjNgleCA',
    'https://www.youtube.com/watch?v=G5maAwDkf9E',
    'https://www.youtube.com/watch?v=5myZofX55q8',
    'https://www.youtube.com/watch?v=O-5NIviSXV4',
    'https://www.youtube.com/watch?v=bzBhXz1bosk',
    'https://www.youtube.com/watch?v=sdMA9WLFm0I',
    'https://www.youtube.com/watch?v=OCy3hHCGpjA',
    'https://www.youtube.com/watch?v=t7LLUvUZCOU',
    'https://www.youtube.com/watch?v=ztPWE4EKvb8',
    'https://www.youtube.com/watch?v=q1eJ-I2CwHE',
    'https://www.youtube.com/watch?v=vwbc575sjoU',
    'https://www.youtube.com/watch?v=QtyjA_ko_YM',
    'https://www.youtube.com/watch?v=3Ga0aTzC8bo',
    'https://www.youtube.com/watch?v=7gnhlfNYs-I',
    'https://www.youtube.com/watch?v=y4DR1dOZXTU',
    'https://www.youtube.com/watch?v=yZmqQhP3U5A'
  ];
  var TEEN_ADS = [
    'https://www.youtube.com/watch?v=64t5qYItAIY',
    'https://www.youtube.com/watch?v=hObxaCAsQ7M',
    'https://www.youtube.com/watch?v=8mxM0nZwf2A',
    'https://www.youtube.com/watch?v=pebtf4q96cE',
    'https://www.youtube.com/watch?v=YLGw8C1vO90',
    'https://www.youtube.com/watch?v=J1c_3zBYkI4',
    'https://www.youtube.com/watch?v=VDwFD9tH93I',
    'https://www.youtube.com/watch?v=chdH1Lr8v-c',
    'https://www.youtube.com/watch?v=fdoVjrhJn8Y',
    'https://www.youtube.com/watch?v=R217aY_WfCQ',
    'https://www.youtube.com/watch?v=LiAxyinK8Hs',
    'https://www.youtube.com/watch?v=jPoM2o9kIBM',
    'https://www.youtube.com/watch?v=_H4WKpfyipY',
    'https://www.youtube.com/watch?v=H__444KDiiA',
    'https://www.youtube.com/watch?v=5irYDUHDI3c',
    'https://www.youtube.com/watch?v=QxafIhYFOr0',
    'https://www.youtube.com/watch?v=2JblWVGqvTY',
    'https://www.youtube.com/watch?v=nxuna944dls',
    'https://www.youtube.com/watch?v=Oq5N8mP7y3Y'
  ];
  // Each channel is a name and one YouTube link, or a list of links that play
  // one after another and go round again.
  var CHANNELS = [
    // ['Channel name', ['https://www.youtube.com/watch?v=...', 'https://...']],
    ['Liminal', [
      'https://www.youtube.com/watch?v=k1j2ouzXTUE',
      'https://www.youtube.com/watch?v=iSIP65HQ-iA',
      'https://www.youtube.com/watch?v=VLgu7kvmH3A',
      'https://www.youtube.com/watch?v=E_sadQXCuf0',
      'https://www.youtube.com/watch?v=DqjWFZN82_A',
      'https://www.youtube.com/watch?v=2NI9_0I3f-I',
      'https://www.youtube.com/watch?v=vPAsZe_T4Lo',
      'https://www.youtube.com/watch?v=isDAjb45xhw',
      'https://www.youtube.com/watch?v=Jli-cviuC2c',
      'https://www.youtube.com/watch?v=4V7Mt_TcFjM',
      'https://www.youtube.com/watch?v=WjkUiCYd-bM',
      'https://www.youtube.com/watch?v=w0PkUdrSUTI',
      'https://www.youtube.com/watch?v=3kUFNhXF9SU',
      'https://www.youtube.com/watch?v=Nlri-N9bt00',
      'https://www.youtube.com/watch?v=UeOEug19cXk',
      'https://www.youtube.com/watch?v=H4dGpz6cnHo',
      'https://www.youtube.com/watch?v=ErfNP8JylaY',
      'https://www.youtube.com/watch?v=rEzF0zLKI-Y',
      'https://www.youtube.com/watch?v=xconDALayoU',
      'https://www.youtube.com/watch?v=sA5PxGHqpTo',
      'https://www.youtube.com/watch?v=61UUM_8b1ms',
      'https://www.youtube.com/watch?v=ewZx0bnBb30',
      'https://www.youtube.com/watch?v=OpUF8-daa2Q',
      'https://www.youtube.com/watch?v=MB8_VWhxj8A',
      'https://www.youtube.com/watch?v=5Ey23IouApM',
      'https://www.youtube.com/watch?v=2P8IQdg07zM',
      'https://www.youtube.com/watch?v=9DYOG1RuJ4w',
      'https://www.youtube.com/watch?v=umG7wvl0jnY',
      'https://www.youtube.com/watch?v=oVyE4vt9OQ0',
      'https://www.youtube.com/watch?v=dJ7bfw2vR1Q',
      'https://www.youtube.com/watch?v=mt0FfwXzFhQ',
      'https://www.youtube.com/watch?v=EjY897CCu4g',
      'https://www.youtube.com/watch?v=Dy5tO4ldduI',
      'https://www.youtube.com/watch?v=xKTD_-Rsg-8',
      'https://www.youtube.com/watch?v=rOpMFe0uYEY',
      'https://www.youtube.com/watch?v=ATjwFQntE_Q',
      'https://www.youtube.com/watch?v=8qQGTAwLhbY',
      'https://www.youtube.com/watch?v=wWNMsZ44ooc',
      'https://www.youtube.com/watch?v=FvqK8yhTXVg'
    ]],
    // Music videos of the early 90s, each the video itself or the band on
    // TV at the time (never just the song over a still picture), and the
    // bubblegum pop of the late 90s: Toy-Box, Aqua, JamPack, Hit'n'Hide,
    // Smile, Cartoons and the Vengaboys
    ['Music', withBreaks(TEEN_ADS, 2, [
      'https://www.youtube.com/watch?v=vy2h_XDyNw0',
      'https://www.youtube.com/watch?v=6ePxSTSSg28',
      BREAK,
      'https://www.youtube.com/watch?v=E4TOXvLYc2w',
      'https://www.youtube.com/watch?v=XhzpxjuwZy0',
      BREAK,
      'https://www.youtube.com/watch?v=MhUUTvgjUFQ',
      'https://www.youtube.com/watch?v=BddgVkX_e70',
      BREAK,
      'https://www.youtube.com/watch?v=2IzV6tXK9Cw',
      'https://www.youtube.com/watch?v=i7iQbBbMAFE',
      BREAK,
      'https://www.youtube.com/watch?v=Bb-vkT6sXQQ',
      'https://www.youtube.com/watch?v=GLvohMXgcBo',
      BREAK,
      'https://www.youtube.com/watch?v=uAT3DcCjN3Y',
      'https://www.youtube.com/watch?v=-UE7tXDKIus',
      BREAK,
      'https://www.youtube.com/watch?v=JYIaWeVL1JM',
      'https://www.youtube.com/watch?v=fe2G4h13wiE',
      BREAK,
      'https://www.youtube.com/watch?v=bRMjNtYpNUo',
      'https://www.youtube.com/watch?v=aLodKOB00AU',
      BREAK,
      'https://www.youtube.com/watch?v=TI9R1fielLA',
      'https://www.youtube.com/watch?v=2C0sANgB9Qk',
      BREAK,
      'https://www.youtube.com/watch?v=8GliyDgAGQI',
      'https://www.youtube.com/watch?v=GZaNqLYSgOU',
      BREAK,
      'https://www.youtube.com/watch?v=CFTQD-NBBXw',
      'https://www.youtube.com/watch?v=GXCh9OhDiCI',
      BREAK,
      'https://www.youtube.com/watch?v=87mQ3ooKlJ4',
      'https://www.youtube.com/watch?v=3g1Tu2Ulrk0',
      BREAK,
      'https://www.youtube.com/watch?v=hgdw3BsUfFE',
      'https://www.youtube.com/watch?v=C0CJdqkd03E',
      BREAK,
      'https://www.youtube.com/watch?v=CD-E-LDc384',
      'https://www.youtube.com/watch?v=U8b88US-6ts',
      BREAK,
      'https://www.youtube.com/watch?v=V5UOC0C0x8Q',
      'https://www.youtube.com/watch?v=xgcwF86_HY4',
      BREAK,
      'https://www.youtube.com/watch?v=miuNXfJb8XE',
      'https://www.youtube.com/watch?v=1ut9spXrkDw',
      BREAK,
      'https://www.youtube.com/watch?v=XFkzRNyygfk',
      'https://www.youtube.com/watch?v=HDsCeC6f0zc',
      BREAK,
      'https://www.youtube.com/watch?v=AkFqg5wAuFk',
      'https://www.youtube.com/watch?v=QzcvRDWgRIE',
      BREAK,
      'https://www.youtube.com/watch?v=fxvkI9MTQw4',
      'https://www.youtube.com/watch?v=LTtdtURXKqc',
      BREAK,
      'https://www.youtube.com/watch?v=kkp885P2j_Q',
      'https://www.youtube.com/watch?v=HEXWRTEbj1I',
      BREAK,
      'https://www.youtube.com/watch?v=PKLETNBTGx8',
      'https://www.youtube.com/watch?v=ZmgNZHCoPWI',
      BREAK,
      'https://www.youtube.com/watch?v=Z_-JapMQUPQ',
      'https://www.youtube.com/watch?v=iPOmFUid3vA',
      BREAK,
      'https://www.youtube.com/watch?v=JcF7W5eloYM',
      'https://www.youtube.com/watch?v=IlDjEd8gAkI',
      BREAK,
      'https://www.youtube.com/watch?v=eHR8hEIiSN4',
      'https://www.youtube.com/watch?v=nwfCoKNI5hs',
      BREAK,
      'https://www.youtube.com/watch?v=sfCLt0kTd5E',
      'https://www.youtube.com/watch?v=oW0VovnyjPY',
      BREAK,
      'https://www.youtube.com/watch?v=2I15Z7WC1ec',
      'https://www.youtube.com/watch?v=MznHdJReoeo',
      BREAK,
      'https://www.youtube.com/watch?v=7WicSW6dr9E',
      'https://www.youtube.com/watch?v=1AJhgNDCz_A',
      BREAK,
      'https://www.youtube.com/watch?v=pkZbvV5Nzw0',
      'https://www.youtube.com/watch?v=6Zbi0XmGtMw',
      BREAK,
      'https://www.youtube.com/watch?v=d73tiBBzvFM',
      'https://www.youtube.com/watch?v=s-4xQjWXqLI',
      BREAK,
      'https://www.youtube.com/watch?v=Z_-trti0GfM',
      'https://www.youtube.com/watch?v=yOgpvwmgngk',
      BREAK,
      'https://www.youtube.com/watch?v=PAYM094qFco',
      'https://www.youtube.com/watch?v=G9pdTZL8Qjo',
      BREAK,
      'https://www.youtube.com/watch?v=-7Ya_PNW56Q',
      'https://www.youtube.com/watch?v=Yrch66gdjjk',
      BREAK,
      'https://www.youtube.com/watch?v=mI3D8WFYTjw',
      'https://www.youtube.com/watch?v=qDj27FAdr3w',
      BREAK,
      'https://www.youtube.com/watch?v=s8fb059JikE',
      'https://www.youtube.com/watch?v=XKvHgPHLlv4',
      BREAK,
      'https://www.youtube.com/watch?v=UbW01flj2-I',
      'https://www.youtube.com/watch?v=YpkJ6WBOA5M',
      BREAK,
      'https://www.youtube.com/watch?v=mK4hweZRU0k',
      'https://www.youtube.com/watch?v=LiDpMfEeo3Q',
      BREAK,
      'https://www.youtube.com/watch?v=rSv1AaktoJM',
      'https://www.youtube.com/watch?v=9RZ3I15K5vI',
      BREAK,
      'https://www.youtube.com/watch?v=LpZI8nR0HQc',
      'https://www.youtube.com/watch?v=QZNYyrbACLs',
      BREAK,
      'https://www.youtube.com/watch?v=DF1YKXqfURU',
      'https://www.youtube.com/watch?v=PtLylTF7yAE',
      BREAK,
      'https://www.youtube.com/watch?v=uuccepPeIXk',
      'https://www.youtube.com/watch?v=TTj5gZ3esso',
      BREAK,
      'https://www.youtube.com/watch?v=nOHeAOYj860',
      'https://www.youtube.com/watch?v=YxRGxnbY99w',
      BREAK,
      'https://www.youtube.com/watch?v=4rnafi2k1bg',
      'https://www.youtube.com/watch?v=-yNMiIpxKHI',
      BREAK,
      'https://www.youtube.com/watch?v=59n5dtj4YyU',
      'https://www.youtube.com/watch?v=qlti8Q-gU-Q',
      BREAK,
      'https://www.youtube.com/watch?v=Rzl3AB5tw-w',
      'https://www.youtube.com/watch?v=vfWRijbVO_k',
      BREAK,
      'https://www.youtube.com/watch?v=ucX9hVCQT_U',
      'https://www.youtube.com/watch?v=co97tb73H5k',
      BREAK,
      'https://www.youtube.com/watch?v=6s4KXiXVFAI',
      'https://www.youtube.com/watch?v=0csYYDUVnR8',
      BREAK,
      'https://www.youtube.com/watch?v=qy7LP5j-13E',
      'https://www.youtube.com/watch?v=vtTlr_AdGd0',
      BREAK,
      'https://www.youtube.com/watch?v=XTvwytroFRg',
      'https://www.youtube.com/watch?v=jc7r_B0ZWDY',
      BREAK,
      'https://www.youtube.com/watch?v=KATOWFFcFTU',
      'https://www.youtube.com/watch?v=i5PZQMwL7iE',
      BREAK,
      'https://www.youtube.com/watch?v=0QXsxsAoers',
      'https://www.youtube.com/watch?v=9e9NYiWGgao',
      'https://www.youtube.com/watch?v=Wuwfe3DRJzE',
      BREAK
    ])],
    ['Cartoons', withBreaks(KIDS_ADS, 3, [
      'https://www.youtube.com/watch?v=OSBtm2xN6Us',
      BREAK,
      'https://www.youtube.com/watch?v=8uOIu3_LSZ4',
      BREAK,
      'https://www.youtube.com/watch?v=UwiOP9wsA-U',
      'https://www.youtube.com/watch?v=8wWBbLzqkkw',
      'https://www.youtube.com/watch?v=1O48_Q7F3D4',
      BREAK,
      'https://www.youtube.com/watch?v=mpPqW9_9Qrs',
      BREAK,
      'https://www.youtube.com/watch?v=mkLOFaFkm6U',
      BREAK,
      'https://www.youtube.com/watch?v=_0WF9Ovpw-4',
      BREAK,
      'https://www.youtube.com/watch?v=zV7s4Dzq8wE',
      'https://www.youtube.com/watch?v=sYpobDoGYho',
      'https://www.youtube.com/watch?v=QwotU7qloiw',
      'https://www.youtube.com/watch?v=NotJABJld0M',
      BREAK,
      'https://www.youtube.com/watch?v=bkqVyfV9CHY',
      BREAK,
      'https://www.youtube.com/watch?v=KINV-aDKXck',
      BREAK,
      'https://www.youtube.com/watch?v=W7eJGV8QWps',
      BREAK,
      'https://www.youtube.com/watch?v=ejp4svchonk',
      'https://www.youtube.com/watch?v=81b7awOfDes',
      BREAK,
      'https://www.youtube.com/watch?v=5fIHsLYzR7w',
      BREAK,
      'https://www.youtube.com/watch?v=MUxzf7qw1J0',
      BREAK,
      'https://www.youtube.com/watch?v=Axn4mZhH2oQ',
      BREAK,
      'https://www.youtube.com/watch?v=40x3x1B7O_o',
      'https://www.youtube.com/watch?v=SEnrzuRlOcY',
      'https://www.youtube.com/watch?v=rHWHMlKZv3g',
      BREAK,
      'https://www.youtube.com/watch?v=giox38cLTvA',
      BREAK,
      'https://www.youtube.com/watch?v=X3eyk2VcB3o',
      BREAK,
      'https://www.youtube.com/watch?v=ZSMfferQSFE',
      BREAK,
      'https://www.youtube.com/watch?v=mDCirt_bo0g',
      BREAK,
      'https://www.youtube.com/watch?v=VJgNn_ZtwWo',
      BREAK,
      'https://www.youtube.com/watch?v=tHJUNueFjr8',
      BREAK,
      'https://www.youtube.com/watch?v=BJs2auMVm50',
      BREAK,
      'https://www.youtube.com/watch?v=BlbQnesGGFQ',
      BREAK,
      'https://www.youtube.com/watch?v=Nl1J7V-Jjhk',
      BREAK,
      'https://www.youtube.com/watch?v=80watsoeojI',
      BREAK
    ])],
    ['Trailers', [
      'https://www.youtube.com/watch?v=2ilzidi_J8Q',
      'https://www.youtube.com/watch?v=XcNQbkMQO68',
      'https://www.youtube.com/watch?v=rYqD1kvunVs',
      'https://www.youtube.com/watch?v=OXUzZg4jerc',
      'https://www.youtube.com/watch?v=XHQ9CPRfDsw',
      'https://www.youtube.com/watch?v=HNcy89RqF5Q',
      'https://www.youtube.com/watch?v=vEADPy6DYO0',
      'https://www.youtube.com/watch?v=pLe_1SheJms',
      'https://www.youtube.com/watch?v=m2cIQAAtFsk',
      'https://www.youtube.com/watch?v=FgBwAEROVSw',
      'https://www.youtube.com/watch?v=rJztRnDxdM8',
      'https://www.youtube.com/watch?v=BCBnw9j7qMk',
      'https://www.youtube.com/watch?v=7FlbnHrrLd8',
      'https://www.youtube.com/watch?v=1Iw7uDickx4',
      'https://www.youtube.com/watch?v=cmQDIne3CLo',
      'https://www.youtube.com/watch?v=cxFT8zYZ3dU',
      'https://www.youtube.com/watch?v=mPBBFRRvdVE',
      'https://www.youtube.com/watch?v=QQ578YDz-sQ',
      'https://www.youtube.com/watch?v=j8q2CH--O5w',
      'https://www.youtube.com/watch?v=q6jBTxE4GsM',
      'https://www.youtube.com/watch?v=C2_k8p3RQx4',
      'https://www.youtube.com/watch?v=VVoGFfW_lWI',
      'https://www.youtube.com/watch?v=J8Ygd0lpqVg',
      'https://www.youtube.com/watch?v=bAlHIbPvtcw',
      'https://www.youtube.com/watch?v=iKMpn9mTV_w',
      'https://www.youtube.com/watch?v=MhaVziFh1ws',
      'https://www.youtube.com/watch?v=FMJPwRWaZBI',
      'https://www.youtube.com/watch?v=lppU9HM2USI',
      'https://www.youtube.com/watch?v=5sa4RCIOf_o',
      'https://www.youtube.com/watch?v=wMFEWf28yEM',
      'https://www.youtube.com/watch?v=BXsj26KH4jk',
      'https://www.youtube.com/watch?v=-4rzqSsqaqA',
      'https://www.youtube.com/watch?v=Efm4as5zedI',
      'https://www.youtube.com/watch?v=tlrCeN81RK0',
      'https://www.youtube.com/watch?v=nqUVDojtiG4',
      'https://www.youtube.com/watch?v=yB1bLlguZVY',
      'https://www.youtube.com/watch?v=TBHIO60whNw',
      'https://www.youtube.com/watch?v=dQIdBfrF0Ik',
      'https://www.youtube.com/watch?v=oNh19R2-iTs',
      'https://www.youtube.com/watch?v=Tlzvh0cR9q4',
      'https://www.youtube.com/watch?v=7tZRqgSc7TQ',
      'https://www.youtube.com/watch?v=AdCp0qLqnCY',
      'https://www.youtube.com/watch?v=-nuo5QfemCE',
      'https://www.youtube.com/watch?v=ePH5cEL98d8',
      'https://www.youtube.com/watch?v=lcpCapjKT9I',
      'https://www.youtube.com/watch?v=kn8omp12ns8',
      'https://www.youtube.com/watch?v=oPXL4_eZ4-M',
      'https://www.youtube.com/watch?v=eb2-ojUuEQ8',
      'https://www.youtube.com/watch?v=BNyo-VEe-Kc',
      'https://www.youtube.com/watch?v=p2EZkRcw3LA',
      'https://www.youtube.com/watch?v=hj0FylH09zc',
      'https://www.youtube.com/watch?v=8uubih798tg',
      'https://www.youtube.com/watch?v=4nRkAUAXT_A',
      'https://www.youtube.com/watch?v=B5gVrNXyfB0',
      'https://www.youtube.com/watch?v=PeH_fzD5W8w',
      'https://www.youtube.com/watch?v=pFNl7YEAof0',
      'https://www.youtube.com/watch?v=CvHp7xJZ4_U',
      'https://www.youtube.com/watch?v=Mcap30hydUY'
    ]],
    // Adult Swim's breakcore one ("Memory System"), round and round
    ['Breakcore', 'https://www.youtube.com/watch?v=H1d_aEantvc'],
    // Whole episodes of the anime of the time, dubbed in English as they
    // aired: Pokémon from the start, Yu-Gi-Oh!, and Ronin Warriors and
    // Medabots four episodes at a go (all from the shows' own YouTube
    // channels), with Toonami's bumpers. Between them 90s video game adverts
    // (all in English) and the game shows of the time, with their own
    // commentary: Nick Arcade, Video Power, GamePro TV, GamesMaster, the 1994
    // Games World final and the 1990 Nintendo World Championships; and Age of
    // Empires II in a 1999 TV preview
    ['Anime & Games', [
      'https://www.youtube.com/watch?v=PnBCWz-sCyI',
      'https://www.youtube.com/watch?v=z3hMX65Khtg',
      'https://www.youtube.com/watch?v=HbwvnaNJVZ4',
      'https://www.youtube.com/watch?v=bun8tA_ksZw',
      'https://www.youtube.com/watch?v=Ku5U1L14zRQ',
      'https://www.youtube.com/watch?v=2ot9eV9DybI',
      'https://www.youtube.com/watch?v=3JHjd4bkKhw',
      'https://www.youtube.com/watch?v=LtsV2z89i8Y',
      'https://www.youtube.com/watch?v=9bwrOx7euY0',
      'https://www.youtube.com/watch?v=h6LFdBPjbf4',
      'https://www.youtube.com/watch?v=o_sWgRm8FXw',
      'https://www.youtube.com/watch?v=hmmPMGSSZS0',
      'https://www.youtube.com/watch?v=EQ3ZK2KHUvw',
      'https://www.youtube.com/watch?v=k7nsBoqJ6s8',
      'https://www.youtube.com/watch?v=YxUZELJjCyI',
      'https://www.youtube.com/watch?v=LrQjKw47Rsw',
      'https://www.youtube.com/watch?v=x7lbQf1zZ2A',
      'https://www.youtube.com/watch?v=mTi5EaocGaY',
      'https://www.youtube.com/watch?v=vQIepYIsAoY',
      'https://www.youtube.com/watch?v=I9UABrsF8rI',
      'https://www.youtube.com/watch?v=m9jayxQj6Ao',
      'https://www.youtube.com/watch?v=ObtS79k2NM4',
      'https://www.youtube.com/watch?v=YWmbUMStlGI',
      'https://www.youtube.com/watch?v=QIW4HMl81hw',
      'https://www.youtube.com/watch?v=Z_udnumDHw8',
      'https://www.youtube.com/watch?v=eb7e0v3fU34',
      'https://www.youtube.com/watch?v=jwAjPl1Q8Rk',
      'https://www.youtube.com/watch?v=fdeVZHl9akU',
      'https://www.youtube.com/watch?v=0MoDPDE1K5Q',
      'https://www.youtube.com/watch?v=sot-yu9dIZE',
      'https://www.youtube.com/watch?v=PEUL-1_zGWI',
      'https://www.youtube.com/watch?v=vET-iI33fLM',
      'https://www.youtube.com/watch?v=bmMObjpGRAQ',
      'https://www.youtube.com/watch?v=Up9jO2l2wqo',
      'https://www.youtube.com/watch?v=SbHL8-XkXMA',
      'https://www.youtube.com/watch?v=1uDQ8mTYUHQ',
      'https://www.youtube.com/watch?v=ZctpZTWsxic',
      'https://www.youtube.com/watch?v=COr4zRFX0Gw',
      'https://www.youtube.com/watch?v=iwhPkBHLdqE'
    ]],
    // The Weather Channel's local forecasts, with their smooth jazz, between
    // the news of the day (CNN Headline News, the evening news, Channel One)
    // and the daytime talk shows: Jenny Jones, Maury, Ricki Lake, Jerry
    // Springer, Sally Jessy Raphael
    ['Weather, News & Talk', [
      'https://www.youtube.com/watch?v=zDuYD2GvXf4',
      'https://www.youtube.com/watch?v=hsMj11fiDq0',
      'https://www.youtube.com/watch?v=zGJh8VnHZGw',
      'https://www.youtube.com/watch?v=J4me9DbDmv4',
      'https://www.youtube.com/watch?v=X2IMD8BwLK8',
      'https://www.youtube.com/watch?v=0vyImqK1Z0o',
      'https://www.youtube.com/watch?v=8sYP2Je444Y',
      'https://www.youtube.com/watch?v=x4I4FSs-HE8',
      'https://www.youtube.com/watch?v=jMFFxnjVmrY',
      'https://www.youtube.com/watch?v=gkasyzx8aH4',
      'https://www.youtube.com/watch?v=qszouBxXAeM',
      'https://www.youtube.com/watch?v=p-9RwNUuaYM',
      'https://www.youtube.com/watch?v=81aj0u0Q8QQ',
      'https://www.youtube.com/watch?v=TXNMvhjJQJ4',
      'https://www.youtube.com/watch?v=uPW9LfGUpe4',
      'https://www.youtube.com/watch?v=nyNvkrkw4yo',
      'https://www.youtube.com/watch?v=UXDaeyN3hOg',
      'https://www.youtube.com/watch?v=bYXGYf3uTrw',
      'https://www.youtube.com/watch?v=HRyCvpM7auo',
      'https://www.youtube.com/watch?v=V1zdaC14Ok0',
      'https://www.youtube.com/watch?v=90C7iI74sAs',
      'https://www.youtube.com/watch?v=_3kkCMGWjAo',
      'https://www.youtube.com/watch?v=aGRQPZzN7T8',
      'https://www.youtube.com/watch?v=zWkPntBywsE',
      'https://www.youtube.com/watch?v=ImJPF9IIJNQ',
      'https://www.youtube.com/watch?v=YZ-Bj-emSXY',
      'https://www.youtube.com/watch?v=mcwSFiUfliw',
      'https://www.youtube.com/watch?v=PaogWNWJEHo',
      'https://www.youtube.com/watch?v=PKEsVyVyhGk',
      'https://www.youtube.com/watch?v=fJXwerDHg18',
      'https://www.youtube.com/watch?v=HN89ZrnHFeM',
      'https://www.youtube.com/watch?v=fNI-eI6ELaQ',
      'https://www.youtube.com/watch?v=Ce8NoME3kR0',
      'https://www.youtube.com/watch?v=3lHLcaOvvfQ',
      'https://www.youtube.com/watch?v=qrYbGSVe-o8',
      'https://www.youtube.com/watch?v=UitL_LdUCpc'
    ]],
    // No station on this one, so it shows snow and hisses, like turning the
    // dial to an empty channel. (A channel with an empty list is always snow.)
    ['Snow', []]
  ];
  CHANNELS.forEach(function (c) { if (typeof c[1] === 'string') c[1] = [c[1]]; });
  // How long each video is, in seconds. Every channel's timetable is worked
  // out from these (see onNow), the same for every visitor, so every video
  // needs its length here: one that hasn't is left out.
  var LENGTHS = {
    'G0LWsL9UfAw': 30, 'KogaICRbn7c': 31, 'CYFma2IDwak': 31, 'H7KNcfrhyzw': 33, '8EI02Ijlcww': 33,
    'xQip9oKTRik': 31, 'qHxPjNgleCA': 30, 'G5maAwDkf9E': 31, '5myZofX55q8': 30, 'O-5NIviSXV4': 31,
    'bzBhXz1bosk': 31, 'sdMA9WLFm0I': 30, 'OCy3hHCGpjA': 30, 't7LLUvUZCOU': 31, 'ztPWE4EKvb8': 31,
    'q1eJ-I2CwHE': 37, 'vwbc575sjoU': 31, 'QtyjA_ko_YM': 30, '3Ga0aTzC8bo': 32, '7gnhlfNYs-I': 31,
    'y4DR1dOZXTU': 36, 'yZmqQhP3U5A': 30, '64t5qYItAIY': 30, 'hObxaCAsQ7M': 31, '8mxM0nZwf2A': 30,
    'pebtf4q96cE': 31, 'YLGw8C1vO90': 31, 'J1c_3zBYkI4': 31, 'VDwFD9tH93I': 31, 'chdH1Lr8v-c': 30,
    'fdoVjrhJn8Y': 31, 'R217aY_WfCQ': 32, 'LiAxyinK8Hs': 31, 'jPoM2o9kIBM': 30, '_H4WKpfyipY': 30,
    'H__444KDiiA': 30, '5irYDUHDI3c': 31, 'QxafIhYFOr0': 31, '2JblWVGqvTY': 30, 'nxuna944dls': 31,
    'Oq5N8mP7y3Y': 31, 'k1j2ouzXTUE': 3620, 'iSIP65HQ-iA': 2408, 'VLgu7kvmH3A': 1022, 'E_sadQXCuf0': 2161,
    'DqjWFZN82_A': 3380, '2NI9_0I3f-I': 1085, 'vPAsZe_T4Lo': 570, 'isDAjb45xhw': 1856, 'Jli-cviuC2c': 2330,
    '4V7Mt_TcFjM': 955, 'WjkUiCYd-bM': 515, 'w0PkUdrSUTI': 9864, '3kUFNhXF9SU': 3767, 'Nlri-N9bt00': 2081,
    'UeOEug19cXk': 1542, 'H4dGpz6cnHo': 554, 'ErfNP8JylaY': 3635, 'rEzF0zLKI-Y': 7095, 'xconDALayoU': 561,
    'sA5PxGHqpTo': 803, '61UUM_8b1ms': 2289, 'ewZx0bnBb30': 965, 'OpUF8-daa2Q': 464, 'MB8_VWhxj8A': 2675,
    '5Ey23IouApM': 491, '2P8IQdg07zM': 497, '9DYOG1RuJ4w': 245, 'umG7wvl0jnY': 2849,
    'oVyE4vt9OQ0': 674, 'dJ7bfw2vR1Q': 483, 'mt0FfwXzFhQ': 3601, 'EjY897CCu4g': 728, 'Dy5tO4ldduI': 651,
    'xKTD_-Rsg-8': 376, 'rOpMFe0uYEY': 2445, 'ATjwFQntE_Q': 1842, '8qQGTAwLhbY': 794, 'wWNMsZ44ooc': 2778,
    'FvqK8yhTXVg': 1648, 'XhzpxjuwZy0': 242, 'MhUUTvgjUFQ': 224, '2IzV6tXK9Cw': 259, 'i7iQbBbMAFE': 255,
    'GLvohMXgcBo': 268, 'uAT3DcCjN3Y': 240, '-UE7tXDKIus': 274, 'JYIaWeVL1JM': 222, 'fe2G4h13wiE': 229,
    'bRMjNtYpNUo': 283, '2C0sANgB9Qk': 202, '8GliyDgAGQI': 285, 'GZaNqLYSgOU': 180, 'CFTQD-NBBXw': 158,
    'GXCh9OhDiCI': 304, 'hgdw3BsUfFE': 274, 'CD-E-LDc384': 331, 'U8b88US-6ts': 235, 'V5UOC0C0x8Q': 261,
    'miuNXfJb8XE': 300, '1ut9spXrkDw': 245, 'XFkzRNyygfk': 237, 'AkFqg5wAuFk': 316, 'fxvkI9MTQw4': 224,
    'LTtdtURXKqc': 222, 'HEXWRTEbj1I': 241, 'PKLETNBTGx8': 239, 'Z_-JapMQUPQ': 274, 'iPOmFUid3vA': 221,
    'JcF7W5eloYM': 236, 'nwfCoKNI5hs': 223, 'sfCLt0kTd5E': 210, 'oW0VovnyjPY': 230, 'MznHdJReoeo': 203,
    'pkZbvV5Nzw0': 253, 'd73tiBBzvFM': 214, 'Z_-trti0GfM': 319, 'PAYM094qFco': 268, 'Yrch66gdjjk': 223,
    's8fb059JikE': 213, 'XKvHgPHLlv4': 241, 'UbW01flj2-I': 307, 'YpkJ6WBOA5M': 244, 'mK4hweZRU0k': 288,
    'LiDpMfEeo3Q': 293, 'uuccepPeIXk': 256, '4rnafi2k1bg': 196, '59n5dtj4YyU': 257, 'ucX9hVCQT_U': 215,
    '6s4KXiXVFAI': 186, 'vtTlr_AdGd0': 306, 'XTvwytroFRg': 552, 'KATOWFFcFTU': 290, '0QXsxsAoers': 167,
    'OSBtm2xN6Us': 1324, '8uOIu3_LSZ4': 1263, 'UwiOP9wsA-U': 70, '8wWBbLzqkkw': 179, '1O48_Q7F3D4': 533,
    'mpPqW9_9Qrs': 1297, 'mkLOFaFkm6U': 1321, '_0WF9Ovpw-4': 1370, 'zV7s4Dzq8wE': 175, 'sYpobDoGYho': 25,
    'QwotU7qloiw': 22, 'NotJABJld0M': 258, 'bkqVyfV9CHY': 1281, 'KINV-aDKXck': 1347, 'W7eJGV8QWps': 1174,
    'ejp4svchonk': 61, '81b7awOfDes': 394, '5fIHsLYzR7w': 1366, 'MUxzf7qw1J0': 1370, 'Axn4mZhH2oQ': 1265,
    '40x3x1B7O_o': 171, 'SEnrzuRlOcY': 625, 'rHWHMlKZv3g': 93, 'giox38cLTvA': 1232, 'X3eyk2VcB3o': 1278,
    'ZSMfferQSFE': 1256, 'mDCirt_bo0g': 1304, 'VJgNn_ZtwWo': 1416, 'tHJUNueFjr8': 1357, 'BJs2auMVm50': 708,
    'BlbQnesGGFQ': 1247, 'Nl1J7V-Jjhk': 718, '80watsoeojI': 1326, '2ilzidi_J8Q': 88, 'XcNQbkMQO68': 61,
    'rYqD1kvunVs': 79, 'OXUzZg4jerc': 184, 'XHQ9CPRfDsw': 152, 'HNcy89RqF5Q': 129, 'vEADPy6DYO0': 140,
    'pLe_1SheJms': 97, 'm2cIQAAtFsk': 99, 'FgBwAEROVSw': 106, 'rJztRnDxdM8': 107, 'BCBnw9j7qMk': 68,
    '7FlbnHrrLd8': 88, '1Iw7uDickx4': 32, 'cmQDIne3CLo': 136, 'cxFT8zYZ3dU': 145, 'mPBBFRRvdVE': 31,
    'QQ578YDz-sQ': 84, 'j8q2CH--O5w': 121, 'q6jBTxE4GsM': 175, 'C2_k8p3RQx4': 127, 'VVoGFfW_lWI': 118,
    'J8Ygd0lpqVg': 115, 'bAlHIbPvtcw': 64, 'iKMpn9mTV_w': 90, 'MhaVziFh1ws': 157, 'FMJPwRWaZBI': 88,
    'lppU9HM2USI': 80, '5sa4RCIOf_o': 17, 'wMFEWf28yEM': 163, 'BXsj26KH4jk': 123, '-4rzqSsqaqA': 107,
    'Efm4as5zedI': 99, 'tlrCeN81RK0': 169, 'nqUVDojtiG4': 32, 'yB1bLlguZVY': 95, 'TBHIO60whNw': 121,
    'dQIdBfrF0Ik': 125, 'oNh19R2-iTs': 59, 'Tlzvh0cR9q4': 116, '7tZRqgSc7TQ': 40, 'AdCp0qLqnCY': 87,
    '-nuo5QfemCE': 85, 'ePH5cEL98d8': 97, 'lcpCapjKT9I': 92, 'kn8omp12ns8': 116, 'oPXL4_eZ4-M': 144,
    'eb2-ojUuEQ8': 110, 'BNyo-VEe-Kc': 81, 'p2EZkRcw3LA': 126, 'hj0FylH09zc': 115, '8uubih798tg': 154,
    '4nRkAUAXT_A': 127, 'B5gVrNXyfB0': 172, 'PeH_fzD5W8w': 135, 'pFNl7YEAof0': 122, 'CvHp7xJZ4_U': 169,
    'Mcap30hydUY': 117, 'H1d_aEantvc': 1655, 'PnBCWz-sCyI': 61, 'z3hMX65Khtg': 1343, 'h6LFdBPjbf4': 1343,
    'ObtS79k2NM4': 1343, 'PEUL-1_zGWI': 1343, 'COr4zRFX0Gw': 1343, '2ot9eV9DybI': 1210, 'LrQjKw47Rsw': 5497,
    'jwAjPl1Q8Rk': 4990, 'HbwvnaNJVZ4': 62, 'bun8tA_ksZw': 31, '3JHjd4bkKhw': 886, '9bwrOx7euY0': 121,
    'o_sWgRm8FXw': 627, 'hmmPMGSSZS0': 193, 'k7nsBoqJ6s8': 30, 'YxUZELJjCyI': 31, 'sot-yu9dIZE': 61,
    'YWmbUMStlGI': 43, 'QIW4HMl81hw': 62, 'fdeVZHl9akU': 977, 'eb7e0v3fU34': 31, 'iwhPkBHLdqE': 61,
    'zDuYD2GvXf4': 31, 'hsMj11fiDq0': 181, 'zGJh8VnHZGw': 1441, 'J4me9DbDmv4': 181, '0vyImqK1Z0o': 544,
    '8sYP2Je444Y': 200, 'x4I4FSs-HE8': 190, 'jMFFxnjVmrY': 1749, 'qszouBxXAeM': 250, 'p-9RwNUuaYM': 1470,
    '81aj0u0Q8QQ': 597, 'uPW9LfGUpe4': 186, 'nyNvkrkw4yo': 180, 'UXDaeyN3hOg': 225, 'bYXGYf3uTrw': 789,
    'HRyCvpM7auo': 1636, '90C7iI74sAs': 196, '_3kkCMGWjAo': 193, 'aGRQPZzN7T8': 182, 'zWkPntBywsE': 2368,
    'YZ-Bj-emSXY': 488, 'mcwSFiUfliw': 1712, 'PaogWNWJEHo': 131, 'fJXwerDHg18': 131, 'HN89ZrnHFeM': 217,
    'fNI-eI6ELaQ': 2427, 'Ce8NoME3kR0': 62, 'qrYbGSVe-o8': 130, 'UitL_LdUCpc': 480, 'X2IMD8BwLK8': 2642,
    '3lHLcaOvvfQ': 3525, 'gkasyzx8aH4': 563, 'PKEsVyVyhGk': 2877, 'V1zdaC14Ok0': 2238, 'TXNMvhjJQJ4': 2421,
    'ImJPF9IIJNQ': 2580, 'vy2h_XDyNw0': 213, '6ePxSTSSg28': 255, 'E4TOXvLYc2w': 289, 'Bb-vkT6sXQQ': 315,
    'TI9R1fielLA': 211, '87mQ3ooKlJ4': 245, '3g1Tu2Ulrk0': 322, 'xgcwF86_HY4': 232, 'HDsCeC6f0zc': 221,
    'kkp885P2j_Q': 280, 'ZmgNZHCoPWI': 292, 'eHR8hEIiSN4': 206, '2I15Z7WC1ec': 239, '7WicSW6dr9E': 211,
    '1AJhgNDCz_A': 424, 'yOgpvwmgngk': 271, 'G9pdTZL8Qjo': 199, '-7Ya_PNW56Q': 207, 'mI3D8WFYTjw': 236,
    'rSv1AaktoJM': 252, 'LpZI8nR0HQc': 249, 'DF1YKXqfURU': 463, 'PtLylTF7yAE': 247, 'TTj5gZ3esso': 258,
    'nOHeAOYj860': 223, 'YxRGxnbY99w': 246, '-yNMiIpxKHI': 175, 'Rzl3AB5tw-w': 304, 'vfWRijbVO_k': 250,
    'co97tb73H5k': 226, '0csYYDUVnR8': 190, 'qy7LP5j-13E': 220, '9e9NYiWGgao': 325, 'i5PZQMwL7iE': 215,
    '9RZ3I15K5vI': 211, 's-4xQjWXqLI': 248, 'BddgVkX_e70': 231, 'aLodKOB00AU': 207, 'C0CJdqkd03E': 240,
    'QzcvRDWgRIE': 186, 'IlDjEd8gAkI': 192, '6Zbi0XmGtMw': 225, 'qDj27FAdr3w': 198, 'QZNYyrbACLs': 206,
    'qlti8Q-gU-Q': 212, 'jc7r_B0ZWDY': 223, 'Wuwfe3DRJzE': 236, 'Ku5U1L14zRQ': 1201, 'LtsV2z89i8Y': 1398, 'EQ3ZK2KHUvw': 1463,
    'm9jayxQj6Ao': 1679, 'Z_udnumDHw8': 2914, '0MoDPDE1K5Q': 1739, 'ZctpZTWsxic': 1617, 'vET-iI33fLM': 31,
    'bmMObjpGRAQ': 31, 'Up9jO2l2wqo': 61, 'SbHL8-XkXMA': 61, '1uDQ8mTYUHQ': 31, 'x7lbQf1zZ2A': 31,
    'mTi5EaocGaY': 31, 'vQIepYIsAoY': 31, 'I9UABrsF8rI': 31
  };
  // The videos made in the old, square-ish 4:3 shape. They fill the screen as
  // they are. Any other (16:9) video is cut down to its middle 4:3: for an old
  // programme that is just the part between its black side bars. Either way
  // only a sliver round the edge is lost, about what a real set lost. (Unless
  // the video has black bars of its own: see PICTURE.)
  var SQUARE = [
    'G0LWsL9UfAw', 'KogaICRbn7c', 'CYFma2IDwak', 'H7KNcfrhyzw', '8EI02Ijlcww', 'xQip9oKTRik', 'qHxPjNgleCA',
    'G5maAwDkf9E', '5myZofX55q8', 'O-5NIviSXV4', 'bzBhXz1bosk', 'OCy3hHCGpjA', 't7LLUvUZCOU', 'ztPWE4EKvb8',
    'q1eJ-I2CwHE', 'vwbc575sjoU', '3Ga0aTzC8bo', '7gnhlfNYs-I', 'y4DR1dOZXTU', 'yZmqQhP3U5A', '64t5qYItAIY',
    'hObxaCAsQ7M', '8mxM0nZwf2A', 'pebtf4q96cE', 'YLGw8C1vO90', 'J1c_3zBYkI4', 'VDwFD9tH93I', 'chdH1Lr8v-c',
    'fdoVjrhJn8Y', 'R217aY_WfCQ', 'LiAxyinK8Hs', 'jPoM2o9kIBM', '_H4WKpfyipY', 'H__444KDiiA', '5irYDUHDI3c',
    'QxafIhYFOr0', '2JblWVGqvTY', 'nxuna944dls', 'VLgu7kvmH3A', '2NI9_0I3f-I', '3kUFNhXF9SU', 'UeOEug19cXk',
    'H4dGpz6cnHo', 'sA5PxGHqpTo', 'ewZx0bnBb30', '5Ey23IouApM', '9DYOG1RuJ4w', 'rOpMFe0uYEY', 'ATjwFQntE_Q',
    '2IzV6tXK9Cw', 'GLvohMXgcBo', 'fe2G4h13wiE', '2C0sANgB9Qk', '8GliyDgAGQI', 'GXCh9OhDiCI', 'CD-E-LDc384',
    '1ut9spXrkDw', 'LTtdtURXKqc', 'PKLETNBTGx8', 'Z_-JapMQUPQ', 'sfCLt0kTd5E', 'pkZbvV5Nzw0', 'd73tiBBzvFM',
    'PAYM094qFco', 'Yrch66gdjjk', 's8fb059JikE', 'XKvHgPHLlv4', 'YpkJ6WBOA5M', 'LiDpMfEeo3Q', '4rnafi2k1bg',
    '59n5dtj4YyU', 'ucX9hVCQT_U', 'XTvwytroFRg', 'KATOWFFcFTU', 'OSBtm2xN6Us', 'UwiOP9wsA-U', '8wWBbLzqkkw',
    'mkLOFaFkm6U', 'sYpobDoGYho', 'QwotU7qloiw', 'NotJABJld0M', 'bkqVyfV9CHY', 'KINV-aDKXck', 'ejp4svchonk',
    '81b7awOfDes', '5fIHsLYzR7w', 'MUxzf7qw1J0', 'Axn4mZhH2oQ', '40x3x1B7O_o', 'rHWHMlKZv3g', 'giox38cLTvA',
    'ZSMfferQSFE', 'mDCirt_bo0g', 'BJs2auMVm50', 'BlbQnesGGFQ', 'Nl1J7V-Jjhk', 'XcNQbkMQO68', 'rYqD1kvunVs',
    'FgBwAEROVSw', 'rJztRnDxdM8', '1Iw7uDickx4', 'cxFT8zYZ3dU', 'mPBBFRRvdVE', 'QQ578YDz-sQ', 'j8q2CH--O5w',
    'bAlHIbPvtcw', '5sa4RCIOf_o', 'wMFEWf28yEM', '-4rzqSsqaqA', 'nqUVDojtiG4', 'yB1bLlguZVY', 'Tlzvh0cR9q4',
    '7tZRqgSc7TQ', '-nuo5QfemCE', 'kn8omp12ns8', 'eb2-ojUuEQ8', 'p2EZkRcw3LA', 'hj0FylH09zc', '4nRkAUAXT_A',
    'B5gVrNXyfB0', 'PnBCWz-sCyI', 'HbwvnaNJVZ4', 'bun8tA_ksZw', '9bwrOx7euY0', 'o_sWgRm8FXw', 'k7nsBoqJ6s8',
    'YxUZELJjCyI', 'YWmbUMStlGI', 'QIW4HMl81hw', 'eb7e0v3fU34', 'zDuYD2GvXf4', 'hsMj11fiDq0', 'zGJh8VnHZGw',
    'J4me9DbDmv4', '0vyImqK1Z0o', 'x4I4FSs-HE8', 'jMFFxnjVmrY', 'qszouBxXAeM', 'p-9RwNUuaYM', '81aj0u0Q8QQ',
    'uPW9LfGUpe4', 'nyNvkrkw4yo', 'UXDaeyN3hOg', 'bYXGYf3uTrw', 'HRyCvpM7auo', '90C7iI74sAs', '_3kkCMGWjAo',
    'aGRQPZzN7T8', 'zWkPntBywsE', 'YZ-Bj-emSXY', 'mcwSFiUfliw', 'PaogWNWJEHo', 'fJXwerDHg18', 'fNI-eI6ELaQ',
    'Ce8NoME3kR0', 'qrYbGSVe-o8', 'UitL_LdUCpc', 'hmmPMGSSZS0', '2ot9eV9DybI', 'X2IMD8BwLK8', '3lHLcaOvvfQ',
    'V1zdaC14Ok0', 'ImJPF9IIJNQ', 'E4TOXvLYc2w', 'TI9R1fielLA', '87mQ3ooKlJ4', 'ZmgNZHCoPWI', '2I15Z7WC1ec',
    '7WicSW6dr9E', '1AJhgNDCz_A', 'LpZI8nR0HQc', 'TTj5gZ3esso', 'nOHeAOYj860', 'YxRGxnbY99w', 'Rzl3AB5tw-w',
    'vfWRijbVO_k', 'co97tb73H5k', 'i5PZQMwL7iE', '9RZ3I15K5vI', 's-4xQjWXqLI', 'aLodKOB00AU', 'QzcvRDWgRIE',
    'QZNYyrbACLs', 'jc7r_B0ZWDY', 'Ku5U1L14zRQ', 'EQ3ZK2KHUvw', 'm9jayxQj6Ao', '0MoDPDE1K5Q', 'ZctpZTWsxic',
    'vET-iI33fLM', 'Up9jO2l2wqo', '1uDQ8mTYUHQ', 'mTi5EaocGaY', 'vQIepYIsAoY', 'UbW01flj2-I'
  ];
  function videoId(link) {
    var id = /(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/)([\w-]{6,})/.exec(link || '');
    return id && id[1];
  }
  function shapeOf(link) { return SQUARE.indexOf(videoId(link)) >= 0 ? '4:3' : '16:9'; }
  // The videos with black bars of their own round the picture: a film or a
  // music video letterboxed in its frame, an old programme kept with its side
  // bars or a tape's black edges, a wider picture put in a 4:3 frame... Where
  // the real picture is in the frame YouTube shows, in hundredths across and
  // down: left, top, right, bottom. (Measured from the three frames YouTube
  // keeps of each video, a quarter, a half and three quarters of the way in.)
  var PICTURE = {
    'DF1YKXqfURU': [8.5, 0, 91, 100],
    'H4dGpz6cnHo': [0.4, 2.5, 100, 97.5], 'ewZx0bnBb30': [4.6, 0, 95.4, 99.4],
    '1ut9spXrkDw': [1, 5, 99.4, 86.1], '2I15Z7WC1ec': [0, 0, 98.3, 100], '4rnafi2k1bg': [0, 5.6, 100, 94.4],
    '5irYDUHDI3c': [2.5, 2.8, 97.5, 97.5], '6ePxSTSSg28': [19.2, 8.9, 80.8, 91.1],
    '7WicSW6dr9E': [0, 1.7, 100, 98.3], '8mxM0nZwf2A': [3.7, 0.8, 98.1, 100], 'Bb-vkT6sXQQ': [15, 0, 85, 100],
    'BddgVkX_e70': [0, 11.1, 100, 88.9], 'C0CJdqkd03E': [0, 12.2, 100, 87.8],
    'IlDjEd8gAkI': [0, 11.1, 100, 88.9], 'J1c_3zBYkI4': [0.8, 0, 98.3, 100],
    'LiAxyinK8Hs': [1.3, 0.3, 98.1, 100], 'PKLETNBTGx8': [0, 0.6, 100, 98.3],
    'QzcvRDWgRIE': [3.1, 0, 96.9, 100], 'Rzl3AB5tw-w': [0, 5.3, 98.8, 94.4],
    'TTj5gZ3esso': [0, 12.5, 100, 88.3], 'YLGw8C1vO90': [0.2, 0.3, 97.9, 99.2],
    'aLodKOB00AU': [0.6, 21.7, 99.2, 77.8], 'bRMjNtYpNUo': [15.4, 0, 85.4, 100],
    'd73tiBBzvFM': [0, 1.9, 100, 98.1], 'hObxaCAsQ7M': [5.4, 5.6, 92.7, 94.4],
    'jc7r_B0ZWDY': [0, 19.7, 99.2, 78.6], 'mI3D8WFYTjw': [0, 2.2, 100, 97.8],
    'oW0VovnyjPY': [13.1, 0, 86.3, 100], 'qlti8Q-gU-Q': [0, 8.9, 100, 91.1],
    'rSv1AaktoJM': [15.4, 0, 84.6, 100], 'uAT3DcCjN3Y': [0, 9.6, 99.8, 90.4],
    '1O48_Q7F3D4': [2.1, 1.1, 98.3, 97.4], '40x3x1B7O_o': [0, 5.6, 100, 94.4],
    '8EI02Ijlcww': [2.9, 12.5, 99.4, 87.5], '8wWBbLzqkkw': [0, 1.9, 100, 97.5],
    'OCy3hHCGpjA': [4.8, 5.6, 94.4, 94.4], 'X3eyk2VcB3o': [14.4, 0, 85.8, 100],
    'ZSMfferQSFE': [1.3, 0.8, 97.7, 100], 'bzBhXz1bosk': [5.6, 5.6, 100, 94.2],
    'giox38cLTvA': [3.1, 0, 96.9, 100], 'mDCirt_bo0g': [1, 0, 97.7, 98.1],
    'q1eJ-I2CwHE': [2.5, 2.8, 97.5, 97.5], 'qHxPjNgleCA': [0, 4.7, 100, 95.3],
    'rHWHMlKZv3g': [1.5, 0, 97.7, 100], 't7LLUvUZCOU': [5.6, 5.3, 95.8, 94.7],
    'y4DR1dOZXTU': [2.5, 2.8, 97.5, 97.5], '1Iw7uDickx4': [1, 5.6, 99.6, 94.2],
    '5sa4RCIOf_o': [12.5, 12.2, 87.5, 87.2], 'B5gVrNXyfB0': [1.7, 0, 99.2, 100],
    'BCBnw9j7qMk': [0.2, 9.3, 99, 90.7], 'C2_k8p3RQx4': [0, 1.9, 100, 98.1],
    'CvHp7xJZ4_U': [0, 13.3, 100, 87.8], 'HNcy89RqF5Q': [0, 1.9, 100, 98.1],
    'J8Ygd0lpqVg': [0, 1.9, 100, 98.1], 'OXUzZg4jerc': [0, 1.9, 100, 98.1], 'VVoGFfW_lWI': [15, 0, 85, 100],
    'bAlHIbPvtcw': [6.2, 5.6, 93.8, 94.4], 'dQIdBfrF0Ik': [0, 12.2, 100, 87.8],
    'hj0FylH09zc': [1.7, 0, 99.8, 100], 'j8q2CH--O5w': [1, 2.2, 98.8, 100],
    'kn8omp12ns8': [0, 16.1, 100, 84.2], 'm2cIQAAtFsk': [0, 11.9, 100, 88.1],
    'mPBBFRRvdVE': [1.7, 0, 99.2, 100], 'nqUVDojtiG4': [0.4, 5.6, 99.2, 94.4],
    'oPXL4_eZ4-M': [0, 11.5, 100, 88.9], 'pLe_1SheJms': [0, 13, 100, 86.7],
    'tlrCeN81RK0': [0.2, 1.9, 100, 97.4], '2ot9eV9DybI': [1.7, 1.1, 99.6, 98.9],
    'EQ3ZK2KHUvw': [1.3, 0, 97.9, 99.4], 'HbwvnaNJVZ4': [1, 1.9, 98.5, 98.1],
    'QIW4HMl81hw': [1.9, 0.3, 99.4, 100],
    'jwAjPl1Q8Rk': [21.2, 12.2, 78.7, 87.8], 'o_sWgRm8FXw': [1.9, 1.4, 97.9, 96.7],
    '0vyImqK1Z0o': [1.7, 1.4, 99.8, 100], 'HN89ZrnHFeM': [13.8, 0, 86.3, 100],
    'J4me9DbDmv4': [0, 5.6, 100, 99.2], 'PaogWNWJEHo': [0, 5.6, 100, 94.4], 'V1zdaC14Ok0': [11.3, 0, 89, 100],
    '_3kkCMGWjAo': [1.7, 1.4, 99.6, 100], 'aGRQPZzN7T8': [2.7, 0, 98.1, 100],
    'bYXGYf3uTrw': [0, 5.6, 100, 94.4], 'jMFFxnjVmrY': [1.3, 5.8, 99, 93.3], 'nyNvkrkw4yo': [4, 0, 98.5, 100],
    'p-9RwNUuaYM': [0.4, 5.6, 99.8, 94.4], 'uPW9LfGUpe4': [0, 0, 91, 83.1],
    'zWkPntBywsE': [3.3, 5.6, 98.1, 94.4], 'Wuwfe3DRJzE': [1.1, 0, 98.9, 98.3]
  };
  // Where a video's player sits behind the glass, in widths of the picture box
  // (.tv-picture, 1.18 times the glass): its frame w across, just as much as
  // its real picture needs to cover the glass and 1% past each edge, and moved
  // so that the real picture's middle is the glass's. So any bars are cut off,
  // and with them whatever of a wide picture is past the glass: a widescreen
  // film loses its sides, as it did on a TV of the time. A picture almost
  // exactly 3:2 is an old 4:3 programme copied off tape and stretched out
  // wide, and one almost square a 4:3 one squeezed thin: those are put back
  // into shape instead (sx, how much the player is narrowed or widened).
  var GLASS_W = 1.02 / 1.18, GLASS_H = 0.75 * 1.02 / 1.18;
  function fitOf(link) {
    var id = videoId(link), wide = SQUARE.indexOf(id) >= 0 ? 4 / 3 : 16 / 9;
    var b = PICTURE[id] || [0, 0, 100, 100];
    var x0 = b[0] / 100, y0 = b[1] / 100, x1 = b[2] / 100, y1 = b[3] / 100;
    var shape = wide * (x1 - x0) / (y1 - y0);
    var sx = wide < 1.5 && (shape > 1.44 && shape < 1.58 || shape > 0.95 && shape < 1.12) ? 4 / 3 / shape : 1;
    var w = Math.max(GLASS_W / sx / (x1 - x0), GLASS_H * wide / (y1 - y0));
    return { wide: wide, sx: sx, w: w,
      left: 0.5 - sx * w * (x0 + x1) / 2,                  // (its left edge)
      middle: 0.375 - w / wide * ((y0 + y1) / 2 - 0.5) };  // (its middle, down; the glass's is 0.375)
  }
  var box = document.getElementById('tv');
  if (!box) return;
  // On the TV's own page (tv/index.html) the set fills the page beside the
  // chat: always slid out, not docked to the edge, and its channel is told
  // to the chat (see announce).
  var app = document.documentElement.classList.contains('tv-app');
  var set = document.getElementById('tv-set');
  var hideButton = document.getElementById('tv-hide');
  var picture = set.querySelector('.tv-picture');
  var frameBox = document.getElementById('tv-frame');
  var osd = document.getElementById('tv-osd');
  var powerButton = document.getElementById('tv-power');
  var snow = document.getElementById('tv-static');
  var pen = snow.getContext('2d');
  // On the main page the set is put away (retired: hidden, and no channel
  // plays) until the glowing set in the corner is pressed (see out below).
  var retired = !app;
  box.hidden = retired;

  // How big each YouTube player really is. YouTube sends a video as sharp as
  // its player is big: 360 lines for any player under about 726 pixels
  // across, more above that, and on some phones it counts the screen's own
  // finer pixels. The TV's picture is small and soft, so each player is made
  // just under that size (in the screen's pixels, to be sure: a 16:9 frame
  // 700 across, any other no taller) and blown up k times to its place
  // behind the glass (see fitOf): far less to download, above all with the
  // channels kept ready out of sight, and it looks no different. But never
  // under 200 pixels across, the least YouTube allows (a 4:3 frame is 3/4
  // as wide as a 16:9 one as tall). The player is 3 times as tall as the
  // picture box, so YouTube's title bar, logo and buttons are far outside.
  function sizeFrame(frame) {
    var f = frame.tvFit, across = frameBox.clientWidth;
    if (!f || !across) return;
    var real = Math.max(700 / Math.max(1, window.devicePixelRatio || 1), 267);
    var k = Math.max(1, f.w / f.wide * 16 / 9 * across / real);
    var s = frame.style;
    s.left = (100 * f.left).toFixed(2) + '%';
    s.top = ((f.middle - 1.125) / 0.75 * 100).toFixed(2) + '%';
    s.width = (100 * f.w / k).toFixed(2) + '%';
    s.height = (300 / k).toFixed(2) + '%';
    s.transform = 'scale(' + (k * f.sx).toFixed(4) + ', ' + k.toFixed(4) + ')';
  }
  function fit(frame, link) {
    frame.setAttribute('data-shape', shapeOf(link));
    frame.tvFit = fitOf(link);
    sizeFrame(frame);
  }
  function sizePlayers() {
    var frames = frameBox.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) sizeFrame(frames[i]);
  }
  sizePlayers();
  window.addEventListener('resize', sizePlayers);
  if (window.ResizeObserver) new ResizeObserver(sizePlayers).observe(frameBox);

  var open = app || window.innerWidth >= 900, on = false, channel = 0, volume = 60, big = false, muted = false;
  var osdTimer = null, tuneTimer = null, offTimer = null;
  try {
    var wasOpen = localStorage.getItem('tvOpen');
    if (wasOpen && !app) open = wasOpen === 'yes';
    var ch = parseInt(localStorage.getItem('tvChannel'), 10);
    if (ch >= 0 && ch < CHANNELS.length) channel = ch;
    var v = parseInt(localStorage.getItem('tvVolume'), 10);
    if (v >= 0 && v <= 100) volume = v;
  } catch (e) {}

  // ---- The look of the tube. The snow is bent outwards like bulging glass
  // by an SVG filter; this paints the map that filter reads (red says how
  // far a point moves sideways, green up and down: more towards the
  // corners). A browser won't bend a video from another site that way, so
  // the video gets the bowed outline of the glass and the colours of the
  // tube but stays flat. (The bend is put on the snow alone: on the whole
  // picture it would also stop the zigzag of bad reception, see glitch().)
  // Safari gets the colours only.
  var tube = 'contrast(1.2) saturate(1.3) brightness(1.08)';
  var safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  try {
    var map = document.createElement('canvas');
    map.width = 320;
    map.height = 240;
    var ink = map.getContext('2d'), dots = ink.createImageData(320, 240);
    for (var y = 0; y < 240; y++) for (var x = 0; x < 320; x++) {
      var nx = (x + 0.5) / 160 - 1, ny = (y + 0.5) / 120 - 1, far = nx * nx + ny * ny, at = (y * 320 + x) * 4;
      dots.data[at] = 127.5 + 127.5 * nx * far / 2;
      dots.data[at + 1] = 127.5 + 127.5 * ny * far * 0.75 / 2;
      dots.data[at + 2] = 0;
      dots.data[at + 3] = 255;
    }
    ink.putImageData(dots, 0, 0);
    document.getElementById('tv-map').setAttribute('href', map.toDataURL());
    if (!safari) snow.style.filter = 'url(#tv-barrel)';
  } catch (e) {}
  picture.style.setProperty('--crt', tube);
  // The scan lines and the red, green and blue stripes over the picture
  // (see .tv-glass::after) are sized in whole pixels of the screen. Sized
  // in the page's pixels, on a screen set to 125 or 150% (or a page zoomed
  // in or out) they fall between the screen's own and come out uneven: some
  // lines doubled, some fainter, some gaps wider. They are made a little
  // darker or lighter to suit, so the picture as a whole is just as dark,
  // and sized again whenever that changes (the window moved to another
  // screen, say).
  (function lines() {
    var ratio = window.devicePixelRatio || 1;
    var line = Math.max(1, Math.round(ratio)) / ratio;            // a line: a whole number of the screen's pixels
    var every = Math.max(2, Math.round(3 * ratio)) / ratio;       // a line and its gap: about 3 of the page's pixels
    box.style.setProperty('--scan-line', line + 'px');
    box.style.setProperty('--scan-every', every + 'px');
    box.style.setProperty('--scan-dark', Math.min(0.6, 0.1 * every / line).toFixed(3));
    box.style.setProperty('--stripe', line + 'px');
    if (!window.matchMedia) return;
    var now = window.matchMedia('(resolution: ' + ratio + 'dppx)');
    function changed() {
      if (now.removeEventListener) now.removeEventListener('change', changed); else now.removeListener(changed);
      lines();
    }
    if (now.addEventListener) now.addEventListener('change', changed); else now.addListener(changed);
  })();

  // ---- Sounds, all made in the browser: the hiss of an empty channel, and
  // the clunk, hum, boing, static and thin high whine of an old set switching on and off.
  var audio = null, hiss = null, hissGain = null, whine = null, whineGain = null;
  function sound() {
    var Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    try {
      if (!audio) audio = new Context();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { return null; }
    return audio;
  }
  function noise(seconds) {
    var buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate), data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    var source = audio.createBufferSource();
    source.buffer = buffer;
    return source;
  }
  function tone(type, from, to, seconds, loud, at) {    // one fading note that slides from one pitch to another (at: seconds from now)
    var now = audio.currentTime + (at || 0), osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + seconds);
    gain.gain.setValueAtTime(loud, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }
  function swell(seconds, loud) {                   // a soft hiss that comes and goes (poor reception)
    if (!sound() || !volume || !(loud > 0)) return;
    var now = audio.currentTime, burst = noise(seconds + 0.05), soften = audio.createBiquadFilter(), gain = audio.createGain();
    soften.type = 'lowpass';
    soften.frequency.value = 4500;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(loud * volume / 100, now + seconds * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    burst.connect(soften);
    soften.connect(gain);
    gain.connect(audio.destination);
    burst.start(now);
  }
  // a short burst of noise, at seconds from now, shaped by a filter: a click, a knock, a tick
  function burst(at, seconds, type, pitch, loud) {
    var when = audio.currentTime + at, click = noise(seconds), shape = audio.createBiquadFilter(), gain = audio.createGain();
    shape.type = type;
    shape.frequency.value = pitch;
    gain.gain.setValueAtTime(loud, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
    click.connect(shape);
    shape.connect(gain);
    gain.connect(audio.destination);
    click.start(when);
  }
  // The power switch of an old set: one loud, hard "CLACK" as the latch
  // snaps over (a sharp crack, the knock of the plastic, the cabinet
  // thumping back), and a smaller click just after as the relay closes.
  function clunk() {
    // No sliding notes (those sound like a drum or a spring): just short
    // knocks of noise ringing at the fixed pitches of the switch and the
    // plastic round it, dry, over in a few hundredths of a second. The
    // button going in, then the latch snapping over, much the louder.
    function knock(at, loud) {
      [[340, 5, 0.05, 1.6], [1150, 4, 0.03, 1.3], [2700, 3, 0.018, 0.9], [5200, 2, 0.008, 0.6]].forEach(function (r) {
        var when = audio.currentTime + at, click = noise(r[2] + 0.01), ring = audio.createBiquadFilter(), gain = audio.createGain();
        ring.type = 'bandpass';
        ring.frequency.value = r[0];
        ring.Q.value = r[1];
        gain.gain.setValueAtTime(loud * r[3] * 5, when);   // (a narrow ring lets little of the noise through)
        gain.gain.exponentialRampToValueAtTime(0.0001, when + r[2]);
        click.connect(ring);
        ring.connect(gain);
        gain.connect(audio.destination);
        click.start(when);
      });
    }
    knock(0, 0.35);
    burst(0, 0.012, 'lowpass', 3500, 0.35);
    knock(0.07, 1);
    burst(0.07, 0.03, 'lowpass', 3500, 1);           // (the body of it, loud)
    burst(0.07, 0.07, 'lowpass', 500, 0.9);
  }
  // The tube charging up, or letting go: little ticks and snaps of static on
  // the glass, count of them over seconds, from seconds from now.
  function crackle(from, seconds, count, loud) {
    for (var n = 0; n < count; n++) {
      burst(from + seconds * Math.pow(Math.random(), 0.8), 0.002 + Math.random() * 0.006, 'highpass',
        2500 + Math.random() * 3000, loud * (0.3 + Math.random() * 0.7));
    }
  }
  // A button on a 90s set: a small plastic click as it goes in and a softer
  // one as it comes back out. (The big "ka-chunk" belonged to older sets
  // with a dial.)
  function press() {
    if (!sound()) return;
    var now = audio.currentTime;
    [[0, 0.5], [0.08, 0.28]].forEach(function (c) {
      var click = noise(0.015), shape = audio.createBiquadFilter(), gain = audio.createGain();
      shape.type = 'bandpass';
      shape.frequency.value = 3000;
      shape.Q.value = 0.9;
      gain.gain.setValueAtTime(c[1], now + c[0]);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + c[0] + 0.015);
      click.connect(shape);
      shape.connect(gain);
      gain.connect(audio.destination);
      click.start(now + c[0]);
    });
  }
  // A cold set clearing its tube ("degaussing"): the coil round it gets a big
  // jolt of mains that dies away over a second or so. It starts with a thump
  // and a loud buzzing "BWOMMM", the metal inside rattling with it: low
  // enough to feel in headphones, buzzy enough to come through little
  // laptop and phone speakers too.
  function degauss(strength) {
    var now = audio.currentTime + 0.32, end = now + 1.6;   // (after the switch's clack, not with it)
    var hum = audio.createOscillator(), over = audio.createOscillator(), overGain = audio.createGain(), shape = audio.createBiquadFilter();
    var body = audio.createGain(), rattle = audio.createOscillator(), shake = audio.createGain(), gain = audio.createGain();
    hum.type = 'sawtooth';                          // the mains hum and its overtones, sagging a little as it dies
    hum.frequency.setValueAtTime(62, now);
    hum.frequency.exponentialRampToValueAtTime(57, end);
    over.type = 'square';
    over.frequency.setValueAtTime(124, now);
    over.frequency.exponentialRampToValueAtTime(114, end);
    overGain.gain.value = 0.35;
    shape.type = 'lowpass';                         // bright at first, dull as it fades
    shape.Q.value = 2;
    shape.frequency.setValueAtTime(2200, now);
    shape.frequency.exponentialRampToValueAtTime(260, end);
    rattle.frequency.value = 13;                    // the rattle: the loudness shaken about a dozen times a second
    shake.gain.value = 0.35;
    body.gain.value = 1;
    rattle.connect(shake);
    shake.connect(body.gain);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18 * strength, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.05 * strength, now + 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    hum.connect(shape);
    over.connect(overGain);
    overGain.connect(shape);
    shape.connect(body);
    body.connect(gain);
    gain.connect(audio.destination);
    [hum, over, rattle].forEach(function (o) { o.start(now); o.stop(end + 0.05); });
    tone('sine', 110, 38, 0.35, 0.5 * strength, 0.32);   // (the thump as it starts)
    twang(strength);
  }
  // The "boing" with it: the metal mask just behind the glass hangs on
  // springs, and the jolt sets it bouncing. A few metal notes, struck at
  // once, that sag a little in pitch and wobble, the wobble slowing as the
  // bounce dies away over a second or so.
  function twang(strength) {
    var now = audio.currentTime + 0.32, end = now + 1.6;   // (after the switch's clack, not with it)
    var base = 150 + Math.random() * 30;            // (no two sets ring quite alike)
    var bounce = audio.createOscillator(), out = audio.createGain(), shake = audio.createGain();
    bounce.frequency.setValueAtTime(11, now);
    bounce.frequency.linearRampToValueAtTime(6, end);
    out.gain.value = 0.1 * strength;            // (faint: under the hum, not the main sound)
    shake.gain.setValueAtTime(0.1 * strength, now);    // (the loudness bouncing with it, less and less)
    shake.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    bounce.connect(shake);
    shake.connect(out.gain);
    out.connect(audio.destination);
    // each note: how high (times the lowest), how loud, how long it rings
    [[1, 1, 1.6], [2.76, 0.5, 0.9], [5.4, 0.22, 0.45]].forEach(function (note) {
      var osc = audio.createOscillator(), wobble = audio.createGain(), gain = audio.createGain(), pitch = base * note[0];
      osc.type = note[0] === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(pitch * 1.08, now);
      osc.frequency.exponentialRampToValueAtTime(pitch, now + 0.15);
      wobble.gain.setValueAtTime(pitch * 0.04, now);
      wobble.gain.exponentialRampToValueAtTime(pitch * 0.002, now + 1);
      bounce.connect(wobble);
      wobble.connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(note[1], now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note[2]);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + note[2] + 0.05);
    });
    bounce.start(now);
    bounce.stop(end + 0.05);
  }
  // heat: how warm the tube still is (1: just switched off); away: seconds it was off
  // The whistle can be turned off (on the TV page: see tv/tv.js), and is remembered.
  function whineOff() { try { return localStorage.getItem('tvWhine') === 'off'; } catch (e) { return false; } }
  document.addEventListener('tv-whine', function (event) {
    try { localStorage.setItem('tvWhine', event.detail ? 'on' : 'off'); } catch (e) {}
    if (event.detail) { if (on && !whine) whineUp(0); return; }     // (turned back on with the set on: straight back, steady)
    whineStop();
  });
  // The thin whistle old sets make: one steady pitch from the moment it is
  // on (a little louder at first, over rise seconds), then stays, faint.
  // Only the first time the set comes on: after that (and when the whine is
  // switched back on) it is just the steady whistle, fading in.
  var whined = false;
  function whineUp(rise) {
    if (whineOff() || !sound()) return;
    whineStop();
    var now = audio.currentTime;
    whine = audio.createOscillator();
    whineGain = audio.createGain();
    if (whined || !rise) {
      whine.frequency.setValueAtTime(15625, now);
      whineGain.gain.setValueAtTime(0.0001, now);
      whineGain.gain.exponentialRampToValueAtTime(0.005, now + 0.4);
      whine.connect(whineGain);
      whineGain.connect(audio.destination);
      whine.start(now);
      return;
    }
    whined = true;
    now += 0.3;                                     // (after the switch's clack)
    whine.frequency.setValueAtTime(15625, now);     // (the same pitch from the start, as the real thing: only its loudness settles)
    whineGain.gain.setValueAtTime(0.0001, now);
    whineGain.gain.exponentialRampToValueAtTime(0.012, now + 0.06);
    whineGain.gain.exponentialRampToValueAtTime(0.008, now + rise);
    whineGain.gain.exponentialRampToValueAtTime(0.005, now + rise + 1.5);
    whine.connect(whineGain);
    whineGain.connect(audio.destination);
    whine.start(now);
  }
  function whineStop() {                // at once, with no sound of its own
    if (!whine) return;
    try { whine.stop(); } catch (e) {}
    whine = null;
  }
  function powerSound(up, heat, away) {
    if (!sound()) return;
    var now = audio.currentTime;
    clunk();
    if (up) {
      // A set that has been off a while hums as it clears its tube; that part
      // has to cool down first, so straight off and on again it stays quiet.
      var cold = 1 - Math.exp(-away / 90);
      if (cold > 0.05) degauss(cold);
      // then the static as the tube charges, while the picture starts to glow
      crackle(0.5, 1.8, Math.round(3 + 11 * cold), 0.14);
      // The thin whistle old sets make: one steady pitch from the moment it is
      // going (quickly if it is still warm), then stays, very faint.
      // (still warm it climbs faster, but never too fast to be heard)
      whineUp(1.6 - 0.9 * heat);
      return;
    } else {
      crackle(0.05, 0.5, 4, 0.08);                  // (the charge letting go)
    }
    if (!up && whine) {                             // the whistle drops away
      whineGain.gain.cancelScheduledValues(now);
      whineGain.gain.setValueAtTime(0.03, now);
      whineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      whine.stop(now + 0.45);
      whine = null;
    }
  }
  function hissOn(yes) {
    if (hiss) { try { hiss.stop(); } catch (e) {} hiss = null; }
    if (!yes || !sound()) return;
    try {
      hiss = noise(1);
      hiss.loop = true;
      var soften = audio.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 5000;
      hissGain = audio.createGain();
      // while the set is still warming up, the hiss comes up with it
      var loudness = 0.12 * volume / 100, warming = Math.max(0, warmUntil - Date.now()) / 2000, now = audio.currentTime;
      hissGain.gain.setValueAtTime(warming ? 0.0001 : loudness, now);
      if (warming && loudness) hissGain.gain.exponentialRampToValueAtTime(loudness, now + warming);
      hiss.connect(soften);
      soften.connect(hissGain);
      hissGain.connect(audio.destination);
      hiss.start();
    } catch (e) { hiss = null; }
  }

  // Channels behave like broadcasts: each one plays its list round and round,
  // every video in full, whether anyone is watching or not, and to the one
  // timetable for everybody. The timetable is worked out from the time alone:
  // every channel started its list at the same moment (EPOCH) and has gone
  // round it ever since, each video taking the time listed for it in
  // LENGTHS. So everyone, anywhere, sees the same moment of the same video
  // on each channel, and coming back later (TV off, another channel, page
  // shut, the computer asleep) finds whatever is on by then. (So every video
  // needs its length listed: one that isn't has no place in the timetable.)
  //
  // A device's clock can be wrong. The site's own server tells the time with
  // every answer, so the page asks it once, and a clock more than two
  // seconds out is put right for the TV.
  //
  // The players are kept to the timetable as they go: one that has fallen
  // behind (a slow connection, a computer that slept) is put back where the
  // timetable has it.
  var EPOCH = Date.UTC(2026, 0, 1);
  var clockOff = 0;          // milliseconds this device's clock is out by
  function clock() { return Date.now() + clockOff; }
  if (window.fetch) {
    var askedAt = Date.now();
    fetch('/', { method: 'HEAD', cache: 'no-store' }).then(function (answer) {
      var back = Date.now(), said = Date.parse(answer.headers.get('Date') || '');
      if (!(said > 0) || back - askedAt > 4000) return;   // (no time given, or too slow an answer to go by)
      var off = said + 500 - (askedAt + back) / 2;        // (it tells the time in whole seconds)
      if (Math.abs(off) > 2000) clockOff = off;
    }).catch(function () {});
  }
  try { localStorage.removeItem('tvPlaces2'); } catch (e) {}   // (where each device kept its own places before)
  var item = 0;              // which video of the channel's list is on
  function listed(link) { return LENGTHS[videoId(link)] || 0; }
  var learned = {};          // the lengths YouTube gives for videos not listed (for their ends only)
  function lengthOf(link) { return listed(link) || learned[link] || 0; }
  // A video's turn in the timetable: its length, less the last second.
  // That last moment is where YouTube puts up its end screen, so the next
  // video comes on just before it, at the very moment the timetable says.
  function turnOf(link) { var length = listed(link); return length > 5 ? length - 1 : length; }
  // How long video i of channel c, t seconds in, has left of its turn: by
  // the timetable, unless the video itself is about to run out (it can be a
  // little ahead), or the timetable has it elsewhere. (One not listed: until
  // just before the end of the length YouTube gives.)
  function leftOf(c, i, t) {
    var link = CHANNELS[c][1][i], turn = turnOf(link);
    if (!turn) { var length = lengthOf(link); return length > 5 ? length - 0.9 - t : Infinity; }
    var w = onNow(c);
    return w.i === i ? Math.min(turn - w.t, turn - t + 0.75) : turn - t;
  }
  // A video gone from YouTube keeps its place in the timetable (which has to
  // stay the same for everyone); while it would be on, the channel shows the
  // videos after it instead, in turn, from the start of its place.
  var gone = {};             // video: true
  function stand(c, at) {
    var links = CHANNELS[c][1], lap = 0;
    if (!gone[videoId(links[at.i])]) return at;
    links.forEach(function (link) { if (!gone[videoId(link)]) lap += turnOf(link); });
    if (!(lap > 0)) return at;                     // (all gone)
    var t = at.t % lap, k = at.i;
    for (var turns = 0; turns < links.length; turns++) {
      k = (k + 1) % links.length;
      var length = gone[videoId(links[k])] ? 0 : turnOf(links[k]);
      if (t < length) return { i: k, t: t };
      t -= length;
    }
    return at;
  }
  // What is on a channel (this one unless another is given), now or at the
  // moment given: { i: video in the list, t: seconds in }
  function onNow(c, when) {
    if (c === undefined) c = channel;
    var links = CHANNELS[c][1], total = 0, k;
    for (k = 0; k < links.length; k++) total += turnOf(links[k]);
    if (!(total > 0)) return { i: 0, t: 0 };       // (nothing listed: a live stream, say)
    var t = (((when === undefined ? clock() : when) - EPOCH) / 1000) % total;
    if (t < 0) t += total;
    for (k = 0; k < links.length; k++) {
      var length = turnOf(links[k]);
      if (t < length) break;
      t -= length;
    }
    return stand(c, { i: k, t: t });
  }
  // The video after video i of channel c in its list (leaving out any gone).
  function following(c, i) {
    var links = CHANNELS[c][1];
    for (var turns = 1; turns <= links.length; turns++) {
      var k = (i + turns) % links.length;
      if (!gone[videoId(links[k])] && (listed(links[k]) || links.length === 1)) return k;
    }
    return (i + 1) % links.length;
  }
  // Is video i of channel c, t seconds in, where the timetable has it (to
  // within slack seconds)? Looked at a few seconds either side of now too,
  // so that one just begun, or about to end, counts.
  function inStep(c, i, t, slack) {
    if (!listed(CHANNELS[c][1][i])) return true;   // (no place in the timetable to keep to)
    for (var dt = -4; dt <= 4; dt += 2) {
      var w = onNow(c, clock() + dt * 1000);
      if (w.i === i && Math.abs(w.t - (t + dt)) < slack) return true;
    }
    return false;
  }

  // The player address for a pasted YouTube link (the no-cookie player).
  function address(link, from) {
    var list = /[?&]list=([\w-]+)/.exec(link);
    var video = /(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/)([\w-]{6,})/.exec(link);
    var base = 'https://www.youtube-nocookie.com/embed/';
    var options = 'autoplay=1&controls=0&disablekb=1&fs=0&rel=0&playsinline=1&iv_load_policy=3&enablejsapi=1';
    if (from > 2) options += '&start=' + Math.floor(from);
    // (a YouTube playlist moves on by itself; a channel's own list, even of
    // one video, goes round by the TV's doing: see standby below)
    if (video) return base + video[1] + '?' + options + (list ? '&list=' + list[1] : '');
    if (list) return base + 'videoseries?list=' + list[1] + '&' + options;
    return '';
  }

  // Green letters on the picture: the channel number top right, and sound
  // messages (low) in the middle at the bottom. (The tube draws them, so
  // while it is still warming up, their time on show waits: see lightUp.)
  var osdStays = false;
  function say(text, stay, low) {
    osd.classList.toggle('low', !!low);
    osd.textContent = text;
    osdStays = !!stay;
    clearTimeout(osdTimer);
    if (!stay && !(on && !box.classList.contains('lit'))) osdTimer = setTimeout(function () { osd.textContent = ''; }, 2500 + Math.max(0, warmUntil - Date.now()));
  }
  // Tuning in: while the channel on isn't showing yet (just flipped to,
  // and YouTube's button still clearing, or loading from nothing), the glass
  // shows snow and hisses, as an old set did until it locked on to a
  // station, rather than staying dark. Once the picture is clean it shows
  // through the snow, which thins out over it. (Not for a wait of under a tenth of a second,
  // nor while the set is still warming up, nor on the empty channel, which
  // has snow of its own.)
  var tuningSince = 0;
  setInterval(function () {
    var waiting = on && box.classList.contains('lit') && !box.classList.contains('snow') && !!onAir &&
      !onAir.classList.contains('live') && !rewinding && !document.hidden;
    if (waiting) {
      if (!tuningSince) tuningSince = Date.now();
      if (Date.now() - tuningSince >= 100 && !box.classList.contains('tuning')) {
        // (flipped again while the snow was still clearing: it thickens back
        // up from where it had got to, rather than jumping, and keeps moving)
        thickFrom = box.classList.contains('tuned') ? thinning(performance.now()) : 1;
        thickAt = performance.now();
        clearTimeout(tunedTimer);
        box.classList.remove('tuned');
        box.classList.add('tuning');
        hissOn(true);
        grain(true);
      }
      return;
    }
    tuningSince = 0;
    if (!box.classList.contains('tuning')) return;
    box.classList.remove('tuning');
    if (box.classList.contains('snow')) return;
    if (!on) { hissOn(false); grain(false); return; }
    // The picture locks in: it is there at once, with the snow still over it,
    // mixed into it and moving, thinning out till only the picture is left
    // (see style.css); the hiss dies away with it.
    box.classList.add('tuned');
    tunedAt = performance.now();
    if (hiss && hissGain && audio) {
      var at = audio.currentTime;
      hissGain.gain.cancelScheduledValues(at);
      hissGain.gain.setValueAtTime(Math.max(0.0001, hissGain.gain.value), at);
      hissGain.gain.exponentialRampToValueAtTime(0.0001, at + TUNE_IN / 1000);
    }
    clearTimeout(tunedTimer);
    tunedTimer = setTimeout(function () {
      box.classList.remove('tuned');
      if (!box.classList.contains('tuning') && !box.classList.contains('snow')) { hissOn(false); grain(false); }
    }, TUNE_IN + 100);
  }, 50);
  var TUNE_IN = 1400, tunedTimer = null;
  // (snow is still wanted while a channel tunes in, or its snow clears)
  function snowy() { return ['snow', 'tuning', 'tuned'].some(function (c) { return box.classList.contains(c); }); }
  function snowOn(yes) {                // "snow": the picture and hiss of an empty channel
    var was = snowy();
    box.classList.toggle('snow', yes);
    if (!yes && snowy()) return;        // a flip while tuning in: the snow keeps moving and hissing
    if (yes && was && hiss) { grain(true); return; }
    hissOn(yes);
    grain(yes);
    if (yes) lightUp();
  }
  // Real snow is fine and fast: each speck is a short streak along the scan
  // line (the signal can't change quicker than that), the lines differ a
  // little in brightness, and all of it changes 50 or 60 times a second. A
  // tall strip of it is made once; each frame shows a different piece of
  // the strip, which costs next to nothing and never seems to repeat.
  // As a station locks in, the snow doesn't dim: it breaks up. Fewer and
  // fewer specks are left, short gaps along the lines at first, through
  // which the picture shows, till only the picture is left. For that each
  // speck of the strip has a rank too (grey: its brightness): a frame
  // keeps only the specks ranked below how much snow is left (see thinning).
  var film = null, grey = null, rank = null, sheet = null, snowFrame = 0, lastSnow = 0;
  function makeFilm() {
    var width = snow.width;
    film = document.createElement('canvas');
    film.width = width;
    film.height = snow.height * 4;
    grey = new Uint8ClampedArray(width * film.height);
    rank = new Uint8ClampedArray(width * film.height);
    var ink = film.getContext('2d'), dots = ink.createImageData(width, film.height), data = dots.data;
    for (var y = 0; y < film.height; y++) {
      var line = (Math.random() + Math.random() - 1) * 14, streak = 0;
      var clear = Math.random() * 60 - 30, hold = 0, r = 0;   // (some lines clear sooner than others)
      for (var x = 0; x < width; x++) {
        streak = streak * 0.5 + Math.random() + Math.random() + Math.random() - 1.5;
        var at = (y * width + x) * 4;
        data[at] = data[at + 1] = data[at + 2] = grey[y * width + x] = 128 + line + streak * 120;   // (kept within 0-255 by the array)
        data[at + 3] = 255;
        if (hold-- <= 0) { r = Math.random() * 225 + 15 + clear; hold = Math.random() * 4 | 0; }   // (gaps a few dots long)
        rank[y * width + x] = r;
      }
    }
    ink.putImageData(dots, 0, 0);
  }
  // how much of the snow is left while the picture locks in (1: all of it):
  // it thins out unsteadily, the signal wavering on the way
  var THIN = [[0, 1], [0.14, 0.9], [0.22, 0.72], [0.28, 0.82], [0.4, 0.58], [0.47, 0.68], [0.6, 0.4], [0.66, 0.48], [0.8, 0.2], [0.88, 0.1], [1, 0]];
  var tunedAt = 0, thickFrom = 1, thickAt = 0;
  function thinning(now) {
    if (box.classList.contains('tuned')) {
      var k = (now - tunedAt) / TUNE_IN;
      if (k >= 1) return 0;
      for (var i = 1; i < THIN.length; i++) {
        if (k <= THIN[i][0]) { var a = THIN[i - 1], b = THIN[i]; return a[1] + (b[1] - a[1]) * (k - a[0]) / (b[0] - a[0]); }
      }
      return 0;
    }
    // (flipped again while it was clearing: it thickens back up quickly)
    var t = (now - thickAt) / 200;
    return t >= 1 ? 1 : thickFrom + (1 - thickFrom) * Math.max(0, t);
  }
  function grain(yes) {                 // keep the snow moving (it only shows when the styles say so)
    cancelAnimationFrame(snowFrame);
    snowFrame = 0;
    if (!yes) return;
    if (!film) makeFilm();
    lastSnow = 0;
    (function draw(time) {
      snowFrame = requestAnimationFrame(draw);
      if (time - lastSnow < 15) return;          // no more than about 60 times a second
      lastSnow = time;
      var w = snow.width, h = snow.height, x = Math.random() * w | 0, y = Math.random() * (film.height - h) | 0;
      // (bad reception alone, see glitch: no snow but what it brings)
      var alone = !snowy(), left = alone ? 0 : thinning(time);
      var fz = box.classList.contains('glitch') && !box.classList.contains('snow') && !box.classList.contains('tuning') ? fuzz : 0;
      if (left >= 1) {
        pen.drawImage(film, x, y, w - x, h, 0, 0, w - x, h);
        if (x) pen.drawImage(film, 0, y, x, h, w - x, 0, x, h);
        return;
      }
      if (!sheet || sheet.width !== w) sheet = pen.createImageData(w, h);
      // The snow is noise added to the picture's own signal (the canvas is
      // blended into the picture then: style.css), not white and black
      // dots laid over it: bright specks lighten what's under them, dark
      // ones darken it, with a little stray colour, as a weak colour signal
      // has. As the station locks in the noise gets fainter as well as
      // sparser, so the picture comes up through it. Bad reception brings
      // its own: a light snow all over, thick along the tear, and a few
      // lines lost to it altogether.
      var out = sheet.data, cut = (0.3 + 0.7 * left) * 256, o = 0;
      var strength = 215 * Math.pow(left, 0.8), tint = Math.max(0.08 * left, 0.3 * fz);   // (the snow itself is all but grey)
      for (var yy = 0; yy < h; yy++) {
        var row = (y + yy) * w, rowCut = 0, rowA = 0;
        if (fz) {
          var d = (yy / h - fuzzBand) / 0.06, band = Math.exp(-d * d / 2);
          if (Math.random() < 0.012 * fz) band = 1.4;
          rowA = 255 * Math.min(1, fz * (0.3 + 1.2 * band));
          rowCut = 256 * Math.min(1, fz * 0.45 + band * 0.7);
        }
        for (var xx = 0; xx < w; xx++, o += 4) {
          var i = row + (xx + x < w ? xx + x : xx + x - w);
          var g = grey[i], c = (rank[i] - 128) * tint;
          out[o] = g + c;
          out[o + 1] = g - c * 0.5;
          out[o + 2] = g - c;
          out[o + 3] = Math.max(rank[i] < cut ? strength : 0, rank[i] < rowCut ? rowA : 0);
        }
      }
      pen.putImageData(sheet, 0, 0);
    })(performance.now());
  }
  function tell(command, value) {       // talk to the YouTube player on now
    var frame = onAir;
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: command, args: value === undefined ? [] : [].concat(value) }), '*');
    }
  }
  // The player says when the video is really running. The picture is only
  // shown while it is: YouTube puts up its own buttons, spinner and end
  // screen only when it isn't (before it starts, while it loads, paused, at
  // the end), so those are never seen. Until then the glass stays dark.
  var running = false;
  // A channel brought on that may have stopped meanwhile without saying so
  // waits, dark, till it is seen moving on (see bringOn): mustMove. The
  // video's clock as last heard, when it last moved on, and when the player
  // last said anything, or said it was playing.
  var mustMove = false, liveT = -Infinity, liveMovedAt = 0, heardAt = 0, aliveAt = 0;
  var playingSince = 0, hideTimer = null, tuning = false;
  var liveSince = 0;         // when the video on started playing (out of sight, maybe), if known
  // How long YouTube's own button and spinner may take to clear from a
  // player once it has started playing: a channel only just started (or
  // gone on again) waits this long, dark, before its picture is shown.
  // Usually it is gone in a second or so, but not on a computer short of
  // memory, or busy starting every channel at once (as just after the page
  // opens, or on coming back to it): there it can take a few seconds; and
  // on a touch screen YouTube keeps its buttons up for longer anyway.
  // (A second more than it seemed to need, since its button was still
  // caught clearing now and then.)
  var SETTLE = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 5000 : 4000;
  // For the first 20 seconds after the page opens, while every channel is
  // loading at once from nothing, two seconds longer still. (The set's
  // first switch-on usually falls in it: its warm-up just runs a little
  // longer.)
  var rushUntil = Date.now() + 20000;
  function settle() { return SETTLE + (Date.now() < rushUntil ? 2000 : 0); }
  var flipGlitch = false;    // this time the new channel comes in poorly for a moment (see step())
  function showPicture(frame) {
    if (rewinding && rewinding.frame === frame) return;   // (see swapIn)
    if (lastState === 1 && !mustMove) {
      clearTimeout(hideTimer);
      hideTimer = null;
      if (!playingSince) playingSince = Date.now();
      // a channel that has just started (or gone on again) waits longer:
      // YouTube's big button takes a moment to fade (see SETTLE)
      if (!frame.classList.contains('live') && Date.now() - playingSince > (tuning ? settle() : 250)) {
        frame.classList.add('live');
        if (tuning) { tuning = false; comeIn(); }
        lightUp();                      // (a set still warming up lights now: see power)
      }
    } else {
      playingSince = 0;
      // Stopped, rather than just loading for a moment: YouTube's button is
      // up over it, so when it goes on again its picture waits for that to
      // clear, as a channel just tuned to does. (Stopped by the browser,
      // say, or the play/pause key on a keyboard or headphones.)
      if (lastState !== 3) tuning = true;
      // a moment's loading is allowed for before the picture goes dark
      if (!hideTimer) hideTimer = setTimeout(function () { hideTimer = null; frame.classList.remove('live'); }, lastState === 3 ? 300 : 0);
    }
  }
  function comeIn() {                   // the picture of a channel just flipped to is up
    if (!flipGlitch) return;
    flipGlitch = false;
    if (Date.now() > warmUntil) glitch(0.35 + Math.random() * 0.4, 0.55 + Math.random() * 0.45);
  }

  // ---- Poor reception, now and then, as a weak signal looked on a real
  // set: the line hold slips, so a band of the picture tears, slanting
  // sideways, and drifts down it, with the top bent over; a fainter second
  // picture beside the first; the colour washing out and coming off the
  // outlines; snow in the picture, thickest along the tear; hiss; and, a
  // bad one, the dark bar between frames rolling through. A browser only
  // lets a page bend a video from another site from a layer laid over it
  // (a "backdrop" filter), so that is how it's done; a browser that can't
  // (Safari) gets the snow and hiss alone. A set of patterns is drawn once
  // and played one after another.
  var glitchLayer = document.getElementById('tv-glitch'), zigzags = 0, glitchRun = 0;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function makeZigzags() {
    var defs = document.getElementById('tv-barrel').parentNode, svg = 'http://www.w3.org/2000/svg';
    var lines = 240, count = 24, phase = Math.random();
    function make(name, attrs) {
      var el = document.createElementNS(svg, name);
      attrs.forEach(function (a) { el.setAttribute(a[0], a[1]); });
      return el;
    }
    for (var n = 0; n < count; n++) {
      var map = document.createElement('canvas'), ink, dots;
      // the tear drifts down the picture, from above the top to below the bottom
      var tear = (n / count) * 1.3 - 0.15, half = 0.05 + 0.03 * Math.sin(n * 1.7 + phase * 6);
      var flag = 0.45 + 0.35 * Math.sin((n / count + phase) * Math.PI * 4);
      map.width = 1;
      map.height = lines;
      ink = map.getContext('2d');
      dots = ink.createImageData(1, lines);
      for (var y = 0; y < lines; y++) {
        var at = y / lines, d = at - tear, push, lift = 0;
        push = flag * Math.exp(-at / 0.05)                                       // the top bends over
          + 0.1 * Math.sin((at * 1.3 + n / count + phase) * Math.PI * 2);        // a slow sway
        if (Math.abs(d) < half) {                                               // the tear: slanting further and further across
          var in_ = (d + half) / (2 * half);
          push += 0.95 * in_ + 0.22 * (Math.random() * 2 - 1);
          lift = 0.5 * Math.sin(in_ * Math.PI);
        } else if (d >= half) {
          push += 0.3 * Math.exp(-(d - half) / 0.08);                           // and settling back under it
        }
        push += 0.05 * (Math.random() * 2 - 1);                                  // each line's own jitter (slight)
        dots.data[y * 4] = 128 + 127 * Math.max(-1, Math.min(1, push));
        dots.data[y * 4 + 1] = 128 + 127 * lift;
        dots.data[y * 4 + 3] = 255;
      }
      ink.putImageData(dots, 0, 0);
      var filter = make('filter', [['id', 'tv-zig' + n], ['x', 0], ['y', 0], ['width', 1], ['height', 1], ['primitiveUnits', 'objectBoundingBox'], ['color-interpolation-filters', 'sRGB']]);
      var shift = make('feDisplacementMap', [['in', 'SourceGraphic'], ['in2', 'map'], ['scale', 0], ['xChannelSelector', 'R'], ['yChannelSelector', 'G'], ['result', 'torn']]);
      var ghost = make('feOffset', [['in', 'torn'], ['dx', 0], ['dy', 0], ['result', 'ghost']]);
      var both = make('feComposite', [['in', 'torn'], ['in2', 'ghost'], ['operator', 'arithmetic'], ['k1', 0], ['k2', 1], ['k3', 0], ['k4', 0], ['result', 'both']]);
      var red = make('feOffset', [['in', 'red'], ['dx', 0], ['dy', 0], ['result', 'bled']]);
      filter.appendChild(make('feImage', [['x', 0], ['y', 0], ['width', 1], ['height', 1], ['preserveAspectRatio', 'none'], ['result', 'map'], ['href', map.toDataURL()]]));
      filter.appendChild(shift);
      filter.appendChild(ghost);
      filter.appendChild(both);
      filter.appendChild(make('feColorMatrix', [['in', 'both'], ['type', 'matrix'], ['values', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'], ['result', 'red']]));
      filter.appendChild(red);
      filter.appendChild(make('feColorMatrix', [['in', 'both'], ['type', 'matrix'], ['values', '0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0'], ['result', 'rest']]));
      filter.appendChild(make('feComposite', [['in', 'bled'], ['in2', 'rest'], ['operator', 'arithmetic'], ['k1', 0], ['k2', 1], ['k3', 1], ['k4', 0]]));
      defs.appendChild(filter);
      zigs.push({ shift: shift, ghost: ghost, both: both, red: red, tear: tear });
    }
    zigzags = count;
  }
  // seconds: how long; strength: 0-1, how badly
  var zigs = [], fuzz = 0, fuzzBand = 0, rollBar = null;
  function glitch(seconds, strength) {
    if (calm || !on) return;
    if (!zigzags) makeZigzags();
    cancelAnimationFrame(glitchRun);
    var start = performance.now(), last = 0, n = Math.random() * zigzags | 0, way = Math.random() < 0.5 ? 1 : -1;
    var level = 1, holdTill = 0;
    // a bad one, sometimes: the frame hold slips too, and the dark bar
    // between two frames rolls through the picture
    var roll = strength > 0.5 && Math.random() < 0.4, rollFrom = Math.random() * 0.5;
    if (!rollBar) {
      rollBar = document.createElement('div');
      rollBar.style.cssText = 'position:absolute;left:0;right:0;height:8%;display:none;background:linear-gradient(transparent,rgba(0,0,0,.8) 35%,rgba(0,0,0,.8) 60%,rgba(255,255,255,.1) 72%,transparent)';
      glitchLayer.appendChild(rollBar);
    }
    box.classList.add('glitch');          // snow in the picture with it (see the styles, and grain)
    grain(true);
    swell(seconds, 0.05 * strength);
    (function run(now) {
      var k = (now - start) / (seconds * 1000);
      if (k >= 1) {
        glitchLayer.style.backdropFilter = '';
        rollBar.style.display = 'none';
        fuzz = 0;
        box.classList.remove('glitch');
        if (!snowy()) grain(false);
        return;
      }
      glitchRun = requestAnimationFrame(run);
      if (now - last < 30) return;        // about 30 changes a second
      last = now;
      n = (n + 1) % zigzags;
      // It comes in at once and dies away, in fits: the signal holds at one
      // level for a moment, then another, now and then nearly clean.
      if (now >= holdTill) {
        level = Math.random() < 0.15 ? 0.15 : 0.45 + Math.random() * 0.55;
        holdTill = now + 50 + Math.random() * 140;
      }
      var strong = strength * (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, 1.2)) * level;
      var z = zigs[n];
      fuzz = strong;
      fuzzBand = z.tear;
      rollBar.style.display = roll ? '' : 'none';
      if (roll) rollBar.style.top = (((rollFrom + k * 1.4) % 1.1) * 100 - 9) + '%';
      if (safari) return;
      z.shift.setAttribute('scale', (way * strong * 0.2).toFixed(4));
      // a fainter second picture a little to the side (the signal arriving
      // twice), and the colour drifting off the outlines
      var faint = 0.3 * strong;
      z.ghost.setAttribute('dx', (0.012 + 0.03 * strong).toFixed(4));
      z.both.setAttribute('k2', (1 - faint).toFixed(3));
      z.both.setAttribute('k3', faint.toFixed(3));
      z.red.setAttribute('dx', (way * 0.012 * strong).toFixed(4));
      // weak, the colour goes first; the picture washes out and flutters
      glitchLayer.style.backdropFilter = 'url(#tv-zig' + n + ') saturate(' + (1 - 0.8 * strong).toFixed(2) +
        ') contrast(' + (1 - 0.3 * strong).toFixed(2) + ') brightness(' + (1 + strong * (Math.random() * 0.35 - 0.08)).toFixed(2) + ')';
    })(start);
  }
  // and out of nowhere, every few minutes, a moment of it while watching
  var strayTimer = null;
  function strays() {
    clearTimeout(strayTimer);
    if (!on) return;
    strayTimer = setTimeout(function () {
      if (on && !document.hidden && onAir && onAir.classList.contains('live')) glitch(0.4 + Math.random() * 1.1, 0.35 + Math.random() * 0.5);
      strays();
    }, (120 + Math.random() * 300) * 1000);
  }
  // Every channel (the one on, and those playing out of sight, see ahead
  // below) gets its next video ready before the current one ends (a channel
  // of one video gets that one ready again): it is started out of sight,
  // silent, 15 seconds early, and swapped in when the timetable says, a
  // second before the end (see turnOf). So neither YouTube's end screen nor
  // its opening title, spinner or buttons is ever seen, and there is no gap.
  var standby = null;        // { frame, i, state, readyAt, silent, early } for the video waiting its turn
  var onAir = null;          // the player of the video on now
  var lastState = -1;        // what the player last said it was doing (3: loading)
  function post(frame, message) {
    if (frame && frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify(message), '*');
  }
  // A browser plays a video with sound only once the visitor has pressed or
  // clicked something on the page; before that, a player started silent is
  // started muted instead (see quietPlay). Safari, and every browser on an
  // iPhone or iPad, wants a click inside the player itself, which the
  // players here can't have, so there the TV starts muted: MUTE shows, and
  // VOL + asks for the sound.
  var pressed = false;
  ['keydown', 'mousedown', 'pointerdown', 'touchend'].forEach(function (type) {
    window.addEventListener(type, function () { pressed = true; }, true);
  });
  function touched() { return navigator.userActivation ? navigator.userActivation.hasBeenActive : pressed; }
  var clickForSound = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium\//.test(navigator.userAgent);
  function quietPlay(spot) {            // the browser wouldn't start it with sound: muted, then
    spot.silent = true;
    spot.early = !touched();            // (nothing pressed yet: the sound can come back once something is)
    post(spot.frame, { event: 'command', func: 'mute', args: [] });
    post(spot.frame, { event: 'command', func: 'playVideo', args: [] });
  }
  // A player muted that way, coming on: does it stay muted (the browser
  // would only stop it again), or can it have its sound?
  function keptQuiet(spot) { return !!spot.silent && (!spot.early || clickForSound); }
  // Whether the browser may still be holding a video back for its sound:
  // in Safari, always; anywhere else, only till the page is first pressed.
  // (Once it has been, a video stopping or slow to start is something
  // else: the browser catching up after saving memory, say. It is just
  // asked to go on, or started afresh, keeping its sound.)
  function soundMayBeHeld() { return clickForSound || !touched(); }
  function playerFrame(link, from, quiet) {
    var src = address(link, from);
    if (!src) return null;
    var frame = document.createElement('iframe');
    frame.tabIndex = -1;
    frame.allow = 'autoplay; encrypted-media';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    // A waiting video is started by hand at volume 0 rather than "muted":
    // YouTube remembers a mute and would start later videos silent too.
    frame.src = quiet ? src.replace('autoplay=1', 'autoplay=0') : src;
    fit(frame, link);
    return frame;
  }
  // The next video of channel c (item i of its list), started out of sight
  // and silent. Returns its { frame, ... }, or null.
  function nextPlayer(c, i) {
    var frame = playerFrame(CHANNELS[c][1][i], 0, true);
    if (!frame) return null;
    frame.className = 'standby';
    frame.setAttribute('aria-hidden', 'true');
    var next = { frame: frame, c: c, i: i, state: -1, readyAt: 0, silent: false, early: false };
    frame.addEventListener('load', function () {
      var nowOn = frame === onAir;     // (it had to take over before it had even loaded)
      post(frame, { event: 'listening', id: 2, channel: 'widget' });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onError'] });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onAutoplayBlocked'] });
      post(frame, { event: 'command', func: 'setVolume', args: [nowOn ? volume : 0] });
      post(frame, { event: 'command', func: 'playVideo', args: [] });
      if (nowOn && !muted) post(frame, { event: 'command', func: 'unMute', args: [] });
    });
    frameBox.appendChild(frame);
    return next;
  }
  // News from a next video getting ready. False if it has gone from YouTube
  // (its player is closed; the one after should be got ready instead).
  function heardNext(next, word) {
    if (word.event === 'onError') { gone[videoId(CHANNELS[next.c][1][next.i])] = true; next.frame.remove(); return false; }
    if (word.event === 'onAutoplayBlocked') { quietPlay(next); return true; }
    var state = word.info && word.info.playerState;
    if (typeof state === 'number') {
      next.state = state;
      if (state === 1 && !next.readyAt) next.readyAt = Date.now();
    }
    return true;
  }
  function prepareNext(i) { standby = nextPlayer(channel, i); }
  // In a background tab the browser won't start a newly made player until
  // you come back, so there the next video is loaded into the player that is
  // already running, which carries on. (That can show YouTube's loading
  // spinner for a moment, but nobody is looking.)
  var changedAt = 0;         // when the video was last changed this way
  function carryOn(to) {               // to: { i, t } to jump to; otherwise the next video, from its start
    var links = CHANNELS[channel][1];
    var next = to || { i: following(channel, item), t: 0 };
    var video = videoId(links[next.i]);
    if (standby) { standby.frame.remove(); standby = null; }
    if (onAir) fit(onAir, links[next.i]);
    changedAt = Date.now();
    liveT = -Infinity;
    if (next.i === item) tell('seekTo', [next.t, true]);
    else if (video) tell('loadVideoById', [video, next.t]);
    item = next.i;
  }
  // The next video takes over this many seconds before the one on ends: the
  // moment it takes to go back to its start and be seen playing from there
  // (the one ending plays on meanwhile: see swapIn).
  var TAKE_OVER = 0.6;
  var CLEAR = 2;             // seconds it plays on from its start, out of sight, before its picture comes (see swapIn)
  var rewinding = null;      // { frame, old, next, timer }: a next video just taken over, not yet seen at its start (see swapIn)
  function rewound() {                  // it is: up comes its picture and sound, and the one before goes
    if (!rewinding) return;
    var frame = rewinding.frame, next = rewinding.next;
    dropOld();
    if (frame !== onAir) return;
    if (on) { frame.classList.add('live'); lightUp(); }
    soundOf(next);
  }
  function notRewound() {               // not seen at its start in time: it comes on as a channel tuned to does
    if (!rewinding) return;
    var frame = rewinding.frame, next = rewinding.next;
    dropOld();
    if (frame !== onAir) return;
    tuning = true;
    playingSince = 0;
    soundOf(next);
  }
  function dropOld() {                  // (also when the channel is left, or the set switched off, meanwhile)
    if (!rewinding) return;
    clearTimeout(rewinding.timer);
    rewinding.old.remove();
    rewinding = null;
  }
  function swapIn() {                   // the waiting video takes over, from its start
    var old = onAir, next = standby;
    // (one not yet playing for a moment shows once it is, as a channel just tuned to does)
    // (one sent back to its start out of sight is ready sooner: it had been
    // playing long before, and only jumped back a little)
    var ready = next.state === 1 && next.readyAt && Date.now() - next.readyAt > (next.rewound ? 2800 : settle());
    standby = null;
    onAir = next.frame;
    mustMove = false;
    liveT = -Infinity;
    liveMovedAt = ready ? Date.now() : 0;
    // Seamless, when it can be: sent back to its start a few seconds ago,
    // out of sight (see the messages below), it has been playing on from
    // there since, long enough for anything YouTube put over it to have
    // gone. So it just comes on as the one before ends: no jump back now,
    // nothing to wait for, no snow. (It is seen from a few seconds in.)
    var straight = ready && !!next.rewound;
    if (!straight) post(next.frame, { event: 'command', func: 'seekTo', args: [0, true] });
    post(next.frame, { event: 'command', func: 'playVideo', args: [] });     // (in case it had run to its end meanwhile)
    // It has been playing out of sight, silent, for a while, so it is sent
    // back to its start, and its picture and sound come on once it is seen
    // playing on from there (see rewound), not before. Till then the video
    // ending stays up, sound and all, playing out its last moment (this is
    // started a little before its end, for that: see TAKE_OVER), rather
    // than a glimpse of the new one from further in, YouTube's spinner
    // while it jumps back, or the old one's own end screen. Should it not
    // be seen there in time, it comes on as a channel tuned to does, the
    // snow covering the wait.
    next.frame.className = '';
    var holding = false;
    if (ready && old && !straight) {
      dropOld();
      rewinding = { frame: next.frame, old: old, next: next, timer: setTimeout(notRewound, 2850) };
      old = null;
      holding = true;
    } else if (ready) next.frame.className = 'live';
    if (ready) lightUp();
    playingSince = ready ? Date.now() - 2 * SETTLE : next.state === 1 && next.readyAt || 0;
    liveSince = next.state === 1 && next.readyAt || 0;
    tuning = !ready;
    // (one playing, only just started, is running all the same: it is shown
    // once YouTube's button has cleared; one not yet playing is watched)
    if (!ready) { lastState = next.state; running = next.state === 1; watch(); }
    clearTimeout(hideTimer);
    hideTimer = null;
    next.frame.removeAttribute('aria-hidden');
    next.frame.title = CHANNELS[channel][0];
    if (old) old.remove();
    item = next.i;
    if (!holding) soundOf(next);
  }
  function soundOf(next) {              // the sound of a video just taken over (should the browser stop it for that, it goes on silent: see the messages below)
    if (!muted && !keptQuiet(next)) { soundBack(); return; }
    if (!muted) say('MUTE  (VOL +)', true, true);
    muted = true;
    tell('mute');
    tell('setVolume', volume);
  }

  // Like real broadcasts, the channels go on whether anyone watches or not.
  // With the set on, the channels near the one on (NEAR each way) are kept
  // playing too: silent and out of sight, each at what it has on now, and
  // each getting its next video ready before the end, the same as the one
  // on. Flipping to one just brings it on, at once: no wait for YouTube to
  // start, so no dark moment and none of its buttons. The channel left
  // behind carries on out of sight, ready to flip back to, and the nearest
  // one on along the way not yet going is started at once, so flipping on
  // and on finds them ready. They are all started together; until one has
  // had a moment to start, flipping to it shows dark.
  // (Not while the TV is tucked away.) On a computer that is every channel,
  // each player being small (see sizePlayers); on a phone or tablet, where
  // data and battery count for more, only those near the one on, the
  // further ones being left until the set comes near them.
  //
  // Switched off, the channel it is on carries on the same way, silent and
  // out of sight, for as long as the page is open, so switching back on
  // brings it straight back, at whatever it has got to by then.
  //
  // Getting ready: the moment the page opens, while the enter screen is up,
  // the channel the set is on and those near it (on a computer, all of
  // them) are started the same way with the set still off, all together, so
  // switching on (or coming in, which switches it on) brings the channel on
  // at once, its picture lighting up as the tube warms, YouTube's start long
  // over. Coming in without the TV, or still being on the enter screen two
  // minutes on, lets the others go.
  //
  // (None of it while the page is in a background tab, where nobody sees
  // it, or when the browser asks to save data. Coming back to the page, the
  // set picks up wherever its channels have got to, by the clock.)
  var ahead = {};            // channel number: { frame, i, state, readyAt, changedAt, fixedAt, fixes, silent, early, next }
  var aheadTimer = null;
  var getReady = false, readyTimer = null;
  function wantAhead() { return !document.hidden && !(navigator.connection && navigator.connection.saveData); }
  var NEAR = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 2   // (a touch screen)
    : Math.floor(CHANNELS.length / 2);                                          // (all of them)
  function keepAhead(k) {
    if (retired) return false;          // (on the main page, let in: no TV, see toLogo)
    var n = CHANNELS.length;
    if (!CHANNELS[k][1].length || Math.min((k - channel + n) % n, (channel - k + n) % n) > NEAR) return false;
    return on ? open && k !== channel : getReady || k === channel;
  }
  function covered(k) { return !!ahead[k] || (k === channel && !!onAir); }   // (it has a player already)
  function apart(k) {                   // how far channel k is from the one on (up before down)
    var n = CHANNELS.length, up = (k - channel + n) % n, down = (channel - k + n) % n;
    return up <= down ? up * 2 : down * 2 + 1;
  }
  // first: a channel to get ready straight away; wait: how long the rest wait
  function arrangeAhead(first, wait) {
    clearTimeout(aheadTimer);
    var list = [];
    if (wantAhead()) {
      for (var k = 0; k < CHANNELS.length; k++) if (keepAhead(k)) list.push(k);
      list.sort(function (a, b) { return apart(a) - apart(b); });
    }
    for (var c in ahead) if (list.indexOf(+c) < 0) letAheadGo(+c);
    if (!on) first = list[0];           // (getting ready: all of them at once, the channel the set is on first)
    if (list.indexOf(first) >= 0 && !covered(first)) prepareAhead(first);
    // the rest all together: at once with the set off, otherwise a moment
    // later, once the channel on has got going
    function rest() {
      if (!wantAhead()) return;
      for (var j = 0; j < list.length; j++) if (keepAhead(list[j]) && !covered(list[j])) prepareAhead(list[j]);
    }
    if (!on) rest();
    else aheadTimer = setTimeout(rest, wait === undefined ? 2500 : wait);
  }
  function prepareAhead(c) {
    var links = CHANNELS[c][1], now = onNow(c);
    if (gone[videoId(links[now.i])]) return;      // (none of its videos left)
    var frame = playerFrame(links[now.i], now.t, true);
    if (!frame) return;
    frame.className = 'ahead';
    frame.setAttribute('aria-hidden', 'true');
    ahead[c] = { frame: frame, i: now.i, state: -1, readyAt: 0, changedAt: 0, fixedAt: 0, fixes: 0, silent: false, early: false, next: null, lastT: -Infinity, movedAt: 0 };
    frame.addEventListener('load', function () {
      // (flipped to before it had even loaded: its sound, unless that is
      // still to come as the set warms up, see bringOn)
      var withSound = frame === onAir && soundHeld !== frame && !muted;
      post(frame, { event: 'listening', id: 3, channel: 'widget' });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onError'] });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onAutoplayBlocked'] });
      post(frame, { event: 'command', func: 'setVolume', args: [withSound ? volume : 0] });
      post(frame, { event: 'command', func: 'playVideo', args: [] });
      if (withSound) post(frame, { event: 'command', func: 'unMute', args: [] });
    });
    frameBox.appendChild(frame);
  }
  function heardAhead(c, word) {        // news from a channel playing out of sight
    var spot = ahead[c], links = CHANNELS[c][1], info = word.info;
    if (word.event === 'onError') {     // its video has gone from YouTube: what it shows instead (see stand)
      gone[videoId(links[spot.i])] = true;
      var instead = onNow(c);
      if (gone[videoId(links[instead.i])]) letAheadGo(c); else aheadTo(c, instead);
      return;
    }
    if (word.event === 'onAutoplayBlocked') { quietPlay(spot); return; }
    if (!info || typeof info !== 'object') return;
    if (typeof info.playerState === 'number') {
      spot.state = info.playerState;
      if (spot.state === 1 && !spot.readyAt) spot.readyAt = Date.now();
      if (spot.state !== 1) spot.readyAt = 0, spot.unsettled = false;   // (it starts afresh, out of sight, as usual)
    }
    if (typeof info.currentTime === 'number') {   // (when it was last seen moving on: see bringOn)
      if (spot.state === 1 && info.currentTime > spot.lastT && info.currentTime - spot.lastT < 3) {
        spot.movedAt = Date.now();
        // (one that went on again without saying so is playing from now: see stepAside)
        if (!spot.readyAt) spot.readyAt = spot.movedAt;
      }
      spot.lastT = info.currentTime;
    }
    if (Date.now() - spot.changedAt < 3000) return;
    if (spot.state === 0) { aheadNext(c); return; }
    if (spot.state === 1 && typeof info.currentTime === 'number') {
      // kept to the timetable (see onNow; less and less often if it can't keep up)
      if (Date.now() - spot.fixedAt > 3000 * (1 + Math.min(spot.fixes, 10))) {
        if (inStep(c, spot.i, info.currentTime, 1)) spot.fixes = 0;
        else { spot.fixes++; aheadTo(c, onNow(c)); return; }
      }
      var left = leftOf(c, spot.i, info.currentTime);
      if (left < 15 && !spot.next) spot.next = nextPlayer(c, following(c, spot.i));
      if (left < 0.25) aheadNext(c);
    }
  }
  function aheadTo(c, to) {             // a channel out of sight put where the timetable has it: { i, t }
    var spot = ahead[c], links = CHANNELS[c][1];
    spot.fixedAt = Date.now();
    if (to.i === spot.i) { post(spot.frame, { event: 'command', func: 'seekTo', args: [to.t + 0.5, true] }); return; }
    if (spot.next) { spot.next.frame.remove(); spot.next = null; }
    spot.i = to.i;
    spot.changedAt = Date.now();
    spot.readyAt = 0;
    spot.unsettled = false;
    fit(spot.frame, links[to.i]);
    post(spot.frame, { event: 'command', func: 'loadVideoById', args: [videoId(links[to.i]), to.t + 0.5] });
  }
  function aheadNext(c) {               // its video is over (or gone): the next comes on
    var spot = ahead[c], links = CHANNELS[c][1], next = spot.next;
    spot.next = null;
    spot.changedAt = Date.now();
    if (next) {                         // already going out of sight: it takes over, from its start
      spot.frame.remove();
      spot.frame = next.frame;
      spot.frame.className = 'ahead';
      spot.i = next.i;
      spot.state = next.state;
      // (sent back to its start, it goes on afresh: YouTube's button may
      // come up over it again for a moment, so it counts from now)
      spot.readyAt = next.state === 1 ? Date.now() : 0;
      spot.unsettled = false;
      spot.silent = next.silent;
      spot.early = next.early;
      spot.lastT = -Infinity;
      spot.movedAt = next.state === 1 ? Date.now() : 0;
      post(spot.frame, { event: 'command', func: 'seekTo', args: [0, true] });
      post(spot.frame, { event: 'command', func: 'playVideo', args: [] });
    } else {                            // none: the next, in the same player
      spot.i = following(c, spot.i);
      spot.readyAt = 0;
      spot.unsettled = false;
      spot.lastT = -Infinity;
      fit(spot.frame, links[spot.i]);
      post(spot.frame, links.length === 1 ? { event: 'command', func: 'seekTo', args: [0, true] }
        : { event: 'command', func: 'loadVideoById', args: [videoId(links[spot.i]), 0] });
    }
  }
  function letAheadGo(c) {
    var spot = ahead[c];
    if (!spot) return;
    spot.frame.remove();
    if (spot.next) spot.next.frame.remove();
    delete ahead[c];
  }
  function stepAside(from) {            // the channel being left (or switched off) carries on out of sight
    dropOld();
    var frame = onAir, next = standby;
    clearTimeout(rampTimer);
    onAir = null;
    standby = null;
    // (one that hadn't even started yet is simply closed: it is got ready
    // again properly, out of sight and silent, if it's still wanted)
    if (!frame || !wantAhead() || !keepAhead(from) || lastState !== 1) {
      if (frame) frame.remove();
      if (next) next.frame.remove();
      return;
    }
    post(frame, { event: 'command', func: 'setVolume', args: [0] });
    frame.className = 'ahead';
    frame.setAttribute('aria-hidden', 'true');
    // (it takes its next video along, if that was already getting ready)
    // It has been playing since it was seen to start, so if it is come
    // back to soon, YouTube's button may still be fading over it (see
    // bringOn). One asked to go on again and not yet seen moving (see the
    // return to the page, below) isn't known to be playing at all.
    var since = mustMove ? 0 : playingSince || Date.now();
    // Left before its picture was even up (flipped on from while the snow
    // still hid YouTube's button over it): its time out of sight isn't
    // counted on for that button to clear, so if it is come back to, the
    // snow covers it again for the full wait, counted from then.
    var unsettled = !frame.classList.contains('live');
    ahead[from] = { frame: frame, i: item, state: 1, readyAt: since, unsettled: unsettled, changedAt: changedAt, fixedAt: stepFixAt, fixes: stepFixes, silent: muted, early: false, next: next, lastT: liveT, movedAt: liveMovedAt };
  }
  // soundAfter: milliseconds till its sound comes (rising) as the set is switched on;
  // recheck: the set is being switched on after a while (see below)
  function bringOn(spot, soundAfter, recheck) {  // a channel kept playing out of sight comes on
    dropOld();
    delete ahead[channel];
    clearTimeout(tuneTimer);
    clearTimeout(hideTimer);
    hideTimer = null;
    snowOn(false);
    if (standby) standby.frame.remove();
    standby = spot.next;                // (its next video, if already getting ready)
    onAir = spot.frame;
    item = spot.i;
    changedAt = spot.changedAt;
    stepFixAt = spot.fixedAt;
    stepFixes = spot.fixes;
    lastState = spot.state;
    // It shows at once if it was seen moving on just now. Switched on after
    // a while, though (or one not heard moving on lately), it may have been
    // stopped in the meantime without saying so, by the browser, say, with
    // YouTube's button left showing over it. Then the glass stays dark, the
    // player is asked to go on, and the picture comes once it is seen moving
    // on (and, if it only started a moment ago, once YouTube's button has
    // faded: see liveSince); a set being switched on goes on warming up till
    // then (see lightUp). (See watch() for one that doesn't.)
    liveT = spot.lastT === undefined ? -Infinity : spot.lastT;
    liveMovedAt = spot.movedAt || 0;
    // (one left before its picture was up, come back to soon: see stepAside)
    if (spot.unsettled && spot.readyAt && Date.now() - spot.readyAt > 15000) spot.unsettled = false;
    liveSince = spot.state === 1 && (spot.unsettled ? Date.now() : spot.readyAt) || 0;
    mustMove = spot.state === 1 && (!!recheck || Date.now() - liveMovedAt > 1500);
    running = spot.state === 1 && !mustMove;
    // (one still starting shows once it plays, as usual; one only just
    // started, once YouTube's button over it has cleared: see SETTLE)
    var ready = running && spot.readyAt && !spot.unsettled && Date.now() - spot.readyAt > settle();
    playingSince = ready ? Date.now() - 2 * SETTLE : running ? (spot.unsettled ? Date.now() : spot.readyAt) : 0;
    tuning = !ready;
    onAir.className = ready ? 'live' : '';
    if (ready) lightUp();
    onAir.removeAttribute('aria-hidden');
    onAir.title = CHANNELS[channel][0];
    muted = false;
    silentTry = 0;
    if (!running) tell('playVideo');
    // the sound cuts out for a split second while the set retunes
    var frame = onAir, at = Date.now();
    soundHeld = frame;
    setTimeout(function () {
      if (soundHeld === frame) soundHeld = null;
      if (onAir !== frame || !on) return;
      // (not if turned up by hand meanwhile, or gone on silent meanwhile
      // because the browser wouldn't let it have its sound: see the messages)
      if (soundBackAt <= at && !muted) {
        if (keptQuiet(spot)) { muted = true; tell('setVolume', volume); say('MUTE  (VOL +)', true, true); }
        else soundBack(soundAfter ? 400 : 0);
      }
      if (!running) tell('playVideo');  // (in case the browser held it back out of sight)
    }, soundAfter || 150);
    if (ready) comeIn(); else watch();
  }
  var soundHeld = null;      // the player on whose sound is still to come (see above)
  window.addEventListener('message', function (event) {
    if (typeof event.data !== 'string') return;
    var word;
    if (standby && event.source === standby.frame.contentWindow) {
      try { word = JSON.parse(event.data); } catch (e) { return; }
      if (!heardNext(standby, word)) {             // a video that has gone: line up the one after
        var after = following(channel, standby.i);
        standby = null;
        if (after !== item) prepareNext(after);
      }
      return;
    }
    for (var c in ahead) {
      var spot = ahead[c];
      if (event.source === spot.frame.contentWindow) {
        try { heardAhead(+c, JSON.parse(event.data)); } catch (e) {}
        return;
      }
      if (spot.next && event.source === spot.next.frame.contentWindow) {
        try { word = JSON.parse(event.data); } catch (e) { return; }
        if (!heardNext(spot.next, word)) {         // (the same, out of sight)
          var then = following(+c, spot.next.i);
          spot.next = then !== spot.i ? nextPlayer(+c, then) : null;
        }
        return;
      }
    }
    var frame = onAir;
    if (!frame || event.source !== frame.contentWindow) return;
    var state;
    try { var data = JSON.parse(event.data); state = data.info && data.info.playerState; } catch (e) { return; }
    if (data.event === 'onAutoplayBlocked') { if (!running && !silentTry) silent(); return; }
    // (a browser that pauses a video whose sound is turned back on without
    // a click inside it: silent again, and say so. Where that can't be why,
    // see soundMayBeHeld, it is asked to go on, and only one that stops
    // again at once is taken to be that after all.)
    if (state === 2 && Date.now() - soundBackAt < 1500) {
      var again = Date.now() - pausedAt < 5000;
      soundBackAt = 0;
      if (soundMayBeHeld() || again) {
        silent();
        silentTry = 0;
        say('MUTE  (VOL +)', true, true);
      } else {
        pausedAt = soundBackAt = Date.now();
        tell('playVideo');
      }
    }
    if (data.event === 'onError' && on && CHANNELS[channel] && CHANNELS[channel][1].length > 1) {
      // this video has gone from YouTube: what the channel shows instead (see stand)
      gone[videoId(CHANNELS[channel][1][item])] = true;
      var instead = onNow();
      if (gone[videoId(CHANNELS[channel][1][instead.i])]) { tune(); return; }   // (none left: see tune)
      if (document.hidden) { carryOn(instead); return; }
      tune(true);
      return;
    }
    var info = data.info;
    if (typeof state === 'number') lastState = state;
    heardAt = Date.now();
    if (lastState === 1 && data.info) {
      // (alive: it says it is playing, or gives its clock; not just its
      // volume, which even a player that is stuck answers)
      var clock = data.info.currentTime;
      if (state === 1 || typeof clock === 'number') aliveAt = heardAt;
      if (rewinding && rewinding.frame === frame && lastState === 1 && typeof clock === 'number' && clock >= CLEAR && clock < CLEAR + 1.5) rewound();   // (playing on from there, not still loading)
      if (typeof clock === 'number') {
        // (moving on as a playing video does, not jumping: a jump is a seek)
        if (clock > liveT && clock - liveT < 3) {
          // seen going: up it comes, at once if it has been going a while;
          // one that had stopped and has only just gone on again, or that
          // only started a moment ago out of sight (a set switched on just
          // after the page opened, say), once YouTube's button has faded
          if (mustMove) {
            mustMove = false;
            running = true;
            tuning = true;
            playingSince = heardAt - liveMovedAt > 1500 ? heardAt : Math.min(liveSince || heardAt, heardAt);
          }
          liveMovedAt = heardAt;
        }
        liveT = clock;
      }
    }
    showPicture(frame);
    if (info && on && CHANNELS[channel]) {          // note what is on and how far in
      var links = CHANNELS[channel][1], link = links[item];
      // The length of a video not listed, as YouTube gives it (not just after
      // the video was changed inside the same player: for a moment it still
      // gives the old video's).
      if (info.duration > 0 && !listed(link) && Date.now() - changedAt > 5000) learned[link] = info.duration;
      // Kept to the timetable (see onNow). (Not just after the video was
      // changed inside the same player: for a moment it may still give the old
      // one's time.) Once the picture is up, where putting it right can be
      // seen, with more leeway and only now and then; out of sight, less and
      // less often if the connection just can't keep up.
      if (state === 1 && typeof info.currentTime === 'number' && Date.now() - changedAt > 3000) {
        var shown = frame.classList.contains('live') && !document.hidden;
        if (Date.now() - stepFixAt > (shown ? 20000 : 3000 * (1 + Math.min(stepFixes, 10)))) {
          if (inStep(channel, item, info.currentTime, shown ? 4.5 : 1)) stepFixes = 0;   // (a video just come on is a few seconds in already: see swapIn)
          else { keepStep(); return; }
        }
      }
      if (Date.now() - changedAt > 3000) {
        var left = typeof info.currentTime === 'number' ? leftOf(channel, item, info.currentTime) : Infinity;
        if (document.hidden) {                       // nobody is looking: see carryOn()
          if (left < 0.25 || state === 0) carryOn();
          return;
        }
        var ready = standby && standby.readyAt && Date.now() - standby.readyAt > 2800;
        if (left < 15 && !standby && running) prepareNext(following(channel, item));
        // (the next, playing out of sight, is sent back to its start a few
        // seconds before it comes on, so the jump back as it does is only a
        // short one, over what it has just played and so has loaded: see
        // swapIn. Should that first jump back have it load for a moment,
        // with YouTube's button over it, that clears out of sight: it counts
        // as just started from there.)
        if (left < TAKE_OVER + 3 && standby && standby.state === 1 && !standby.rewound) {
          standby.rewound = true;
          standby.readyAt = Date.now();
          post(standby.frame, { event: 'command', func: 'seekTo', args: [0, true] });
        }
        if (ready && (left < TAKE_OVER || state === 0)) { swapIn(); return; }
        if (state === 0 && standby) { swapIn(); return; }   // (not quite ready: it shows once it plays)
        if (state === 0) { tune(true); return; }     // ended with nothing ready: a moment of dark, then the next
      }
    }
    if (state === 1 && !running) {
      running = true;
      if (!mustMove) clearTimeout(tuneTimer);   // (one still to be seen moving on stays watched)
      if (silentTry) {                  // it was tried silent (see watch())
        if (Date.now() - silentTry < 3000) say('MUTE  (VOL +)', true, true);
        else soundBack();
        silentTry = 0;
      }
    }
  });
  // The video on has got out of step with the timetable (fallen behind on a
  // slow connection, say, or the computer slept): put back where it should
  // be. Inside the same video it is moved along (to half a second ahead, for
  // the moment it takes to load from there); another video is retuned to (a
  // moment of dark, then the picture) if someone is looking, otherwise loaded
  // quietly into the running player.
  var stepFixAt = 0, stepFixes = 0;    // when it was last put back in step; how many times running
  function keepStep() {
    var want = onNow();
    stepFixAt = Date.now();
    stepFixes++;
    if (want.i === item) tell('seekTo', [want.t + 0.5, true]);
    else if (document.hidden) carryOn(want);
    else tune(true);
  }
  function tune(next) {                 // next: the channel is moving on to its next video
    clearTimeout(tuneTimer);
    clearTimeout(hideTimer);
    hideTimer = null;
    playingSince = 0;
    liveSince = 0;
    tuning = true;
    dropOld();
    if (onAir) { onAir.remove(); onAir = null; }
    if (standby) { standby.frame.remove(); standby = null; }
    lastState = -1;
    running = false;
    mustMove = false;
    liveT = -Infinity;
    silentTry = 0;
    var wasMuted = muted;
    muted = false;
    if (!on) { arrangeAhead(); snowOn(false); osd.textContent = ''; return; }
    if (!CHANNELS.length) { snowOn(true); say('NO SIGNAL', true); return; }
    if (!next) say((channel < 9 ? '0' : '') + (channel + 1));
    // Snow only where there is no station. A channel that isn't already
    // playing out of sight (see ahead) needs a moment to start: the glass
    // stays dark till then.
    var links = CHANNELS[channel][1];
    snowOn(!links.length);
    if (!links.length) { flipGlitch = false; return; }
    var now = onNow();
    // (moving on from a video that has just ended, a moment before the
    // timetable does: the one after it, from its start)
    if (next && now.i === item && (!turnOf(links[item]) || turnOf(links[item]) - now.t < 3)) now = { i: following(channel, item), t: 0 };
    // (none of the channel's videos left on YouTube: an empty channel)
    if (gone[videoId(links[now.i])]) { snowOn(true); say('NO SIGNAL', true); flipGlitch = false; return; }
    item = now.i;
    stepFixAt = 0;
    stepFixes = 0;
    var src = address(links[item], now.t);
    if (!src) { snowOn(true); say('NO SIGNAL', true); return; }
    var frame = document.createElement('iframe');
    frame.title = CHANNELS[channel][0];
    fit(frame, links[item]);
    onAir = frame;
    frame.tabIndex = -1;
    frame.allow = 'autoplay; encrypted-media';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = src;
    frame.addEventListener('load', function () {
      frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
      post(frame, { event: 'command', func: 'addEventListener', args: ['onError'] });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onAutoplayBlocked'] });
      if (frame !== onAir) return;     // (flipped away from already)
      tell('setVolume', volume);
      tell('playVideo');
      if (next && wasMuted) { muted = true; tell('mute'); }
      else tell('unMute');             // YouTube may have remembered an old mute
      watch();
    });
    frameBox.appendChild(frame);
  }
  // Sound. Some browsers (Safari, for one) won't let a video start with
  // sound until you click inside it. YouTube says when that happens, and
  // the video is started silent at once: MUTE shows, and VOL + brings the
  // sound back. A video can also just be slow to start (still loading, or
  // YouTube showing an advert first), and that is not a reason to take its
  // sound away. So a video that hasn't started after 5 seconds is asked
  // again, with sound, and only one still not going 5 seconds after that is
  // tried silent. If that is what gets it going (straight away), sound
  // really was the trouble; if it starts later, it was only slow, and its
  // sound goes straight back on. (No waiting is counted while the page is in
  // a background tab, where browsers hold videos back until you return, or
  // while the video is loading.)
  var silentTry = 0;         // when the video on now was tried silent (0: it wasn't)
  var pausedAt = 0;          // when it last stopped just as its sound came back (see the messages)
  var soundBackAt = 0;       // when its sound was last turned back on
  var freshAt = 0;            // when a channel brought on last had to be started afresh (see watch)
  function watch() {
    var waits = 0, asked = false, asks = 0, from = Date.now();
    silentTry = 0;
    (function check() {
      tuneTimer = setTimeout(function () {
        if (running && !mustMove) return;
        if (document.hidden || (lastState === 3 && ++waits < 4)) { check(); return; }
        // One brought on that still hasn't been seen moving on (see bringOn):
        // if it says it is playing, it is playing something that doesn't move
        // its clock on (an advert, say), so up it comes; if it is silent or
        // stopped, it is started afresh, in a new player (not over and over).
        if (mustMove && aliveAt >= from) { mustMove = false; running = true; playingSince = Date.now() - 2 * SETTLE; showPicture(onAir); return; }
        if (mustMove && Date.now() - freshAt > 60000) { freshAt = Date.now(); tune(); return; }
        if (!asked) { asked = true; tell('playVideo'); check(); return; }
        // (where the browser can't be holding it back for its sound, see
        // soundMayBeHeld, it is only slow: it is asked again, and if it
        // still hasn't started half a minute on, started afresh, in a new
        // player, once a minute at most)
        if (soundMayBeHeld()) { silent(); return; }
        if (++asks > 4 && Date.now() - freshAt > 60000) { freshAt = Date.now(); tune(); return; }
        tell('playVideo');
        check();
      }, 5000);
    })();
  }
  function silent() {                   // start the video on now without sound
    clearTimeout(tuneTimer);
    clearTimeout(rampTimer);
    silentTry = Date.now();
    muted = true;
    tell('mute');
    tell('playVideo');
  }
  var rampTimer = null;
  function soundBack(rise) {            // rise: milliseconds for it to come up over (a set warming up)
    clearTimeout(rampTimer);
    muted = false;
    soundBackAt = Date.now();
    if (!rise) { tell('setVolume', volume); tell('unMute'); return; }
    var step = 0;
    (function up() {
      step++;
      tell('setVolume', Math.round(volume * step / 4));
      if (step === 1) tell('unMute');
      if (step < 4) rampTimer = setTimeout(up, rise / 4);
    })();
  }
  var awayTimer = null;
  function show() {
    box.classList.toggle('open', open);
    box.classList.toggle('on', on);
    box.classList.toggle('big', big);
    // Tucked away, the glass is off the screen, where a browser stops
    // drawing another site's frames: a player that started there would be
    // slid out with YouTube's button still over it. So once the set has
    // slid away its glass, players and all, is kept on the page, unseen
    // (.away in style.css), and put back as it is slid out.
    clearTimeout(awayTimer);
    if (open) box.classList.remove('away');
    else if (!box.classList.contains('away')) awayTimer = setTimeout(function () { box.classList.add('away'); }, 400);
    hideButton.setAttribute('aria-expanded', open);
    hideButton.textContent = open ? '‹' : '›';
    hideButton.title = open ? 'Tuck away' : 'Slide out';
    powerButton.setAttribute('aria-pressed', on);
    [].forEach.call(set.querySelectorAll('.tv-panel button'), function (b) { b.tabIndex = open ? 0 : -1; });
    leftDock.layout();
    arrangeAhead();
    announce();
  }
  // Tells the page which channel the set is on (and whether it is on), for
  // the chat: a 'tv-channel' event, only when that changes.
  var told = '';
  function announce() {
    var now = (channel + 1) + (on ? ' on' : ' off');
    if (now === told || !CHANNELS.length) return;
    told = now;
    window.tvNow = { number: channel + 1, name: CHANNELS[channel][0], on: on };   // (for a script loaded after this one)
    document.dispatchEvent(new CustomEvent('tv-channel', { detail: window.tvNow }));
  }
  // What the set is showing just now, for the chat's characters (tv/tv.js):
  // { video, advert }, or null while it is off or on an empty channel
  var ADVERTS = KIDS_ADS.concat(TEEN_ADS);
  window.tvWhatsOn = function () {
    if (!on || !CHANNELS.length || !CHANNELS[channel][1].length) return null;
    var now = onNow(), link = CHANNELS[channel][1][now.i];
    // (t: how far in it is, of length seconds: for which still of it to show them)
    return { video: videoId(link), advert: ADVERTS.indexOf(link) >= 0, t: Math.round(now.t), length: lengthOf(link) };
  };
  var backTimer = null;
  document.addEventListener('visibilitychange', function () {
    // (out of sight the other channels are let go; back on the page they
    // are got going again at once, so one flipped to soon after is ready,
    // or nearly)
    arrangeAhead(undefined, 300);
    // (and, as just after the page opens, they all start at once, from
    // nothing: their buttons are given longer to clear, see settle)
    if (!document.hidden) rushUntil = Math.max(rushUntil, Date.now() + 20000);
    clearTimeout(backTimer);
    if (document.hidden || !on || !onAir) return;
    // back on the page with the set on, and its channel was stopped while
    // the page was away (by the browser, say): it is asked to go on, and
    // shows once it does
    if (lastState === 2) { tuning = true; playingSince = 0; tell('playVideo'); return; }
    // One that says it is still playing is heard moving on again within a
    // moment. If it isn't, it stopped meanwhile without saying so, with
    // YouTube's button showing over it: the glass goes dark till it goes on
    // again (as when the set is switched on after a while, see bringOn).
    var frame = onAir, at = Date.now();
    backTimer = setTimeout(function () {
      if (onAir !== frame || !on || document.hidden || lastState !== 1 || mustMove || liveMovedAt >= at) return;
      mustMove = true;
      running = false;
      playingSince = 0;
      frame.classList.remove('live');
      tell('playVideo');
      clearTimeout(tuneTimer);
      watch();
    }, 700);
  });
  // Switching on: an old tube has to warm up, so the picture lights up slowly
  // out of the dark glass over a few seconds, dim at first, then up to full
  // brightness. A set switched off only a moment ago is still warm and comes
  // straight back; it cools over about a minute. (The page noting when it
  // was last switched off, or shut with the TV on, is how it knows.)
  // It lights (.lit) once it has warmed AND there is a picture for it to
  // show: the channel playing, past YouTube's button (see showPicture), or
  // snow. A channel still starting up, as one may be just after the page
  // has opened, keeps the glass dark, still warming, till then, as an old
  // set could take a while: its sound may come first, as it often did.
  // (After 12 seconds it lights all the same, picture or not.)
  var offAt = 0, warmUntil = 0;
  var heatedAt = 0, warmFor = 0, lightTimer = null;
  function lightUp() {
    if (!on || box.classList.contains('lit')) return;
    clearTimeout(lightTimer);
    var early = heatedAt - Date.now();
    if (early > 0) { lightTimer = setTimeout(lightUp, early); return; }
    var showing = box.classList.contains('snow') || !!(onAir && onAir.classList.contains('live'));
    if (!showing && early > -12000) { lightTimer = setTimeout(lightUp, 12000 + early); return; }
    box.classList.add('lit');
    warmUntil = Date.now() + warmFor * 1000;
    // (the channel number, drawn by the tube, is on show from now: see say)
    if (osd.textContent && !osdStays) {
      clearTimeout(osdTimer);
      osdTimer = setTimeout(function () { osd.textContent = ''; }, 2500 + warmFor * 1000);
    }
  }
  try { offAt = parseInt(localStorage.getItem('tvOffAt'), 10) || 0; } catch (e) {}
  function switchedOff() {
    offAt = Date.now();
    try { localStorage.setItem('tvOffAt', offAt); } catch (e) {}
  }
  window.addEventListener('pagehide', function () { if (on) switchedOff(); });
  function power(to, quiet) {          // quiet: no clunk (going off as it is put away)
    if (on === to) return;
    on = to;
    clearTimeout(offTimer);
    box.classList.remove('closing');
    if (on) {
      var away = offAt ? Math.max(0, Date.now() - offAt) / 1000 : Infinity;
      var heat = Math.exp(-away / 25);
      var wait = 0.9 - 0.85 * heat, warm = 2.8 - 2.45 * heat;     // seconds: 0.9 + 2.8 from cold
      box.style.setProperty('--warm', warm.toFixed(2) + 's');
      box.classList.remove('lit');
      heatedAt = Date.now() + wait * 1000;
      warmFor = warm;
      warmUntil = heatedAt + warm * 1000;       // (later if it has to wait for its picture: see lightUp)
      lightUp();
      flipGlitch = false;
      powerSound(true, heat, away);
      getReady = false;                 // (from now on the usual rules: see ahead)
      clearTimeout(readyTimer);
      // The channel has been going all along, out of sight (see ahead): it
      // comes straight on, at whatever it has got to, and its sound rises as
      // the tube begins to glow.
      var going = !!onAir, waiting = ahead[channel];
      if (going) {                      // (on again before it had even finished going off)
        say((channel < 9 ? '0' : '') + (channel + 1));
        if (muted) { tell('setVolume', volume); say('MUTE  (VOL +)', true, true); }
        else soundBack(300);
      } else {
        // (one that has stopped, rather than playing or still getting going, is started afresh)
        if (waiting && (waiting.state === 0 || waiting.state === 2)) { letAheadGo(channel); waiting = null; }
        if (waiting) { say((channel < 9 ? '0' : '') + (channel + 1)); bringOn(waiting, Math.max(150, wait * 1000), heat < 0.5); }
        else tune();
      }
      show();
      // the other channels: straight away if this one was going already, otherwise once it has got going
      arrangeAhead(undefined, going || waiting ? 300 : 2500);
      strays();
      return;
    }
    clearTimeout(strayTimer);
    clearTimeout(rampTimer);
    clearTimeout(lightTimer);
    // off: the picture folds to a line and a dot before it goes dark (as
    // bright as it had got: one switched off still warming up is dimmer, one
    // that hadn't lit yet stays dark)
    box.style.setProperty('--off-from', box.classList.contains('lit') ? getComputedStyle(picture).opacity : '0');
    if (!quiet) powerSound(false);
    else whineStop();                   // (put away without a sound: the whistle goes too)
    show();
    box.classList.remove('lit');
    box.classList.add('closing');
    hissOn(false);
    tell('setVolume', 0);               // silent at once; it keeps playing while the picture folds, so no pause button
    switchedOff();
    // then the channel carries on out of sight, for when the set is switched back on
    offTimer = setTimeout(function () { box.classList.remove('closing'); stepAside(channel); tune(); }, 400);
  }
  // It can be dragged up and down the left edge (see leftDock at the top).
  hideButton.classList.add('dock-handle');
  var docked = { dragged: false };      // (no longer: it is never on the edge now)
  set.addEventListener('click', function (event) {
    if (docked.dragged) return;         // that was a drag, not a click
    if (!open) { open = true; }
    else if (event.target === hideButton && !app) { open = false; }
    else return;
    try { localStorage.setItem('tvOpen', open ? 'yes' : 'no'); } catch (e) {}
    show();
  });
  powerButton.addEventListener('click', function (event) {
    if (!open) return;
    event.stopPropagation();
    power(!on);
  });
  function step(by) {
    press();
    if (!on || !CHANNELS.length) return;
    var from = channel;
    channel = (channel + by + CHANNELS.length) % CHANNELS.length;
    try { localStorage.setItem('tvChannel', channel); } catch (e) {}
    announce();
    flipGlitch = Math.random() < 0.25;  // about one flip in four comes in poorly for a moment
    stepAside(from);
    var waiting = ahead[channel];
    // (one that has stopped, rather than playing or still getting going, is started afresh)
    if (waiting && (waiting.state === 0 || waiting.state === 2)) { letAheadGo(channel); waiting = null; }
    if (waiting) { say((channel < 9 ? '0' : '') + (channel + 1)); bringOn(waiting); }
    else tune();
    // the nearest channel on along the way it is going that isn't playing
    // yet is started at once, the rest a moment later (see arrangeAhead)
    var dir = by > 0 ? 1 : -1, first = (channel + dir + CHANNELS.length) % CHANNELS.length;
    for (var d = 1; d <= NEAR; d++) {
      var k = (channel + dir * d + CHANNELS.length) % CHANNELS.length;
      if (keepAhead(k) && !covered(k)) { first = k; break; }
    }
    arrangeAhead(first, 1000);
  }
  document.getElementById('tv-ch-up').addEventListener('click', function () { step(1); });
  document.getElementById('tv-ch-down').addEventListener('click', function () { step(-1); });
  function loud(by) {
    press();
    if (!on) return;
    clearTimeout(rampTimer);
    volume = Math.max(0, Math.min(100, volume + by));
    try { localStorage.setItem('tvVolume', volume); } catch (e) {}
    if (by > 0) soundBack();
    else tell('setVolume', volume);
    if (hissGain) { hissGain.gain.cancelScheduledValues(0); hissGain.gain.value = 0.12 * volume / 100; }
    var bars = Math.round(volume / 10);       // always ten places wide, so the letters stay put
    say('VOL ' + new Array(bars + 1).join('|') + new Array(11 - bars).join(' '), false, true);
  }
  document.getElementById('tv-vol-up').addEventListener('click', function () { loud(10); });
  document.getElementById('tv-vol-down').addEventListener('click', function () { loud(-10); });
  document.getElementById('tv-size').addEventListener('click', function () { big = !big; show(); setTimeout(leftDock.layout, 50); });

  // The enter screen switches the TV on as the visitor comes in.
  document.addEventListener('tv-start', function () {
    if (retired) return;
    open = true;
    show();
    power(true);
  });
  // Getting ready (see ahead) while the enter screen is up: from the moment
  // the page opens until the visitor comes in, for two minutes at most.
  function readyDone() {
    clearTimeout(readyTimer);
    if (!getReady) return;
    getReady = false;
    arrangeAhead();                     // (the others go, unless the set is on)
  }
  if (document.documentElement.classList.contains('gated') || app) {
    getReady = true;                    // (they start with the first show() below)
    readyTimer = setTimeout(readyDone, 120000);
    document.addEventListener('entered', readyDone);
  }
  // While a game is open the TV tucks itself in so it doesn't cover the game
  // (it keeps playing and can be slid out); afterwards it comes back.
  var wasOut = null;
  document.addEventListener('player-open', function () { if (wasOut === null) { wasOut = open; open = false; show(); } });
  document.addEventListener('player-close', function () { if (wasOut !== null) { open = wasOut; wasOut = null; show(); } });
  // ---- Out of the corner (main page). Pressing the glowing set in the
  // bottom right corner (#tv-logo) brings the TV out: it grows out of the
  // little set into a small window in the middle of the page, switched on,
  // with the channel's chat beside it (#tv-room; <html> gets tv-out). Made
  // bigger, the window fills the tab (tv-in) and the address becomes /tv/.
  // Closed, it shrinks back into the corner and goes off. The set never
  // moves in the page (that would restart its videos); it is laid over an
  // empty spot kept for it in the window (.centered), and glides with it.
  var root = document.documentElement;
  var logo = document.getElementById('tv-logo');
  var room = document.getElementById('tv-room');
  var win = room && room.querySelector('.tv-window');
  var chat = document.getElementById('chat');
  var spot = document.getElementById('tv-room-spot'), flyTimer = null, logoTimer = null;
  function place() {                    // over the spot kept for it
    if (!spot || !box.classList.contains('centered')) return;
    spot.style.width = set.offsetWidth + 'px';
    spot.style.height = set.offsetHeight + 'px';
    // (where the spot is laid out, not where it is drawn while the window
    // glides: it is placed in the window, and the window in #tv-room, which
    // fills the browser's window)
    var at = room.getBoundingClientRect();
    box.style.left = Math.round(at.left + room.clientLeft + win.offsetLeft + win.clientLeft + spot.offsetLeft - room.scrollLeft) + 'px';
    box.style.top = Math.round(at.top + room.clientTop + win.offsetTop + win.clientTop + spot.offsetTop - room.scrollTop) + 'px';
  }
  // glide something from where it was drawn (from: a box on the screen) to
  // where it is now; whole: keep its shape and fade in (growing out of the
  // little set)
  function fly(el, from, secs, whole) {
    el.style.transition = 'none';       // (where it is laid out, without any glide under way)
    el.style.transform = 'none';
    var to = el.getBoundingClientRect();
    if (!from || !to.width || !to.height) return;
    var sx = from.width / to.width, sy = whole ? sx : from.height / to.height;
    var dx = from.left + from.width / 2 - (to.left + to.width / 2);
    var dy = from.top + from.height / 2 - (to.top + to.height / 2);
    el.style.transition = 'none';
    el.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(4) + ', ' + sy.toFixed(4) + ')';
    if (whole) el.style.opacity = '0';
    void el.offsetWidth;
    el.style.transition = 'transform ' + secs + 's cubic-bezier(0.2, 0.75, 0.25, 1), opacity ' + (secs * 0.4).toFixed(2) + 's ease-out';
    el.style.transform = '';
    el.style.opacity = '';
    setTimeout(function () { if (!el.style.transform) el.style.transition = ''; }, secs * 1000 + 50);
  }
  // the little set in the corner swells into the TV and fades as the TV
  // grows out of it (a copy of it does: the real one waits, hidden, for the
  // TV to come back to it)
  function morph(to) {
    if (!logo || !logo.animate) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var from = logo.getBoundingClientRect();
    if (!from.width || !to.width) return;
    var ghost = logo.cloneNode(true);
    ghost.removeAttribute('id');
    ghost.removeAttribute('href');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.className = 'tv-logo-ghost';
    ghost.style.left = from.left + 'px';
    ghost.style.top = from.top + 'px';
    ghost.style.width = from.width + 'px';
    ghost.style.height = from.height + 'px';
    document.body.appendChild(ghost);
    var k = Math.min(to.width / from.width, to.height / from.height);
    var dx = to.left + to.width / 2 - (from.left + from.width / 2);
    var dy = to.top + to.height / 2 - (from.top + from.height / 2);
    var glide = ghost.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translate(' + (dx * 0.35).toFixed(1) + 'px, ' + (dy * 0.35).toFixed(1) + 'px) scale(' + (1 + (k - 1) * 0.3).toFixed(3) + ')', opacity: 0.9, offset: 0.3 },
      { transform: 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + k.toFixed(3) + ')', opacity: 0 }
    ], { duration: 700, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    glide.onfinish = glide.oncancel = function () { ghost.remove(); };
    setTimeout(function () { ghost.remove(); }, 1200);
  }
  function mode() { return root.classList.contains('tv-in') ? 'big' : root.classList.contains('tv-out') ? 'small' : ''; }
  // to: 'small' or 'big'
  // the page behind is out of reach while the window is up (Tab stays in it)
  function shut(yes) {
    [].forEach.call(document.querySelectorAll('main, footer, #radio, #tv-logo, #lock-again'), function (el) { el.inert = yes; });
    if (logo) logo.inert = yes || root.classList.contains('tv-out');   // (the little set is the TV now)
  }
  function goTo(to) {
    if (app || !room) return;
    if (root.classList.contains('tv-leaving')) {   // (wanted back as it was going: it turns round)
      clearTimeout(logoTimer);
      root.classList.remove('tv-leaving');
      if (on && !muted) tell('setVolume', volume);
      if (mode() === to) root.classList.remove('tv-out');      // (so it comes back to the same place)
    }
    if (mode() === to) return;
    var fresh = retired;
    var from = fresh ? (logo && logo.getBoundingClientRect()) : set.getBoundingClientRect();
    var chatFrom = fresh ? null : chat.getBoundingClientRect();
    clearTimeout(logoTimer);
    clearTimeout(flyTimer);
    if (fresh) {
      retired = false;
      box.hidden = false;
    }
    open = true;
    root.classList.add('tv-out');
    shut(to === 'big');                 // (small, it floats over the page, which stays usable)
    root.classList.toggle('tv-in', to === 'big');
    box.classList.add('centered');
    box.classList.toggle('room', to === 'big');
    var grow = document.getElementById('tv-grow');
    grow.setAttribute('aria-expanded', to === 'big');
    grow.textContent = to === 'big' ? '\u2921 smaller' : '\u2922 bigger';
    document.getElementById('tv-leave').textContent = to === 'big' ? '\u2039 main page' : '\u2715 close';
    place();
    if (fresh) {                        // (where the set is laid out, to swell the little one to)
      set.style.transition = 'none';
      set.style.transform = 'none';
      morph(set.getBoundingClientRect());
    }
    fly(set, from, fresh ? 0.7 : 0.55, fresh);
    if (fresh) fly(chat, from, 0.75, true);
    else fly(chat, chatFrom, 0.55);
    show();
    if (fresh) { document.dispatchEvent(new Event('tv-out')); if (!on) power(true); }
    document.dispatchEvent(new Event('tv-room'));       // (the chat joins: see tv/tv.js)
    if (fresh) setTimeout(function () { if (mode()) document.getElementById('tv-grow').focus({ preventScroll: true }); }, 50);
  }
  // Put away: the set (still playing, if it is on) shrinks and flies into
  // the glowing set in the corner, its sound dying away, and the little set
  // flares as it lands. Then it is switched off, quietly, and every channel
  // let go.
  function toLogo() {
    if (retired) return;
    root.classList.add('tv-leaving');               // (the backdrop fades as it goes)
    document.dispatchEvent(new Event('tv-room'));
    if (!logo || box.hidden) { retire(); return; }
    if (!root.classList.contains('tv-in')) logo.inert = false;   // (the little set is back: it can be pressed again)
    // (where the little set will be once it has shrunk back from the size it
    // was hidden at)
    logo.style.transition = 'none';
    logo.style.transform = 'none';
    var to = logo.getBoundingClientRect();
    logo.style.transform = '';
    void logo.offsetWidth;
    logo.style.transition = '';
    [set, chat].forEach(function (el) {
      // (measured where it is laid out, not where a glide still under way
      // draws it; it carries on from where it is drawn)
      var now = getComputedStyle(el).transform;
      el.style.transition = 'none';
      el.style.transform = 'none';
      var lay = el.getBoundingClientRect();
      el.style.transform = now;
      void el.offsetWidth;
      var dx = to.left + to.width / 2 - (lay.left + lay.width / 2);
      var dy = to.top + to.height / 2 - (lay.top + lay.height / 2);
      var k = Math.max(0.02, to.width / lay.width);
      el.style.transition = 'transform 0.8s cubic-bezier(0.6, 0, 0.3, 1), opacity 0.3s ease-in 0.5s';
      el.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + k.toFixed(3) + ')';
      el.style.opacity = '0';
    });
    if (on && !muted) [0.6, 0.3, 0].forEach(function (part, i) {
      setTimeout(function () { if (root.classList.contains('tv-leaving')) tell('setVolume', Math.round(volume * part)); }, 220 * (i + 1));
    });
    clearTimeout(logoTimer);
    logoTimer = setTimeout(function () {
      retire();
      logo.classList.remove('catch');
      void logo.offsetWidth;
      logo.classList.add('catch');
      setTimeout(function () { logo.classList.remove('catch'); }, 1000);
      logo.focus({ preventScroll: true });
      if (/^\/tv\/?$/.test(location.pathname)) goTo('big');    // (Forward pressed on the way)
    }, 800);
  }
  function retire() {
    clearTimeout(logoTimer);
    clearTimeout(flyTimer);
    retired = true;
    root.classList.remove('tv-out', 'tv-in', 'tv-leaving');
    shut(false);
    box.classList.remove('centered', 'room');
    box.style.left = box.style.top = '';
    if (on) power(false, true);
    box.hidden = true;
    set.style.transition = set.style.transform = set.style.opacity = '';
    if (chat) chat.style.transition = chat.style.transform = chat.style.opacity = '';
    arrangeAhead();                     // (every channel goes: see keepAhead)
    document.dispatchEvent(new Event('tv-away'));     // (the radio comes back, if the TV stopped it)
  }
  // the address follows: /tv/ with the window filling the tab, back to
  // where it was otherwise
  var before = null, backPending = false;
  function addressFor(to) {
    if (!history.pushState) return;
    var inRoom = /^\/tv\/?$/.test(location.pathname);
    if (to === 'big' && !inRoom) { before = location.pathname + location.search + location.hash; history.pushState({ tv: 'big' }, '', '/tv/'); }
    if (to !== 'big' && inRoom) {
      if (backPending) return;
      if (history.state && history.state.tv === 'big') { backPending = true; history.back(); }
      else history.replaceState(null, '', before || '/');
    }
  }
  function away() { if (mode()) { addressFor(''); toLogo(); } }
  if (!app && room) {
    if (logo) logo.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;   // (a new tab: its own page)
      event.preventDefault();
      if (mode() === 'small' && !root.classList.contains('tv-leaving')) away();     // (pressed again: back it goes)
      else goTo('small');
    });
    document.getElementById('tv-grow').addEventListener('click', function () {
      var to = mode() === 'big' ? 'small' : 'big';
      addressFor(to);
      goTo(to);
    });
    document.getElementById('tv-leave').addEventListener('click', away);
    room.addEventListener('click', function (event) { if (event.target === room && mode() === 'small') away(); });   // (a click beside it)
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || !mode() || root.classList.contains('tv-leaving') || document.querySelector('dialog[open]')) return;
      if (mode() === 'big') { addressFor('small'); goTo('small'); }
      else away();
    });
    window.addEventListener('popstate', function () {
      backPending = false;
      if (root.classList.contains('tv-leaving')) return;
      var inRoom = /^\/tv\/?$/.test(location.pathname);
      if (inRoom && mode() !== 'big') goTo('big');
      else if (!inRoom && mode() === 'big') goTo('small');
    });
    window.addEventListener('resize', place);
    if (window.ResizeObserver) { new ResizeObserver(place).observe(set); new ResizeObserver(place).observe(win); }
    room.addEventListener('scroll', place, true);
    // locked again: straight back into the corner, no show
    document.addEventListener('locked', function () { if (mode()) addressFor(''); retire(); });
  }
  show();
})();

// Enter screen: shown on every visit. Any key or a click enters with the
// TV switched on (that key or click is what lets a browser play sound); the
// small button enters quietly. While the page is locked (data-lock in
// index.html) it asks for the password first: Enter tries it (the small
// button too, quietly), and once it has been right this device goes straight
// to the usual screen, until the password is changed.
(function () {
  var gate = document.getElementById('gate');
  var root = document.documentElement;
  if (!gate) return;
  var done = !root.classList.contains('gated'), leaveTimer = null;   // (shown only while locked)
  function enter(withSound) {
    if (done) return;
    done = true;
    if (withSound) document.dispatchEvent(new Event('tv-start'));
    gate.classList.remove('arriving');
    gate.classList.add('leaving');      // (it shrinks to a line and goes out, like an old screen: see style.css)
    document.removeEventListener('keydown', onKey);
    leaveTimer = setTimeout(function () {
      root.classList.remove('gated');   // (the screen is kept, hidden, should the page be locked again)
      document.dispatchEvent(new Event('entered'));
    }, 650);
  }
  function onKey(event) {
    if (locked()) return;               // (the password is being typed)
    // (Tab and the modifier keys alone don't count)
    if (/^(Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(event.key)) return;
    event.preventDefault();
    enter(true);
  }
  gate.addEventListener('click', function (event) {
    if (!locked()) enter(true);
    else if (event.target !== pass) pass.focus();   // (on a phone, brings up the keyboard)
  });
  if (!done) document.addEventListener('keydown', onKey);

  // The lock. The page holds only the password's code, never the password.
  var lock = root.getAttribute('data-lock') || '';
  var form = document.getElementById('gate-lock');
  var pass = document.getElementById('gate-pass');
  var ask = document.getElementById('gate-ask');
  var trying = false, askTimer = null, grantTimer = null;
  function locked() { return root.classList.contains('locked'); }
  function tryPassword(withSound) {
    if (trying) return;
    if (!pass.value) { pass.focus(); return; }
    var parts = lock.split(':');
    if (!passwordCode.works() || parts.length !== 3) { say("can't check it in this browser", true); return; }
    trying = true;
    say('checking');
    passwordCode(pass.value, parts[1], +parts[0]).then(function (code) {
      trying = false;
      if (code !== lock) { wrong(); return; }
      try { localStorage.setItem('siteKey', lock); } catch (e) {}
      // "access granted" glows a moment, then the screen goes out over the page
      trying = true;                    // (nothing more to try meanwhile)
      say('access granted');
      ask.classList.add('granted');
      pass.blur();
      grantTimer = setTimeout(function () {
        trying = false;
        ask.classList.remove('granted');
        root.classList.remove('locked');
        document.dispatchEvent(new Event('unlocked'));
        enter(withSound);
      }, 600);
    }, function () { trying = false; wrong(); });
  }
  function say(text, bad) {
    clearTimeout(askTimer);
    ask.textContent = text;
    ask.classList.toggle('wrong', !!bad);
  }
  function wrong() {
    say('access denied', true);
    pass.value = '';
    pass.focus();
    form.classList.remove('shake');
    void form.offsetWidth;              // (so the shake plays again)
    form.classList.add('shake');
    askTimer = setTimeout(function () { say('password'); }, 1600);
  }
  form.addEventListener('submit', function (event) { event.preventDefault(); tryPassword(true); });
  if (locked()) pass.focus();

  // Locked again (the lock button, below): the password screen fades back in
  // over the page, which isn't loaded again, so the TV glides back to the
  // middle and plays on.
  document.addEventListener('lock', function (event) {
    if (!done || !lock) return;
    event.preventDefault();             // (done here: no need to load the page again)
    clearTimeout(leaveTimer);
    done = false;
    pass.value = '';
    say('password');
    root.classList.add('gated', 'locked');
    gate.classList.remove('leaving');
    gate.classList.add('arriving');     // (it comes on like an old screen: a line that opens out; see style.css)
    setTimeout(function () { gate.classList.remove('arriving'); }, 800);
    document.addEventListener('keydown', onKey);
    document.dispatchEvent(new Event('locked'));
    pass.focus();
  });
})();

// The lock button (top right of a locked page, once let in) locks it again
// on this device: the password screen comes back over the page (see the
// enter screen above), or, should that not be there, the page starts over
// with it.
(function () {
  var button = document.getElementById('lock-again');
  if (!button || !document.documentElement.getAttribute('data-lock')) return;
  button.hidden = false;
  button.addEventListener('click', function () {
    try { localStorage.removeItem('siteKey'); } catch (e) {}
    if (document.dispatchEvent(new Event('lock', { cancelable: true }))) location.reload();
  });
})();

// A password's code: PBKDF2 (SHA-256, many rounds) of the password with a
// random salt, written "rounds:salt:hash" in hex. It can't be turned back
// into the password, so it is safe to put in the page; a guess has to go
// through all the rounds, so trying guesses is slow. Used by the lock above,
// and by /lock/ to make the code of a new password.
function passwordCode(password, salt, rounds) {
  function hex(bytes) {
    return Array.prototype.map.call(bytes, function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }
  var saltBytes = new Uint8Array(salt.match(/../g).map(function (pair) { return parseInt(pair, 16); }));
  var text = new TextEncoder().encode(password.normalize('NFC'));
  return crypto.subtle.importKey('raw', text, 'PBKDF2', false, ['deriveBits']).then(function (key) {
    return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: rounds }, key, 256);
  }).then(function (bits) { return rounds + ':' + salt + ':' + hex(new Uint8Array(bits)); });
}
passwordCode.works = function () {
  return !!(window.crypto && crypto.subtle && window.TextEncoder && String.prototype.normalize);
};
