"""Open the real mobile WOD builder against its isolated audit catalogue."""
import os,re
from playwright.sync_api import sync_playwright,expect
BASE=os.environ.get("GG_RIR_AUDIT_BASE","http://127.0.0.1:4173")
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for width,height in ((320,568),(390,844)):
        ctx=browser.new_context(viewport={"width":width,"height":height},has_touch=True,service_workers="block")
        external=[]
        ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else (external.append(r.request.url),r.abort())[1])
        page=ctx.new_page()
        page.set_default_timeout(8500)
        errors=[]
        page.on("pageerror",lambda err:errors.append(str(err)))
        page.goto(BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder")
        page.get_by_role("button",name="Chipper",exact=True).tap()
        page.get_by_role("button",name="Bygg økta →",exact=True).tap()
        page.get_by_role("button",name="Legg til øving",exact=True).tap()
        picker=page.get_by_role("region",name="Vel øvingar til WOD")
        picker.locator("input[type=search]").fill("Front Squat")
        squat=picker.locator(".wod-exercise-card").filter(has=page.get_by_text("Front Squat",exact=True)).first
        expect(picker.locator("input[type=search]")).to_be_focused()
        squat.locator(".wod-add-button").tap()
        expect(picker.locator(".wod-library-ok-top")).to_have_text("Ferdig · 1 valde")
        expect(picker.locator("input[type=search]")).to_have_value("Front Squat")
        expect(picker.locator("input[type=search]")).to_be_focused()
        picker.locator(".wod-library-ok-top").tap()
        grid=page.get_by_role("region",name="Snøggdosering",exact=True)
        levels=grid.get_by_role("group",name="Doseringsnivå")
        levels.get_by_role("button",name="Alle nivå",exact=True).tap()
        grid.get_by_role("combobox",name="Front Squat · RX · belastningstype",exact=True).select_option("rir")
        levels.get_by_role("button",name="RX",exact=True).tap()
        rir=grid.locator(".gg-compact-cell").filter(has=page.get_by_text("RIR",exact=True)).get_by_role("button")
        expect(rir).to_have_count(1)
        rir.tap()
        panel=grid.get_by_role("group",name="Snøggdosering · tastaturpanel")
        expect(panel).to_be_visible()
        assert grid.get_by_role("textbox").count()==0
        for key in ("2","−","4"):
            panel.get_by_role("button",name=key,exact=True).tap()
        expect(rir).to_have_text("2-4")
        panel.get_by_role("button",name="Lukk tastatur",exact=True).tap()
        expect(rir).to_have_text("2-4")
        rir.tap()
        for key in ("−","1"):
            panel.get_by_role("button",name=key,exact=True).tap()
        panel.get_by_role("button",name="Lukk tastatur",exact=True).tap()
        expect(rir).to_have_text("-1")
        levels.get_by_role("button",name="Alle nivå",exact=True).tap()
        rx=grid.get_by_role("button",name=re.compile(r"Front squat · rx · RIR · -1",re.I))
        expect(rx).to_have_count(1)
        assert not errors and not external,(errors,external)
        print(f"{width}x{height}: one direct RIR cell; range, reserved -1, level switch; no native or external requests",flush=True)
        ctx.close()
    browser.close()
