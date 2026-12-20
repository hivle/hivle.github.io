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
  // ---- Switching: a wind takes the cards on show apart, from the top
  // right: they wear away along a ragged edge into Matrix characters, which
  // are blown off, tumble down under gravity, bounce, and come to rest in a
  // pile on the floor, the bottom edge of the cards (rolling down its sides
  // as sand does);
  // the pile then rises and rearranges into the shapes of the other
  // section's cards, which show through as the characters go, their words
  // unscrambling. A couple of seconds (another click cuts it short); fewer
  // characters on a phone; none of it with less motion asked for. (The page
  // is in one fixed-width font, so a scrambled word takes just the room of
  // the real one and nothing shifts.)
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
    [].forEach.call(document.querySelectorAll('.card'), function (c) { c.classList.remove('breaking', 'forming', 'unformed'); c.style.clipPath = ''; });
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
    // The wearing away crosses the old cards from their top right corner to
    // the bottom left one: `far` is how far from that corner a spot is. The
    // edge is no straight line: it runs ahead in some places and hangs back
    // in others (`ragged`, by where along the edge a spot is), as wind eats
    // into a thing unevenly.
    var ERODE = 560;                           // ms for the edge to cross
    var right = Math.max.apply(null, fromBoxes.map(function (b) { return b.x + b.w; }));
    var left = Math.min.apply(null, fromBoxes.map(function (b) { return b.x; }));
    var top = Math.min.apply(null, fromBoxes.map(function (b) { return b.y; }));
    var bottom = Math.max.apply(null, fromBoxes.map(function (b) { return b.y + b.h; }));
    var reach = (right - left) + (bottom - top) || 1;
    function far(x, y) { return (right - x) + (y - top); }
    var STEP = 8, swing = reach * 0.17, phase = [Math.random() * 7, Math.random() * 7, Math.random() * 7], nicks = {};
    function ragged(along) {                   // (along: x + y, which runs along the edge)
      var k = Math.floor(along / STEP);
      if (!(k in nicks)) nicks[k] = (Math.random() - 0.5) * size * 1.6;
      return swing * (0.55 * Math.sin(along / 95 + phase[0]) + 0.3 * Math.sin(along / 41 + phase[1]) + 0.15 * Math.sin(along / 17 + phase[2])) + nicks[k];
    }
    var most_swing = swing + size;
    // Each character: comes away from its place as the edge gets to it and
    // is in the wind from then on (see the drawing below); once all are
    // down it rises to a place in a new card, and goes out there (top of
    // the card first) as the card shows through.
    var bits = [], count = Math.max(from.length, to.length);
    for (var n = 0; n < count; n++) {
      var f = from[n % from.length], t = to[n % to.length], cx = f.x + size / 2, cy = f.y + size / 2;
      bits.push({
        fx: f.x, fy: f.y, tx: t.x, ty: t.y, late: t.late, state: 0, hits: 0, turn: 0,
        up: Math.max(0, ERODE * (far(cx, cy) - ragged(cx + cy) + most_swing) / reach) + Math.random() * 50,
        bend: (Math.random() - 0.5) * 120,
        glyph: code(), next: 0, bright: Math.random() < 0.02,
        dim: 0.22 + 0.5 * Math.pow(Math.random(), 1.8)             // (some faint, a few strong: depth)
      });
    }
    var gone = Math.max.apply(null, bits.map(function (b) { return b.up; }));      // when the last has come away
    // what is left of each old card: the part the edge hasn't got to yet
    var oldRects = old.map(function (card) { return [card, card.getBoundingClientRect()]; });
    function crumble(now) {
      var edge = reach * now / ERODE - most_swing, line = [];
      // (a spot `along` the edge and `out` from the corner, as a place on the screen)
      function at(along, out) { line.push([(along - out + right - top) / 2, (along + out - right + top) / 2]); }
      var from = left + top - 40, till = right + bottom + 40;
      for (var along = from; along <= till; along += STEP) at(along + STEP / 2, edge + ragged(along));
      at(till, reach + 4000);
      at(from, reach + 4000);
      oldRects.forEach(function (pair) {
        var q = pair[1];
        pair[0].style.clipPath = 'polygon(' + line.map(function (p) { return (p[0] - q.left).toFixed(0) + 'px ' + (p[1] - q.top).toFixed(0) + 'px'; }).join(',') + ')';
      });
    }
    // The pile: how many lie in each column along the floor, which is the
    // bottom edge of the cards. One coming
    // to rest rolls down to a lower spot beside it if there is one.
    var colW = size * 0.8, rowH = size * 0.6, cols = Math.max(1, Math.ceil(W / colW)), heap = [], down = 0;
    for (var c = 0; c < cols; c++) heap.push(0);
    function column(x) { return Math.max(0, Math.min(cols - 1, Math.round(x / colW))); }
    var floorY = Math.min(bottom, H);
    function ground(col) { return floorY - size - heap[col] * rowH; }
    function rest(b, now) {
      var col = column(b.x);
      for (var roll = 0; roll < 40; roll++) {
        var l = col > 0 ? heap[col - 1] : Infinity, rt = col < cols - 1 ? heap[col + 1] : Infinity;
        if (Math.min(l, rt) >= heap[col] - 1) break;
        col += l < rt || (l === rt && Math.random() < 0.5) ? -1 : 1;
      }
      b.sx = b.x; b.sy = b.y; b.since = now;             // (it slides the last bit to its spot)
      b.px = col * colW + (Math.random() - 0.5) * 3;
      b.py = ground(col);
      b.rank = heap[col]++;
      b.state = 2;
      down++;
    }
    // The air: a wind from the right, in gusts, stronger higher up; things
    // in it are dragged along with it, and fall.
    var wide = Math.max(0.45, Math.min(1, W / 1280));              // (a narrow screen: a lighter wind, or all would end against its edge)
    var GRAVITY = 2300, WIND = 520 * wide, DRAG = 2.6;             // px/s², px/s, per second
    var RISE = 440, piled = 0, over = Infinity, swapped = false;
    var began = performance.now(), last = 0;
    function plan(now) {                       // all down (or as good as): when each rises, and the new cards show
      piled = now + 160;                       // (seen lying there a moment)
      var tallest = Math.max.apply(null, heap) || 1;
      bits.forEach(function (b) {
        if (b.state < 2) { b.px = b.sx = b.x === undefined ? b.fx : b.x; b.py = b.sy = b.y === undefined ? b.fy : b.y; b.rank = tallest; b.since = 0; b.state = 2; }
        b.go = piled + (1 - b.rank / tallest) * 140 + Math.random() * 140;      // (the top of the pile first)
        b.out = b.go + RISE + 40 + b.late * 130 + Math.random() * 60;
      });
      over = Math.max.apply(null, bits.map(function (b) { return b.out; })) + 100;
      form(piled + 140 + RISE - now);
    }
    (function draw() {
      if (run !== r) return;
      var now = performance.now() - began, dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      if (!swapped) crumble(now);
      // (once nearly all are down: a straggler still in the air rises from where it is)
      if (!piled && now > gone && (down >= bits.length * 0.97 || now > gone + 1100)) plan(now);
      if (now > over) { finish(); return; }
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, r.layer.width, r.layer.height);
      for (var i = 0; i < bits.length; i++) {
        var b = bits[i], x, y, turn = b.turn;
        if (b.state === 0) {
          if (now < b.up) continue;
          b.state = 1;                           // away: a puff lifts it off, and the wind has it
          b.x = b.fx; b.y = b.fy;
          b.vx = -(40 + Math.random() * 220) * wide;
          b.vy = -Math.random() * 170;
          b.spin = (Math.random() - 0.5) * 14;
        }
        if (b.state === 1) {
          var gust = 0.6 + 0.5 * Math.sin(now / 170 + b.y / 110) + 0.25 * Math.sin(now / 61 + b.x / 70);
          var wind = -WIND * gust * Math.min(1, Math.max(0.15, (floorY - b.y) / ((floorY - top) * 0.7 || 1)));      // (little of it near the ground)
          b.vx += (wind - b.vx) * DRAG * dt;
          b.vy += (GRAVITY - b.vy * 0.7) * dt + (Math.random() - 0.5) * 30;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.turn += b.spin * dt;
          if (b.x < 6) { b.x = 6; b.vx = Math.abs(b.vx) * 0.4; }
          if (b.x > W - 14) { b.x = W - 14; b.vx = -Math.abs(b.vx) * 0.4; }
          var floor = ground(column(b.x));
          if (b.y >= floor && b.vy > 0) {
            b.y = floor;
            if (b.hits >= 2 || b.vy < 260) rest(b, now);
            else {                               // a bounce: most of its speed lost, knocked a little aside
              b.vy *= -(0.22 + Math.random() * 0.16);
              b.vx = b.vx * 0.5 + (Math.random() - 0.5) * 140;
              b.spin = (Math.random() - 0.5) * 18;
              b.hits++;
            }
          }
          x = b.x; y = b.y; turn = b.turn;
          if (now > b.next) { b.glyph = code(); b.next = now + 60 + Math.random() * 120; }       // (it scrambles on the wing)
        }
        if (b.state === 2) {
          if (piled && now >= b.go) {            // rising to its place, righting itself
            if (now > b.out + 90) continue;
            var p = Math.min(1, (now - b.go) / RISE);
            p = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
            x = b.px + (b.tx - b.px) * p + Math.sin(p * Math.PI) * b.bend * 0.4;
            y = b.py + (b.ty - b.py) * p;
            turn = b.turn * (1 - p);
            if (now > b.next) { b.glyph = code(); b.next = now + 60 + Math.random() * 120; }
          } else {                               // lying in the pile, still
            var s = Math.min(1, (now - b.since) / 90);
            x = b.sx + (b.px - b.sx) * s; y = b.sy + (b.py - b.sy) * s;
          }
        }
        pen.globalAlpha = (b.bright ? 0.85 : b.dim) * (piled ? Math.min(1, Math.max(0, (b.out + 90 - now) / 90)) : 1);
        pen.fillStyle = b.bright ? '#9dffb0' : '#00d936';       // (a softer green than the page's own, so they don't glare)
        var cos = Math.cos(turn) * sharp, sin = Math.sin(turn) * sharp;
        pen.setTransform(cos, sin, -sin, cos, (x + size * 0.3) * sharp, (y + size * 0.5) * sharp);
        pen.fillText(b.glyph, -size * 0.3, -size * 0.5);
      }
      r.frame = requestAnimationFrame(draw);
    })();
    // the old cards' words scramble as they wear away
    var oldTexts = [];
    old.forEach(function (card) { oldTexts = oldTexts.concat(textsOf(card)); card.classList.add('breaking'); });
    r.flicker = setInterval(function () {
      oldTexts.forEach(function (node) { node.nodeValue = mix(words.get(node), 0); });
    }, 60);
    // the swap, once the old cards are all gone: the new ones are there,
    // unseen and their words blank, till the pile has risen into them
    var texts = [];
    r.timers.push(setTimeout(function () {
      swapped = true;
      old.forEach(function (card) { card.classList.remove('breaking'); card.style.clipPath = ''; });
      oldTexts.forEach(function (node) { node.nodeValue = words.get(node); });
      oldTexts = [];
      clearInterval(r.flicker);
      show(true);
      fresh.forEach(function (card) {
        card.classList.add('unformed');
        textsOf(card).forEach(function (node) { texts.push(node); node.nodeValue = mix(words.get(node), 0, true); });
      });
    }, gone + 70));
    // the new cards show through (in `wait` ms, as the characters arrive):
    // their words scrambled first, then the real ones, left to right
    function form(wait) {
      r.timers.push(setTimeout(function () {
        fresh.forEach(function (card) { card.classList.remove('unformed'); card.classList.add('forming'); });
        var head = document.querySelector('#' + shown + ' h2');
        if (head) { var htext = head.getAttribute('data-text') || head.textContent, hn = 0; head.setAttribute('data-text', htext);
          var ht = setInterval(function () { hn++; head.textContent = hn >= 10 ? htext : mix(htext, Math.round(htext.length * hn / 10)); if (hn >= 10) clearInterval(ht); }, 50); }
        var step = 0, steps = 10;
        r.flicker = setInterval(function () {
          step++;
          texts.forEach(function (node) { var text = words.get(node); node.nodeValue = mix(text, Math.round(text.length * step / steps)); });
          if (step >= steps) { clearInterval(r.flicker); restore(); }
        }, 40);
      }, wait));
    }
    r.timers.push(setTimeout(finish, gone + 4500));      // (whatever happens, all is put right)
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
