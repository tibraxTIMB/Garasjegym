"""WOD builder timing against the isolated synthetic ui-audit entry, never live data."""
import os
from playwright.sync_api import sync_playwright, expect

BASE="http://127.0.0.1:"+str(int(os.environ.get("EMOM_AUDIT_PORT","4173")))
URL=BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder"
MISMATCH="4:00 går ikkje opp i intervall på 1:30. Vel til dømes 2 × 1:30 = 3:00 eller 3 × 1:30 = 4:30."
INVALID="Intervall må vera frå 0:05 til 60:00, i heile sekund."

def button(page,text):
    return page.get_by_role("button",name=text,exact=True)

def open_extras(page):
    extras=page.get_by_role('region',name='Neste WOD-del').locator('details.gg-wod-extra-actions')
    if not extras.evaluate('(el) => el.open'): extras.locator('summary').first.tap()
    return extras

def setup(page,interval,rounds):
    button(page,"EMOM").tap()
    button(page,"Alle i same intervall").tap()
    button(page.get_by_role("group",name="Intervall · hurtigval"),interval).tap()
    button(page.get_by_role("group",name="Tal intervall · hurtigval"),str(rounds)).tap()

def standalone(page):
    setup(page,"1:30",3)
    page.get_by_text("Still nøyaktig tid",exact=True).click()
    seconds=page.get_by_label("Total tid · ekstra sekund",exact=True)
    seconds.fill("0")
    expect(page.get_by_text(MISMATCH,exact=True)).to_be_visible()
    button(page,"Legg til øving").tap()
    expect(page.get_by_role("region",name="Vel øvingar til WOD")).to_have_count(0)
    expect(page.locator(".gg-sixstep-header small")).to_have_text("Arbeidsflate")
    expect(button(page,"Total tid · minutt · endra tid")).to_have_text("4")
    expect(seconds).to_have_value("0")
    seconds.fill("30")
    button(page,"Legg til øving").tap()
    expect(page.get_by_role("region",name="Vel øvingar til WOD")).to_be_visible()
    button(page,"Tilbake til WOD-byggjaren").tap()

def composite(page):
    setup(page,"2 min",8)
    expect(button(page,"Legg til øving")).to_be_visible()
    button(open_extras(page),"Legg til kompleks").tap()
    picker=page.get_by_role("dialog",name="Lag eige kompleks")
    for name in ("Power Clean","Dumbbell Hang Clean","Clean and Jerk"):
        picker.get_by_role("searchbox").fill(name)
        button(picker,"+ "+name).tap()
    button(picker,"Legg til kompleks · 3 øvingar").tap()
    button(open_extras(page),"Hent oppvarming").tap()
    button(page.get_by_role("dialog",name="Vel lagra oppvarming"),"Blitz Herz").tap()
    page.get_by_role("navigation",name="Delar i WOD-en").get_by_role("button",name="Del A · EMOM",exact=True).tap()
    button(page,"Endra format og tid for Del A").tap()
    dialog=page.get_by_role("dialog",name="Format og tid for øktdelen")
    expect(button(dialog,"Alle i same intervall")).to_have_attribute("aria-pressed","true")
    every=button(dialog,"Intervall (sek)")
    total=button(dialog,"Øktlengd (min)")
    extra=button(dialog,"Ekstra sekund")
    expect(every.locator("strong")).to_have_text("120")
    expect(total.locator("strong")).to_have_text("16")
    every.tap()
    pop=page.locator(".gg-floating-dose-cell-panel:popover-open")
    button(pop,"Eige").tap()
    button(pop,"0").tap()
    expect(button(pop,"Ferdig")).to_be_disabled()
    dlg=pop.bounding_box()
    assert dlg["x"]>=-1 and dlg["x"]+dlg["width"]<=page.viewport_size["width"]+1,dlg
    button(pop,"Lukk Intervall (sek)").tap()
    expect(every.locator("strong")).to_have_text("120")
    every.tap()
    button(pop,"90").tap()
    expect(total.locator("strong")).to_have_text("12")
    total.tap()
    button(pop,"4").tap()
    expect(dialog.get_by_text(MISMATCH,exact=True)).to_be_visible()
    expect(button(dialog,"Ferdig")).to_be_disabled()
    button(dialog,"Lukk").tap()
    button(page,"Sjå WOD").tap()
    button(page,"Lagra kladd").tap()
    expect(dialog).to_be_visible()
    expect(dialog.get_by_text(MISMATCH,exact=True)).to_be_visible()
    expect(every.locator("strong")).to_have_text("90")
    expect(total.locator("strong")).to_have_text("4")
    expect(button(dialog,"Ferdig")).to_be_disabled()
    extra.tap()
    button(pop,"30").tap()
    expect(extra.locator("strong")).to_have_text("30")
    expect(dialog.get_by_text("3 intervall · kvart 1:30",exact=True)).to_be_visible()
    button(dialog,"Ferdig").tap()
    button(page,"Sjå WOD").tap()
    review=page.get_by_role("region",name="Gjennomgang av WOD")
    expect(review.get_by_text("Alle øvingane i kvart intervall",exact=True)).to_be_visible()
    expect(review.get_by_role("heading",name="Del A · EMOM · 4:30",exact=True)).to_be_visible()
    save=button(page,"Lagra kladd")
    expect(save).to_be_enabled()
    save.tap()
    expect(page.get_by_role("status").filter(has_text="WOD lagra i det interne biblioteket som utkast.")).to_be_visible()


with sync_playwright() as pw:
    chrome=os.environ.get("CHROMIUM_PATH")
    browser=pw.chromium.launch(headless=True,**({"executable_path":chrome,"args":["--no-sandbox","--disable-dev-shm-usage"]} if chrome else {}))
    for width,height,run in [(320,568,standalone),(390,844,standalone),(390,844,composite),(768,1024,standalone)]:
        ctx=browser.new_context(viewport={"width":width,"height":height},has_touch=True,locale="nn-NO",service_workers="block")
        rejected=[]; errors=[]
        def deny_external(route):
            if route.request.url.startswith(BASE+"/"): return route.continue_()
            rejected.append(route.request.url);return route.abort()
        ctx.route("**/*",deny_external)
        page=ctx.new_page()
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.on("dialog",lambda dialog:dialog.accept())
        page.goto(URL,wait_until="domcontentloaded")
        run(page)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        assert not errors and not rejected,(errors,rejected)
        print(width,run.__name__,"PASS: timing, entered values and no off-host requests",flush=True)
        ctx.close()
