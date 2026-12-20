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
