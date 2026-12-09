"""Actual PT Studio entry with an isolated synthetic data adapter."""
import base64
import datetime as dt
import json
import os
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("FORM_PORT", "4232")
SYNTH = "formwerk-audit.supabase.test"
STAFF, MEMBER, PLAN, SLOT, FOREIGN = [f"00000000-0000-4000-8000-{n:012}" for n in range(501, 506)]
NOW = dt.datetime(2026, 12, 9, 13, 0, tzinfo=dt.timezone.utc)
VERSION = "2026-12-09T11:37:00+00:00"
TITLE = "Syntetisk økt utan treningslogg"
SUCCESS = "Gjennomføring stadfesta for Syntetisk kunde: " + TITLE + "."
STALE = "Planøkta er endra eller ikkje klar. Oppdater planen og prøv igjen."


def encode(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")


def test(browser, case):
    context = browser.new_context(viewport={"width":390,"height":844}, timezone_id="Europe/Oslo", locale="nn-NO", has_touch=True, service_workers="block")
    member={"id":MEMBER,"role":"member","display_name":"Syntetisk kunde","active":True,"membership_status":"approved"}
    staff={**member,"id":STAFF,"role":"admin","display_name":"Syntetisk PT"}
    user={"id":STAFF,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"identities":[]}
    expiry=int(max(time.time(),NOW.timestamp()))+3600
    token=encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":STAFF,"aud":"authenticated","role":"authenticated","exp":expiry})+".fixture"
    auth={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"expires_at":expiry,"user":user}
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")

    plan={"id":PLAN,"client_id":MEMBER,"status":"active","archived_at":None,"title":"Syntetisk treningsplan","start_date":"2026-12-07","weeks":2,"flow_unlock_mode":"open"}
    active_status="in_progress" if case=="already_started" else "planned"
    snapshot={"name":"Bevar økta","movement":["Markløft"],"calendar":"bevar"}
    row={"id":SLOT,"program_id":PLAN,"title":TITLE,"updated_at":VERSION,"status":active_status,"week_no":1,"day_no":3,"sequence_no":1,"session_kind":"training","archived_at":None,"workout_log_id":None,"workout_snapshot":snapshot}
    reads,writes,errors,off=[],[],[],[]
    def route(r):
        req=r.request; url=urlparse(req.url); table=url.path.rsplit("/",1)[-1]; q=parse_qs(url.query)
        if req.url.startswith(ORIGIN+"/"): return r.continue_()
        if url.hostname!=SYNTH: off.append(req.url); return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS","content-range":"*/0"})
        scalar="object" in req.headers.get("accept","")
        if req.method=="OPTIONS": return reply({})
        if req.method=="HEAD": return reply([])
        if req.method=="POST" and table=="get_member_workout_leaderboard": return reply([])
        if req.method=="POST" and table=="get_pt_intake_request_state": return reply("not_requested")
        if req.method=="POST" and table=="pt_flow_can_start":
            reads.append(req.post_data_json)
            return reply(case!="server_closed")
        if req.method=="PATCH" and table=="pt_program_sessions":
            payload=req.post_data_json
            writes.append((q,payload))
            # A separate action cancels after the readiness read, before the write.
            if case=="cancelled_in_meantime":
                row.update(status="cancelled")
                if q.get("status")==["neq.completed"] and q.get("id")==["eq."+SLOT] and q.get("program_id")==["eq."+PLAN]:
                    # Recognize and demonstrate the old broad update in the baseline replay.
                    row.update(payload)
                    return reply({"id":SLOT} if scalar else [{"id":SLOT}])
            guards={"id":"eq."+SLOT,"program_id":"eq."+PLAN,"status":"eq."+active_status,"updated_at":"eq."+VERSION,"archived_at":"is.null","workout_log_id":"is.null","workout_snapshot->>pt_equivalent":"is.null"}
            if not all(q.get(k)==[v] for k,v in guards.items()) or set(payload)!={"status","completed_at","updated_at"}:
                return reply({"message":"Unsafe synthetic staff update"},409)
            if case=="linked_in_meantime":
                row.update(status="completed",workout_log_id=FOREIGN)
                return reply(None if scalar else [])
            if case=="cancelled_in_meantime": return reply(None if scalar else [])
            if case=="wrong_receipt":
                return reply({"id":FOREIGN,"program_id":PLAN,"status":"completed","workout_log_id":None,**payload})
            if case=="wrong_completion":
                return reply({"id":SLOT,"program_id":PLAN,"workout_log_id":None,**payload,"status":"planned"})
            row.update(payload)
            receipt={k:row[k] for k in ("id","program_id","status","completed_at","updated_at","workout_log_id")}
            return reply(receipt if scalar else [receipt])
        if req.method!="GET": off.append((req.method,table));return reply({},403)
        if table=="user":return reply(user)
        if table=="profiles":
            if q.get("role")==["eq.member"]:return reply([member])
            return reply(staff if scalar else [staff])
        if table=="member_preferences":
            pref={"preferred_display_mode":"advanced"}
            return reply(pref if scalar else [pref])
        if table=="pt_programs":return reply([plan])
        if table=="pt_program_sessions":return reply(row if scalar else [row])
        return reply(None if scalar else [])

    context.route("**/*",route)
    page=context.new_page()
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    page.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk kunde",exact=False).tap()
    page.get_by_role("navigation",name="Oppfølging for Syntetisk kunde").get_by_role("button",name="Treningsplan").tap()
    card=page.locator(".pt-compact-session").filter(has_text=TITLE)
    card.get_by_role("button",name="Marker utført",exact=True).tap()
    confirm=page.get_by_role("alertdialog",name="Marker økta utført")
    expect(confirm).to_contain_text("Syntetisk kunde · "+TITLE)
    expect(confirm).to_contain_text("ikkje treningslogg eller PR")
    confirm.get_by_role("button",name="Avbryt",exact=True).tap()
    expect(confirm).to_have_count(0)
    assert not reads and not writes,(reads,writes)
    card.get_by_role("button",name="Marker utført",exact=True).tap()
    confirm.get_by_role("button",name="Stadfest utført",exact=True).tap()
    expect(confirm).to_have_count(0)
    if case in ("correct","already_started"):
        expect(page.get_by_text(SUCCESS,exact=True)).to_be_visible()
        expect(card.get_by_role("button",name="Marker utført",exact=True)).to_have_count(0)
        assert row["status"]=="completed" and row["workout_log_id"] is None and row["updated_at"]!=VERSION
    else:
        expect(page.get_by_text(STALE,exact=True)).to_be_visible()
        expect(page.get_by_text(SUCCESS,exact=True)).to_have_count(0)
        expected_status={"linked_in_meantime":"completed","cancelled_in_meantime":"cancelled"}.get(case,active_status)
        assert row["status"]==expected_status
    assert reads==[{"p_session_id":SLOT}],reads
    assert len(writes)==(0 if case=="server_closed" else 1),writes
    assert row["workout_snapshot"]==snapshot and not errors and not off,(row,errors,off)
    print(f"{case}: staff completion exact receipt/state and no accidental write passed",flush=True)
    context.close()


if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        cases=("correct","already_started","server_closed","linked_in_meantime","cancelled_in_meantime","wrong_receipt","wrong_completion")
        for scenario in ([os.environ["PT_STAFF_COMPLETION_CASE"]] if os.getenv("PT_STAFF_COMPLETION_CASE") else cases):
            test(browser,scenario)
        browser.close()
