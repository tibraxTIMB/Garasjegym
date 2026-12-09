"""ACTA: start and drive the production composite timer with a controlled browser clock."""
from playwright.sync_api import expect, sync_playwright
BASE="http://127.0.0.1:4173"
URL=BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=fullacta&fullacta=1"
WRITES="gg.audit.frontdienst.writes"
READS="gg.qa.fullacta.readback"
ATTEMPTS="gg.audit.frontdienst.attempts"
TECH=("Power Snatch","Hang Snatch","Overhead Squat")

def close_keypad(page):
    keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
    if keypad.is_visible():
        keypad.get_by_role("button",name="Lukk taltastatur").click()

def stage_open(page):
    stage=page.locator(".gg-live-timer")
    if not stage.is_visible():
        page.get_by_role("button",name="Stor klokke",exact=True).click(timeout=10000)
    expect(stage).to_be_visible()
    return stage

def start(stage):
    stage.get_by_role("button",name="Start no",exact=True).click(timeout=10000)
    expect(stage.get_by_role("button",name="Pause",exact=True)).to_be_visible()

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    ctx=browser.new_context(viewport={"width":1440,"height":1000},locale="nn-NO",timezone_id="Europe/Oslo")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.on("dialog",lambda dialog:dialog.accept())
    page.clock.install()
    try:
        page.goto(URL,wait_until="domcontentloaded")
        page.get_by_role("button",name="Opne treningstimer",exact=True).click(timeout=15000)
        stage=stage_open(page)
        start(stage)
        doses=stage.locator(".gg-current-doses")
        for exercise in TECH:
            expect(doses).to_contain_text(exercise)
        page.clock.fast_forward(301000)
        stage.get_by_role("button",name="Forkorta · neste del",exact=True).click()
        confirm=page.get_by_role("dialog",name="Stadfest avslutning",exact=True)
        expect(confirm).to_contain_text("Heile intervall: 5 av 8")
        confirm.get_by_role("button",name="Berre tidlegare intervall",exact=True).click()
        print("ACTA timer: 3 exercises in current interval; five full intervals retained",flush=True)
        expect(page.locator(".gg-composite-progress [aria-current=step]")).to_have_attribute("title","Rundar for tid")

        stage=stage_open(page)
        start(stage)
        for elapsed in (41000,40000):
            page.clock.fast_forward(elapsed)
            stage.get_by_role("button",name="RUNDE FULLFØRT",exact=True).click()
        page.clock.fast_forward(10000)
        stage.get_by_role("button",name="Avslutt",exact=True).click()
        confirm=page.get_by_role("dialog",name="Stadfest avslutning",exact=True)
        if confirm.is_visible():
            confirm.get_by_role("button",name="Avslutt · resultat",exact=True).click()
        result=page.locator(".gg-acta-result")
        expect(result).to_be_visible(timeout=15000)
        expect(result.get_by_text("Fullførte EMOM-sett",exact=True)).to_be_visible()
        for exercise in TECH:
            row=result.locator(".gg-flow-score-load-row").filter(has_text=exercise+" · 5 sett")
            row.get_by_role("button",name="Før planlagde reps",exact=True).click()
            row.locator('input[data-result-field="load_kg"]').fill("15")
            close_keypad(page)
        result.get_by_role("button",name="Delvis",exact=True).click()
        expect(result.locator('[data-result-field="rounds"]')).to_have_value("2")
        result.get_by_label("Kettlebell Swing arbeidsvekt kg",exact=True).fill("20")
        close_keypad(page)
        result.get_by_role("button",name="Stadfest reps frå rundar (før arbeidsvekt først)",exact=True).click()
        result.get_by_role("button",name="Kontroller resultat",exact=True).click()
        checkbox=result.locator('[data-result-field="confirmEmom"]')
        expect(checkbox).not_to_be_checked()
        result.get_by_role("button",name="Lagre økt",exact=True).click()
        expect(result.get_by_text("Stadfest at du har kontrollert dei førehandsutfylte tala",exact=False)).to_be_visible()
        assert page.evaluate("(key)=>JSON.parse(localStorage.getItem(key)||'[]').length",WRITES)==0
        assert page.evaluate("(key)=>Number(localStorage.getItem(key)||0)",ATTEMPTS)==0
        print("ACTA guard: unchecked review blocked save before RPC",flush=True)
        checkbox.check()
        result.get_by_role("button",name="Lagre økt",exact=True).click()
        page.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'[]').length===1",arg=WRITES)
        payload=page.evaluate("(key)=>JSON.parse(localStorage.getItem(key))[0].payload",WRITES)
        assert payload["source_wod_id"]=="audit-full-acta" and payload["member_id"]=="demo-member",payload
        assert (payload["score_rounds"],payload["score_reps"])==(2,0),payload
        assert payload["result_data"]["time_cap_reached"] is False,payload["result_data"]
        parts={p["id"]:p for p in payload["result_data"]["block_summary"]}
        assert parts["technical"]["roundsCompleted"]==5 and parts["technical"]["shortened"] is True,parts
        assert parts["finish"]["roundsCompleted"]==2 and parts["finish"]["completed"] is False,parts
        ex={r["exercise_name"]:r["sets"] for r in payload["exercises"]}
        for exercise in TECH:
            assert [(v["reps"],v["load_kg"]) for v in ex[exercise]]==[(1,15)]*5,ex
        assert [(v["reps"],v["load_kg"]) for v in ex["Kettlebell Swing"]]==[(6,20)]*2,ex
        assert [v["reps"] for v in ex["Goblet Squat"]]==[8]*2,ex
        print("ACTA timer: actual For Time clicks produced 2 partial, non-capped rounds; saved one result",flush=True)
        page.evaluate("(key)=>localStorage.removeItem(key)",READS)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'[]').length===1",arg=READS)
        rows=page.evaluate("(key)=>JSON.parse(localStorage.getItem(key))",READS)
        assert rows[0]["source_wod_id"]=="audit-full-acta" and rows[0]["score_rounds"]==2,rows
        assert len(rows[0]["workout_exercises"])==5
        assert page.evaluate("(key)=>Number(localStorage.getItem(key)||0)",ATTEMPTS)==1
        assert not errors,errors
        print("ACTA timer readback: app fetched the same member's saved workout on reload; no second save.")
    except Exception:
        print("ACTA stage body:",page.locator("body").inner_text()[:10000])
        print("Browser errors:",errors)
        raise
    finally:
        ctx.close()
        browser.close()
