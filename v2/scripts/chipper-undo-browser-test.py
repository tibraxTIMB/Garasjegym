"""Running and paused Chipper: one undo per deliberate press, then a valid repeat."""
import os
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:" + os.getenv("CHIPPER_TEST_PORT", "4173")
DRAFT = "garasjegym.workout-draft.v1.demo-member"
WRITE = "gg.audit.frontdienst.writes"

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width, height, paused in [(390, 844, False), (844, 390, True)]:
        with browser.new_context(viewport={"width": width, "height": height}, has_touch=True) as ctx:
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE + "/") else r.abort())
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.clock.install()
            page.goto(BASE + "/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=splitUndo")
            stage = page.locator(".gg-live-timer")
            stage.get_by_role("button", name="Tilpass økta før start", exact=True).click()
            page.get_by_role("button", name="Tren med partnar · Del arbeidet fritt", exact=True).click()
            stage.get_by_role("button", name="Start no", exact=True).click()
            progress = stage.get_by_role("region", name="Chipper-framdrift")
            confirm = progress.get_by_role("button", name="FERDIG · NESTE ØVING", exact=True)
            undo = progress.get_by_role("button", name="Angra siste øving", exact=True)
            for count in [1, 2]:
                confirm.click()
                expect(progress).to_contain_text(f"{count}/3 ferdige")
                if count == 1:
                    page.clock.fast_forward(2000)
            expect(progress).to_contain_text("40 reps")
            if paused:
                stage.get_by_role("button", name="Pause", exact=True).click()
            undo.dblclick()
            expect(progress).to_contain_text("1/3 ferdige", timeout=3500)
            expect(progress).to_contain_text("2000 m")
            page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.chipper_confirmed_count===1",arg=DRAFT)
            page.clock.fast_forward(2000)
            undo.click()
            expect(progress).to_contain_text("0/3 ferdige")
            expect(progress).to_contain_text("80 reps")
            if paused:
                stage.get_by_role("button", name="Hald fram", exact=True).click()
            page.clock.fast_forward(2000)
            confirm.click()
            expect(progress).to_contain_text("1/3 ferdige")
            assert page.evaluate("k=>localStorage.getItem(k)", WRITE) is None
            assert not errors, errors
            print(f"{width}×{height} paused={paused}: double tap guards one undo, later undo and confirmation work")
    browser.close()
