"""Real Training component with isolated demo data: manual WOD selection, no clock."""
import os
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:4173"
KEY="garasjegym.workout-draft.v1.demo-member"
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w,h in [(390,844),(844,390)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
        ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
        page=ctx.new_page()
        try:
            page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training")
            page.get_by_role("button",name="Etterregistrering",exact=False).click(timeout=20000)
            page.get_by_role("button",name="WOD frå biblioteket",exact=False).click(timeout=10000)
            page.get_by_placeholder("Søk etter WOD …").fill("Audit ACTA")
            page.get_by_role("button",name="Audit ACTA",exact=False).click(timeout=10000)
            result=page.locator(".gg-acta-result")
            expect(result).to_be_visible(timeout=15000)
            expect(page.locator(".gg-live-timer")).to_have_count(0)
            expect(page.get_by_role("region",name="Gjennomgang før start")).to_have_count(0)
            page.wait_for_function("key=>{const d=JSON.parse(localStorage.getItem(key)||'{}');return d.manualEntry===true&&d.manualLibraryEntry===true&&d.finishOpen===true&&d.sessionPrepared===false&&d.source?.id==='audit-acta-score'&&d.timerSnapshot?.elapsed===0&&d.timerSnapshot?.running===false}",arg=KEY)
            page.reload()
            expect(result).to_be_visible(timeout=15000)
            expect(page.locator(".gg-live-timer")).to_have_count(0)
            print("Manual library selection and restored result draft PASS",w,h)
        finally:
            ctx.close()
    browser.close()
