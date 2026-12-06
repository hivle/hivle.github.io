# hivle.github.io

A page of games to play in the browser. Plain HTML, CSS and JavaScript, no build step: GitHub Pages
serves the files as they are.

- `index.html`: the page, in a Games and a Tools section. Each item is one `<article class="card">`; a
  commented-out template card shows how to add another.
- `style.css`: the look (green-on-black terminal).
- `script.js`: makes "Play" open the game in a pop-up, loading it only on click,
  and draws the falling-code background.
- `assets/`: screenshots and icon. Tech logos (inside `index.html`) are from
  Simple Icons (CC0).

Links are root-relative (`/chess/`, `/assets/...`), so they keep working under
a custom domain.

To preview locally: `python3 -m http.server` in this folder, then open
http://localhost:8000. Games such as `/chess/` live in their own repos, so
Play only works on the real site.
