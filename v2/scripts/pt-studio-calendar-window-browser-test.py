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
    context=browser.new_context(viewport={"width":width,"height":568 if width==320 else 844},timezone_id="Europe/Oslo",locale="nn-NO",service_workers="block")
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
    errors,off,writes,own_reads,coach_rosters,load_reads=[],[],[],[],[],[]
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
        if mode.startswith("load_") and req.method=="POST" and u.path.endswith("/rpc/get_pt_wod_result"):
            load_reads.append(req.post_data_json)
            status="completed" if mode=="load_verified" else "incomplete"
            return reply({"id":"linked-load","workout_date":"2026-12-07","result_data":{"participation_verified":"individual","completion_status":status,"exercise_results":[{"exercise_name":"Markløft","sets":[{"reps":5,"load_kg":60}]}]}})
        if req.method!="GET":writes.append((req.method,u.path));return reply({},403)
        q=parse_qs(u.query);single="object" in req.headers.get("accept","")
        n=u.path.rsplit("/",1)[-1]
        if n=="user":return reply(user)
        if n=="wods":return reply(old_wod if single else [old_wod])
        if n=="pt_program_templates" and mode.startswith("plan_"):
            return reply([{"id":"mal-1","title":"Syntetisk basismal","template_type":"training_plan","weeks":4,
                "sessions_per_week":2,"sessions":[{"title":"Syntetisk maløkt","session_kind":"training"}],"focus_areas":["Styrke"]}])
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
        if n=="pt_programs" and mode not in ("empty","plan_empty"):
            return reply([{"id":PLAN,"client_id":CLIENT,"title":"Syntetisk styrkeplan","status":"active","start_date":"2026-12-07","weeks":4,"flow_unlock_mode":"open","archived_at":None}])
        if n=="pt_program_sessions" and mode not in ("empty","plan_empty"):
            initial={"id":"s1","program_id":PLAN,"title":"Første programøkt","status":"planned","sequence_no":1,"week_no":1,"day_no":1,"session_kind":"training","archived_at":None}
            previous={**initial,"id":"recorded","title":"Registrert økt","status":"completed","sequence_no":0}
            later={**initial,"id":"remaining","title":"Neste veke","sequence_no":2,"week_no":2}
            if mode.startswith("load_"):
                snap={**old_wod,"timer_settings":{"workout_schema":{"items":[{"exercise_name":"Markløft","reps":5}]}}}
                initial={**initial,"wod_id":old_wod["id"],"workout_snapshot":snap}
                previous={**previous,"wod_id":old_wod["id"],"workout_log_id":"linked-load","workout_snapshot":snap,"completed_at":"2026-12-07T09:00:00Z"}
                return reply([previous,initial])
            return reply([previous,initial,later] if mode in ("plan_first","plan_workspace") else [initial])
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
    if mode in ("plan_workspace","plan_empty"):
        owner_nav.get_by_role("button",name="Treningsplan",exact=True).click()
        hero=page.get_by_role("region",name="Kunden sin treningsplan")
        expect(hero).to_be_visible()
        library=page.locator(".pt2-plan-template-details")
        expect(library.locator("summary")).to_contain_text("1 mal")
        expect(library.get_by_text("Syntetisk basismal")).not_to_be_visible()
        if mode=="plan_empty":
            expect(hero).to_contain_text("Ingen aktiv plan")
            expect(hero.get_by_role("progressbar")).to_have_count(0)
            hero.get_by_role("button",name="Ny plan",exact=True).click()
            assignment=page.get_by_role("dialog",name="Tildel kurs eller plan")
            expect(assignment).to_contain_text("Syntetisk kunde")
            assignment.get_by_role("combobox").select_option("mal-1")
            expect(assignment).to_contain_text("Syntetisk maløkt")
            assignment.get_by_role("button",name=re.compile("Neste steg")).click()
            expect(assignment.get_by_role("button",name="Opprett og tildel plan")).to_be_visible()
            assignment.get_by_role("button",name="Avbryt").click()
        else:
            expect(hero).to_contain_text("Syntetisk styrkeplan")
            expect(hero.get_by_role("progressbar")).to_have_attribute("aria-valuetext","1 av 3 økter registrerte")
            expect(page.get_by_role("article",name="Neste trening")).to_contain_text("Første programøkt")
            action=hero.get_by_role("button",name="Programmer økt")
            assert action.bounding_box()["height"]>=44
            if width<700:
                foot=page.get_by_role("navigation",name="Hovudnavigasjon").bounding_box()
                bounds=library.locator("summary").bounding_box()
                assert bounds["y"]+bounds["height"]<=foot["y"]+1,(width,bounds,foot)
            if os.getenv("PT_STUDIO_CAPTURE_DIR"):
                page.screenshot(path=os.path.join(os.environ["PT_STUDIO_CAPTURE_DIR"],f"pt-plans-{width}-synthetic.png"))
            action.click()
            program=page.get_by_role("dialog",name="Programmer økt",exact=True)
            expect(program).to_contain_text("Syntetisk kunde · Syntetisk styrkeplan")
            program.get_by_role("button",name="Lukk programmering").click()
            page.get_by_role("button",name="Planinnstillingar",exact=True).click()
            expect(page.get_by_role("button",name="Arkiver plan",exact=True)).to_be_visible()
            expect(page.get_by_role("combobox",name="Opplåsingsmetode")).to_be_visible()
            page.get_by_role("button",name="Lukk innstillingar",exact=True).click()
        library.locator("summary").click()
        expect(library.get_by_text("Syntetisk basismal")).to_be_visible()
        if mode=="plan_empty":
            card=library.locator(".pt2-template-card").filter(has_text="Syntetisk basismal")
            card.get_by_role("button",name="Tildel til Syntetisk kunde",exact=True).click()
            assignment=page.get_by_role("dialog",name="Tildel kurs eller plan")
            expect(assignment.get_by_role("heading",name="Kontroller og tilpass")).to_be_visible()
            expect(assignment).to_contain_text("Mal: Syntetisk basismal")
            expect(assignment).to_contain_text("Syntetisk kunde")
            expect(assignment.get_by_label("Startdato")).to_have_value("2026-12-09")
            expect(assignment.get_by_role("button",name="Opprett og tildel plan")).to_be_visible()
            expect(assignment.get_by_role("button",name=re.compile("Neste steg"))).to_have_count(0)
            assignment.get_by_role("button",name="← Tilbake").click()
            expect(assignment.get_by_role("combobox")).to_have_value("mal-1")
            assignment.get_by_role("button",name=re.compile("Neste steg")).click()
            expect(assignment).to_contain_text("Mal: Syntetisk basismal")
            assignment.get_by_role("button",name="Avbryt").click()
            expect(assignment).to_have_count(0)

        if mode=="plan_workspace":
            expect(library.get_by_role("button",name="Aktiv plan finst")).to_be_disabled()
        library.get_by_role("textbox",name="Søk i kurs- og planmalar").fill("finst ikkje")
        expect(library.get_by_text("Ingen programmalar passar søket.",exact=False)).to_be_visible()
        library.get_by_role("button",name="Lag kurs- eller planmal").click()
        template=page.get_by_role("dialog",name="Lag kurs- eller planmal")
        expect(template.get_by_role("button",name="Lagra mal")).to_be_visible()
        template.get_by_role("button",name="Avbryt").click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"),width
        assert not off and not writes and not errors,(off,writes,errors)
        print(f"{mode} {role} {width}px: project progress, programme and template workflows, no live requests or mutations",flush=True)
        context.close()
        return
    if mode!="baseline":
        panel=page.get_by_role("region",name="Plan og programmering")
        expect(panel).to_be_visible()
        toolbar=page.get_by_role("group",name="Verktøy for kunden")
        expect(toolbar).to_be_visible()
        expect(toolbar.get_by_role("button",name="Fleire handlingar")).to_have_attribute("aria-expanded","false")
        assert owner_nav.evaluate("(nav)=>getComputedStyle(nav).display==='flex'")
        assert owner_nav.evaluate("(nav)=>new Set([...nav.children].map(c=>Math.round(c.getBoundingClientRect().top))).size===1")
        assert primary.locator("button.primary-button").count()==1
        foot=page.get_by_role("navigation",name="Hovudnavigasjon")
        if width<700:
            area=toolbar.bounding_box()
            assert area["y"]+area["height"] <= foot.bounding_box()["y"]+1, (width,area,foot.bounding_box())
            scroll=toolbar.evaluate("""e=>{const list=[];for(let n=e;n;n=n.parentElement)if(n===document.scrollingElement||['auto','scroll'].includes(getComputedStyle(n).overflowY))list.push([n.tagName,n.scrollHeight-n.clientHeight]);return list}""")
            assert scroll and all(extra<=2 for _,extra in scroll),(width,scroll)
            print(f"initial {width}px: toolbar above dock; layout scroll deltas {scroll}",flush=True)
            if width==320:
                owner_nav.get_by_role("button",name="Meir",exact=True).click()
                if role=="admin":
                    expect(page.get_by_role("button",name="PT-drift",exact=True)).to_be_visible()
                    expect(page.get_by_role("button",name="Gruppetimar",exact=True)).to_be_visible()
                tool_hub=page.get_by_role("region",name="Fleire PT-verktøy")
                expect(tool_hub).to_be_visible()
                expect(tool_hub.get_by_role("button")).to_have_count(6)
                for label,heading in [
                    ("PT-avtalar","Kunden sine PT-avtalar"),("Meldingar","PT-dialog"),
                    ("Mål og fokus","Kunden sine mål"),("Trenarnotat","Trenarnotat"),
                    ("Statussjekkar","Statussjekkar"),("Kartlegging og svar","Kartleggingshistorikk for Syntetisk kunde"),
                ]:
                    tile=tool_hub.get_by_role("button",name=label,exact=label!="PT-avtalar")
                    expect(tile).to_be_visible()
                    assert tile.bounding_box()["height"]>=44
                    tile.click()
                    expect(page.get_by_role("heading",name=heading,exact=True)).to_be_visible()
                    owner_nav.get_by_role("button",name="Meir",exact=True).click()
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
                owner_nav.get_by_role("button",name="Oversikt",exact=True).click()
            if os.getenv("PT_STUDIO_CAPTURE_DIR") and width==320:
                page.screenshot(path=os.path.join(os.environ["PT_STUDIO_CAPTURE_DIR"],"pt-bento-320-synthetic.png"))
            if width==320 and role=="admin":
                page.set_viewport_size({"width":320,"height":440})
                assert page.evaluate("document.scrollingElement.scrollHeight>document.scrollingElement.clientHeight")
                tools=toolbar.get_by_role("button",name="Fleire handlingar")
                tools.click()
                expect(page.get_by_role("button",name="Tildel WOD",exact=True)).to_be_visible()
                tools.click()
                page.set_viewport_size({"width":320,"height":568})
                page.evaluate("window.scrollTo(0,0)")
                print("440px height: natural scroll reaches the reveal; no scroll trap",flush=True)
    if role=="coach":assert coach_rosters and any("in.("+CLIENT+")" in (request or []) for request in coach_rosters),coach_rosters
    if mode=="baseline":
        expect(primary).to_contain_text("Første programøkt")
        expect(primary).not_to_contain_text("Dagens nøyaktige PT-time")
        expect(primary.get_by_role("button",name="Opna PT-time")).to_have_count(0)
        assert own_reads and all("starts_at" not in q for q in own_reads)
    elif mode.startswith("load_"):
        assert not load_reads
        toolbar.get_by_role("button",name="Førebuing og framdrift").click()
        summary=page.locator("summary").filter(has=page.get_by_text("Førebu økta",exact=True))
        summary.click()
        load_area=page.get_by_role("region",name="Belastningsgrunnlag")
        expected="5 reps · 60 kg" if mode=="load_verified" else "Ingen stadfesta, samanliknbar vekt."
        expect(load_area).to_contain_text(expected)
        assert load_reads==[{"p_assignment_id":None,"p_program_session_id":"recorded"}], load_reads
        if mode=="load_verified":
            expect(load_area).to_contain_text("2026-12-07")
            expect(load_area).to_contain_text("ikkje eit vektforslag")
        else:
            expect(load_area.get_by_text("5 reps · 60 kg",exact=True)).to_have_count(0)
    elif mode=="plan_first":
        expect(primary).to_contain_text("Første programøkt")
        expect(primary.get_by_role("button",name="Opna treningsplan")).to_be_visible()
        expect(page.get_by_role("region",name="Plan og programmering")).to_contain_text("Dagens nøyaktige PT-time")
        meter=page.get_by_role("progressbar",name="Registrerte økter i planen")
        expect(meter).to_have_attribute("aria-valuetext","1 av 3 økter registrerte")
        assert meter.locator("span").evaluate_all("(steps)=>steps.map(s=>s.dataset.step)")==["registered","next","remaining"]
        expect(page.get_by_role("button",name="Opna WOD",exact=True)).to_have_count(0)
        assert primary.locator("button.primary-button").count()==1
        if os.getenv("PT_STUDIO_CAPTURE_DIR"):
            page.screenshot(path=os.path.join(os.environ["PT_STUDIO_CAPTURE_DIR"],"pt-bento-390-synthetic.png"))
        primary.get_by_role("button",name="Opna treningsplan").click()
        calendar=page.get_by_role("region",name="Treningskalender")
        expect(calendar.get_by_role("group",name="Vel dag i kalenderen").get_by_role("button")).to_have_count(7)
        assert calendar.locator(".gg-schedule-days .gg-schedule-day").count()==1
        calendar.get_by_role("group",name="Vel dag i kalenderen").get_by_role("button").first.click()
        expect(calendar).to_contain_text("Første programøkt")
        assert calendar.get_by_role("button",name="Legg til økt 2026-12-07").is_visible()
    else:
        expect(primary).to_contain_text("Dagens nøyaktige PT-time")
        if mode!="baseline":
            expect(panel.get_by_role("button",name="PT-avtalar",exact=True)).to_contain_text("Sjå avtaleoversikta")
            expect(panel.get_by_role("button",name="PT-avtalar",exact=True)).not_to_contain_text("Dagens nøyaktige PT-time")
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
            expect(plan).to_contain_text("Ingen aktiv plan")
            expect(plan.get_by_role("progressbar")).to_have_count(0)
            plan.get_by_role("button",name="Vel kurs eller plan").click()
            library=page.locator(".pt2-plan-template-details")
            expect(library).not_to_have_attribute("open","")
            library.locator("summary").click()
            expect(library).to_have_attribute("open","")
        else:
            code=plan.get_by_role("button",name="Programmer økt",exact=True)
            assert code.bounding_box()["height"]>=44
            code.click()
            program=page.get_by_role("dialog",name="Programmer økt",exact=True)
            expect(program).to_contain_text("Syntetisk kunde · Syntetisk styrkeplan")
            program.get_by_role("button",name="Lukk programmering",exact=True).click()
            expect(program).to_have_count(0)
            expect(page.get_by_role("button",name="Tildel WOD",exact=True)).to_have_count(0)
            page.get_by_role("button",name="Fleire handlingar",exact=True).click()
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
        if os.getenv("PT_LOAD_EVIDENCE")=="1":
            test(b,"coach",390,"load_verified")
            test(b,"coach",390,"load_partial")
        elif os.getenv("PT_STUDIO_BASELINE")=="1":test(b,"coach",390,"baseline")
        elif os.getenv("PT_PLAN_WORKSPACE_ONLY")=="1":
            for width in [320,390,1280]:
                test(b,"admin",width,"plan_workspace")
            for width in [320,390,1280]:
                test(b,"admin",width,"plan_empty")
        else:
            test(b,"coach",320,"fixed")
            test(b,"admin",320,"fixed")
            test(b,"admin",390,"fixed")
            test(b,"coach",1280,"empty")
            test(b,"admin",390,"plan_first")
            for width in [320,390,1280]:
                test(b,"admin",width,"plan_workspace")
            for width in [320,390,1280]:
                test(b,"admin",width,"plan_empty")
