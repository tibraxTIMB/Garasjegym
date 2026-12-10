"""Actual class timer with no remote IO and only synthetic live-session writes."""
import os
from datetime import datetime, timezone, timedelta
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:"+os.environ.get("GROUP_AMRAP_PORT","4173")
URL=BASE+"/ui-audit.html?scenario=audit-class-amrap&screen=group-amrap"
def button(scope,name): return scope.get_by_role("button",name=name,exact=True)
def state(page): return page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.group-amrap.rows'))[0]")
def run(page):
    t=datetime(2026,12,10,9,0,tzinfo=timezone.utc)
    page.clock.install(time=t)
    page.clock.pause_at(t+timedelta(seconds=1))
    page.goto(URL,wait_until="domcontentloaded")
    button(page,"Start fellesøkt").tap()
    clock=page.locator(".live-amrap-part")
    remaining=clock.locator("[aria-label='Tid att i delen']")
    expect(remaining).to_have_text("04:00")
    expect(button(clock,"Start neste del")).to_have_count(0)
    page.clock.fast_forward(30_000)
    expect(remaining).to_have_text("03:30")
    button(page,"Pause").tap()
    page.clock.fast_forward(60_000)
    expect(remaining).to_have_text("03:30")
    button(page,"Start igjen").tap()
    page.clock.fast_forward(210_000)
    for n,letter in enumerate("ABCD",1):
        if n>1:
            expect(remaining).to_have_text("04:00")
            page.clock.fast_forward(240_000)
        expect(clock).to_contain_text(f"Del {letter} · AMRAP · {n}/4")
        expect(remaining).to_have_text("00:00")
        assert state(page)["status"]=="active"
        assert not page.evaluate("sessionStorage.getItem('gg.audit.group-amrap.publish')")
        if n<4:
            page.clock.fast_forward(75_000)
            expect(clock).to_contain_text(f"Del {letter} · AMRAP · {n}/4")
            if n==1:
                page.goto(URL+"&role=member",wait_until="domcontentloaded")
                expect(clock).to_contain_text("Del A · AMRAP · 1/4")
                expect(button(clock,"Start neste del")).to_have_count(0)
                page.goto(URL,wait_until="domcontentloaded")
            button(clock,"Start neste del").tap()
            assert state(page)["timer_settings"]["group_live_part_index"]==n
    expect(clock).to_contain_text("Siste del ferdig")
    expect(button(clock,"Start neste del")).to_have_count(0)
    button(page,"Avslutt").tap()
    expect(page.get_by_role("status").filter(has_text="Gruppetreninga er avslutta.")).to_be_visible()
    assert state(page)["status"]=="finished"
    assert state(page)["timer_elapsed_seconds"]==240
    assert page.evaluate("sessionStorage.getItem('gg.audit.group-amrap.publish')")=="audit-live-amrap"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")

def mixed_fallback(page):
    t=datetime(2026,12,10,9,0,tzinfo=timezone.utc)
    page.clock.install(time=t)
    page.clock.pause_at(t+timedelta(seconds=1))
    page.goto(URL+"&mixed=1",wait_until="domcontentloaded")
    button(page,"Start fellesøkt").tap()
    expect(page.get_by_text("Felles klokke: 00:00",exact=True)).to_be_visible()
    page.clock.fast_forward(240_000)
    expect(page.get_by_text("Felles klokke: 04:00",exact=True)).to_be_visible()
    expect(page.locator(".live-amrap-part")).to_have_count(0)
    expect(button(page,"Start neste del")).to_have_count(0)
    assert state(page)["status"]=="active"
    assert "group_live_part_index" not in state(page)["timer_settings"]
    assert not page.evaluate("sessionStorage.getItem('gg.audit.group-amrap.publish')")


with sync_playwright() as pw:
    chrome=os.environ.get("CHROMIUM_PATH")
    browser=pw.chromium.launch(headless=True,**({"executable_path":chrome,"args":["--no-sandbox","--disable-dev-shm-usage"]} if chrome else {}))
    for width,height,journey in [(390,844,run),(768,1024,run),(390,844,mixed_fallback)]:
        ctx=browser.new_context(viewport={"width":width,"height":height},has_touch=True,locale="nn-NO",service_workers="block")
        off=[]; errors=[]
        def local_only(route):
            if route.request.url.startswith(BASE+"/"):return route.continue_()
            off.append(route.request.url);route.abort()
        ctx.route("**/*",local_only)
        page=ctx.new_page()
        page.set_default_timeout(7000)
        page.on("pageerror",lambda error:errors.append(str(error)))
        try:journey(page)
        except Exception:
            print(page.locator("body").aria_snapshot(),flush=True)
            raise
        assert not off and not errors,(off,errors)
        print(width,journey.__name__,"PASS: controlled 4×4 countdown or unchanged mixed-format elapsed fallback",flush=True)
        ctx.close()
