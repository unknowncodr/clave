"""Draws site/og.png, the picture chat apps show when someone shares a link to the site.
Start the site first (python serve.py), then: python brand/make-og.py   Needs playwright."""
import pathlib
from playwright.sync_api import sync_playwright

out = pathlib.Path(__file__).parent.parent / "site" / "og.png"
with sync_playwright() as pw:
    page = pw.chromium.launch().new_page(viewport={"width": 1200, "height": 630})
    page.goto("http://127.0.0.1:8790/")
    page.add_style_tag(content="""
      body > :not(.hero), .draft, .top nav, .btn, figcaption { display: none !important; }
      .hero { height: 630px; display: flex; flex-direction: column; justify-content: center; }
      .top { display: none !important; }
      .split { padding-block: 0; grid-template-columns: 1.2fr 1fr; gap: 40px; }
      h1 { font-size: 92px; } .lead { font-size: 30px; max-width: 18em; margin-bottom: 0; }
      .dots { max-width: 420px; }""")
    page.evaluate("document.querySelectorAll('.dots rect').forEach(r => r.getAnimations().forEach(a => a.finish()))")
    page.wait_for_timeout(300)
    page.screenshot(path=str(out))
print("wrote", out)
