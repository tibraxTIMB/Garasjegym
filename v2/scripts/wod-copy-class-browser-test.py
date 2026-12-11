"""Actual builder to library to class-link dialog; synthetic backend only."""
import os
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE="http://127.0.0.1:4173"
CASE=runpy.run_path(str(Path(__file__).with_name("wod-part-copies-browser-test.py")))
KEY="gg.audit.copy-class"
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width,height in [(320,640),(844,390)]:
        ctx=browser.new_context(viewport={"width":width,"height":height},has_touch=True,locale="nn-NO",service_workers="block")
        external,errors=[],[]
        def local_only(route):
            if route.request.url.startswith(BASE+"/"):return route.continue_()
            external.append(route.request.url);return route.abort()
        ctx.route("**/*",local_only)
        page=ctx.new_page();page.set_default_timeout(7000)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=builder",wait_until="domcontentloaded")
        CASE["four_amrap"](page)
        [copies]=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))")
        chosen=copies[1]
        page.goto(BASE+"/ui-audit.html?scenario=audit-builder-warmup&screen=library-entry",wait_until="domcontentloaded")
        page.get_by_role("button",name="Handlingar: "+chosen["name"],exact=True).tap()
        page.get_by_role("dialog",name="Handlingar for "+chosen["name"]).get_by_role("button",name="Gruppetime",exact=True).tap()
        modal=page.get_by_role("dialog",name="Legg «"+chosen["name"]+"» til gruppetime")
        select=modal.get_by_label("Vel gruppetime")
        submit=modal.get_by_role("button",name="Legg til i gruppetime",exact=True)
        select.select_option("demo-class")
        for phase,message in (("unknown","Ikkje stadfesta"),("rejected","Gruppetimen er avlyst."),("wrong","Ikkje stadfesta")):
            page.evaluate("([key,phase])=>sessionStorage.setItem(key+'.phase',phase)",[KEY,phase])
            submit.tap()
            expect(modal.get_by_role("alert")).to_contain_text(message,timeout=3000)
            expect(select).to_have_value("demo-class")
            expect(submit).to_be_enabled()
            expect(page.get_by_text("er lagt til i gruppetimen.",exact=False)).to_have_count(0)
        page.evaluate("key=>sessionStorage.setItem(key+'.phase','accepted')",KEY)
        submit.tap()
        expect(modal).to_have_count(0)
        expect(page.get_by_text(chosen["name"]+" er lagt til i gruppetimen.",exact=True)).to_be_visible()
        captured=page.evaluate("key=>JSON.parse(sessionStorage.getItem(key))",KEY)
        assert captured["calls"]==[{"p_class_id":"demo-class","p_wod_id":chosen["id"]}]*4,captured
        assert captured["ids"]==["original-class-wod",chosen["id"]],captured
        assert page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))")==[copies]
        assert not external and not errors,(external,errors)
        print(width,height,"4×4 → private copy B → class: proper rejection, no false success, one exact link then confirmed")
        ctx.close()
