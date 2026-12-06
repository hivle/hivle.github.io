// "▶ Play" buttons: open the game in a pop-up player. The iframe is created on
// click (games are big downloads) and removed on close, which stops the game.
// Without JavaScript the buttons are plain links to the game's own page.
(function () {
  var dialog = document.getElementById('player');
  if (!dialog || !dialog.showModal) return;   // very old browser: keep plain links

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
    dialog.style.setProperty('--w', link.dataset.width || 800);
    dialog.style.setProperty('--h', link.dataset.height || 600);

    var frame = document.createElement('iframe');
    frame.src = link.href;
    frame.title = link.dataset.title || 'Game';
    frame.allow = 'autoplay; fullscreen; gamepad';
    stage.appendChild(frame);

    dialog.showModal();
    frame.focus();
  });

  document.getElementById('player-close').addEventListener('click', function () {
    dialog.close();
  });

  // Also runs when the dialog is closed with Esc.
  dialog.addEventListener('close', function () {
    var frame = stage.querySelector('iframe');
    if (frame) frame.remove();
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
