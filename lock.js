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
