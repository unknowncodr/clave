"""Clicks through the website, setup and panel, and checks that they fit common screens.

Start the site first (python serve.py). Needs:  pip install playwright  and  playwright install chromium
Then:  python tests/check.py            add  --pictures folder  to save a screenshot of every screen
"""
import pathlib
import sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8790/"
WIDE = [(1920, 945), (1536, 730), (1366, 650), (1280, 720), (2560, 1300)]
OTHER = [(1416, 1149), (768, 1024), (375, 812)]
SETUP = ["event", "software", "size", "location", "world", "extras", "review"]
PANEL = ["overview", "players", "console", "plan", "files", "backups", "settings"]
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
        p.on("response", lambda r: r.status >= 400 and problems.append(f"{r.status}: {r.url}"))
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
        for where, steps in (("setup", SETUP), ("panel", PANEL)):
            for step in steps:
                p.goto(f"{BASE}{where}/#{step}")
                p.wait_for_timeout(150)
                x, y, inner = p.evaluate(FITS)
                check(x <= 0, f"{where} {step} is wider than {w}x{h}")
                check(not wide or (y <= 0 and inner <= 0), f"{where} {step} is taller than {w}x{h}")
                picture(p, f"{where}-{step}-{w}")

    # setup: choose, get warned, and carry the choice into the panel
    p = page(1440, 810)
    p.goto(BASE + "setup/")
    p.fill("[name=name]", "Check event")
    p.click("nav a[href='#software']")
    p.locator("#kinds .card", has_text="Fabric").first.click()
    p.select_option("#version", "1.21.1")
    p.click("nav a[href='#location']")
    p.get_by_label("US and Canada, west").check()
    check("Los Angeles" in p.inner_text("#advice"), "the location advice is wrong")
    p.click("nav a[href='#review']")
    check("Fabric, 1.21.1" in p.inner_text("#sum"), "the review does not show the software")
    check("Los Angeles" in p.inner_text("#checks"), "the review does not warn about the location")
    p.click("text=See it in the draft panel")
    check("Check event" in p.inner_text(".bar"), "the panel does not show the setup")

    # panel: popups can be read, and stopping works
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
