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
  // ---- Switching: the cards on show crumble into Matrix characters, bit
  // by bit from the top right corner, and the characters fall to the bottom
  // of the screen into a pile; the pile then rises and rearranges into the
  // shapes of the other section's cards, which show through as the
  // characters go, their words unscrambling. Under two seconds (another
  // click cuts it short); fewer characters on a phone; none of it with less
  // motion asked for. (The page is in one fixed-width font, so a scrambled
  // word takes just the room of the real one and nothing shifts.)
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
  var CODE = '\u30a2\u30a4\u30a6\u30a8\u30aa\u30ab\u30ad\u30af\u30b1\u30b3\u30b5\u30b7\u30b9\u30bb\u30bd\u30bf\u30c1\u30c4\u30c6\u30c8\u30ca\u30cb\u30cc\u30cd\u30ce\u30cf\u30d2\u30d5\u30d8\u30db\u30de\u30df\u30e0\u30e1\u30e2\u30e4\u30e6\u30e8\u30e9\u30ea\u30eb\u30ec\u30ed\u30ef\u30f30123456789';
  function code() { return CODE[Math.floor(Math.random() * CODE.length)]; }
  // the part of each card that is on the screen
  function boxesOf(cards) {
    return cards.map(function (card) { return card.getBoundingClientRect(); }).filter(inView).map(function (r) {
      var top = Math.max(r.top, 0), bottom = Math.min(r.bottom, window.innerHeight);
      return { x: r.left, y: top, w: r.width, h: bottom - top };
    });
  }
  // those boxes as a grid of places for characters, `size` px each; `late`
  // (0 to 1) is how far down its card a place is, for a sweep
  function cellsIn(boxes, size) {
    var cells = [], cw = size * 0.95, ch = size * 1.25;     // (set apart, like the falling code behind the page)
    boxes.forEach(function (b) {
      var cols = Math.max(1, Math.floor(b.w / cw)), rows = Math.max(1, Math.floor(b.h / ch));
      var px = (b.w - cols * cw) / 2, py = (b.h - rows * ch) / 2;
      for (var row = 0; row < rows; row++) for (var col = 0; col < cols; col++)
        cells.push({ x: b.x + px + col * cw, y: b.y + py + row * ch, late: rows > 1 ? row / (rows - 1) : 0 });
    });
    return cells;
  }
  function shuffled(list) {
    for (var j = list.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), t = list[j]; list[j] = list[k]; list[k] = t; }
    return list;
  }
  var run = null;                       // the switch under way: { timers, layer, flicker, frame }
  function finish() {                   // (straight to the end: another switch, say)
    if (!run) return;
    run.timers.forEach(clearTimeout);
    clearInterval(run.flicker);
    cancelAnimationFrame(run.frame);
    if (run.layer) run.layer.remove();
    [].forEach.call(document.querySelectorAll('.card'), function (c) { c.classList.remove('breaking', 'forming'); c.style.clipPath = ''; c.style.animationDelay = ''; });
    restore();
    run = null;
  }
  function swap() {
    finish();
    if (want === shown) return;
    var old = cardsOf(shown).filter(function (c) { return c.offsetParent !== null; });
    if (still || !old.length || !document.body.animate) { show(); return; }
    // where the characters leave from, and (looked at for a moment, unseen) where they settle
    var fromBoxes = boxesOf(old);
    root.classList.toggle('tab-tools', want === 'tools');
    var fresh = cardsOf(want);
    var toBoxes = boxesOf(fresh);
    root.classList.toggle('tab-tools', shown === 'tools');
    if (!fromBoxes.length || !toBoxes.length) { show(); return; }
    // (so many characters at most, fewer on a small screen: they are made bigger to cover the cards all the same)
    var most = window.innerWidth < 700 ? 420 : 1100;
    var area = function (boxes) { return boxes.reduce(function (sum, b) { return sum + b.w * b.h; }, 0); };
    var size = Math.max(13, Math.ceil(Math.sqrt(Math.max(area(fromBoxes), area(toBoxes)) / most / 1.19)));
    var from = cellsIn(fromBoxes, size), to = shuffled(cellsIn(toBoxes, size));
    var r = run = { timers: [], layer: document.createElement('canvas'), frame: 0 };
    var W = window.innerWidth, H = window.innerHeight, sharp = Math.min(window.devicePixelRatio || 1, 2);
    r.layer.className = 'letters';
    r.layer.setAttribute('aria-hidden', 'true');
    r.layer.width = Math.round(W * sharp);
    r.layer.height = Math.round(H * sharp);
    document.body.appendChild(r.layer);
    var pen = r.layer.getContext('2d');
    pen.scale(sharp, sharp);
    pen.font = size + 'px monospace';
    pen.textBaseline = 'top';
    // The crumbling goes across the old cards as a slanting edge, from
    // their top right corner to the bottom left one: `far` is how far from
    // that corner a spot is, and the edge is at ERODE's share of the way.
    var ERODE = 520, GRAVITY = 3000 / 1e6;     // (ms for the edge to cross; px per ms squared)
    var right = Math.max.apply(null, fromBoxes.map(function (b) { return b.x + b.w; }));
    var left = Math.min.apply(null, fromBoxes.map(function (b) { return b.x; }));
    var top = Math.min.apply(null, fromBoxes.map(function (b) { return b.y; }));
    var bottom = Math.max.apply(null, fromBoxes.map(function (b) { return b.y + b.h; }));
    var reach = (right - left) + (bottom - top) || 1;
    function far(x, y) { return (right - x) + (y - top); }
    // Each character: comes away from its place as the edge gets to it,
    // falls onto the pile, lies there, then rises to a place in a new card
    // and goes out there (top of the card first) as the card shows through.
    var bits = [], count = Math.max(from.length, to.length);
    for (var n = 0; n < count; n++) {
      var f = from[n % from.length], t = to[n % to.length];
      bits.push({
        fx: f.x, fy: f.y, tx: t.x, ty: t.y, late: t.late,
        up: ERODE * Math.min(1, Math.max(0, far(f.x + size / 2, f.y + size / 2) / reach)) + Math.random() * 40 + (n >= from.length ? 30 : 0),
        bend: (Math.random() - 0.5) * 120,
        glyph: code(), next: 0, bright: Math.random() < 0.02,
        dim: 0.22 + 0.5 * Math.pow(Math.random(), 1.8)             // (some faint, a few strong: depth)
      });
    }
    // The pile, built in the order they land: each drops about under where
    // it came from (drawn in towards the middle, so it heaps), and rolls
    // down to a lower spot beside it if there is one, as sand does.
    var colW = size * 0.8, rowH = size * 0.6, cols = Math.max(1, Math.ceil(W / colW)), heap = [];
    for (var c = 0; c < cols; c++) heap.push(0);
    var middle = (left + right) / 2;
    bits.forEach(function (b) { b.land = b.up + Math.sqrt(2 * Math.max(1, H - b.fy) / GRAVITY); });
    bits.slice().sort(function (a, b) { return a.land - b.land; }).forEach(function (b) {
      var col = Math.round((middle + (b.fx - middle) * 0.6) / colW + (Math.random() - 0.5) * 7);
      col = Math.max(0, Math.min(cols - 1, col));
      for (var roll = 0; roll < 40; roll++) {
        var l = col > 0 ? heap[col - 1] : Infinity, rt = col < cols - 1 ? heap[col + 1] : Infinity;
        if (Math.min(l, rt) >= heap[col] - 1) break;
        col += l < rt || (l === rt && Math.random() < 0.5) ? -1 : 1;
      }
      b.px = col * colW + (Math.random() - 0.5) * 3;
      b.py = H - size - 2 - heap[col] * rowH;
      b.rank = heap[col]++;
      b.fall = Math.sqrt(2 * Math.max(1, b.py - b.fy) / GRAVITY);
      b.land = b.up + b.fall;
    });
    var tallest = Math.max.apply(null, heap) || 1;
    var piled = Math.max.apply(null, bits.map(function (b) { return b.land; })) + 140;     // (all down, and seen lying there a moment)
    var RISE = 440;
    bits.forEach(function (b) {
      b.go = piled + (1 - b.rank / tallest) * 140 + Math.random() * 140;      // (the top of the pile first)
      b.out = b.go + RISE + 40 + b.late * 130 + Math.random() * 60;
    });
    var formed = piled + 140 + RISE;                 // about when the new cards' shapes are there
    var over = Math.max.apply(null, bits.map(function (b) { return b.out; })) + 100;
    // what is left of each old card: the part the edge hasn't got to yet
    var oldRects = old.map(function (card) { return [card, card.getBoundingClientRect()]; });
    function crumble(now) {
      var edge = reach * now / ERODE;
      oldRects.forEach(function (pair) {
        var q = pair[1], shape = [[q.left, q.top], [q.right, q.top], [q.right, q.bottom], [q.left, q.bottom]], kept = [];
        for (var k = 0; k < 4; k++) {
          var a = shape[k], b = shape[(k + 1) % 4], da = far(a[0], a[1]) - edge, db = far(b[0], b[1]) - edge;
          if (da >= 0) kept.push(a);
          if ((da >= 0) !== (db >= 0)) { var m = da / (da - db); kept.push([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]); }
        }
        pair[0].style.clipPath = kept.length < 3 ? 'inset(50%)' : 'polygon(' + kept.map(function (p) { return (p[0] - q.left).toFixed(1) + 'px ' + (p[1] - q.top).toFixed(1) + 'px'; }).join(', ') + ')';
      });
    }
    var began = performance.now(), swapped = false;
    (function draw() {
      if (run !== r) return;
      var now = performance.now() - began;
      if (!swapped) crumble(now);
      pen.clearRect(0, 0, W, H);
      for (var i = 0; i < bits.length; i++) {
        var b = bits[i], x, y;
        if (now < b.up || now > b.out + 90) continue;
        if (now < b.land) {                       // falling
          var fell = now - b.up;
          x = b.fx + (b.px - b.fx) * fell / b.fall;
          y = b.fy + 0.5 * GRAVITY * fell * fell;
        } else if (now < b.go) { x = b.px; y = b.py; }      // lying in the pile
        else {                                    // rising to its place
          var p = Math.min(1, (now - b.go) / RISE);
          p = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          x = b.px + (b.tx - b.px) * p + Math.sin(p * Math.PI) * b.bend * 0.4;
          y = b.py + (b.ty - b.py) * p;
        }
        // (it scrambles on the move, and lies still in the pile)
        if (now > b.next && (now < b.land || now > b.go)) { b.glyph = code(); b.next = now + 50 + Math.random() * 110; }
        pen.globalAlpha = (b.bright ? 0.85 : b.dim) * Math.min(1, Math.max(0, (b.out + 90 - now) / 90));
        pen.fillStyle = b.bright ? '#9dffb0' : '#00d936';       // (a softer green than the page's own, so they don't glare)
        pen.fillText(b.glyph, x, y);
      }
      r.frame = requestAnimationFrame(draw);
    })();
    // the old cards' words scramble as they crumble
    var oldTexts = [];
    old.forEach(function (card) { oldTexts = oldTexts.concat(textsOf(card)); card.classList.add('breaking'); });
    r.flicker = setInterval(function () {
      oldTexts.forEach(function (node) { node.nodeValue = mix(words.get(node), 0); });
    }, 60);
    // the swap, once the old cards are all gone: the new ones are there,
    // unseen and their words blank, till the pile has risen into them
    var swapAt = ERODE + 90;
    r.timers.push(setTimeout(function () {
      swapped = true;
      old.forEach(function (card) { card.classList.remove('breaking'); card.style.clipPath = ''; });
      oldTexts.forEach(function (node) { node.nodeValue = words.get(node); });
      oldTexts = [];
      clearInterval(r.flicker);
      show(true);
      var texts = [];
      fresh.forEach(function (card) {
        card.style.animationDelay = Math.round(formed - swapAt) + 'ms';
        card.classList.add('forming');
        textsOf(card).forEach(function (node) { texts.push(node); node.nodeValue = mix(words.get(node), 0, true); });
      });
      // as the characters go out: scrambled first, then the real words, left to right
      var step = 0, steps = 10;
      r.timers.push(setTimeout(function () {
        var head = document.querySelector('#' + shown + ' h2');
        if (head) { var htext = head.getAttribute('data-text') || head.textContent, hn = 0; head.setAttribute('data-text', htext);
          var ht = setInterval(function () { hn++; head.textContent = hn >= 10 ? htext : mix(htext, Math.round(htext.length * hn / 10)); if (hn >= 10) clearInterval(ht); }, 50); }
        r.flicker = setInterval(function () {
          step++;
          texts.forEach(function (node) { var text = words.get(node); node.nodeValue = mix(text, Math.round(text.length * step / steps)); });
          if (step >= steps) { clearInterval(r.flicker); restore(); }
        }, 40);
      }, formed - swapAt));
    }, swapAt));
    r.timers.push(setTimeout(finish, Math.max(over, formed + 450)));      // (whatever happens, all is put right)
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
