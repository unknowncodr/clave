# Review of the interface, 19 December 2026

A pass over every page, at 16:9 and on a phone. Clave is still an interface only: nothing on these pages sets up a real server, sends an email or takes money.

## What was good

- One clear idea everywhere: the clover of 200 blocks fills up as an event comes together and as players join.
- Every placeholder is honest and marked, and nothing invents prices, uptime or customers.
- The setup's warnings ("no rehearsal day", "Folia on a small map") are the most useful part of the product.
- The request page (from Harley4king) turns a form into a story with seven stages, and the globe makes the location step feel real.

## What was missing or weak

| Problem | What was done |
|---|---|
| No home for a customer. Setup, request and panel were separate pages with no way between them | **Your events** (`/account/`): sign-in without a password, every event with a clover showing how far it has come, the team and account settings. Setup, request and panel link back to it |
| The story stopped when the server was ready | **Report** (`/report/`): who came, players and speed over time, what we noticed, downloads, a countdown until files are deleted, feedback and "book it again" |
| No help, no status, no page for a wrong address | **Help** (`/help/`) with search, **Status** (`/status/`) that shows "no data yet" instead of made-up uptime, and a **page not found** with a clover missing blocks |
| The panel could only send messages now | **Planned messages** in the event plan. When the event has ended, the panel points to the report |
| Sharing a link showed no picture | A link preview picture (`site/og.png`, made by `brand/make-og.py`) |
| The website's footer had only placeholders | Links to Help, Status and Your events, and a Sign in button |
| New pages had to be added to `make-icon.js` by hand | It now finds every page in `site/` |

## Ideas for later

Roughly in order of how much they would help.

1. **Clave's own view.** Incoming requests, a calendar of booked machines and every running server, for the people who run Clave.
2. **Join page for players.** A page an organiser shares with players: the address, the mods to install, rules and the start time, with the join queue's place in line.
3. **Event plan as a timeline.** Phases, planned messages, the border and PvP changes on one line over the event days.
4. **Compare plans.** Side by side what an event server and a monthly server include, once prices exist.
5. **Dark theme** for the panel, which organisers keep open for hours.
6. **Languages.** Swedish first, if the first customers are nearby.

## Known limits of the drafts

- Everything is kept in the browser's `localStorage`: clearing the browser clears the drafts.
- The request page shows the last request sent from this browser only.
- The samples on "Your events" (Spring Civilization, Builders Weekend, Winter Cup) are always shown and marked "Sample".
