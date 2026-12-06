# hivle.github.io

A page of games to play in the browser. Plain HTML, CSS and JavaScript, no build step: GitHub Pages
serves the files as they are.

- `index.html`: the page. Each game is one `<article class="card">`; a
  commented-out template card shows how to add another.
- `style.css`: the look (colours, title font and piece sprites come from the chess game).
- `script.js`: makes "▶ Play" open the game in a pop-up, loading it only on click.
- `assets/`: screenshots, fonts, icon. Tech logos are from Simple Icons (CC0);
  the small pixel font is Press Start 2P (SIL Open Font License).

Links are root-relative (`/chess/`, `/assets/...`), so they keep working under
a custom domain.

To preview locally: `python3 -m http.server` in this folder, then open
http://localhost:8000. Games such as `/chess/` live in their own repos, so
Play only works on the real site.
