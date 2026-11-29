"""Real Training timer; demo backend only."""
import json
from pathlib import Path
OUT=Path('leo-p3-evidence');OUT.mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
DRAFT="garasjegym.workout-draft.v1.demo-member"
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w,h in [(390,844),(844,390),(800,1280)]:
        for complete in [True,False]:
            ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
            ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
            page=ctx.new_page()
            errors=[]
            page.on("pageerror",lambda error:errors.append(str(error)))
            page.clock.install()
            page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=chipper",wait_until="domcontentloaded")
            try:
                expect(page.get_by_text("Valfritt oppvarmingsforslag",exact=True)).to_be_attached()
                expect(page.get_by_role("button",name="Start hovudøkta",exact=True)).to_have_count(0)
                expect(page.locator(".engine-timer")).to_be_visible(timeout=15000)
                if not page.locator(".gg-live-timer").is_visible():
                    page.get_by_role("button",name="Stor klokke",exact=True).click()
                page.get_by_role("button",name="Start no",exact=True).first.click()
                page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.running===true",arg=DRAFT)
                page.clock.fast_forward(61000)
                progress=page.get_by_role("region",name="Chipper-framdrift")
                expect(progress).to_contain_text("0/2 ferdige")
                progress.get_by_role("button",name="FERDIG · NESTE ØVING",exact=True).click()
                expect(progress).to_contain_text("1/2 ferdige")
                expect(progress).to_contain_text("2000 m")
                page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.chipper_confirmed_count===1",arg=DRAFT)
                if complete:
                    # Loss of connectivity must not erase the running local session.
                    token=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)).saveToken",DRAFT)
                    ctx.set_offline(True)
                    expect(page.get_by_text("Nettutfall · Økta held fram.",exact=True)).to_be_visible()
                    page.clock.fast_forward(2000)
                    page.locator(".gg-live-timer").get_by_role("button",name="Pause",exact=True).click()
                    page.wait_for_function("(k)=>{const d=JSON.parse(localStorage.getItem(k)||'{}');return d.timerSnapshot?.running===false&&d.timerSnapshot?.chipper_confirmed_count===1}",arg=DRAFT)
                    paused=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)).timerSnapshot.elapsed",DRAFT)
                    ctx.set_offline(False)
                    page.reload(wait_until="domcontentloaded")
                    if not page.locator(".gg-live-timer").is_visible():
                        page.get_by_role("button",name="Stor klokke",exact=True).click(timeout=15000)
                    progress=page.get_by_role("region",name="Chipper-framdrift")
                    expect(progress).to_contain_text("1/2 ferdige")
                    restored=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))",DRAFT)
                    assert restored["saveToken"]==token
                    assert restored["timerSnapshot"]["elapsed"]==paused
                    assert restored["timerSnapshot"]["running"] is False
                    page.locator(".gg-live-timer").get_by_role("button",name="Hald fram",exact=True).click()
                    page.clock.fast_forward(2000)
                    progress.get_by_role("button",name="FERDIG · FULLFØR CHIPPER",exact=True).click()
                else:
                    page.locator(".gg-live-timer").get_by_role("button",name="Fullfør Chipper",exact=True).click()
                    dialog=page.get_by_role("dialog",name="Stadfest avslutning")
                    dialog.get_by_role("button",name="Avslutt delvis",exact=True).click()
                page.wait_for_function("([k,expected])=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.chipper_all_goals_confirmed===expected",arg=[DRAFT,complete])
                expect(page.locator('[data-result-field="chipper-total-0"]')).to_have_value("80")
                expect(page.locator('[data-result-field="chipper-total-1"]')).to_have_value("2000" if complete else "")
                draft=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))",DRAFT)
                splits=draft["timerSnapshot"]["chipper_splits"]
                assert len(splits)==(2 if complete else 1),splits
                assert all(x["elapsed_seconds"]>=0 for x in splits)
                page.screenshot(path=str(OUT/f"{w}x{h}-{complete}-review.png"))
                assert page.evaluate("(k)=>localStorage.getItem(k)","gg.audit.frontdienst.writes") is None
                if not complete:
                    # A missing result is unknown, not zero. Require the error, then explicit confirmation.
                    page.get_by_role("button",name="Lagre økt",exact=True).click()
                    expect(page.get_by_role("alert").filter(has_text="Row: oppgi faktisk")).to_be_visible()
                    assert page.evaluate("(k)=>localStorage.getItem(k)","gg.audit.frontdienst.writes") is None
                    keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
                    if keypad.is_visible():keypad.get_by_role("button",name="Lukk taltastatur").click()
                    page.get_by_role("button",name="Ikkje utført · Row",exact=True).click()
                    expect(page.locator('[data-result-field="chipper-total-1"]')).to_have_value("0")
                    expect(keypad).to_have_count(0)
                    expect(page.get_by_role("button",name="Lagre økt",exact=True)).to_be_visible()
                    page.screenshot(path=str(OUT/f"{w}x{h}-{complete}-explicit-zero.png"))
                page.get_by_role("button",name="Lagre økt",exact=True).click()
                page.wait_for_function("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]').length===1",timeout=20000)
                rows=page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes'))")
                payload=rows[0]["payload"]
                assert payload["result_data"]["chipper_splits"]==splits
                assert payload["result_data"]["chipper_confirmed_count"]==(2 if complete else 1)
                assert payload["result_data"]["completed"] is complete
                assert [r["reps"] for r in payload["result_data"]["samspel"]["team_totals"]]==[80,2000 if complete else 0]
                page.wait_for_function("(k)=>localStorage.getItem(k)===null",arg=DRAFT)
                page.reload(wait_until="domcontentloaded")
                assert page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')).length")==1
                (OUT/f"{w}x{h}-{complete}-receipt.json").write_text(json.dumps(payload,ensure_ascii=False,indent=2))
                page.screenshot(path=str(OUT/f"{w}x{h}-{complete}-receipt.png"))
                assert not errors,errors
            except Exception:
                print("CHIPPER DIAGNOSTIC",w,h,complete,page.locator("body").inner_text()[:3000],errors,flush=True)
                raise
            finally:
                ctx.close()
    browser.close()
print("Shared Chipper: explicit completion vs partial result, mixed units, three viewports passed.")
