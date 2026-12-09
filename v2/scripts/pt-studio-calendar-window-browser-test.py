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
WOD='00000000-0000-4000-8000-000000000006'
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
    appointment={"id":SLOT,"client_id":CLIENT,"title":"Dagens nøyaktige PT-time",**opts}
    history=[{"id":"history-"+str(i),"client_id":CLIENT,"title":"Gammal time "+str(i),**opts,"starts_at":stamp(NOW-dt.timedelta(days=150-i)),"status":"completed"} for i in range(120)]
    fixture=[*history,appointment,{**appointment,"id":"cancelled","title":"Avlyst snarveg","status":"cancelled","starts_at":stamp(NOW+dt.timedelta(hours=1))},
             {**appointment,"id":"foreign","title":"Framand snarveg","client_id":OTHER,"starts_at":stamp(NOW+dt.timedelta(hours=1))}]
    errors,off,writes,own_reads,coach_rosters=[],[],[],[],[]
    progression=mode in ("progression","wrong-progression")
    saved_progress=[]
    wod={"id":WOD,"name":"Kraft og kontroll","format":"AMRAP","is_published":True,"is_archived":False,"duration_minutes":8,"timer_settings":{"workout_schema":{"format":"AMRAP","duration_seconds":480,"items":[{"exercise_name":"Air squat","reps":5,"sort_order":1}]}}}
    slot={"id":"s1","program_id":PLAN,"title":"Første programøkt","status":"planned","sequence_no":1,"week_no":1,"day_no":1,"session_kind":"training","archived_at":None,"workout_log_id":None,"wod_id":WOD,"estimated_minutes":20,"updated_at":stamp(NOW),"workout_snapshot":{"note":"Behald PT-kontekst"}}
    def route(r):
        req=r.request;u=urlparse(req.url)
        if req.url.startswith(ORIGIN+"/"):return r.continue_()
        if u.hostname!=SYNTH:off.append(req.url);return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={
              "access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS","content-range":"*/0"})
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        if req.method=="POST" and u.path.endswith("/rpc/get_member_workout_leaderboard"):return reply([])
        if req.method=="POST" and u.path.endswith("/rpc/get_pt_intake_request_state"):return reply("not_requested")
        if progression and req.method=="PATCH" and u.path.endswith("/pt_program_sessions"):
            q=parse_qs(u.query); body=req.post_data_json
            assert q.get("id")==["eq.s1"] and q.get("program_id")==["eq."+PLAN] and q.get("updated_at")==["eq."+stamp(NOW)],q
            assert body["workout_snapshot"]["note"]=="Behald PT-kontekst" and body["estimated_minutes"]==25,body
            assert body["workout_snapshot"]["pt_skill_parts"]==[{"conceptId":"pullup","stage":1,"minutes":5,"placement":"finish"}],body
            saved_progress.append(body)
            slot.update(body)
            return reply([{"id":"s1"}])
        if req.method!="GET":writes.append((req.method,u.path));return reply({},403)
        q=parse_qs(u.query);single="object" in req.headers.get("accept","")
        n=u.path.rsplit("/",1)[-1]
        if n=="user":return reply(user)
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
            return reply([{"id":PLAN,"client_id":CLIENT,"title":"Syntetisk styrkeplan","status":"active","start_date":"2026-12-07","weeks":4,"flow_unlock_mode":"sequence" if mode=="review" else "open","archived_at":None}])
        if progression and n=="wods": return reply([wod])
        if progression and n=="pt_skill_progress":
            if q.get("member_id")==["eq."+ACTOR]: return reply([])
            assert q.get("member_id")==["eq."+CLIENT],q
            return reply([{"member_id":CLIENT,"concept_id":"pullup","concept_version":1,"assessed_level":0,"assessed_at":stamp(NOW)}])
        if progression and n=="pt_program_sessions":
            if q.get("id")==["eq.s1"]:
                return reply({**slot,"id":"wrong-row"} if mode=="wrong-progression" else slot)
            return reply([slot])
        if n=="pt_program_sessions" and mode=="review":
            return reply([{**slot,"title":"Vurder denne nøyaktige økta","status":"completed","flow_requires_approval":True,"flow_approved":False,"workout_log_id":"log-synthetic"}])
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
    if role=="coach":assert coach_rosters and any("in.("+CLIENT+")" in (request or []) for request in coach_rosters),coach_rosters
    if mode=="review":
        expect(primary).to_contain_text("Dagens nøyaktige PT-time")
        pending=page.get_by_role("region",name="Ventar på PT",exact=True)
        expect(pending).to_contain_text("Vurder denne nøyaktige økta")
        pending.get_by_role("button",name="Vurder økta",exact=True).click()
        menu=page.get_by_role("dialog",name="Øktmeny: Vurder denne nøyaktige økta")
        expect(menu.get_by_role("button",name="Sjå resultat",exact=True)).to_be_visible()
        assert not off and not writes and not errors,(off,writes,errors)
        print(f"{mode} {width}px: exact assessment stays visible alongside next appointment, no write",flush=True)
        context.close()
        return
    if progression:
        owner_nav.get_by_role("button",name="Treningsplan",exact=True).click()
        calendar=page.get_by_role("region",name="Treningskalender")
        expect(calendar).to_be_visible()
        assert calendar.bounding_box()["y"]<page.locator(".pt2-plan-template-details").bounding_box()["y"]
        owner_nav.get_by_role("button",name="Progresjon",exact=True).click()
        region=page.get_by_role("region",name="Ferdigheitsprogresjon")
        expect(region).to_contain_text("Heng og skulderkontroll")
        expect(region).to_contain_text("20 sekund kontrollert heng")
        expect(region.get_by_role("progressbar")).to_have_attribute("value","0")
        region.get_by_role("button",name="Vurder Strict pull-up",exact=True).click()
        expect(region.get_by_role("button",name="Stadfest nivå 1")).to_be_visible()
        region.get_by_role("button",name="Lukk vurdering").click()
        region.get_by_role("button",name="Planlegg Strict pull-up i PT-økt").click()
        planner=page.get_by_role("dialog",name="Planlegg progresjonsarbeid")
        expect(planner.get_by_role("combobox",name="Vel planlagd økt")).to_have_value("s1")
        planner.get_by_role("button",name="5 min",exact=True).click()
        planner.get_by_role("button",name="Til slutt").click()
        planner.get_by_role("button",name="Legg til i kunden si økt").click()
        if mode=="wrong-progression":
            expect(planner.get_by_role("alert")).to_contain_text("Vel ei planlagd økt")
            assert not saved_progress
        else:
            expect(planner).to_have_count(0)
            expect(page.get_by_text("Progresjonsarbeidet er planlagt i kunden si økt.")).to_be_visible()
            assert len(saved_progress)==1
        assert not off and not writes and not errors,(off,writes,errors)
        print(f"{mode} {width}px: next skill and criteria, separate approval, exact plan write or no write",flush=True)
        context.close()
        return
    if mode=="baseline":
        expect(primary).to_contain_text("Første programøkt")
        expect(primary).not_to_contain_text("Dagens nøyaktige PT-time")
        expect(primary.get_by_role("button",name="Opna PT-time")).to_have_count(0)
        assert own_reads and all("starts_at" not in q for q in own_reads)
    else:
        expect(primary).to_contain_text("Dagens nøyaktige PT-time")
        expect(primary).not_to_contain_text("Avlyst snarveg")
        expect(primary).not_to_contain_text("Framand snarveg")
        primary.get_by_role("button",name="Opna PT-time",exact=True).click()
        expect(page.locator("#pt-session-"+SLOT)).to_contain_text("Dagens nøyaktige PT-time")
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
            primary.get_by_role("button",name="Tildel WOD",exact=True).click()
            expect(page.get_by_role("dialog",name="Tildel WOD til Syntetisk kunde")).to_be_visible()
        assert any(has.get("status")==["in.(planned,published)"] and any(x.startswith("gte.") for x in has.get("starts_at",[])) for has in own_reads)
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
            test(b,"coach",768,"empty")
            test(b,"coach",320,"progression")
            test(b,"admin",390,"wrong-progression")
            test(b,"coach",390,"review")
