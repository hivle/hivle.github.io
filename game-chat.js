// The chat beside a game in the pop-up player (games.js, which loads after
// this file and starts it with the player's own parts: its window, the box
// the game is in, whether the screen is wide, how the guide is shown, and
// the guide's button).
window.gameChat = function (dialog, stage, wide, showGuide, helpButton) {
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

  return { talkFor: talkFor, showTalk: showTalk };
};
