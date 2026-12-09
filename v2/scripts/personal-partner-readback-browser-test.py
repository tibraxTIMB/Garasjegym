from playwright.sync_api import sync_playwright, expect
BASE = "http://127.0.0.1:4173"
PRIVATE = "Syntetisk partnarnamn"
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for w, h in [(390, 844), (844, 390)]:
        ctx = browser.new_context(viewport={"width": w, "height": h})
        ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE + "/") else r.abort())
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        for state in ("removed", "kept"):
            page.goto(BASE + "/ui-audit.html?screen=personal-partner-readback&partnerNote=" + state, wait_until="domcontentloaded")
            expect(page.get_by_role("heading", name="Isolert partnarresultat")).to_be_visible()
            summary = page.locator("summary").filter(has_text="Notat frå økta")
            expect(summary).to_contain_text("Eige syntetisk notat")
            summary.click()
            mode = page.get_by_text("Partnarformat: YGIG", exact=True)
            private = page.get_by_text(PRIVATE, exact=False)
            if state == "removed":
                expect(mode).to_be_visible()
                expect(private).to_have_count(0)
            else:
                expect(mode).to_have_count(0)
                expect(private).to_be_visible()
            assert not errors, errors
        ctx.close()
    browser.close()
print("SAMSPEL browser: keeps mode on removed note; does not restore partner name or duplicate a retained annotation.")
