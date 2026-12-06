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
