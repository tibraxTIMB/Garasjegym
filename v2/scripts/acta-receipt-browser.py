"""Synthetic ACTA browser gate: actual Training UI and audit-only save mock."""
import json
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:4173"
URL = BASE + "/ui-audit.html?scenario=audit-frontdienst&screen=training"
DRAFT = "garasjegym.workout-draft.v1.demo-member"
WRITES = "gg.audit.frontdienst.writes"
ATTEMPTS = "gg.audit.frontdienst.attempts"
FMT = "Samansett økt"

def row(name, block, repetitions, kg, qty=1, performed=False):
    levels = {"rx": {"reps": str(repetitions), "loadMode": "kg", "loadKg": str(kg)}}
    return {
        "key": block + "-" + name, "exercise_name": name, "block_id": block,
        "reps_mode": "fixed", "side_mode": "none", "uses_load": True,
        "rowValue": "", "rowUnit": "", "prescription_levels": levels,
        "sets": [{"reps": str(repetitions) if performed else "", "load_kg": str(kg),
                  "height_cm": "", "time_text": "", "time_seconds": "", "rir": "",
                  "flow_status": "", "planned_fields": []} for _ in range(qty)],
    }

def fixture():
    emom = [row(name, "technical", 1, 10, 5, True) for name in ("Power Snatch", "Hang Snatch", "Overhead Squat")]
    finish = [row("Kettlebell Swing", "finish", 6, 16), row("Goblet Squat", "finish", 8, 12)]
    def block(key, title, format, seconds, rounds, items, **more):
        planned = [{**i,"reps": int(i["prescription_levels"]["rx"]["reps"]), "levels":i["prescription_levels"]} for i in items]
        return {"id":key,"title":title,"format":format,"rounds":rounds,"minutes":seconds / 60,
                "duration_seconds":seconds,"items":planned,**more}
    blocks = [
        block("warm", "Oppvarming", "Intervall", 180, 1, [], warmup_group=True, flowPurpose="prep", flowReporting="done"),
        block("technical", "Teknisk EMOM", "EMOM", 480, 8, emom, flowReporting="done"),
        block("finish", "Rundar for tid", "For Time", 720, 5, finish, flowReporting="score"),
    ]
    schema = {"format":FMT,"library_category":"standard","prescription":"rx","items":emom+finish,
              "composite_blocks":blocks,"wod_engine":{"version":2,"participation":"individual","blocks":blocks}}
    statuses = [
        {"id":"warm","title":"Oppvarming","index":0,"format":"Intervall","elapsed":180,"roundsCompleted":1,"completed":True,"warmup_group":True},
        {"id":"technical","title":"Teknisk EMOM","index":1,"format":"EMOM","elapsed":300,"roundsCompleted":5,"completed":False,"shortened":True},
        {"id":"finish","title":"Rundar for tid","index":2,"format":"For Time","elapsed":372,"roundsCompleted":3,"completed":False,"time_cap_reached":False},
    ]
    return {"version":1,"memberId":"demo-member","mode":"active","title":"Syntetisk Intro 4",
            "workoutDate":"2026-12-08","duration":"20","durationSeconds":"0","format":FMT,"source":{
                "id":"audit-synthetic-intro4","name":"Syntetisk Intro 4","format":FMT,"category":"standard",
                "is_published":True,"timer_settings":{"workout_schema":schema}},
            "wodLevel":"rx","items":emom+finish,"activeExerciseIndex":len(emom),
            "blockScores":{"flow:technical":{"status":"partial","title":"Teknisk EMOM"}},
            "finishOpen":True,"resultSummary":False,"sessionPrepared":False,
            "timerSnapshot":{"phase":"FERDIG","hasStarted":True,"running":False,"elapsed":852,"laps":[],
                             "session_ended_early":True,"active_block_index":2,"block_summary":statuses},
            "saveToken":"00000000-0000-4000-8000-000000000110"}

def close_keypad(page):
    keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
    if keypad.is_visible():
        keypad.get_by_role("button",name="Lukk taltastatur").click()

def get_saved(page):
    return page.evaluate("(key) => JSON.parse(localStorage.getItem(key)||'null')", DRAFT)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width":1440,"height":1000},locale="nn-NO",timezone_id="Europe/Oslo")
    blocked, pageerrors = [], []
    def local_only(route):
        if route.request.url.startswith(BASE + "/"):
            route.continue_()
        else:
            blocked.append(route.request.url)
            route.abort()
    ctx.route("**/*", local_only)
    data = json.dumps(fixture(), ensure_ascii=False)
    ctx.add_init_script("localStorage.setItem(" + json.dumps(DRAFT) + "," + json.dumps(data) + ")")
    page = ctx.new_page()
    page.on("pageerror", lambda error: pageerrors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    try:
        page.goto(URL, wait_until="domcontentloaded")
        derive = page.get_by_role("button", name="Stadfest reps frå rundar (før arbeidsvekt først)", exact=True)
        expect(derive).to_be_visible(timeout=20000)
        stage = page.locator(".gg-composite-score-fields").filter(has=page.locator('[data-result-field="rounds"]'))
        rounds = stage.locator('[data-result-field="rounds"]')
        rounds.fill("3")
        close_keypad(page)
        derive.click()
        page.wait_for_function("(key) => JSON.parse(localStorage.getItem(key)).items[3].sets.length===3",arg=DRAFT)
        page.get_by_label("Kettlebell Swing arbeidsvekt kg", exact=True).fill("25")
        close_keypad(page)
        rounds.fill("2")
        close_keypad(page)
        page.get_by_role("button",name="Kontroller resultat",exact=True).click()
        save = page.get_by_role("button",name="Lagre økt",exact=True)
        expect(save).to_be_visible()
        save.click()
        expect(page.get_by_role("alert").filter(has_text="Rundane er endra etter at reps vart stadfesta")).to_be_visible()
        assert page.evaluate("(key)=>Number(localStorage.getItem(key)||0)", ATTEMPTS) == 0
        assert get_saved(page)["items"][3]["sets"][0]["load_kg"] == "25"
        page.get_by_role("button",name="← Tilbake til registrering",exact=True).click()
        expect(rounds).to_have_value("2")
        derive.click()
        page.wait_for_function("(key) => JSON.parse(localStorage.getItem(key)).items[3].sets.length===2",arg=DRAFT)
        assert get_saved(page)["items"][3]["sets"][0]["load_kg"] == "25"
        page.get_by_role("button",name="Kontroller resultat",exact=True).click()
        save.click()
        page.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'[]').length===1",arg=WRITES)
        payload = page.evaluate("(key)=>JSON.parse(localStorage.getItem(key))[0].payload", WRITES)
        assert payload["member_id"] == "demo-member" and payload["source_wod_id"] == "audit-synthetic-intro4",payload
        assert payload["score_rounds"] == 2 and payload["score_reps"] == 0,payload
        ex = {x["exercise_name"]:x["sets"] for x in payload["exercises"]}
        assert [[x["reps"],x["load_kg"]] for x in ex["Kettlebell Swing"]] == [[6,25],[6,16]],ex
        assert [x["reps"] for x in ex["Goblet Squat"]] == [8,8],ex
        for name in ("Power Snatch","Hang Snatch","Overhead Squat"):
            assert [x["reps"] for x in ex[name]] == [1]*5,ex
        assert payload["result_data"]["time_cap_reached"] is False,payload["result_data"]
        assert page.evaluate("(key)=>Number(localStorage.getItem(key)||0)", ATTEMPTS)==1
        assert not pageerrors,pageerrors
        print("Synthetic Intro4: stale save blocked before RPC; reconfirmed 2 rounds, retained manual 25kg, exactly one isolated save; five technical EMOM sets per exercise.")
    except Exception:
        print("ACTA body:",page.locator("body").inner_text()[:9000])
        print("Page errors:",pageerrors)
        print("External requests blocked:",len(blocked))
        raise
    finally:
        ctx.close()
        browser.close()
