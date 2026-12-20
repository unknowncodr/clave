# Clave: handoff

Written 17 December 2026, updated 19 December for the next person, and their Claude, to carry on from. It covers the whole first stretch of work. "The owner" is the person who started Clave; a Claude session wrote the code and they reviewed it with screenshots.

## In short

Clave is a planned hosting service for big Minecraft events: rent a whole machine for a few days, with rehearsal, instead of by the month. So far there is an icon, a visual identity and three connected drafts:

| Page | Address when running | What it is |
|---|---|---|
| Website | `/` | Seven parts, each filling one computer screen |
| Server setup | `/setup/` | Seven steps: event, software, size and dates, location, world, extras, review |
| Panel | `/panel/` | Seven screens for running an event, with made-up players and data |
| Request | `/request/` | From sent request to ready server, in seven stages |
| Your events | `/account/` | Pretend sign-in, every event, the team, account settings |
| Report | `/report/` | After the event: players, speed, files, feedback |
| Help, Status | `/help/`, `/status/` | Questions and answers with search; status with no data yet |
| Not found | `/404.html` | Shown by GitHub Pages for any wrong address |
| Your own machine | `/machine/` | A whole rented machine: servers in their own containers, proxy network, resources, backups |
| Staff | `/admin/` | Clave's own view: fleet health sorted by trouble, requests, calendar, incidents. Linked from `/status/` |
| catrack | `/catrack/` | **The first real connection.** The owner's own computer and its Minecraft servers, run by the CatRack agent. Not linked from anywhere public; shows under Your events only in a browser that has connected |
| Your request | `/request/` | Seven stages from "Send the request" to a ready server: sent, checked, offer, accepted, setting up, rehearsal, ready |

**There is no backend,** with one exception: `/catrack/` talks to a real CatRack agent (below). Otherwise nothing is sent, saved on a server, ordered or published. No domain, company, machine or account exists. The owner said on 17 December: "Im only building the interface for now with no real backend functionality."

## Start

1. Needs Python 3 and Node. The website itself needs nothing installed.
2. `python serve.py` (or `python3`), then open http://127.0.0.1:8790
3. Optional, for the checks: `pip install playwright`, then `playwright install chromium`, then `python tests/check.py` while the site is running.

**Working together.** The code is at https://github.com/unknowncodr/clave. Clone it, work on a branch or straight on `main`, and pull before you start. Every push to `main` publishes `site/` to https://clave.nomyi.se within a minute or two (`.github/workflows/pages.yml`), so check before you push.

## Two ways to host

Decided 19 December. **Event server:** the default. We set up the customer's event on a machine we keep for hosting events, with a rehearsal. **Your own machine:** the customer rents a whole dedicated machine and builds servers on it themselves, each in its own container with its own cores, memory and disk, for example a Velocity proxy with a lobby and game servers. Clave's staff see both kinds of machine, plus spares, in `/admin/`.

## Decisions by the owner

In the order they came. Treat these as settled.

1. **Name and theme:** "Its name will be clave and the icon is a play on a clover with some kind of empty space C. The theme is green."
2. **Icon:** liked round one's number 4 (pixel blocks) and 2 (one lighter leaf), and the 200 squares in the hero. From the second round they chose number 7, the one with a stem, and asked for it to look "more complete and thought through". After the redraw they moved one stem block by hand "so its perfect". **The icon is final.** Don't redraw it.
3. **16:9:** the whole site should use the wide format on computers.
4. **Events first.** Monthly servers come later, and the site shows them tagged "Later".
5. **Minecraft only** (Java Edition).
6. **Custom server setup** where the customer picks the software, "like fabric, paper, folia, forge", and the location, "and expand from there".
7. **Locations:** Helsinki first. Then Germany ("anywhere in germany really"), New York and Los Angeles.
8. **Interface only for now.**

Still open: prices, support on event day, payments, who the legal seller is. See the table at the end of `docs/plan.md`.

## How the owner likes to work

- They look at the result and send screenshots. Show pictures of what changed.
- Several clearly different options for visual choices, then refine the chosen one.
- Plain words, and a clear recommendation.
- Generous follow-through: "expand from there" meant a complete flow, not two dropdowns.

## The look

- **Everything is built from blocks.** The logo is exactly 200 blocks (186 in the clover, 14 in the stem), one per player at a big event. The same blocks fill up as players join in the panel, show the player count in the setup, and draw the calendar, the map and the small pictures. Keep new pictures in this language.
- **Lucky leaf:** the top right leaf is lighter and runs into the empty C. It fills last.
- **Colours:** Ink `#0B1F15`, Forest `#0E6B3D`, Leaf `#12804A`, lucky leaf `#4CC27F`, Bright `#3DDC84`, Mint `#B6F5CF`, Mist `#EAF5EE`, Soft `#4A6055`. Contrast figures are in `brand/README.md`. Amber `#8A5200` for warnings and red `#B3261E` for destructive buttons.
- **Type:** Familjen Grotesk, hosted in `site/fonts/` (Open Font License).
- **Small sizes:** under 40 px, use the icon without its stem (`brand/icon/clave-small.svg`).
- **Copy:** short and plain. Say what is planned, not what sounds good.

## Where things are

```
site/index.html, style.css     the website
site/setup/                    the server setup; also uses panel.css
site/panel/                    the panel
site/request/                  from request to ready server; also uses panel.css
site/panel.png                 picture of the panel shown on the website
brand/make-icon.js             the icon's 200 blocks, and every generated part of the pages
brand/icon/                    the final icon files
brand/concepts*, round2*       earlier rounds, kept for reference
brand/map.txt, make-map.js     the block map on the website (Natural Earth, public domain)
brand/make-globe.js            where the globe has land, into site/setup/globe-land.js (same source)
docs/plan.md                   the service plan, costs and open decisions
docs/name-check.md             who else uses the name Clave
site/shared/                   helpers and styles shared by the newer pages
brand/make-og.py               draws site/og.png, the picture shown when the link is shared
docs/review.md                 review of the whole interface, 19 December, with ideas for later
tests/check.py                 clicks through every page and checks that they fit
tests/mock-agent.js            a stand-in CatRack agent for the checks
site/catrack/                  the owner's own computer, through the CatRack agent
site/shared/serverview.*       the server list and one server in full, for any machine
site/shared/mcinv.*            the Minecraft inventory, drawn like the game
site/shared/agent.js           talking to a CatRack agent, real or pretend
.github/workflows/pages.yml    publishes site/ to GitHub Pages on every push to main
```

## How it works

- **Generated parts.** `brand/make-icon.js` writes between comment markers in the pages: `<!--dots-->`, `<!--map-->`, `<!--path-->` and `<!--art:name-->`. Change them in the script, not in the HTML. It also puts a fingerprint after each file name, such as `style.css?v=1a2b3c4d`.
- **Wide layout.** One media query is used everywhere: `(min-width: 1100px) and (min-aspect-ratio: 3/2) and (min-height: 560px)`. Inside it the root font size follows the window, so sizes are in `rem`. Website parts are at least one screen tall; the panel and setup fit the window exactly. Other windows get a normal scrolling page.
- **Setup.** The form is the state (`read()` and `write()` in `setup.js`). It is kept in the browser's `localStorage` under `clave-setup`, and can be shared as a link (`?s=`). `checks()` holds the warnings. "See it in the draft panel" opens `/panel/?mine`, which shows that setup.
- **Step 1, "What are you running?"** Five columns, each a live Minecraft scene drawn with Three.js (`site/setup/event-scenes.js`, styles in `event.css`). The blocks, textures, Steve and items are the game's own files, read at runtime from public copies (vanilla from `InventivetalentDev/minecraft-assets`; Create, Botania and Ars Nouveau from their own repositories), and lit by the page's own shader look (S switches it off). Hover a column to highlight it; click it for a black panel with two pictures taken inside the same scene, the settings it fills in, the event name, and Choose. Choosing ticks the hidden preset radio, so `setup.js` and saving work as before. Next waits for a choice; Back on step 1 goes to Your events. The scenes load only when step 1 is shown and are only drawn while it is. Without WebGL the columns stay plain; if the script cannot load at all, the old cards come back (`ev-off`). Edit `event-scenes.js` directly: it is not generated.
- **Step 2, "Choose the server software".** One live courtyard with the software on seven pedestals, turning: paper for Paper, the Folia, Fabric and NeoForge logos (loaded from the projects' own repositories and drawn as pixel icons), an anvil for Forge, a grass block for Vanilla and a command block for Something else. Clicking a name ticks the hidden software radio, so `setup.js` still fills the version list, the note and the saving; the version picker and note sit in the white panel on the right. It shares step 1's canvas and code (`event-scenes.js`), with styles in `software.css`. Without the scenes, the old cards come back.
- **Version list.** `software` in `setup.js` says which Minecraft versions each server software is ready for. It was checked on 16 December 2026 at the projects' own download pages and **does not update itself**.
- **Globe.** The location step is built around a globe (`site/setup/globe.js`, plain canvas). Drag to turn it, hover an icon for its label, click an icon or a card to choose. The places come from `cities` and `lands` in `setup.js`. The second line of each label, "[Hosting provider and datacenter]", is a placeholder for the owner to fill in. One place is always chosen on this step, so the slow turning when nothing is chosen never shows here.
- **Delay figures.** The location step shows the least delay that distance allows (light in fibre, there and back). It is not a measurement, and the page says so.
- **Panel data** is invented in `panel.js`: player names, tick times, files and backups.
- **Request.** "Send the request" in the setup saves `clave-request` in `localStorage` (the setup, when it was sent, and the customer's own messages) and opens `/request/#sent`. The stage is the `#` part of the address, so any stage can be previewed. Without a saved request the page shows a sample. Clave's messages are written per stage in `request.js`. The clover fills as the work goes on: the plain leaves by the rehearsal, the lucky leaf only when the server is ready. Price, payment, terms, reply time and support are dashed placeholders.

- **Server view** (`site/shared/serverview.js`, `.css`). One view for any machine's Minecraft servers: a list with search and filters, then per server an overview with charts, the console, players and settings. It works on a "link" (`site/shared/agent.js`): `SocketLink` talks to a real CatRack agent, `SampleLink` is a pretend agent in the browser with the same messages. The sample machine page uses `SampleLink` (the **Open** button on a server), catrack uses `SocketLink`.
- **Inventory** (`site/shared/mcinv.js`, `.css`). Drawn like the game: the same screens, slot sizes, tooltips, counts, durability bars and Minecraft font (IdreesInc, OFL, `site/fonts/`). Shulker boxes, chests and bundles open. Item pictures come from jsDelivr: the newest set at first, then the server's own version (from `InventivetalentDev/minecraft-assets`), with blocks drawn as real cubes. Sample players are in `samples.js`.
- **catrack, and keeping it private.** The page holds no secrets. You type the agent's address and its key; the browser then talks straight to the agent (`wss://.../ws?token=`). The key is kept only for the tab, or in `localStorage` if "Stay connected" is ticked, and goes nowhere but the agent. Anyone without the key sees only the connect form. **But** anyone who can push to this repository can change the page's code, and that code runs with the key in the browser. Protect `main` (pull requests with the owner's review), or give the agent a key for Clave with fewer rights (CatRack can make keys per server, see its `auth.js`).
- **CatRack agent changes** (in its own repository, `catrack-backend`). Only additions, so CatRack's own dashboard still works: `damage` and `maxDamage` on worn items, and a `host_stats` message every 5 seconds with the whole machine's processor and memory use. And `set_vitals`, which fills a player's health or food by changing their save file, so Heal and Feed work on offline players and stopped servers too (it also sends the effect commands while the server runs).
- **Tests and catrack.** `tests/mock-agent.js` is a stand-in agent (Node, no packages) on port 8068 with the key `test-token-for-clave`. `tests/check.py` starts it by itself.

## Learned the hard way

- **Give popups a background colour.** The panel's `dialog` had none and came out black behind dark text.
- **Old stylesheets.** A plain Python web server let the browser mix a new page with an old stylesheet, so new pictures turned black. `serve.py` and the fingerprints fix that. Use `serve.py`, not `python -m http.server`.
- **Small laptops** (1366 x 650) are where a part first gets too tall.
- **Small lobes look like a gear.** Several icon drafts failed on that.

## Facts found, with dates

Details and prices are in `docs/plan.md`. Check them again before relying on them.

- Hetzner rents the AX102 (Ryzen 9 7950X3D, 128 GB) by the hour in Helsinki and Falkenstein, with no minimum term: €0.4150 an hour plus €129 setup, without VAT (16 December 2026). The setup fee is most of the cost of a short rental.
- No host was found with an AMD X3D chip in New York or Los Angeles for a few days at a time.
- A Minecraft server does most of its work on one thread, so fast cores with a large cache matter most. Folia is the exception: its makers advise at least 16 real cores, and it only loads plugins marked for it.
- In the owner's own test, a modded 1.21.1 server with 200 **simulated** players averaged about 27 to 34 ms a tick on a Ryzen 7 7800X3D (the limit is 50). That is not a promise to customers, and the AX102 is untested.
- No hosting company called Clave turned up, but a hospitality software company, a software studio and a crypto wallet use the name. No trademark register was searched.
- Mojang's usage guidelines could not be opened automatically. Someone must read them before anything is sold.

## What could come next

Suggested, not decided. All as drafts with made-up data:

1. ~~**From request to ready server**~~: done as a first draft on 17 December 2026 (`/request/`).
2. ~~**Sign-in and "My servers"**~~: done on 19 December (`/account/`).
3. ~~**After the event**~~: done on 19 December (`/report/`).
4. **Clave's own view:** incoming requests, booked machines and running servers.
5. ~~**Small pages**~~: help and status done on 19 December. Terms and privacy are still to come.

More ideas are in `docs/review.md`.

## Limits that still apply

- **Mod artwork on step 1.** Create, Botania and Ars Nouveau reserve all rights to their textures, and Minecraft's EULA limits commercial use of its own. The owner chose to publish step 1 with them and takes responsibility for getting permission; swap the Modpack scene to vanilla blocks if a mod says no.
- **Software logos on step 2.** The Folia, Fabric and NeoForge logos belong to those projects. Showing them to name the software is usually fine, but check each project's brand rules before publishing.
- Don't publish, deploy, buy or register anything without the owner's clear yes.
- No invented testimonials, statistics, guarantees or prices.
- Keep the line "Not an official Minecraft service. Not approved by or associated with Mojang or Microsoft."
- Don't put anyone's real name or private email in the files.
