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
    held = [];
    moved = {};
    var frame = document.createElement('iframe');
    frame.dataset.game = url;
    frame.title = name || 'Game';
    frame.allow = 'autoplay; fullscreen; gamepad';
    stage.appendChild(frame);
    // Ask the server for the game's page again before showing it, so a game
    // that was updated a moment ago isn't shown from the browser's old copy.
    var open = function () { if (frame.isConnected) { frame.src = url; watchSound(frame); } };
    // A game that isn't there says so here: the site's own "not found" page
    // would open the whole site again inside the game window.
    fetch(url, { cache: 'reload' }).then(function (answer) {
      if (answer.status !== 404) return open();
      if (!frame.isConnected) return;
      frame.remove();
      note.textContent = 'This game isn\u2019t at this address (404).';
    }, open);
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

  // The chat beside the game is in game-chat.js (loaded before this file).
  var chat = window.gameChat(dialog, stage, wide, showGuide, helpButton);
  var talkFor = chat.talkFor, showTalk = chat.showTalk;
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
  // A game closed but kept (paused) stops drawing: the frames it asks for
  // wait here till it is resumed.
  var held = [], heldId = 0, moved = {};   // (moved: the numbers they got once let go)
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
    var raf = win.requestAnimationFrame, caf = win.cancelAnimationFrame;
    win.requestAnimationFrame = function (f) {
      if (dialog.open) return raf.call(win, f);
      held.push({ id: --heldId, win: win, raf: raf, f: f });
      return heldId;
    };
    win.cancelAnimationFrame = function (id) {
      held = held.filter(function (h) { return h.id !== id; });
      caf.call(win, id < 0 ? moved[id] || 0 : id);
    };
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
        // (called as plain addEventListener(...), "this" is this page's window, not the game's:
        // the game's keys and mouse would be listened for out here, where they never come)
        return add.apply(this === window ? win : this, arguments);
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
      held = [];
      moved = {};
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
    moved = {};
    held.splice(0).forEach(function (h) { try { moved[h.id] = h.raf.call(h.win, h.f); } catch (e) {} });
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
      held = [];
      moved = {};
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
