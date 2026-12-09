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
BASELINE = os.getenv("PT_COPY_BASELINE") == "1"
SUCCESS = "Veke 1 er kopiert til veke 2. Datoane er oppdaterte."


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
    original={"id":SLOT,"program_id":PLAN,"title":"Arbeid som skal gå att","status":"completed","week_no":1,"day_no":3,"sequence_no":1,"session_kind":"training","archived_at":None,"workout_log_id":FOREIGN,"scheduled_date":"2026-12-09","workout_snapshot":{"schedule_time":"18:10","pt_equivalent":{"workout_log_id":FOREIGN},"movements":["Markløft"]}}
    cancelled={**original,"id":FOREIGN,"sequence_no":2,"title":"Avlyst arbeid","status":"cancelled","workout_log_id":None}
    rows = [original, cancelled]
    writes, errors, off = [], [], []
    def route(r):
        req=r.request; url=urlparse(req.url); table=url.path.rsplit("/",1)[-1]; query=parse_qs(url.query)
        if req.url.startswith(ORIGIN+"/"): return r.continue_()
        if url.hostname!=SYNTH: off.append(req.url); return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","content-range":"*/0"})
        scalar="object" in req.headers.get("accept","")
        if req.method=="OPTIONS": return reply({})
        if req.method=="HEAD": return reply([])
        if req.method=="POST" and table=="get_member_workout_leaderboard": return reply([])
        if req.method=="POST" and table=="get_pt_intake_request_state": return reply("not_requested")
        if req.method=="POST" and table=="pt_program_sessions":
            writes.append((query,req.post_data_json))
            if BASELINE or case=="missing": return reply(None,201)
            assert query.get("select")==["id,program_id,week_no,day_no,sequence_no,scheduled_date,status,workout_log_id"], query
            received=[{**item,"id":f"00000000-0000-4000-8000-{601+i:012}","workout_log_id":None} for i,item in enumerate(req.post_data_json)]
            if case=="wrong": return reply([{**row,"program_id":FOREIGN} for row in received],201)
            rows.extend(received)
            return reply(received,201)
        if req.method!="GET": off.append((req.method,table)); return reply({},403)
        if table=="user":return reply(user)
        if table=="profiles":return reply([member] if query.get("role")==["eq.member"] else staff if scalar else [staff])
        if table=="member_preferences":
            pref={"preferred_display_mode":"advanced"}
            return reply(pref if scalar else [pref])
        if table=="pt_programs": return reply([plan])
        if table=="pt_program_sessions": return reply(rows)
        return reply(None if scalar else [])

    context.route("**/*",route)
    page=context.new_page()
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    page.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk kunde",exact=False).tap()
    page.get_by_role("navigation",name="Oppfølging for Syntetisk kunde").get_by_role("button",name="Treningsplan").tap()
    page.get_by_role("button",name="Planinnstillingar",exact=True).tap()
    copy=page.get_by_role("button",name="Veke 1",exact=True)
    if BASELINE:
        page.once("dialog",lambda dialog:dialog.accept())
        copy.tap()
        expect(page.get_by_text(SUCCESS,exact=True)).to_be_visible()
        assert len(writes)==1 and len(writes[0][1])==2 and any(row["title"]=="Avlyst arbeid" for row in writes[0][1]),writes
        print("Baseline reproduced: cancelled work was copied and a missing receipt announced success",flush=True)
    else:
        copy.tap()
        confirm=page.get_by_role("alertdialog",name="Kopier planveke")
        expect(confirm).to_contain_text("Syntetisk kunde · Veke 1 til veke 2 · 1 øktelement.")
        confirm.get_by_role("button",name="Avbryt",exact=True).tap()
        expect(copy).to_be_focused()
        assert not writes
        copy.tap()
        confirm.get_by_role("button",name="Kopier til veke 2",exact=True).tap()
        if case=="correct":
            expect(page.get_by_text(SUCCESS,exact=True)).to_be_visible()
            assert len(rows)==3
        else:
            expect(page.get_by_text("Kopieringa kunne ikkje stadfestast. Sjekk veke 2 før du prøver igjen.",exact=True)).to_be_visible()
            expect(page.get_by_text(SUCCESS,exact=True)).to_have_count(0)
            assert len(rows)==2
        assert len(writes)==1 and len(writes[0][1])==1,writes
        created=writes[0][1][0]
        assert created["program_id"]==PLAN and created["week_no"]==2 and created["day_no"]==3 and created["sequence_no"]==3 and created["scheduled_date"]=="2026-12-16",created
        assert created["title"]==original["title"] and created["status"]=="planned" and not ({"id","workout_log_id","completed_at","flow_approved"} & created.keys()),created
        assert created["workout_snapshot"]=={"schedule_time":"18:10","movements":["Markløft"]},created
        print(f"{case}: only intended programming, exact new date, confirmed receipt and no duplicate write",flush=True)
    assert not errors and not off,(errors,off)
    context.close()


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for case in (["baseline"] if BASELINE else ["correct","missing","wrong"]): test(browser,case)
        browser.close()
