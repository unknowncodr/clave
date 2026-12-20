"""Clicks through the website, setup and panel, and checks that they fit common screens.
It also starts tests/mock-agent.js (needs Node) to connect the catrack page to a stand-in agent.

Start the site first (python serve.py). Needs:  pip install playwright  and  playwright install chromium
Then:  python tests/check.py            add  --pictures folder  to save a screenshot of every screen
"""
import pathlib
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8790/"
WIDE = [(1920, 945), (1536, 730), (1366, 650), (1280, 720), (2560, 1300)]
OTHER = [(1416, 1149), (768, 1024), (375, 812)]
SETUP = ["event", "software", "size", "location", "world", "extras", "review"]
PANEL = ["overview", "players", "console", "plan", "files", "backups", "settings"]
REQUEST = ["sent", "checked", "offer", "confirmed", "preparing", "rehearsal", "ready"]
REPORT = ["summary", "players", "speed", "files", "feedback"]
ACCOUNT = ["events", "team", "account"]
PLAIN = ["help/", "status/", "no-such-page/", "catrack/"]
MACHINE = ["overview", "servers", "network", "resources", "backups", "machine"]
ADMIN = ["fleet", "requests", "calendar", "incidents"]
FITS = """[document.documentElement.scrollWidth - innerWidth,
  document.documentElement.scrollHeight - innerHeight,
  (f => f ? f.scrollHeight - f.clientHeight : 0)(document.querySelector('form#f'))]"""

pictures = pathlib.Path(sys.argv[sys.argv.index("--pictures") + 1]) if "--pictures" in sys.argv else None
problems = []


def check(ok, what):
    if not ok:
        problems.append(what)


with sync_playwright() as pw:
    browser = pw.chromium.launch()

    def page(w, h):
        p = browser.new_context(viewport={"width": w, "height": h}).new_page()
        p.on("pageerror", lambda e: problems.append(f"script error: {e}"))
        # only this site's files: item textures are looked up on a CDN, and a missing one is expected
        p.on("response", lambda r: r.status >= 400 and r.url.startswith(BASE) and "no-such-page" not in r.url and problems.append(f"{r.status}: {r.url}"))
        return p

    def picture(p, name, full=False):
        if pictures:
            pictures.mkdir(parents=True, exist_ok=True)
            p.screenshot(path=str(pictures / f"{name}.png"), full_page=full)

    for w, h in WIDE + OTHER:
        wide = (w, h) in WIDE
        p = page(w, h)
        p.goto(BASE)
        p.wait_for_timeout(2800 if pictures else 300)
        check(p.evaluate(FITS)[0] <= 0, f"website is wider than {w}x{h}")
        if wide:
            tall = p.evaluate("[...document.querySelectorAll('.screen')].filter(s => s.getBoundingClientRect().height > innerHeight + 1).map(s => s.className)")
            check(not tall, f"website parts taller than {w}x{h}: {tall}")
        picture(p, f"website-{w}", full=True)
        p.evaluate("localStorage.setItem('clave-user', JSON.stringify({email: 'check@example.com'}))")
        for page_ in PLAIN:
            p.goto(BASE + page_)
            p.wait_for_timeout(150)
            check(p.evaluate(FITS)[0] <= 0, f"{page_} is wider than {w}x{h}")
            picture(p, f"{page_.strip('/')}-{w}", full=True)
        for where, steps in (("setup", SETUP), ("panel", PANEL), ("request", REQUEST), ("report", REPORT), ("account", ACCOUNT), ("machine", MACHINE), ("admin", ADMIN)):
            for step in steps:
                p.goto(f"{BASE}{where}/#{step}")
                p.reload()  # a new hash alone does not reload the page
                p.wait_for_timeout(150)
                x, y, inner = p.evaluate(FITS)
                check(x <= 0, f"{where} {step} is wider than {w}x{h}")
                check(not wide or (y <= 0 and inner <= 0), f"{where} {step} is taller than {w}x{h}")
                if wide and where == "request":
                    cut = p.evaluate("(s => s.scrollHeight - s.clientHeight)(document.querySelector('.stage'))")
                    check(cut <= 0, f"request {step} needs scrolling at {w}x{h}")
                picture(p, f"{where}-{step}-{w}")

    # setup: choose, get warned, and carry the choice into the panel
    p = page(1440, 810)
    p.goto(BASE + "setup/")
    p.evaluate("localStorage.removeItem('clave-setup')")
    p.reload()
    # step 1: Next waits for a choice; a column opens its panel, where the event gets its name
    check(p.is_disabled("#next"), "Next works before an event is chosen")
    p.click(".ev-col[data-k=own]")
    p.fill("#ev-info [name=name]", "Check event")
    p.click("#ev-info .ev-use")
    try:
        p.wait_for_function("document.querySelector('#ev-info').hidden", timeout=3000)
    except Exception:
        check(False, "choosing does not close the event panel")
    check(p.is_enabled("#next"), "Next does not work after choosing an event")
    check(p.evaluate("document.querySelector('.ev-col.chosen')?.dataset.k") == "own", "the chosen event is not marked")
    p.click("nav a[href='#software']")
    p.click(".sw-tag[data-k=Fabric]")
    check(p.evaluate("document.querySelector('#f').elements.software.value") == "Fabric", "choosing a pedestal does not choose the software")
    check(p.inner_text(".sw-panel h2") == "Fabric" and p.is_visible("#version"), "the software panel does not show the choice and the version")
    p.select_option("#version", "1.21.1")
    p.click("nav a[href='#location']")
    p.get_by_label("US and Canada, west").check()
    check("Los Angeles" in p.inner_text("#advice"), "the location advice is wrong")
    p.locator("#cities .card", has_text="New York").click()
    p.wait_for_timeout(1500)
    check("New York" in p.inner_text(".globe-tip"), "the globe does not show the chosen place")
    p.locator("#cities .card", has_text="Helsinki").click()
    p.click("nav a[href='#review']")
    check("Fabric, 1.21.1" in p.inner_text("#sum"), "the review does not show the software")
    check("Los Angeles" in p.inner_text("#checks"), "the review does not warn about the location")
    p.click("#send")
    p.wait_for_url("**/request/#sent")
    check("Check event" in p.inner_text(".bar"), "the request page does not show the setup")
    check("Fabric 1.21.1 can run" in p.inner_text("#checklist"), "the request check does not show the software")
    p.goto(BASE + "request/#offer")
    p.reload()
    check("Price to be set" in p.inner_text("#offer"), "the offer price is not a placeholder")
    p.click("#accept")
    p.click("#asky")
    p.wait_for_timeout(200)
    check(p.url.endswith("#confirmed"), "accepting the offer does not move on")
    p.goto(BASE + "request/#ready")
    p.reload()
    check(p.evaluate("document.querySelectorAll('.dots rect.in').length") == 200, "the clover is not full when the server is ready")
    p.goto(BASE + "request/#rehearsal")
    p.reload()
    check(p.evaluate("document.querySelectorAll('.dots rect.lucky.in').length") == 0, "the lucky leaf fills before the server is ready")
    p.goto(BASE + "setup/#event")
    p.reload()
    p.click("#back")
    p.wait_for_url("**/account/")
    p.goto(BASE + "setup/#review")
    p.click("text=See it in the draft panel")
    check("Check event" in p.inner_text(".bar"), "the panel does not show the setup")

    # your events: sign in, see the events, add someone to the team, sign out
    p.evaluate("localStorage.removeItem('clave-user')")
    p.goto(BASE + "account/")
    check(p.is_visible("#signin"), "the sign-in does not show when signed out")
    p.fill("#email", "check@example.com")
    p.click("text=Send me a link")
    check(p.locator("#list .event").count() >= 3, "Your events lists too few events")
    check("Check event" in p.inner_text("#list"), "Your events does not show the request just sent")
    p.click("[data-show=done]")
    check(p.locator("#list .event").count() == 1, "the Finished filter does not work")
    p.click("aside nav a[href='#team']")
    p.fill("#iname", "new@example.com")
    p.click("text=Add to the team")
    check("new@example.com" in p.inner_text("#people"), "adding to the team does not work")

    # report: charts draw, and feedback needs a rating
    p.goto(BASE + "report/#players")
    p.reload()
    p.wait_for_timeout(200)
    check(p.locator("#pchart path").count() == 1, "the players chart is not drawn")
    p.goto(BASE + "report/#feedback")
    p.reload()
    p.click("text=Send feedback")
    check("Pick from 1 to 5" in p.inner_text("#toast"), "feedback without a rating is not stopped")

    # help: the search finds answers
    p.goto(BASE + "help/")
    p.fill("#find", "folia")
    check(p.locator("#groups details:not([hidden])").count() >= 2, "the help search finds nothing for Folia")
    p.goto(BASE + "no-such-page/")
    check("wandered off" in p.inner_text("h1"), "the page-not-found page does not show")

    # panel: planned messages
    p.goto(BASE + "panel/#plan")
    p.reload()
    p.fill("#ptext", "Check message")
    p.click("text=Plan it")
    check("Check message" in p.inner_text("#planned"), "planning a message does not work")

    # your own machine: empty it, build a proxy network, add one server, and refuse too many cores
    p.goto(BASE + "machine/#machine")
    p.evaluate("localStorage.removeItem('clave-machine')")
    p.reload()
    p.click("#wipe")
    p.click("#asky")
    p.click("#newserver")
    p.locator(".tpl", has_text="Proxy network").click()
    p.click("#cgo")
    p.wait_for_timeout(300)
    check(p.locator("#srvcards .srv").count() == 4, "the proxy network template does not make four servers")
    p.click("#newserver")
    p.fill("#cname", "Creative")
    p.click("#cgo")
    p.wait_for_timeout(200)
    check(p.locator("#srvcards .srv").count() == 5, "a new server is not created")
    p.click("aside nav a[href='#network']")
    check(p.locator("#topo .node").count() == 6, "the network drawing does not show players, the proxy and every server")
    p.click("aside nav a[href='#resources']")
    p.locator("#restbody input[name=cores]").first.fill("40")
    check(p.is_disabled("#saveres"), "more cores than the machine has are accepted")

    # one server in full on the sample machine, with a player's inventory
    p.goto(BASE + "machine/#servers")
    p.evaluate("localStorage.removeItem('clave-machine')")
    p.reload()
    p.locator("#srvcards .srv", has_text="Survival").locator("button", has_text="Open").click()
    p.wait_for_timeout(1500)
    check("Survival" in p.inner_text("#sv .sv-head"), "opening a server on the machine does not show it")
    p.locator("#sv .chip").first.click()
    p.wait_for_timeout(800)
    check(p.locator("#svPlayer .mc-slot").count() == 46, "the player's inventory does not have all its slots")
    p.keyboard.press("Escape")
    # an offline player can be healed and fed: the agent changes their save file
    p.locator("#sv .sv-tabs button", has_text="Players").click()
    p.locator("#sv .sv-seg button", has_text="Have played").click()
    p.locator("#sv .chip").first.click()
    p.wait_for_timeout(800)
    check(p.locator("#svPlayer .hud .hud-i").count() == 20, "health and food are not drawn as ten hearts and ten shanks")
    p.locator("#svPlayer button", has_text="Heal").click()
    p.wait_for_timeout(600)
    p.locator("#svPlayer button", has_text="Feed").click()
    p.wait_for_timeout(600)
    check(p.inner_text("#svPlayer .vitals").count("20 of 20") == 2, "healing and feeding an offline player does not work")
    p.keyboard.press("Escape")

    # catrack: a wrong key is refused, the right one shows the servers, and a command reaches the console
    agent = subprocess.Popen(["node", str(pathlib.Path(__file__).with_name("mock-agent.js"))], stdout=subprocess.PIPE, text=True)
    try:
        agent.stdout.readline()  # waits until it listens
        p.goto(BASE + "catrack/")
        p.evaluate("[localStorage, sessionStorage].forEach(s => Object.keys(s).filter(k => k.startsWith('clave-catrack')).forEach(k => s.removeItem(k)))")
        p.reload()
        p.fill("#url", "http://127.0.0.1:8068")
        p.fill("#tok", "not-the-right-key-at-all")
        p.click("#go")
        p.wait_for_timeout(1500)
        check("Check the key" in p.inner_text("#err"), "catrack does not say the key is wrong")
        p.fill("#tok", "test-token-for-clave")
        p.click("#go")
        p.wait_for_timeout(1500)
        check(p.locator(".sv-card").count() == 4, "catrack does not list the agent's servers")
        check(p.evaluate("!localStorage.getItem('clave-catrack-token')"), "catrack keeps the key after the tab closes without being asked to")
        p.locator(".sv-card", has_text="Survival").click()
        p.locator(".sv-tabs button", has_text="Console").click()
        p.fill("#svCmd", "list")
        p.keyboard.press("Enter")
        p.wait_for_timeout(500)
        check("players online" in p.inner_text("#svLog"), "a console command gets no answer")
        p.locator(".sv-tabs button", has_text="Players").click()
        p.locator("#sv .chip, .sv-detail .chip").first.click()
        p.wait_for_timeout(800)
        p.locator("#svPlayer .mc-slot[aria-label*='can be opened']").first.click()
        check(p.evaluate("(o => o && !o.hidden && o.closest('dialog') !== null)(document.querySelector('.mc-over'))"), "a shulker box opens behind the player window")
        p.locator("#svPlayer .mc-over .mc-slot.filled").first.hover()
        p.wait_for_timeout(200)
        check(p.evaluate("(t => t && !t.hidden && t.closest('dialog') !== null)(document.querySelector('.mc-tip'))"), "item tooltips do not show in the player window")
        p.keyboard.press("Escape")
        p.keyboard.press("Escape")
        p.goto(BASE + "account/")
        check(p.locator("#list .event", has_text="catrack").count() == 1, "Your events does not show the connected computer")
    finally:
        agent.kill()

    # staff: the worst machine is first, and a request can be offered and booked
    p.goto(BASE + "admin/#fleet")
    p.evaluate("localStorage.removeItem('clave-admin')")
    p.reload()
    check("Down" in p.locator("#fbody tr").first.inner_text(), "the fleet does not put the down machine first")
    check("Critical" in p.locator("#fbody tr").nth(1).inner_text(), "the fleet does not put the critical machine second")
    p.click("aside nav a[href='#requests']")
    p.locator("#rdetail button", has_text="Send offer").click()
    p.click("#asky")
    p.locator("#rdetail button", has_text="book it").click()
    check("Booked" in p.inner_text("#rdetail"), "a request cannot be booked")

    # panel: popups can be read, and stopping works
    p.goto(BASE + "panel/")
    p.wait_for_timeout(300)
    p.click("#stop")
    check(p.evaluate("getComputedStyle(document.querySelector('#ask')).backgroundColor") == "rgb(255, 255, 255)", "the popup has no white background")
    p.click("#asky")
    p.wait_for_timeout(1900)
    check(p.inner_text("#state") == "Stopped", "the server does not stop")
    p.click("#start")
    p.wait_for_timeout(2300)
    check(p.inner_text("#state") == "Running", "the server does not start")
    browser.close()

print("\n".join(problems) if problems else "All good.")
sys.exit(bool(problems))
