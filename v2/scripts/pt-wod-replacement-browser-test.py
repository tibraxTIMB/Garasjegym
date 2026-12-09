"""Synthetic PT Studio mobile journey. No production requests."""
import json
import os
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

# Reuse the signed-in synthetic actor and isolated base used by the adjacent staff gate.
from pathlib import Path
from runpy import run_path
fixtures = run_path(str(Path(__file__).with_name("pt-staff-completion-browser-test.py")))
ORIGIN, SYNTH, STAFF, MEMBER, PLAN, SLOT, FOREIGN, NOW, encode = [
    fixtures[key] for key in ("ORIGIN", "SYNTH", "STAFF", "MEMBER", "PLAN", "SLOT", "FOREIGN", "NOW", "encode")
]
BASELINE = os.getenv("PT_WOD_BASELINE") == "1"
SUCCESS = "WOD er knytt til økta."
VERSION = "2026-12-09T12:00:00+00:00"
WOD = "00000000-0000-4000-8000-000000000605"
OLD_WOD = "00000000-0000-4000-8000-000000000606"


def test(browser, case):
    context = browser.new_context(viewport={"width":390,"height":844}, timezone_id="Europe/Oslo", has_touch=True, service_workers="block")
    member={"id":MEMBER,"role":"member","display_name":"Syntetisk kunde","active":True,"membership_status":"approved"}
    staff={**member,"id":STAFF,"role":"admin","display_name":"Syntetisk PT"}
    user={"id":STAFF,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"identities":[]}
    exp=int(max(time.time(),NOW.timestamp()))+3600
    token=encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":STAFF,"aud":"authenticated","role":"authenticated","exp":exp})+".fixture"
    auth={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":user}
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")

    plan={"id":PLAN,"client_id":MEMBER,"status":"active","archived_at":None,"title":"Syntetisk treningsplan","start_date":"2026-12-07","weeks":3,"flow_unlock_mode":"open"}
    old_wod={"id":OLD_WOD,"name":"Opphavleg WOD","format":"AMRAP","duration_minutes":8,"movements":"Ro","is_published":True}
    wod={"id":WOD,"name":"Ny syntetisk WOD","format":"For Time","duration_minutes":12,"movements":"Markløft","is_published":True}
    original={"id":SLOT,"program_id":PLAN,"wod_id":OLD_WOD,"title":"Planøkt med rettleiing","status":"planned","week_no":1,"day_no":3,"sequence_no":1,"session_kind":"progression_step","updated_at":VERSION,"archived_at":None,"workout_log_id":None,"scheduled_date":"2026-12-09","workout_snapshot":{"schedule_time":"18:10","description":"Teknikk først","advancement_criteria":"Trygg kontroll","movements":"Ro"}}
    if case=="started": original["status"]="in_progress"
    old_snapshot=original["workout_snapshot"].copy()
    writes, errors, off = [], [], []
    def route(r):
        req=r.request; url=urlparse(req.url); table=url.path.rsplit("/",1)[-1]; query=parse_qs(url.query)
        if req.url.startswith(ORIGIN+"/"): return r.continue_()
        if url.hostname!=SYNTH: off.append(req.url); return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS","content-range":"*/0"})
        scalar="object" in req.headers.get("accept","")
        if req.method=="OPTIONS": return reply({})
        if req.method=="HEAD": return reply([])
        if req.method=="POST" and table=="get_member_workout_leaderboard": return reply([])
        if req.method=="POST" and table=="get_pt_intake_request_state": return reply("not_requested")
        if req.method=="PATCH" and table=="pt_program_sessions":
            write=req.post_data_json
            writes.append((query,write))
            if BASELINE:
                original.update(workout_snapshot={**old_snapshot,"schedule_time":"19:00"},updated_at="2026-12-09T12:45:00+00:00")
                assert "updated_at" not in query
                original.update(write)
                return reply({"id":SLOT})
            guards={"id":"eq."+SLOT,"program_id":"eq."+PLAN,"wod_id":"eq."+OLD_WOD,"status":"eq.planned","updated_at":"eq."+VERSION,"workout_log_id":"is.null","archived_at":"is.null","workout_snapshot->>pt_equivalent":"is.null"}
            assert all(query.get(k)==[v] for k,v in guards.items()),query
            if case=="stale":
                original.update(workout_snapshot={**old_snapshot,"schedule_time":"19:00"},updated_at="2026-12-09T12:45:00+00:00")
                return reply(None if scalar else [])
            if case=="wrong": return reply({**original,**write,"id":FOREIGN})
            original.update(write)
            return reply(original if scalar else [original])
        if req.method!="GET": off.append((req.method,table)); return reply({},403)
        if table=="user":return reply(user)
        if table=="profiles":return reply([member] if query.get("role")==["eq.member"] else staff if scalar else [staff])
        if table=="member_preferences":
            pref={"preferred_display_mode":"advanced"}
            return reply(pref if scalar else [pref])
        if table=="pt_programs": return reply([plan])
        if table=="pt_program_sessions":return reply(original if scalar else [original])
        if table=="wods":return reply(wod if scalar else [old_wod,wod])
        return reply(None if scalar else [])

    context.route("**/*",route)
    page=context.new_page()
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    page.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk kunde",exact=False).tap()
    page.get_by_role("navigation",name="Oppfølging for Syntetisk kunde").get_by_role("button",name="Treningsplan").tap()
    page.get_by_role("button",name="Handlingar for "+original["title"]).tap()
    replace=page.get_by_role("button",name="Byt WOD",exact=True)
    if case=="started":
        expect(replace).to_have_count(0)
        assert not writes and not errors and not off
        context.close()
        print("started: a workout already underway cannot be replaced from the menu",flush=True)
        return
    replace.tap()
    picker=page.get_by_role("dialog",name="WOD til økta")
    picker.get_by_role("button",name="Ny syntetisk WOD",exact=False).tap()
    picker.get_by_role("button",name="Bruk val (1)",exact=True).tap()
    if BASELINE:
        expect(page.get_by_text(SUCCESS,exact=True)).to_be_visible()
        assert original["workout_snapshot"]["schedule_time"]=="18:10" and "advancement_criteria" not in original["workout_snapshot"],original
        print("Baseline reproduced: replacing a WOD erased progression criteria and replaced the newer schedule",flush=True)
    else:
        if case=="correct":
            expect(page.get_by_text(SUCCESS,exact=True)).to_be_visible()
            expect(picker).to_have_count(0)
            assert original["wod_id"]==WOD
        else:
            expect(picker.get_by_role("alert",name="")).to_contain_text("Planøkta er endra.")
            expect(page.get_by_text(SUCCESS,exact=True)).to_have_count(0)
            expect(picker.get_by_role("button",name="Ny syntetisk WOD",exact=False)).to_have_attribute("aria-pressed","true")
            assert original["wod_id"]==OLD_WOD
        assert len(writes)==1,writes
        sent=writes[0][1]
        assert sent["wod_id"]==WOD and sent["workout_snapshot"]["movements"]=="Markløft",sent
        for key in ("schedule_time","description","advancement_criteria"):assert sent["workout_snapshot"][key]==old_snapshot[key],sent
        if case=="stale": assert original["workout_snapshot"]["schedule_time"]=="19:00",original
        print(f"{case}: exact plan and WOD, criteria preserved, newer schedule not overwritten",flush=True)
    assert not errors and not off,(errors,off)
    context.close()


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for case in (["baseline"] if BASELINE else ["correct","stale","wrong","started"]): test(browser,case)
        browser.close()
