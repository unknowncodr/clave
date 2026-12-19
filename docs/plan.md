# Clave: plan for the service

Draft for discussion, 15 December 2026. **Scope for now (17 December 2026): the interface only.** The website, server setup and panel are clickable drafts with made-up data. No scripts, accounts, payments or real servers until that changes; the rest of this plan is for later. Nothing is bought. Agreed so far (16 December 2026): the icon, events first, Minecraft only, and a setup page where customers choose the software and city.

## What is sold

**Update, 19 December:** two products. The **event server** (below) on machines Clave keeps for events, and **your own machine**: a whole dedicated machine rented by the day or month, where the customer runs as many servers as they like, each in its own container (for example LXC or Docker with fixed limits, to be chosen), including proxy networks. The draft is `/machine/`. Monthly rental of a whole machine replaces the earlier "large server".

| | Event server | Large server |
|---|---|---|
| For | One event: civilization events, tournaments, launches | Communities that are always big |
| Term | A few days, rehearsal included | Monthly |
| What the customer pays for | The machine, the setup and the rehearsal | The machine and upkeep |
| Competition | I found few offers for a whole machine by the day | Many hosts; Pine Hosting lists a 9800X3D machine at $275 a month |

**Decided: start with event servers only.** That is where Clave is different. Monthly servers come later, for customers who ask to stay.

## What a machine costs us

Hetzner's own pages, read 15 December 2026, without VAT. Both machines: no minimum term, cancel at any time, Germany or Finland.

| Machine | Setup fee | Per hour | Monthly cap | 4 days | 7 days |
|---|---|---|---|---|---|
| AX42 (Ryzen 7 PRO 8700GE, 64 GB) | €49 | €0.1586 | €99 | about €64 | about €76 |
| AX102 (Ryzen 9 7950X3D, 128 GB) | €129 | €0.4150 | €259 | about €169 | about €199 |

- **The setup fee is most of the cost of a short rental.** Two separate 4-day AX102 rentals cost about €338, while keeping one machine all month costs €259 plus the first setup fee. With two or more events a month, keep a machine and reuse it.
- **The AX102 is the likely fit, but it is untested.** Our 200-bot test ran on a Ryzen 7 7800X3D. The 7950X3D has the large cache on only half its cores, so the server must be tied to those cores. Test it before promising a player count.
- These are costs, not prices. The price must also cover setup hours, support, payment fees, failed orders and tax.
- **Reselling:** Hetzner's terms (7.1) let a customer give others use of its servers, but Clave stays the only contract partner and is liable for what its customers do (7.3, 9.2). They don't mention game servers in the part that was read. Ask Hetzner in writing before the first sale.

## Cities

**Decided: Helsinki opens first.** Germany (anywhere in the country), New York and Los Angeles follow. Provider pages read 16 December 2026, prices without VAT unless the page says otherwise. **One host, Hetzner, covers Helsinki and Germany with the same machine by the hour. No host found covers the two US cities with an AMD X3D chip for a few days at a time.**

| City | Found | Short rental? |
|---|---|---|
| Helsinki | Hetzner AX102, 7950X3D, €0.4150 an hour | Yes, with a €129 setup fee |
| Germany | Hetzner AX102 in Falkenstein, 7950X3D, €0.4150 an hour | Yes, with a €129 setup fee |
| New York | Expanse, 9950X, $399 a month. VibeGAMES, 9950X, €449 a month | Only monthly |
| Los Angeles | Expanse, 9950X, $399 a month. Serverside, 9950X, hourly on request from $0.591 (currency unclear, probably Canadian dollars) | Perhaps, ask Serverside |

- The 9950X is fast but lacks the large cache, and our load test ran on a chip that has it. Test before promising a player count.
- A monthly machine for one event costs far more than an hourly one. **Suggestion: add Germany second**, since the same setup script and host work there, and rent in the US when a paying event needs it, with a price that covers the whole month.
- For every host, ask about reselling, game servers and attack protection before relying on it.

## Server software

The setup page offers Paper, Folia, Fabric, Forge, NeoForge, Vanilla and "something else". Which versions are ready comes from each project's download page (16 December 2026) and is written into `site/setup/setup.js`, so it must be updated when new versions come out.

- **Folia needs a different machine.** Its makers advise at least 16 real cores, and only plugins marked for Folia load.
- **Each one is more to support.** Suggestion: be ready with Fabric and Paper first, since our own tools and tests are for Fabric, and take the others case by case.
- The extras on the setup page (queue, voice, block log, staff tools) need a tested answer for every software and version offered.

## How a server is provisioned

1. The order is accepted by hand, after checking game, mods, player count, dates and region.
2. Rent the machine at least two days before handover, or wipe and reuse one we keep. Hetzner has an API that could automate this later.
3. One script installs the system, firewall, panel, game server, monitoring and off-machine backups.
4. Load the customer's world and mods, generate the map in advance, then run a load test with bots.
5. Rehearse the start with the customer, and freeze changes until the event.
6. Afterwards, hand over the files, keep a backup for an agreed time, wipe the machine, and cancel or reuse it.

## What the customer panel needs

**For the first sale:** start, stop and restart; console; file access; backup and restore; live load, memory and player count; logins for several staff.
Use an existing open-source panel, such as Pterodactyl or Pelican, rather than building one. Check its licence and current state first.

**Later, if customers ask:** join queue, scheduled phases, lag finder and player rollback.

**Not now:** own accounts, automatic ordering, automatic billing.

## The smallest version that could be sold

One product: **a Minecraft Java event server in Europe, for up to a week, one event at a time.**

- The landing page with a contact address, and orders agreed by message
- One machine type, set up by script, with a ready-made panel
- A rehearsal and a load test included
- A written agreement: what is included, what happens if it fails, refunds, and how data is deleted
- Invoice sent by hand, paid before the machine is rented

Before the first sale: run one free or cheap pilot with a real crowd. That gives real numbers and shows how many hours an event takes.

## Main risks

- **Failure on event day.** There is no second chance, so have a spare machine plan and recent backups.
- **Attacks (DDoS).** Check what protection the provider gives for game traffic before choosing one.
- **Minecraft rules.** Mojang's usage guidelines cover servers and commercial use. Their page could not be opened automatically, so read it before using the Minecraft name or selling.

## Decisions for you

| # | Decision | Suggestion |
|---|---|---|
| 1 | Icon | **Decided:** number 7, refined, 200 blocks |
| 2 | Keep the name Clave? (see [name-check.md](name-check.md)) | Yes, after a trademark search |
| 3 | Events first, monthly first, or both | **Decided:** events first |
| 4 | Rented or own hardware | Rented; own hardware needs a data centre and upfront money |
| 5 | Which games | **Decided:** Minecraft Java only |
| 6 | Cities: which opens first | **Decided:** Helsinki. Then Germany, and the US when an event needs it |
| 7 | Support on event day: none, on call, or present | On call at agreed hours |
| 8 | Payments | Invoice first. Compare Stripe with a seller of record, which handles VAT, when orders repeat |
| 9 | Who is the legal seller | Settle this first: company form, age rules, tax and insurance, with an adviser or the authority where you live |
| 10 | Price and pilot customer | Run the pilot, then set the price |
