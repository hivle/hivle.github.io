# To do

Planned, not built yet. Kept here so it isn't lost between sessions.

## Cloudflare backend (free tier)

Needs first: a free Cloudflare account, and an API token saved as a secret in
a new backend repo so pushes deploy automatically. R2 storage also needs a
payment card on file (charged only above 10 GB).

- [ ] **Worker + D1 database**: one small backend for everything below.
- [ ] **Shared leaderboard** for Plane War and Flappy Bird, shown in each
      game's own high-score screen.
  - One entry per visitor (random ID kept in the browser), best score only.
  - Names: three letters or digits.
  - Falls back to the local list when the backend is unreachable.
- [ ] **Visitor counter** moved to the Worker, replacing
      abacus.jasoncameron.dev (the count restarts from zero).
- [ ] **Message board** on the site.
  - Turnstile captcha.
  - Per-IP limits: one message every 30-60 seconds and a daily cap (numbers
    to be chosen); the same idea for score submissions.
  - IPs stored hashed, for a day at most; a block list for banned ones.
  - Length cap and a basic bad-word filter.
  - Owner messages: verified by a password stored as a Worker secret, shown
    with an OWNER badge; other posts can't use the owner's name.
  - Owner tools behind the same password: delete messages, block IPs.
- [ ] **Music hosting** on R2. Still to decide: tracks for visitors to listen
      to on the site, or music used inside the games. Only music that is ours
      to share.

## Hiding the code (optional, bigger step)

- [ ] Move the site and games from GitHub Pages to Cloudflare Pages, so the
      repos can be made private.
- [ ] Move download files to R2 (private repos can't serve public release
      files).
- [ ] With private repos, build desktop apps only on releases, to stay inside
      GitHub's 2,000 free build minutes a month.

## Smaller open items

- [ ] **Plane War downloads**: merge `claude/web-version` into plane-war's
      `main`, publish a release, then add the Windows / Mac / Linux menu to
      its card.
- [ ] **Card tag**: change "Web game" to "Plays in browser", or remove it.
- [ ] **Reddit Archiver on the Chrome Web Store**: publish the extension
      there (one-time $5 developer fee, store listing, review), then change
      its card from "Download ZIP" + install steps to an "Add to Chrome"
      button.
- [ ] **Not-found page for Plane War**: the step is on `claude/web-version`;
      it goes live when that branch is merged into `main`.
- [ ] **Chess**: merge the new screenshots branch
      (`claude/fix-bugs-improve-gameplay-BrbMT`) so the README shows them.
