"""Simulated PT business in the built UI; no off-fixture requests, writes or private log reads."""
import base64
import datetime as dt
import json
import os
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ORIGIN="http://127.0.0.1:"+os.getenv("FORM_PORT","4204")
SYNTH="formwerk-audit.supabase.test"
PT, CUSTOMER, OUTSIDER, PLAN, BLOCK, NEXT, CHECKIN, GOAL=[
    f"00000000-0000-4000-8000-{n:012}" for n in range(611,619)
]
TODAY=dt.datetime(2026,12,10,10,tzinfo=dt.timezone.utc)
PRIVATE="Framand kundedata må aldri visast"
BARRIER="Skiftarbeid gjorde at eg ikkje fekk til kveldsøktene."

def b64(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")

def run(browser,scenario,role,width):
    context=browser.new_context(
        viewport={"width":width,"height":844},has_touch=True,timezone_id="Europe/Oslo",locale="nn-NO",service_workers="block")
    expiry=int(max(time.time(),TODAY.timestamp()))+3600
    user=dict(id=PT,aud="authenticated",role="authenticated",email="fixture@example.test",created_at="2026-01-01T00:00:00Z",identities=[],app_metadata={"provider":"email"},user_metadata={})
    token=b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":PT,"exp":expiry})+".fixture"
    auth=dict(access_token=token,refresh_token="fixture",token_type="bearer",expires_at=expiry,expires_in=3600,user=user)
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    customer=dict(id=CUSTOMER,display_name="Syntetisk kunde",role="member",active=True,membership_status="approved")
    outsider={**customer,"id":OUTSIDER,"display_name":PRIVATE}
    actor={**customer,"id":PT,"display_name":"Syntetisk PT","role":"admin" if role=="admin" else "member"}
    plan=dict(id=PLAN,client_id=CUSTOMER,status="active",title="Syntetisk treningsplan",start_date="2026-12-07",weeks=2,archived_at=None,flow_unlock_mode="sequence" if scenario=="stalled" else "open")
    first=dict(id=BLOCK,program_id=PLAN,status="completed",title="Teknikksteget ventar",sequence_no=1,week_no=1,day_no=1,session_kind="progression_step",flow_requires_approval=True,flow_approved=False,archived_at=None)
    nextrow=dict(id=NEXT,program_id=PLAN,status="planned",title="Neste dokumenterte planøkt",sequence_no=2,week_no=1,day_no=4,session_kind="training",archived_at=None,estimated_minutes=15)
    goal=dict(id=GOAL,member_id=CUSTOMER,status="active",title="Avtal trening som passar skiftplanen",target="2",unit="økter per veke",area="Aktivitetsoppbygging")
    check=dict(id=CHECKIN,member_id=CUSTOMER,status="submitted",title="Status for veka",created_at="2026-12-10T09:00:00Z",questions=["Kva har vore mest utfordrande?"],answers={"0":BARRIER})
    errors,off,writes,private_reads,coach_roster=[],[],[],[],[]
    def route(r):
        req=r.request;url=urlparse(req.url);name=url.path.rsplit("/",1)[-1];q=parse_qs(url.query)
        if req.url.startswith(ORIGIN+"/"):return r.continue_()
        if url.hostname!=SYNTH:off.append(req.url);return r.abort()
        def reply(value,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(value),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","content-range":"*/0"})
        scalar="object" in req.headers.get("accept","")
        if req.method=="OPTIONS":return reply({})
        if name=="workout_logs" and q.get("member_id")==["eq."+CUSTOMER]:private_reads.append(q);return reply([],403)
        if req.method=="HEAD":return reply([])
        if req.method=="POST" and name in ("get_member_workout_leaderboard","get_pt_intake_request_state"):return reply([] if name=="get_member_workout_leaderboard" else "not_requested")
        if req.method!="GET":writes.append((name,req.method));return reply({},403)
        if name=="user":return reply(user)
        if name=="profiles":
            if q.get("role")==["eq.member"]:
                if role=="coach":
                    coach_roster.append(q.get("id"))
                    return reply([customer] if "in.("+CUSTOMER+")" in q.get("id",[]) else [])
                return reply([customer,outsider])
            return reply(actor if scalar else [actor])
        if name=="pt_coaches" and role=="coach":return reply({"id":"fixture-coach"} if scalar else [{"id":"fixture-coach"}])
        if name=="pt_client_assignments" and role=="coach":return reply([{"member_id":CUSTOMER,"status":"active"}])
        if name=="member_preferences":
            prefs={"preferred_display_mode":"advanced"};return reply(prefs if scalar else [prefs])
        if name=="pt_programs":return reply([plan] if scenario in ("stalled","next") else [])
        if name=="pt_program_sessions":return reply(([first,nextrow] if scenario=="stalled" else [nextrow]) if scenario in ("stalled","next") else [])
        if name=="pt_client_goals":return reply(([goal] if scenario=="habit" else [])+[{**goal,"member_id":OUTSIDER,"title":PRIVATE}])
        if name=="pt_checkins":return reply(([check] if scenario=="habit" else [])+[{**check,"member_id":OUTSIDER,"id":OUTSIDER,"answers":{"0":PRIVATE}}])
        return reply(None if scalar else [])
    context.route("**/*",route)
    page=context.new_page();page.on("pageerror",lambda error:errors.append(str(error)));page.clock.set_fixed_time(TODAY)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    selection=page.get_by_role("dialog",name="Vel aktiv PT-kunde")
    if role=="coach":expect(selection.get_by_text(PRIVATE,exact=False)).to_have_count(0)
    selection.get_by_role("button",name="Syntetisk kunde",exact=False).tap()
    page.get_by_role("button",name="Førebuing og framdrift",exact=True).tap()
    brief=page.get_by_role("region",name="Neste steg for kunden")
    expect(brief).to_be_visible()
    expect(brief.get_by_text(PRIVATE,exact=False)).to_have_count(0)
    if scenario=="beginner":
        expect(brief).to_contain_text("Avtal eit første mål")
        expect(brief).to_contain_text("Ingen klar planøkt å bruka som belastningsreferanse.")
        brief.get_by_role("button",name="Set første mål").tap()
        expect(page.get_by_role("heading",name="Nytt mål")).to_be_visible()
    elif scenario=="stalled":
        expect(brief).to_contain_text(first["title"])
        expect(brief).to_contain_text("Vurder steget som ventar")
        brief.get_by_role("button",name="Opna steget i planen").tap()
        exact=page.locator("#pt-coach-focus-"+BLOCK)
        expect(exact).to_be_focused()
        expect(exact.get_by_role("button",name="Godkjenn",exact=True)).to_be_visible()
    elif scenario=="habit":
        expect(brief).to_contain_text(BARRIER)
        expect(brief).to_contain_text("Kunden sitt svar")
        expect(brief).to_contain_text("2 økter per veke")
        expect(brief).to_contain_text("Avtal når")
        if os.getenv("PT_BRIEF_CAPTURE"):
            brief.screenshot(path=os.path.join(os.environ["PT_BRIEF_CAPTURE"],"pt-brief-synthetic-habit.png"))
        brief.get_by_role("button",name="Les statussvaret").tap()
        exact=page.locator("#pt-coach-focus-"+CHECKIN)
        expect(exact).to_be_focused()
        expect(exact).to_contain_text(BARRIER)
        expect(exact.get_by_role("button",name="Marker som gjennomgått")).to_be_visible()
    else:
        expect(brief).to_contain_text(nextrow["title"])
        expect(brief).to_contain_text("Ingen samanliknbar PT-økt er dokumentert")
        expect(page.get_by_text("Førebu økta",exact=True)).to_be_visible()
    assert not errors and not off and not writes and not private_reads,(errors,off,writes,private_reads)
    if role=="coach":assert coach_roster and all("in.("+CUSTOMER+")" in q for q in coach_roster),coach_roster
    print(f"{scenario}, {role}, {width}px: scoped workflow without private data or writes",flush=True)
    context.close()

if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for case in (("beginner","coach",320),("stalled","admin",390),("habit","coach",390),("next","admin",1280)):
            run(browser,*case)
        browser.close()
