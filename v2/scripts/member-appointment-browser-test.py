"""Member PT appointment on the real components with a read-only synthetic backend."""
import json
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:4173"
PATH="/ui-audit.html?scenario=audit-member-appointment&screen=member-appointment"
DRAFT="garasjegym.workout-draft.v1.demo-member"
def visit(browser, size, state, force=False):
    w,h=size
    ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=w<900)
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(BASE+PATH+"&apt="+state+("&force=1" if force else ""),wait_until="domcontentloaded")
    return ctx,page,errors
def draft(page):
    return json.loads(page.evaluate("(k)=>localStorage.getItem(k)||'{}'",DRAFT))
def real_launch(page):
    card=page.locator("#pt-session-member-audit-apt")
    expect(card.get_by_text("Foreskriven WOD: Isolert hovud-WOD",exact=True)).to_be_visible()
    card.locator(".pt-prescribed-wod").filter(has_text="Isolert hovud-WOD").get_by_role("button",name="Start eigen lokal timer").click()
    page.get_by_role("button",name="Opne treningstimer",exact=True).click()
    phase=page.locator(".gg-composite-progress > span")
    expect(phase).to_contain_text("Audit oppvarming")
    return phase
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for size in [(390,844),(1440,900)]:
        ctx,page,errors=visit(browser,size,"ok")
        try:
            phase=real_launch(page)
            saved=draft(page)
            source=saved["source"]
            assert source["pt_appointment_wod_id"]=="member-audit-wod"
            assert source["session_wod_ids"]==["member-audit-wod"]
            blocks=source["timer_settings"]["workout_schema"]["wod_engine"]["blocks"]
            assert len(blocks)==3 and blocks[0]["warmup_group"]
            assert blocks[1]["skill"]["concept_id"]=="wall-handstand" and blocks[2]["format"]=="AMRAP"
            page.once("dialog",lambda d:d.accept())
            skip=page.get_by_role("button",name="Hopp over Del 0",exact=True).filter(visible=True).first
            expect(skip).to_be_visible()
            skip.click()
            skill=page.get_by_role("region",name="Progresjonstrening")
            expect(skill).to_be_visible()
            expect(skill).to_contain_text("Gjennomføring er ikkje godkjend meistring")
            skill.get_by_role("button",name="Øvd ferdig",exact=True).click()
            expect(phase).to_contain_text("Audit hovuddel")
            expect(skill).to_have_count(0)
            live=page.locator(".gg-live-timer")
            if not live.is_visible():
                page.get_by_role("button",name="Stor klokke",exact=True).click()
            begin=live.get_by_role("button",name="Start no",exact=True).first
            expect(begin).to_be_visible()
            begin.click()
            expect(live.get_by_role("button",name="Pause",exact=True)).to_be_visible()
            assert not errors,errors
            print("Member appointment",size,"owned single-WOD: warmup view, practice, same WOD timer",flush=True)
        finally:
            ctx.close()
    ctx,page,errors=visit(browser,(390,844),"multi")
    try:
        real_launch(page)
        source=draft(page)["source"]
        assert not source.get("pt_appointment_wod_id")
        assert not any(b.get("kind")=="skill" for b in source["timer_settings"]["workout_schema"]["wod_engine"]["blocks"])
        assert not errors,errors
    finally:
        ctx.close()
    for state in ["cancelled","foreign","multi"]:
        ctx,page,errors=visit(browser,(390,844),state,force=True)
        try:
            expect(page.get_by_text("PT-timen eller øktplanen kunne ikkje stadfestast. Opna avtalen på nytt.",exact=True)).to_be_visible()
            expect(page.locator(".engine-timer")).to_have_count(0)
            assert draft(page).get("source") is None and not errors, errors
        finally:
            ctx.close()
    browser.close()
print("PT member appointment browser: single WOD preserves identity, practice follows warmup; multi direct uncomposed, invalid scoped intents fail closed.")
