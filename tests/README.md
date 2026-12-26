# Tests

    cd tests && npm install && npx playwright install chromium   (once)
    node tests/run.js             every test (about 15 minutes)
    node tests/run.js chat api    only the files with "chat" or "api" in their name

`run.js` starts the site on this machine with empty storage, and a stand-in for the AI service, so
nothing is spent and no key is needed. YouTube is replaced by a stand-in player too.

| File | What it checks |
|---|---|
| `unit.test.mjs` | the AIs' days, sleep hours and prompts; the code's own small rules |
| `api.test.js` | pages and files are served, version numbers, visitor count, game chat limits |
| `chat.test.js` | the TV chat: joining, talking, limits, an AI answering |
| `chat-away.test.js` | a TV tab forgotten in the background isn't talked to |
| `chat-idle.test.js` | an AI speaking up when the room has gone quiet |
| `chat-night.test.js` | AIs talking with nobody there; what's on is forgotten when the last visitor leaves |
| `game-chat-*.test.js` | the chat beside a game: watching, order of lines, keys reaching the game |
| `page-window.test.js` | a program's own page opening in a window over the home page |
| `rests.test.js` | nothing works for nobody: slideshow pictures, a kept game, the TV's sound engine |
| `game-missing.test.js` | a game that isn't there says so, and never opens the site inside the game window |
| `game-scroll.test.js` | with a game open, the mouse wheel never moves the page behind it |
| `tabs.test.js` | switching tabs: the Matrix-character animation |
| `tv.test.js` | the TV: switching on, channels, handover between videos, no pause button |
| `tv-flip-back.test.js` | flipping away and back while a channel locks in |
| `tv-sound.test.js` | the switch-on sounds: button, clack, buzz, whine |
| `tv-signal.test.js` | bad reception and the snow |
