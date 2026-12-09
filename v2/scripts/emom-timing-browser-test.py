"""WOD builder timing against the isolated synthetic ui-audit entry, never live data."""
import os
from playwright.sync_api import sync_playwright, expect

BASE="http://127.0.0.1:"+str(int(os.environ.get("EMOM_AUDIT_PORT","4173")))
URL=BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder"
MISMATCH="4:00 går ikkje opp i intervall på 1:30. Vel til dømes 2 × 1:30 = 3:00 eller 3 × 1:30 = 4:30."
INVALID="Intervall må vera frå 0:05 til 60:00, i heile sekund."

def button(page,text):
    return page.get_by_role("button",name=text,exact=True)

def setup(page,interval,rounds,layout="Alle i same intervall"):
    button(page,"EMOM").tap()
    button(page,layout).tap()
    button(page.get_by_role("group",name="Intervall · hurtigval"),interval).tap()
    button(page.get_by_role("group",name="Tal intervall · hurtigval"),str(rounds)).tap()

def standalone(page,rotating=False):
    setup(page,"1:30",3,"Byt øving kvar gong" if rotating else "Alle i same intervall")
    seconds=page.get_by_label("Total tid · ekstra sekund",exact=True)
    seconds.fill("0")
    expect(page.get_by_text(MISMATCH,exact=True)).to_be_visible()
    button(page,"Bygg økta →").tap()
    expect(page.locator(".gg-sixstep-header small")).to_have_text("Steg 1/3")
    expect(button(page,"Total tid · minutt · endra tid")).to_have_text("4")
    expect(seconds).to_have_value("0")
    seconds.fill("30")
    button(page,"Bygg økta →").tap()
    expect(page.locator(".gg-sixstep-header small")).to_have_text("Steg 2/3")
    button(page,"Gjennomgang →").tap()
    summary=page.locator(".gg-review-context")
    expect(summary).to_contain_text("EMOM · 4:30 totalt · 3 intervall på 1:30")
    expect(summary).to_contain_text("Éi øving per intervall, i rekkjefølgje" if rotating else "Alle øvingane i kvart intervall")

def standalone_rotation(page):
    standalone(page,rotating=True)

def composite(page):
    setup(page,"2 min",8)
    button(page,"Bygg økta →").tap()
    button(page,"Legg til kompleks").tap()
    picker=page.get_by_role("dialog",name="Lag eige kompleks")
    for name in ("Power Clean","Dumbbell Hang Clean","Clean and Jerk"):
        picker.get_by_role("searchbox").fill(name)
        button(picker,"+ "+name).tap()
    button(picker,"Legg til kompleks · 3 øvingar").tap()
    button(page,"Legg til oppvarming").tap()
    button(page.get_by_role("dialog",name="Vel lagra oppvarming"),"Blitz Herz").tap()
    button(page,"Endra format og tid for Del A").tap()
    dialog=page.get_by_role("dialog",name="Format og tid for øktdelen")
    expect(button(dialog,"Alle i same intervall")).to_have_attribute("aria-pressed","true")
    dialog.get_by_label("Minutt",exact=True).fill("0")
    expect(dialog.get_by_text(INVALID,exact=True)).to_be_visible()
    expect(button(dialog,"Ferdig")).to_be_disabled()
    dlg=dialog.bounding_box()
    assert dlg["x"]>=-1 and dlg["x"]+dlg["width"]<=page.viewport_size["width"]+1,dlg
    button(dialog,"Øktlengd · endra tid").tap()
    dialog.get_by_label("Eige tal (min)",exact=True).fill("4")
    button(dialog,"Øktlengd · endra tid").tap()
    expect(dialog.get_by_label("Minutt",exact=True)).to_have_value("0")
    expect(dialog.get_by_label("Sekund",exact=True)).to_have_value("0")
    button(dialog,"Lukk").tap()
    button(page,"Gjennomgang →").tap()
    button(page,"Lagra kladd").tap()
    expect(dialog).to_be_visible()
    expect(dialog.get_by_text(INVALID,exact=True)).to_be_visible()
    expect(dialog.get_by_label("Minutt",exact=True)).to_have_value("0")
    button(dialog.get_by_role("group",name="EMOM · hurtigval"),"1:30").tap()
    expect(button(dialog,"Øktlengd · endra tid")).to_have_text("4")
    expect(dialog.get_by_text(MISMATCH,exact=True)).to_be_visible()
    expect(button(dialog,"Ferdig")).to_be_disabled()
    total_seconds=dialog.get_by_label("Øktlengd · ekstra sekund",exact=True)
    total_seconds.fill("30")
    expect(total_seconds).to_have_value("30")
    expect(dialog.get_by_text("3 intervall",exact=True)).to_be_visible()
    button(dialog,"Ferdig").tap()
    button(page,"Gjennomgang →").tap()
    review=page.get_by_role("region",name="Gjennomgang av WOD")
    expect(review.get_by_text("3 intervall på 1:30 · Alle øvingane i kvart intervall",exact=True)).to_be_visible()
    expect(review.get_by_role("heading",name="Del A · EMOM · 4:30",exact=True)).to_be_visible()
    save=button(page,"Lagra kladd")
    expect(save).to_be_enabled()
    save.tap()
    expect(page.get_by_role("status").filter(has_text="WOD lagra i det interne biblioteket som utkast.")).to_be_visible()


with sync_playwright() as pw:
    chrome=os.environ.get("CHROMIUM_PATH")
    browser=pw.chromium.launch(headless=True,**({"executable_path":chrome,"args":["--no-sandbox","--disable-dev-shm-usage"]} if chrome else {}))
    for width,height,run in [(320,568,standalone),(390,844,standalone),(390,844,standalone_rotation),(390,844,composite),(768,1024,standalone)]:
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
