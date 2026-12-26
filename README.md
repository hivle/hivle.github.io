# hivle.github.io

A page of games to play in the browser. Plain HTML, CSS and JavaScript, no build step: GitHub Pages
serves the files as they are.

- `index.html`: the page, in a Games and a Tools section. Each item is one `<article class="card">`; a
  commented-out template card shows how to add another.
- `style.css`: the look (green-on-black terminal).
- The page's JavaScript, one file per part:
  - `script.js`: the falling-code background, the tabs, the visitor count and other small things.
  - `games.js`: "Play" opens a game in a pop-up, loading it only on click.
  - `game-chat.js`: the AI chat beside a game.
  - `radio.js`: the radio.
  - `tv/set.js`: the TV itself (channels, picture, sound).
  - `tv/chat.js`: the chat of the channel the TV is on.
  - `lock.js`: the enter screen and the password lock.
- `winplayer/`: the public download page of the music player WinPlayer. The app asks
  `/download/winplayer-version.txt` (see `worker.js`) once a day whether it is out of date, and links here. On
  Windows and Linux it also updates itself from `/download/`: `winplayer-version.js` tells it each
  file's address, SHA-256 and size, from the release's own `version.txt`.
- `worker.js`, `lounge.js`, `characters.js`: the server side (a Cloudflare Worker): the chats, the AIs
  and the visitor count. The Worker also numbers the pages' scripts and stylesheets by what is in
  them (`?v=...`), so browsers can keep them for a year and still never use an old copy. A new `.js` or
  `.css` file goes in `FILES` in `worker.js` and `run_worker_first` in `wrangler.jsonc`.
- `retry.js`: asks GitHub again when a download fails for a moment.
- `tests/`: the tests. `node tests/run.js` runs them all (see `tests/README.md`).
- `yt-downloader/`: the public download page of YT Downloader. The app asks
  `/download/yt-downloader-version.txt` (see `worker.js`) for the newest version, gets its updates from
  `/download/`, and links here.
- `reddit-archiver/`, `chess-desktop/`: the public pages of Reddit Archiver and of Chess as a program.
  These four pages open in a window on the home page: any link there with `data-window="its name"`.
- `stat/`: the game STAT, already built (its source is not in this repo); replace the whole folder to
  update it.
- `assets/`: screenshots and icon. Tech logos (inside `index.html`) are from
  Simple Icons (CC0).

Links are root-relative (`/chess/`, `/assets/...`), so they keep working under
a custom domain.

To preview locally: `python3 -m http.server` in this folder, then open
http://localhost:8000. Games such as `/chess/` live in their own repos (STAT, in `stat/`, is the exception), so
Play only works on the real site.
