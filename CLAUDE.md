# Clave

A planned hosting service for big Minecraft events. Read `HANDOFF.md` before the first change: it has every decision so far and the reasons.

- **Interface only.** The website, server setup and panel are clickable drafts with made-up data. Don't build scripts, accounts, payments or anything that talks to a server unless asked. The one exception is `/catrack/`, which connects to the owner's own CatRack agent: never put its address or key in a file.
- Plain HTML, CSS and JavaScript in `site/`. No framework and no build step.
- Run it: `python serve.py`, then open http://127.0.0.1:8790
- After changing any CSS, JS or image in `site/`, or the icon: `node brand/make-icon.js`. It refreshes the fingerprints in the page links and writes the generated parts of the pages.
- Before calling a change done: `python tests/check.py`, then look at the pages at 16:9 and at phone width.
- Placeholders are marked with a dashed box (`class="ph"`). Never invent prices, customers, reviews, uptime or player counts.
- **Pushing to `main` publishes the site** at https://clave.nomyi.se. Run the checks first, and ask before pushing.
- Never buy or register anything without a clear yes.
- Commits in this repository have no "Co-Authored-By" or other AI credit lines.
