"""Optional shared rep tally in the real Training timer; synthetic data only."""
import os
from playwright.sync_api import expect, sync_playwright
BASE = "http://127.0.0.1:" + os.getenv("CHIPPER_TEST_PORT", "4173")
DRAFT = "garasjegym.workout-draft.v1.demo-member"
WRITE = "gg.audit.frontdienst.writes"

with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, height in [(390, 844), (844, 390)]:
        with browser.new_context(viewport={"width": width, "height": height}, has_touch=True) as ctx:
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE + "/") else r.abort())
            page = ctx.new_page()
            page.set_default_timeout(6000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.clock.install()
            page.goto(BASE + "/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=splitUndo")
            stage = page.locator(".gg-live-timer")
            stage.get_by_role("button", name="Tilpass økta før start", exact=True).click()
            page.get_by_role("button", name="Tren med partnar · Del arbeidet fritt", exact=True).click()
            stage.get_by_role("button", name="Start no", exact=True).click()
            progress = stage.get_by_role("region", name="Chipper-framdrift")
            helper = progress.locator("details.gg-chipper-tally")
            toggle = helper.locator("summary")
            ten = helper.get_by_role("button", name="+10", exact=True)
            value = helper.locator("output")
            expect(ten).not_to_be_visible()
            toggle.click()
            expect(value).to_have_text("80 att")
            for _ in range(7): ten.click()
            helper.get_by_role("button", name="+5", exact=True).click()
            expect(value).to_have_text("5 att")
            helper.get_by_role("button", name="Angra teljing", exact=True).click()
            expect(value).to_have_text("10 att")
            ten.click()
            expect(value).to_have_text("0 att")
            expect(progress).to_contain_text("0/3 ferdige")
            expect(ten).to_be_disabled()
            stage.get_by_role("button", name="Pause", exact=True).click()
            page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.chipper_tally?.done===80", arg=DRAFT)
            page.reload()
            expect(progress).to_contain_text("0/3 ferdige")
            toggle.click()
            expect(value).to_have_text("0 att")
            stage.get_by_role("button", name="Hald fram", exact=True).click()
            confirm = progress.get_by_role("button", name="FERDIG · NESTE ØVING", exact=True)
            confirm.click()
            expect(progress).to_contain_text("1/3 ferdige")
            expect(progress).to_contain_text("2000 m")
            expect(helper).to_have_count(0)
            page.clock.fast_forward(1600)
            confirm.click()
            expect(progress).to_contain_text("2/3 ferdige")
            toggle.click()
            expect(value).to_have_text("40 att")
            helper.get_by_role("button", name="+1", exact=True).click()
            expect(value).to_have_text("39 att")
            stage.get_by_role("button", name="Fullfør Chipper", exact=True).click()
            page.get_by_role("dialog", name="Stadfest avslutning").get_by_role("button", name="Avslutt delvis", exact=True).click()
            result = page.locator(".gg-acta-result")
            expect(result.get_by_text("Fellesmål: 2 av 3 stadfesta.", exact=False)).to_be_visible()
            result.get_by_role("button", name="Lagre økt", exact=True).click()
            page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'[]').length===1", arg=WRITE)
            [row] = page.evaluate("k=>JSON.parse(localStorage.getItem(k))", WRITE)
            result_data = row["payload"]["result_data"]
            assert result_data["free_split"]["confirmed_goals"] == 2 and result_data["free_split"]["completed"] is False
            assert "chipper_tally" not in result_data
            assert all(x["row_value"] is None for x in row["payload"]["exercises"]), row
            assert all(s["reps"] is None for x in row["payload"]["exercises"] for s in x["sets"]), row
            assert not errors, errors
            print(f"{width}×{height}: optional tally, pause and reload, no inferred personal result")
    browser.close()
