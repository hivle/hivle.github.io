# Tests

    cd tests && npm install && npx playwright install chromium   (once)
    node tests/run.js             every test (about 8 minutes)
    node tests/run.js chat api    only the files with "chat" or "api" in their name

`run.js` starts the site on this machine with empty storage, with YouTube replaced
by a stand-in player.

| File | What it checks |
|---|---|
| `unit.test.mjs` | the code's own small rules |
| `api.test.js` | pages and files are served, version numbers, visitor count |
| `chat.test.js` | the TV chat: joining, talking, limits |
| `page-window.test.js` | a program's own page opening in a window over the home page |
| `rests.test.js` | nothing works for nobody: slideshow pictures, a kept game, the TV's sound engine |
| `game-missing.test.js` | a game that isn't there says so, and never opens the site inside the game window |
| `game-scroll.test.js` | with a game open, the mouse wheel never moves the page behind it |
| `tabs.test.js` | switching tabs: the Matrix-character animation |
| `tv.test.js` | the TV: switching on, channels, handover between videos, no pause button |
| `tv-flip-back.test.js` | flipping away and back while a channel locks in |
| `tv-sound.test.js` | the switch-on sounds: button, clack, buzz, whine |
| `tv-signal.test.js` | bad reception and the snow |
