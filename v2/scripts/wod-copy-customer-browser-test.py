"""Actual 4x4 builder, staff library planner, and member training surface."""
import datetime as dt
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE="http://127.0.0.1:4173"
PATH=BASE+"/ui-audit.html?scenario=audit-builder-warmup"
CASE=runpy.run_path(str(Path(__file__).with_name("wod-part-copies-browser-test.py")))
KEY="gg.audit.copy-assignment"
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width,height in [(320,640),(844,390)]:
        ctx=browser.new_context(viewport={"width":width,"height":height},has_touch=True,locale="nn-NO",timezone_id="Europe/Oslo",service_workers="block")
        external,errors=[],[]
        def local_only(route):
            if route.request.url.startswith(BASE+"/"):return route.continue_()
            external.append(route.request.url);return route.abort()
        ctx.route("**/*",local_only)
        page=ctx.new_page();page.set_default_timeout(8000)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.clock.set_fixed_time(dt.datetime(2026,12,11,12,tzinfo=dt.timezone.utc))
        page.goto(PATH+"&screen=builder",wait_until="domcontentloaded")
        CASE["four_amrap"](page)
        [copies]=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))")
        chosen=copies[2]
        page.goto(PATH+"&screen=library-entry&copy-assignment=coach",wait_until="domcontentloaded")
        page.get_by_role("button",name="Handlingar: "+chosen["name"],exact=True).tap()
        page.get_by_role("button",name="Tildel til kunde",exact=True).tap()
        panel=page.get_by_role("dialog",name="Planlegg WOD-veka")
        expect(panel.get_by_label("Vel WOD")).to_have_value(chosen["id"])
        expect(panel.get_by_role("option",name=chosen["name"]+" · Utkast",exact=True)).to_have_count(1)
        panel.get_by_label("Dato",exact=True).fill("2026-12-12")
        panel.get_by_role("combobox",name="Kunde",exact=True).select_option("demo-member")
        panel.get_by_label("Klokkeslett (valfritt)",exact=True).fill("15:20")
        panel.get_by_label("PT-notat",exact=True).fill("Ta med treningsnotat")
        submit=panel.get_by_role("button",name="Tildel økt",exact=True)
        submit.tap()
        expect(panel.get_by_role("alert")).to_contain_text("Tildelinga vart ikkje stadfesta",timeout=3000)
        expect(panel.get_by_text("er tildelt.",exact=False)).to_have_count(0)
        [row]=page.evaluate("k=>JSON.parse(sessionStorage.getItem(k))",KEY)
        expect(panel.get_by_role("combobox",name="Kunde",exact=True)).to_have_value("demo-member")
        expect(panel.get_by_label("Vel WOD")).to_have_value(chosen["id"])
        submit.tap()
        expect(panel.get_by_role("status").filter(has_text="er tildelt.")).to_be_visible()
        assert page.evaluate("k=>JSON.parse(sessionStorage.getItem(k))",KEY)==[row]
        assert (row["member_id"],row["wod_id"],row["scheduled_date"],row["scheduled_time"],row["coach_note"],row["linked_session_id"])==("demo-member",chosen["id"],"2026-12-12","15:20","Ta med treningsnotat",None)
        for role in ("member","other"):
            page.goto(PATH+"&screen=copy-member-plan&copy-assignment="+role,wait_until="domcontentloaded")
            title=page.get_by_text(chosen["name"],exact=True)
            if role=="member":
                expect(page.locator(".my-training-card").filter(has=title)).to_be_visible()
                card=page.locator(".my-training-card").filter(has=title)
                expect(card.get_by_text("15:20",exact=False)).to_be_visible()
                card.get_by_role("button",name="Gjennomfør økta",exact=True).tap()
                expect(page.get_by_label("Startkontekst")).to_have_text(row["id"]+":"+chosen["id"])
            else:
                expect(title).to_have_count(0)
                expect(page.get_by_role("button",name="Gjennomfør økta",exact=True)).to_have_count(0)
        assert page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.wod-copies'))")==[copies]
        assert not errors and not external,(errors,external)
        print(width,height,"4×4 → private copy C → exact member, false receipt rejected, one saved assignment")
        ctx.close()
