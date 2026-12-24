"""Slike za deljenje (1200 x 630) za vodič, snimljene sa same stranice.

Pokreni lokalni sajt (vite dev), pa: python3 scripts/vodic-slike.py [slug ...]
Bez argumenata pravi sve. Traži Playwright i Pillow. Rezultat: public/media/vodic/<slug>.jpg
"""
import io, json, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "http://localhost:5173/vodic-za-farmerke"
CSS = """
.exit-navigation, .exit-cookie-banner, .vodic-crumbs, .vodic-answer, .vodic-search, .vodic-search-count,
.vodic-hub-lead, .vodic-visual figcaption { display: none !important; }
main { padding-top: 0 !important; }
.vodic-hero { position: fixed; inset: 0; z-index: 9999; overflow: hidden; }
.vodic-hero .vodic-wrap { max-width: none; height: 630px; min-height: 0; padding: 48px 60px !important; }
.vodic-hero-grid { grid-template-columns: 1fr 1fr !important; gap: 56px !important; }
.vodic-hero h1 { font-size: 68px !important; margin: 0 !important; }
.vodic-hero-text { border-bottom: 3px dashed #d59a3c; padding-bottom: 34px; }
.vodic-hero-text::after { content: "exit.fashion"; display: block; margin-top: 26px; font-size: 26px; font-weight: 700; color: #a9cf3c; }
.vodic-fits svg { max-height: 440px; } .vodic-fits span { font-size: 19px; }
.vodic-visual { zoom: var(--z, 1); }
.vodic-hub-hero { grid-template-columns: 1fr 50% !important; } .vodic-hub-hero h1 { font-size: 84px !important; }
.vodic-hub-hero .vodic-hub-photo { height: 630px !important; max-height: none !important; } .vodic-hub-fits { display: none !important; }
"""
slugs = sys.argv[1:] or [p.stem for p in sorted((ROOT / "src/content/vodic").glob("*.json"))] + ["vodic-za-farmerke"]
out = ROOT / "public/media/vodic"
with sync_playwright() as p:
    page = p.chromium.launch(args=["--no-sandbox"]).new_context(viewport={"width": 1200, "height": 630}).new_page()
    def snimi(s):
        page.goto(BASE + ("" if s == "vodic-za-farmerke" else f"/{s}"), wait_until="domcontentloaded")
        page.wait_for_selector(".vodic-hero h1")
        page.add_style_tag(content=CSS)
        page.evaluate("""async () => {
          await Promise.all([...document.querySelectorAll('.vodic-hero img')].map((i) => i.decode().catch(() => 0)));
          const v = document.querySelector('.vodic-visual'); if (!v) return;
          const t = document.querySelector('.vodic-hero-text h1');
          for (let z = 1.25; z > 0.45; z -= 0.05) { v.style.setProperty('--z', z); if (v.getBoundingClientRect().height <= 540 && v.scrollWidth <= v.clientWidth + 1) break; }
          for (let f = 68; f > 40 && t.parentElement.getBoundingClientRect().height > 520; f -= 4) t.style.setProperty('font-size', f + 'px', 'important');
        }""")
        page.wait_for_timeout(250)
        img = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
        img.save(out / f"{s}.jpg", quality=82, optimize=True)
        print(s)

    for s in slugs:
        for pokusaj in range(4):  # vite dev ume da osveži stranicu usred snimanja
            try:
                snimi(s)
                break
            except Exception:
                if pokusaj == 3:
                    raise
