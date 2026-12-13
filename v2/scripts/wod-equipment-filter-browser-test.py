"""The WOD cards and equipment picker use the same shipped catalogue data."""
import os
import re
from playwright.sync_api import expect, sync_playwright

ORIGIN="http://127.0.0.1:"+os.getenv("FORM_PORT","4241")
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for width,height in [(320,568),(390,844),(1280,900)]:
        ctx=browser.new_context(viewport={"width":width,"height":height},service_workers="block")
        outside=[]
        def local_only(route):
            if route.request.url.startswith(ORIGIN+"/"): return route.continue_()
            outside.append(route.request.url)
            return route.abort()
        ctx.route("**/*",local_only)
        page=ctx.new_page()
        page.goto(ORIGIN+"/video-demo.html?scenario=home",wait_until="domcontentloaded")
        page.wait_for_function("Boolean(window.__ggVideo)")
        page.evaluate("window.__ggVideo.setScreen('wod')")
        card=page.get_by_role("button",name="Opna WOD-kort: Stålsnakke · 12 min",exact=True)
        expect(card).to_have_accessible_description(re.compile("Utstyr:.*Medisinball.*Romaskin"))
        for label in ["Medisinball","Romaskin"]:
            page.get_by_role("button",name="Vis fleire filter").click()
            dialog=page.get_by_role("dialog",name="Filter",exact=True)
            dialog.locator("summary").filter(has_text="Utstyr").click()
            group=dialog.get_by_role("group",name="Utstyr",exact=True)
            expect(group.get_by_role("button",name=label,exact=True)).to_be_visible(timeout=2500)
            group.get_by_role("button",name=label,exact=True).click()
            dialog.get_by_role("button",name="Lukk filter").click()
            expect(card).to_be_visible(timeout=2500)
        assert not outside,outside
        print(f"PASS {width}x{height}: medisinball and romaskin filters find the same WOD as its card",flush=True)
        ctx.close()
