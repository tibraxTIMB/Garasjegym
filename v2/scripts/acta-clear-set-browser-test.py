"""Run against local help:demo. No requests outside the isolated audit app."""
import os
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:" + str(int(os.environ.get("ACTA_PORT", "4188")))
APP = BASE + "/ui-audit.html?scenario=audit-frontdienst&screen=training"
KEY = "garasjegym.workout-draft.v1.demo-member"
WRITE = "gg.audit.frontdienst.writes"


def measured(reps, kg, **extras):
    return dict(reps=str(reps), load_kg=str(kg), height_cm="", time_seconds="", time_text="", **extras)


def draft():
    plan = dict(exercise_name="Deadlift", reps=5, sets=3, load_kg=40)
    row = dict(key="deadlift", exercise_name="Deadlift", uses_load=True, uses_height=False, rowValue="", rowUnit="m",
               prescribed_sets_prefilled=True, sets=[
                   measured(5, 30), measured(5, 97, rir="1", planned_fields=["reps"]), measured(6, 35)])
    source = dict(id="audit-acta-score", name="Synthetic strength", format="Strength",
                  timer_settings=dict(workout_schema=dict(format="Strength", items=[plan], flowReporting="sets")))
    return dict(version=1, memberId="demo-member", mode="active", saveToken="10000000-0000-4000-8000-000000000003",
                title=source["name"], format=source["format"], finishOpen=True, flowDetailed=True, resultSetIndex=1,
                confirmedPlannedEmom=True, reviewedResults={"deadlift": True}, source=source, items=[row],
                timerSnapshot=dict(elapsed=81, phase="AVBROTEN", running=False, roundsCompleted=0, laps=[12],
                                   session_ended_early=True))


def storage(page, key):
    return page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)||'null')", key)


with sync_playwright() as pw:
    custom = os.environ.get("CHROMIUM_PATH")
    browser = pw.chromium.launch(**({"executable_path": custom, "args": ["--no-sandbox", "--disable-dev-shm-usage"]} if custom else {}))
    for width, height in ((390, 844), (844, 390)):
        context = browser.new_context(viewport={"width": width, "height": height}, has_touch=True, locale="nn-NO")
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE + "/") else route.abort())
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(BASE + "/ui-audit.html", wait_until="domcontentloaded")
        seeded = draft()
        page.evaluate("([k,d])=>localStorage.setItem(k,JSON.stringify(d))", [KEY, seeded])
        page.goto(APP, wait_until="domcontentloaded")
        result = page.locator(".gg-acta-result")
        reps = result.get_by_label("Sett 2 repetisjonar", exact=True)
        load = result.get_by_label("Sett 2 vekt i kilo", exact=True)
        expect(reps).to_have_value("5")
        expect(load).to_have_value("97")
        clear = result.get_by_role("button", name="Tøm resultat for sett 2", exact=True)
        clear.click(timeout=3500)
        modal = page.get_by_role("alertdialog", name="Tøm resultat for sett 2?")
        expect(modal.get_by_role("button", name="Behald resultatet")).to_be_focused()
        modal.get_by_role("button", name="Behald resultatet").click()
        expect(reps).to_have_value("5")
        expect(load).to_have_value("97")
        clear.click()
        modal.get_by_role("button", name="Tøm settet").click()
        expect(reps).to_have_value("")
        expect(load).to_have_value("")
        expect(result.get_by_role("status").get_by_text("Sett 2 er tømt.")).to_be_visible()
        page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)).items[0].sets[1].reps===''", arg=KEY)
        saved_draft = storage(page, KEY)
        assert saved_draft["items"][0]["sets"][0] == seeded["items"][0]["sets"][0]
        assert saved_draft["items"][0]["sets"][2] == seeded["items"][0]["sets"][2]
        assert saved_draft["source"] == seeded["source"]
        assert saved_draft["timerSnapshot"] == seeded["timerSnapshot"]
        assert saved_draft["reviewedResults"]["deadlift"] is False
        assert saved_draft["confirmedPlannedEmom"] is False
        assert storage(page, WRITE) in (None, [])
        page.reload(wait_until="domcontentloaded")
        expect(reps).to_have_value("")
        expect(load).to_have_value("")
        result.get_by_role("button", name="Neste sett", exact=False).click()
        expect(result.get_by_label("Sett 3 vekt i kilo", exact=True)).to_have_value("35")
        result.get_by_role("button", name="Kontroller resultat", exact=False).click()
        result.locator('[data-result-field="confirmEmom"]').check()
        result.get_by_role("button", name="Lagre økt", exact=True).click()
        page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'[]').length===1", arg=WRITE)
        payload = storage(page, WRITE)[0]["payload"]
        data = payload["result_data"]
        rows = data["exercise_results"][0]["sets"]
        assert (rows[0]["reps"], rows[0]["load_kg"], rows[2]["reps"], rows[2]["load_kg"]) == (5, 30, 6, 35)
        assert all(v is None for v in rows[1].values()), rows
        assert all(s["load_kg"] != 97 for entry in payload["exercises"] for s in entry["sets"]), payload["exercises"]
        assert not any(v.get("load_kg") == 97 for v in data.get("pr_victories", [])), data.get("pr_victories")
        assert data["completion_status"] == "incomplete" and data["split_seconds"] == [12], data
        assert not errors, errors
        print(f"{width}x{height}: cancel, clear, reload, preserve adjacent sets and timer, one isolated save", flush=True)
        context.close()
    browser.close()
