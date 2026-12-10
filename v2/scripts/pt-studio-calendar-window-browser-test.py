"""Built GarasjeGym PT Studio with 120 old appointments: no real rows and no mutations."""
import base64
import datetime as dt
import json
import os
import re
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright, expect

ORIGIN="http://127.0.0.1:"+os.getenv("FORM_PORT","4186")
SYNTH="formwerk-audit.supabase.test"
ACTOR="00000000-0000-4000-8000-000000000001"
CLIENT="00000000-0000-4000-8000-000000000002"
OTHER="00000000-0000-4000-8000-000000000003"
SLOT="00000000-0000-4000-8000-000000000004"
PLAN="00000000-0000-4000-8000-000000000005"
NOW=dt.datetime(2026,12,9,13,0,tzinfo=dt.timezone.utc)
def stamp(n): return n.isoformat().replace("+00:00","Z")
def encode(x): return base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip("=")

def test(browser,role,width,mode):
    context=browser.new_context(viewport={"width":width,"height":844},timezone_id="Europe/Oslo",locale="nn-NO",service_workers="block")
    user={"id":ACTOR,"aud":"authenticated","role":"authenticated","email":"synthetic@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    expiry=int(max(time.time(),NOW.timestamp()))+3600
    token=encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":ACTOR,"aud":"authenticated","role":"authenticated","exp":expiry})+".fixture"
    session={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"expires_at":expiry,"user":user}
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(session))+")")
    member={"id":CLIENT,"display_name":"Syntetisk kunde","role":"member","active":True,"membership_status":"approved"}
    other={**member,"id":OTHER,"display_name":"Ikkje tildelt kunde"}
    opts={"starts_at":stamp(NOW+dt.timedelta(hours=2)),"duration_minutes":45,"status":"planned","attendance_status":"scheduled","capacity":1,"wod_ids":[],"updated_at":stamp(NOW)}
    old_wod={"id":"wod-fixture","name":"Arkivstyrke","format":"AMRAP","duration_minutes":8,"movements":"Gammal øvingsliste som skal vere skjult"}
    appointment={"id":SLOT,"client_id":CLIENT,"title":"Dagens nøyaktige PT-time",**opts}
    history=[{"id":"history-"+str(i),"client_id":CLIENT,"title":"Gammal time "+str(i),**opts,"starts_at":stamp(NOW-dt.timedelta(days=150-i)),"status":"completed"} for i in range(120)]
    fixture=[*history,appointment,{**appointment,"id":"cancelled","title":"Avlyst snarveg","status":"cancelled","wod_ids":[old_wod["id"]],"starts_at":stamp(NOW-dt.timedelta(hours=1))},
             {**appointment,"id":"foreign","title":"Framand snarveg","client_id":OTHER,"starts_at":stamp(NOW+dt.timedelta(hours=1))}]
    if mode=="plan_first": appointment["starts_at"]=stamp(NOW+dt.timedelta(days=1))
    errors,off,writes,own_reads,coach_rosters=[],[],[],[],[]
    def route(r):
        req=r.request;u=urlparse(req.url)
        if req.url.startswith(ORIGIN+"/"):return r.continue_()
        if u.hostname!=SYNTH:off.append(req.url);return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={
              "access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","content-range":"*/0"})
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        if req.method=="POST" and u.path.endswith("/rpc/get_member_workout_leaderboard"):return reply([])
        if req.method=="POST" and u.path.endswith("/rpc/get_pt_intake_request_state"):return reply("not_requested")
        if req.method!="GET":writes.append((req.method,u.path));return reply({},403)
        q=parse_qs(u.query);single="object" in req.headers.get("accept","")
        n=u.path.rsplit("/",1)[-1]
        if n=="user":return reply(user)
        if n=="wods":return reply(old_wod if single else [old_wod])
        if n=="profiles":
            if q.get("role")==["eq.member"]:
                if role=="coach":
                    coach_rosters.append(q.get("id"))
                    return reply([member] if "in.("+CLIENT+")" in q.get("id",[]) else [])
                return reply([member,other])
            me={**member,"id":ACTOR,"role":"member" if role=="coach" else "admin","display_name":"Syntetisk PT"}
            return reply(me if single else [me])
        if n=="member_preferences":return reply({"preferred_display_mode":"advanced"} if single else [{"preferred_display_mode":"advanced"}])
        if n=="pt_coaches":return reply({"id":"fixture-coach"} if single else [{"id":"fixture-coach"}]) if role=="coach" and q.get("user_id")==["eq."+ACTOR] else reply(None if single else [])
        if n=="pt_client_assignments" and q.get("coach_user_id")==["eq."+ACTOR] and q.get("status")==["eq.active"]:
            return reply([{"member_id":CLIENT,"status":"active"}])
        if n=="pt_programs" and mode!="empty":
            return reply([{"id":PLAN,"client_id":CLIENT,"title":"Syntetisk styrkeplan","status":"active","start_date":"2026-12-07","weeks":4,"flow_unlock_mode":"open","archived_at":None}])
        if n=="pt_program_sessions" and mode!="empty":
            return reply([{"id":"s1","program_id":PLAN,"title":"Første programøkt","status":"planned","sequence_no":1,"week_no":1,"day_no":1,"session_kind":"training","archived_at":None}])
        if n=="pt_sessions":
            if role=="coach":rows=[x for x in fixture if x["client_id"]==CLIENT]
            else:rows=fixture[:]
            client=q.get("client_id",[""])[0]
            if client.startswith("eq."):
                owner=client[3:];rows=[x for x in rows if x["client_id"]==owner]
                if owner==CLIENT and q.get("limit")==["100"]:own_reads.append(q)
            elif client.startswith("in.("):rows=[x for x in rows if x["client_id"] in client[4:-1].split(",")]
            status=q.get("status",[""])[0]
            if status.startswith("in.("):rows=[x for x in rows if x["status"] in status[4:-1].split(",")]
            for raw in q.get("starts_at",[]):
                if raw.startswith("gte."):rows=[x for x in rows if dt.datetime.fromisoformat(x["starts_at"])>=dt.datetime.fromisoformat(raw[4:])]
                if raw.startswith("lt."):rows=[x for x in rows if dt.datetime.fromisoformat(x["starts_at"])<dt.datetime.fromisoformat(raw[3:])]
            rows=sorted(rows,key=lambda x:x["starts_at"],reverse="desc" in q.get("order",[""])[0])
            return reply(rows[:int(q.get("limit",["1000"])[0])])
        return reply(None if single else [])
    context.route("**/*",route)
    page=context.new_page();page.on("pageerror",lambda e:errors.append(str(e)));page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").click()
    dialog=page.get_by_role("dialog",name="Vel aktiv PT-kunde")
    expect(dialog).to_be_visible()
    if role=="coach":expect(dialog.get_by_text("Ikkje tildelt kunde")).to_have_count(0)
    dialog.get_by_role("button",name=re.compile("Syntetisk kunde")).click()
    primary=page.get_by_role("region",name="Neste handling")
    owner_nav=page.get_by_role("navigation",name="Oppfølging for Syntetisk kunde")
    expect(owner_nav).to_be_visible()
    if mode!="baseline":
        assert owner_nav.evaluate("(nav)=>getComputedStyle(nav).display==='flex'")
        assert owner_nav.evaluate("(nav)=>new Set([...nav.children].map(c=>Math.round(c.getBoundingClientRect().top))).size===1")
    if role=="coach":assert coach_rosters and any("in.("+CLIENT+")" in (request or []) for request in coach_rosters),coach_rosters
    if mode=="baseline":
        expect(primary).to_contain_text("Første programøkt")
        expect(primary).not_to_contain_text("Dagens nøyaktige PT-time")
        expect(primary.get_by_role("button",name="Opna PT-time")).to_have_count(0)
        assert own_reads and all("starts_at" not in q for q in own_reads)
    elif mode=="plan_first":
        expect(primary).to_contain_text("Første programøkt")
        expect(primary.get_by_role("button",name="Opna treningsplan")).to_be_visible()
        expect(page.get_by_role("region",name="Plan og programmering")).to_contain_text("Dagens nøyaktige PT-time")
        expect(page.get_by_role("button",name="Opna WOD",exact=True)).to_have_count(0)
        assert primary.locator("button.primary-button").count()==1
        if os.getenv("PT_STUDIO_CAPTURE_DIR"):
            page.screenshot(path=os.path.join(os.environ["PT_STUDIO_CAPTURE_DIR"],"pt-dashboard-synthetic-mobile.png"))
        primary.get_by_role("button",name="Opna treningsplan").click()
        calendar=page.get_by_role("region",name="Treningskalender")
        expect(calendar.get_by_role("group",name="Vel dag i kalenderen").get_by_role("button")).to_have_count(7)
        assert calendar.locator(".gg-schedule-days .gg-schedule-day").count()==1
        calendar.get_by_role("group",name="Vel dag i kalenderen").get_by_role("button").first.click()
        expect(calendar).to_contain_text("Første programøkt")
        assert calendar.get_by_role("button",name="Legg til økt 2026-12-07").is_visible()
    else:
        expect(primary).to_contain_text("Dagens nøyaktige PT-time")
        expect(primary).not_to_contain_text("Avlyst snarveg")
        expect(primary).not_to_contain_text("Framand snarveg")
        primary.get_by_role("button",name="Opna PT-time",exact=True).click()
        expect(page.locator("#pt-session-"+SLOT)).to_contain_text("Dagens nøyaktige PT-time")
        old=page.locator("#pt-session-cancelled")
        expect(old).not_to_be_visible()
        page.get_by_text(re.compile("Tidlegare PT-avtalar")).click()
        expect(old).to_be_visible()
        expect(old.get_by_text("Gammal øvingsliste som skal vere skjult")).not_to_be_visible()
        old.get_by_text("Øktdetaljar",exact=True).click()
        expect(old.get_by_text("Gammal øvingsliste som skal vere skjult")).to_be_visible()
        owner_nav.get_by_role("button",name="Oversikt",exact=True).click()
        plan=page.get_by_role("region",name="Plan og programmering")
        if mode=="empty":
            plan.get_by_role("button",name="Vel kurs eller plan").click()
            expect(page.locator(".pt2-plan-template-details")).to_have_attribute("open","")
        else:
            code=plan.get_by_role("button",name="Programmer økt",exact=True)
            assert code.bounding_box()["height"]>=44
            code.click()
            program=page.get_by_role("dialog",name="Programmer økt",exact=True)
            expect(program).to_contain_text("Syntetisk kunde · Syntetisk styrkeplan")
            program.get_by_role("button",name="Lukk programmering",exact=True).click()
            expect(program).to_have_count(0)
            expect(page.get_by_role("button",name="Tildel WOD",exact=True)).to_have_count(0)
            page.get_by_text("Fleire handlingar",exact=True).click()
            page.get_by_role("button",name="Tildel WOD",exact=True).click()
            expect(page.get_by_role("dialog",name="Tildel WOD til Syntetisk kunde")).to_be_visible()
        assert any(has.get("status")==["in.(planned,published)"] and any(x.startswith("gte.") for x in has.get("starts_at",[])) for has in own_reads)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"),width
    assert not off and not writes and not errors,(off,writes,errors)
    print(f"{mode} {role} {width}px: history/appointment/workspace controls correct, no live requests or mutations",flush=True)
    context.close()

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        if os.getenv("PT_STUDIO_BASELINE")=="1":test(b,"coach",390,"baseline")
        else:
            test(b,"coach",320,"fixed")
            test(b,"admin",390,"fixed")
            test(b,"coach",1280,"empty")
            test(b,"admin",390,"plan_first")
