"""Focused Chromium geometry regression for the Stahlsturm review rows.
Uses the real review stylesheet and its component markup structure."""
from pathlib import Path
from playwright.sync_api import sync_playwright

css = Path("src/components/klarwerk-wod.css").read_text()
dose = "1 × Snatch + 1 × Hang Squat Snatch · 85–95 % 1RM · kontrollert teknikk og tempo"
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    for width in (320, 360, 390, 600, 768, 1024):
        page = browser.new_page(viewport={"width": width, "height": 800})
        page.set_content("""<style>
        *{box-sizing:border-box}body{margin:0;padding:16px;font:16px Arial}
        .gg-start-review{display:grid;gap:12px}.engine-section{padding:12px;border:1px solid #36434d}
        .gg-klar-review-dose small{white-space:nowrap}
        </style><section class="gg-start-review"><div><strong>Ditt nivå</strong>
        <div class="hub-tabs"><button>RX</button><button>Scaled</button><button>Foundation</button></div></div>
        <section class="engine-section"><div class="engine-section-title"><h4>Snatch + Hang Snatch</h4><span>EMOM · 6:00</span></div>
        <div class="gg-klar-review-row"><div class="gg-klar-review-dose"><span>Snatch + Hang Snatch</span><small>""" + dose + """</small></div></div>
        <div class="gg-klar-review-row"><div class="gg-klar-review-dose"><span>Banded Snatch Deadlift</span><small>5 reps</small></div></div>
        </section><button class="primary-button">Opne treningstimer</button></section>""")
        page.add_style_tag(content=css)
        data = page.evaluate("""() => ({
          viewport:innerWidth, document:document.documentElement.scrollWidth,
          rows:[...document.querySelectorAll('.gg-klar-review-dose')].map(row=>{
            const name=row.children[0], dose=row.children[1], box=row.getBoundingClientRect();
            const rects=e=>{const range=document.createRange();range.selectNodeContents(e);return [...range.getClientRects()].filter(r=>r.width>0)};
            return {nameWidth:name.clientWidth, nameLines:rects(name).length,
              overflow:[...rects(name),...rects(dose)].some(r=>r.left<box.left-1||r.right>box.right+1),
              stacked:dose.getBoundingClientRect().top>=name.getBoundingClientRect().bottom-1}
          }),
          tabs:[...document.querySelectorAll('.hub-tabs button')].map(e=>({y:e.getBoundingClientRect().top,h:e.getBoundingClientRect().height}))
        })""")
        assert data["document"] <= width, data
        for row in data["rows"]:
            assert row["nameWidth"] >= 100 and row["nameLines"] <= 3 and not row["overflow"], (width, row)
            assert row["stacked"] == (width <= 600), (width, row)
        assert len({t["y"] for t in data["tabs"]}) == 1 and all(t["h"] >= 44 for t in data["tabs"]), data
        print(f"{width}px: long dose, movement names and level choices fit")
        page.close()
    browser.close()
