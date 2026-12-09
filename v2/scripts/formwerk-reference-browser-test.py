"""Read-only Playwright matrix against built, synthetic GarasjeGym; deny all external IO."""
import base64, datetime, json, os, re, time
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect
PORT=int(os.getenv("FORM_PORT","4186"))
ORIGIN=f"http://127.0.0.1:{PORT}"
BASE=ORIGIN+"/Garasjegym/"
PROJECT="formwerk-audit.supabase.test"
OUT=Path(os.getenv("FORM_OUT","ui-audit-results/formwerk-reference")); OUT.mkdir(parents=True,exist_ok=True)
TARGET=os.getenv("FORM_TARGET","1")=="1"
ACTOR="00000000-0000-4000-8000-000000000001"
WODID="00000000-0000-4000-8000-000000000021"
ASSIGNED_WOD_ID="00000000-0000-4000-8000-000000000022"
CLIENT="00000000-0000-4000-8000-000000000088"
APPOINTMENT="00000000-0000-4000-8000-000000000089"
WODTITLE="Stålsnakke · 12 min roing og kontrollert styrke"
LONG="Testmedlem med eit uvanleg langt visningsnamn"
def b64(v): return base64.urlsafe_b64encode(json.dumps(v,separators=(",",":")).encode()).decode().rstrip("=")
def test(browser, role, w, h, scenario="standard"):
    context=browser.new_context(viewport={"width":w,"height":h}, has_touch=w<1024, locale="nn-NO",timezone_id="America/Los_Angeles" if scenario in ("daily-oslo-midnight","daily-oslo-rollover") else "Europe/Oslo",service_workers="block",reduced_motion="reduce")
    complete=scenario!="standard"
    assigned=scenario in ("standard","new-assignment")
    staff=role in ("admin","manager")
    coach=role=="coach"
    profile={"id":ACTOR,"display_name":LONG,"role":"member" if role in ("coach","advanced") else role,"active":True,"membership_status":"approved"}
    user={"id":ACTOR,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    token=b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":ACTOR,"aud":"authenticated","role":"authenticated","exp":int(time.time())+86400,"iat":int(time.time())})+".fixture"
    session={"access_token":token,"refresh_token":"synthetic-refresh","token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+86400,"user":user}
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(session))+")")
    result_key="garasjegym.workout-draft.v1."+ACTOR
    result_token="10000000-0000-4000-8000-000000000002"
    if scenario in ("result-draft","result-draft-save","result-draft-retry"):
        draft={"version":1,"memberId":ACTOR,"mode":"active","saveToken":result_token,"title":"Dømeøkt med resultatkladd","format":"AMRAP","sessionPrepared":True,"finishOpen":True,"resultSummary":True,"timerSnapshot":{"phase":"FERDIG","running":False,"hasStarted":True,"elapsed":119,"roundsCompleted":3,"laps":[39,40,40]},"items":[{"key":"exercise","exercise_name":"Air Squat","sets":[{"reps":"8","load_kg":"","height_cm":"","time_seconds":"","time_text":""}]}]}
        context.add_init_script("if(!sessionStorage.getItem('gg.syntheticResultSeeded')){sessionStorage.setItem('gg.syntheticResultSeeded','1');localStorage.setItem("+json.dumps(result_key)+","+json.dumps(json.dumps(draft))+");}")
    off=[]; writes=[]; opens=[]; saved_fixture=[]; server_receipts={}; daily_requests=[]
    progress_timeline={"state":0}
    def handler(route):
        req=route.request; u=urlparse(req.url)
        if req.url.startswith(ORIGIN+"/"): return route.continue_()
        if u.hostname!=PROJECT:
            off.append(req.url.split("?")[0]);return route.abort()
        def reply(data,status=200,extra=None):
            return route.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-expose-headers":"content-range","access-control-allow-methods":"GET,HEAD,POST,OPTIONS",**(extra or {})})
        if req.method=="OPTIONS": return reply({})
        if req.method=="HEAD":return route.fulfill(status=200,headers={"access-control-allow-origin":"*","access-control-expose-headers":"content-range","content-range":"*/7"},body="")
        if req.method=="POST" and u.path=="/rest/v1/rpc/get_member_workout_leaderboard":return reply([])
        if req.method=="POST" and u.path=="/rest/v1/rpc/pt_flow_can_start":
            opens.append(req.post_data_json.get("p_session_id"))
            return reply(True)
        if req.method=="POST" and u.path=="/rest/v1/rpc/save_workout_with_pt_links" and scenario in ("result-draft-save","result-draft-retry"):
            payload=req.post_data_json
            saved_fixture.append(payload)
            identity=payload["p_workout"]["member_id"],payload["p_workout"]["save_token"]
            assert identity==(ACTOR,result_token)
            response=server_receipts.setdefault(identity,"10000000-0000-4000-8000-000000000003")
            if scenario=="result-draft-retry" and len(saved_fixture)==1:
                # The backend accepted this token, but the acknowledgement was lost.
                return reply({"code":"503","message":"Failed to fetch","details":None,"hint":None},503)
            return reply(response)
        if req.method!="GET":
            writes.append((req.method,u.path));return reply({"message":"No mutations in this audit"},403)
        q=parse_qs(u.query)
        wants_one="object" in req.headers.get("accept","")
        path=u.path.split("/")[-1]
        if path=="user":return reply(user)
        wod={"id":WODID,"name":WODTITLE,"format":"AMRAP","category":"main","duration_minutes":12,"movements":"Roing · Air squat","notes":"Berre testdata, ingen ekte kundar","is_archived":False,"is_published":True,"timer_settings":{"workout_schema":{"format":"AMRAP","items":[{"exercise_name":"Air squat","reps":8}]}}}
        assigned_wod={**wod,"id":ASSIGNED_WOD_ID,"name":"Eiga styrkeøkt"}
        if path=="profiles":
            return reply(profile if wants_one else [{"id":CLIENT,"display_name":"Syntetisk øvingskunde","role":"member","active":True,"membership_status":"approved"}] if q.get("role")==["eq.member"] else [profile])
        if path=="pt_wod_assignments" and q.get("member_id")==["eq."+ACTOR]:
            if scenario=="foreign-personal":
                return reply([{"id":"foreign-assignment","member_id":CLIENT,"wod_id":ASSIGNED_WOD_ID,"status":"in_progress","wods":{**assigned_wod,"name":"Framand tildeling"}}],extra={"content-range":"0-0/1"})
            if not assigned:return reply([],extra={"content-range":"*/0"})
            row={"id":"synthetic-assigned","member_id":ACTOR,"wod_id":ASSIGNED_WOD_ID,"status":"assigned","due_date":"2026-12-11","wods":assigned_wod}
            return reply(row if wants_one else [row],extra={"content-range":"0-0/1"})
        if path=="pt_programs" and q.get("client_id")==["eq."+ACTOR]:
            if scenario=="foreign-personal":
                return reply([{"id":"synthetic-intro","client_id":CLIENT,"title":"Framand kursplan","status":"active","program_type":"intro","flow_unlock_mode":"open"}])
            if scenario=="course-reappears":
                rows=[{"id":"synthetic-intro","client_id":ACTOR,"title":"Fullført introkurs","status":"completed","program_type":"intro","created_at":"2026-11-08T12:00:00Z"}]
                if progress_timeline["state"]:
                    rows.insert(0,{"id":"synthetic-course","client_id":ACTOR,"title":"Ny styrkepraksis","status":"active","program_type":"course","weeks":2,"start_date":"2026-12-07","created_at":"2026-12-08T12:00:00Z","flow_unlock_mode":"open"})
                return reply(rows)
            return reply([{"id":"synthetic-intro","client_id":ACTOR,"title":"Introkurs – styrke og teknikk","status":"active","program_type":"intro","weeks":6,"start_date":"2026-11-08","created_at":"2026-11-08T12:00:00Z","flow_unlock_mode":"open"}])
        if path=="pt_program_sessions" and q.get("id")==["eq.synthetic-session-4"] and q.get("wod_id")==["eq."+WODID] and q.get("pt_programs.client_id")==["eq."+ACTOR]:
            return reply({"id":"synthetic-session-4","wod_id":WODID,"status":"planned","workout_snapshot":None,"pt_programs":{"client_id":ACTOR,"status":"active","archived_at":None}})
        if path=="pt_program_sessions" and scenario=="course-reappears" and "synthetic-course" in str(q.get("program_id",[])):
            return reply([{"id":"synthetic-course-session","program_id":"synthetic-course","title":"Første økt i kurset","sequence_no":1,"week_no":1,"day_no":1,"session_kind":"training","wod_id":WODID,"estimated_minutes":25,"status":"completed" if progress_timeline["state"]>1 else "planned"}])
        if path=="pt_program_sessions" and "synthetic-intro" in str(q.get("program_id",[])):
            return reply([{"id":"synthetic-session-"+str(n),"program_id":"synthetic-intro","title":"Introkurs "+str(n),"sequence_no":n,"week_no":n,"day_no":1,"session_kind":"training","wod_id":WODID,"estimated_minutes":30,
                           "status":"completed" if complete or n<=3 else "planned"} for n in range(1,7)])
        if path=="pt_skill_progress":
            roleScoped=q.get("member_id")==["eq."+ACTOR]
            if roleScoped and scenario=="course-reappears":
                if not progress_timeline["state"]:return reply([])
                return reply([{"member_id":ACTOR,"concept_id":concept,"concept_version":1,"assessed_level":level,"assessed_at":"2026-12-08T14:22:00Z"} for concept,level in [("wall-handstand",6 if progress_timeline["state"]>1 else 0),("pullup",0)]])
            if roleScoped:return reply([
              {"member_id":ACTOR,"concept_id":"wall-handstand","concept_version":1,"assessed_level":6 if scenario in ("all-finished","foreign-personal") else 2,"assessed_at":"2026-12-08T14:22:00Z"},
              {"member_id":CLIENT,"concept_id":"wall-handstand","concept_version":1,"assessed_level":5,"assessed_at":"2026-12-09T14:22:00Z"},
            ])
        if path=="personal_records" and q.get("member_id")==["eq."+ACTOR]:
            return reply([{"id":"pr-a","member_id":ACTOR,"exercise_name":"Markløft","result":"50","unit":"kg","record_date":"2026-12-04"}])
        if path=="workout_logs" and scenario=="history-routes" and q.get("member_id")==["eq."+ACTOR]:
            d=datetime.datetime.now(ZoneInfo("Europe/Oslo")).date()
            monday=d-datetime.timedelta(days=d.weekday())
            log_id="10000000-0000-4000-8000-000000000025"
            if q.get("id")==["eq."+log_id]:
                return reply({"id":log_id,"title":"Døme frå måndag","workout_date":monday.isoformat(),"format":"EMOM","result_data":{"completed":True}})
            if q.get("limit")==["64"]:
                assert "title" in "".join(q.get("select",[])) and "note" not in "".join(q.get("select",[]))
                date_filter=set(q.get("workout_date",[]))
                if date_filter=={"gte."+monday.isoformat(),"lte."+d.isoformat()}:
                    rows=[{"id":log_id,"member_id":ACTOR,"title":"Døme frå måndag","workout_date":monday.isoformat(),"format":"EMOM","completed":True,"completion_status":"completed"},{"id":"10000000-0000-4000-8000-000000000026","member_id":ACTOR,"title":"Delvis styrkeøkt","workout_date":d.isoformat(),"format":"Styrke","completed":False,"completion_status":"partial"}]
                    return reply(rows,extra={"content-range":"0-1/2"})
                old=monday-datetime.timedelta(weeks=4)
                assert date_filter=={"gte."+old.isoformat(),"lte."+(old+datetime.timedelta(days=6)).isoformat()},date_filter
                return reply([{"id":"10000000-0000-4000-8000-000000000027","member_id":ACTOR,"title":"Økt frå vald historisk veke","workout_date":old.isoformat(),"format":"EMOM","completed":True,"completion_status":"completed"}],extra={"content-range":"0-0/1"})
        if path=="workout_logs" and "completion_status:result_data" in "".join(q.get("select",[])):
            d=datetime.datetime.now(ZoneInfo("Europe/Oslo")).date()
            dates=[(d-datetime.timedelta(days=d.weekday())).isoformat(),d.isoformat()]
            monday=d-datetime.timedelta(days=d.weekday())
            dates += [(monday-datetime.timedelta(weeks=4)+datetime.timedelta(days=i)).isoformat() for i in (0,2)]
            dates += [(monday-datetime.timedelta(weeks=2)+datetime.timedelta(days=i)).isoformat() for i in (1,3,6)]
            dates += [(monday-datetime.timedelta(weeks=1)).isoformat()]
            return reply([{"id":"week-"+str(i),"member_id":ACTOR,"workout_date":day,"completed":True,"completion_status":"completed"} for i,day in enumerate(dates)],extra={"content-range":f"0-{len(dates)-1}/{len(dates)}"})
        if path=="pt_coaches" and coach:return reply({"id":"coach-fixture"} if wants_one else [{"id":"coach-fixture"}])
        if path=="pt_client_assignments" and coach:return reply([{"member_id":CLIENT,"status":"active"}])
        if path=="pt_sessions" and role=="member" and q.get("client_id")==["eq."+ACTOR]:
            if scenario=="new-assignment" and q.get("limit")==["1"]:
                row={"id":APPOINTMENT,"client_id":ACTOR,"title":"Personleg PT-time","starts_at":(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=2)).isoformat(),"status":"planned"}
                assert "coach_note" not in "".join(q.get("select",[]))
                return reply([row])
            return reply([])
        if path=="pt_sessions" and (staff or coach) and q.get("client_id")==["in.("+CLIENT+")"]:
            row={"id":APPOINTMENT,"client_id":CLIENT,"title":"Teknikk på romaskin","starts_at":(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=2)).isoformat(),"status":"planned"}
            if TARGET and "client_id" in q and q.get("order")==["starts_at.asc"]:
                assert "coach_note" not in "".join(q.get("select",[])) and "prep_notes" not in "".join(q.get("select",[])),q
            return reply(row if wants_one else [row])
        if path=="pt_sessions":return reply([])
        if path=="member_preferences":
            vals={"super_simple_mode":role=="member","preferred_display_mode":"simple" if role=="member" else "advanced"}
            return reply(vals if wants_one else [vals])
        if path=="wod_daily_schedules":
            date=q.get("scheduled_date",["eq."+datetime.date.today().isoformat()])[0].removeprefix("eq.")
            daily_requests.append(date)
            if scenario in ("daily-oslo-midnight","daily-oslo-rollover") and date=="2026-12-10":
                wod={**wod,"name":"Ny økt etter midnatt"}
            return reply({"wod_id":WODID,"scheduled_date":date,"wods":wod})
        if path=="wods": return reply((assigned_wod if q.get("id")==["eq."+ASSIGNED_WOD_ID] else wod) if wants_one else [wod,assigned_wod])
        if wants_one:return reply({"code":"PGRST116","message":"JSON object requested, multiple (or no) rows returned","details":"The result contains 0 rows"},406)
        return reply([])
    context.route("**/*",handler)
    page=context.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    if scenario in ("daily-oslo-midnight","daily-oslo-rollover"):
        freeze=datetime.datetime(2026,12,9,22,59,tzinfo=datetime.timezone.utc) if scenario=="daily-oslo-rollover" else datetime.datetime(2026,12,9,23,30,tzinfo=datetime.timezone.utc)
        page.clock.set_fixed_time(freeze)
    if scenario=="course-reappears":
        page.add_init_script("const realDateNow=Date.now.bind(Date);Date.now=()=>realDateNow()+(window.ggCourseClockOffset||0);")
    page.goto(BASE,wait_until="domcontentloaded")
    hero=page.locator("[data-gg-kachel-daily]").first
    try:
        if scenario in ("daily-oslo-midnight","daily-oslo-rollover"):
            if scenario=="daily-oslo-rollover":
                expect(hero).to_contain_text(WODTITLE,timeout=9000)
                expect(hero.locator("time")).to_have_attribute("datetime","2026-12-09")
                page.clock.set_fixed_time(freeze+datetime.timedelta(minutes=3))
                page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
            expect(hero).to_contain_text("Ny økt etter midnatt",timeout=9000)
            assert daily_requests==(["2026-12-09","2026-12-10"] if scenario=="daily-oslo-rollover" else ["2026-12-10"]),daily_requests
            expect(hero.locator("time")).to_have_attribute("datetime","2026-12-10")
            assert not writes and not off and not errors
            print(json.dumps({"case":scenario,"calls":daily_requests,"writes":writes}),flush=True)
            return
        if scenario in ("result-draft","result-draft-save","result-draft-retry"):
            shortcut=page.get_by_role("button",name="Fullfør resultatregistrering",exact=True)
            expect(shortcut).to_contain_text("Dømeøkt med resultatkladd",timeout=12000)
            expect(shortcut).to_contain_text("RESULTATKLADD")
            expect(page.get_by_role("button",name="Tilbake til den pågåande økta",exact=True)).to_have_count(0)
            page.reload(wait_until="domcontentloaded")
            expect(shortcut).to_be_visible()
            shortcut.click()
            results=page.locator(".gg-acta-result")
            expect(results).to_be_visible()
            kept=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))",result_key)
            assert kept["saveToken"]==result_token and kept["timerSnapshot"]["laps"]==[39,40,40] and kept["items"][0]["sets"][0]["reps"]=="8",kept
            if scenario in ("result-draft-save","result-draft-retry"):
                results.get_by_role("button",name="Lagre økt",exact=True).click()
                if scenario=="result-draft-retry":
                    expect(results.get_by_role("status").filter(has_text="Resultatet er sikra på eininga")).to_be_visible(timeout=12000)
                    kept=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))",result_key)
                    assert kept["saveToken"]==result_token and kept["items"][0]["sets"][0]["reps"]=="8"
                    page.evaluate("window.dispatchEvent(new Event('online'))")
                expect(results).to_have_count(0,timeout=12000)
                if scenario=="result-draft-retry":
                    assert len(saved_fixture)==2 and saved_fixture[0]==saved_fixture[1],saved_fixture
                else:
                    assert len(saved_fixture)==1,saved_fixture
                assert len(server_receipts)==1
                result=saved_fixture[0]["p_workout"]["result_data"]
                assert result["elapsed_seconds"]==119 and result["split_seconds"]==[39,40,40],result
                assert result["exercise_results"][0]["sets"][0]["reps"]==8,result
            else:
                results.get_by_role("button",name="Forkast økta · ikkje lagre",exact=True).click()
                confirm=page.get_by_role("alertdialog",name="Forkasta økta?",exact=True)
                expect(confirm).to_be_visible()
                confirm.get_by_role("button",name="Forkast økt",exact=True).click()
            page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Heim",exact=True).click()
            expect(shortcut).to_have_count(0)
            assert page.evaluate("(k)=>localStorage.getItem(k)",result_key) is None
            assert not writes and not off and not errors
            print(json.dumps({"case":scenario,"writes":writes}),flush=True)
            return
        if scenario=="history-routes":
            deck=page.locator(".gg-reference-dashboard")
            week=deck.get_by_role("button",name=re.compile("^Denne veka"))
            trend=deck.get_by_role("button",name=re.compile("^Utvikling"))
            expect(week).to_be_visible(timeout=12000)
            expect(trend).to_be_visible()
            week.click()
            expect(page.get_by_role("heading",name="Denne veka",exact=True)).to_be_visible()
            expect(page.get_by_role("button",name=re.compile("Døme frå måndag"))).to_be_visible()
            expect(page.get_by_role("button",name=re.compile("Delvis styrkeøkt"))).to_contain_text("Delvis gjennomført")
            page.screenshot(path=str(OUT/"GarasjeGym-denne-veka-testdata.png"))
            page.get_by_role("button",name="Opne treningsloggen",exact=True).click()
            expect(page.get_by_role("heading",name="Treningslogg",exact=True)).to_be_visible()
            page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Heim",exact=True).click()
            trend.click()
            expect(page.get_by_role("heading",name="Utvikling over tid",exact=True)).to_be_visible()
            expect(page.get_by_role("heading",name="Treningslogg",exact=True)).to_have_count(0)
            weeks=page.get_by_role("button",name=re.compile("^Opne veke"))
            expect(weeks).to_have_count(4)
            page.screenshot(path=str(OUT/"GarasjeGym-utvikling-testdata.png"))
            weeks.first.click()
            expect(page.get_by_role("heading",name="Økter i vald veke",exact=True)).to_be_visible()
            expect(page.get_by_role("button",name=re.compile("Økt frå vald historisk veke"))).to_be_visible()
            expect(page.get_by_role("button",name=re.compile("Døme frå måndag"))).to_have_count(0)
            assert not writes and not off and not errors
            print(json.dumps({"case":scenario,"writes":writes}),flush=True)
            return
        if scenario=="course-reappears":
            deck=page.locator(".gg-reference-dashboard")
            expect(deck).to_be_visible()
            expect(deck.locator(".gg-dash-focus")).to_have_count(0)
            expect(hero).to_have_class(re.compile("gg-reference-daily"))
            progress_timeline["state"]=1
            page.evaluate("window.ggCourseClockOffset=9000; window.dispatchEvent(new Event('focus'));")
            expect(deck.get_by_role("button",name=re.compile("Kurs.*Ny styrkepraksis"))).to_be_visible(timeout=12000)
            expect(deck.get_by_role("button",name=re.compile("Progresjon"))).to_have_count(2)
            expect(page.get_by_role("article",name="Neste PT-økt")).to_contain_text("Første økt i kurset")
            expect(hero).to_have_class(re.compile("gg-adaptive-daily-row"))
            progress_timeline["state"]=2
            page.evaluate("window.ggCourseClockOffset=18000; window.dispatchEvent(new Event('focus'));")
            expect(deck.get_by_text("Ny styrkepraksis",exact=True)).to_have_count(0)
            expect(deck.get_by_role("button",name=re.compile("Progresjon"))).to_have_count(1)
            expect(deck.locator(".gg-dash-focus")).to_have_attribute("data-single","yes")
            expect(hero).to_have_class(re.compile("gg-reference-daily"))
            assert not writes and not off and not errors
            print(json.dumps({"case":scenario,"writes":writes}),flush=True)
            return
        expect(hero).to_be_visible(timeout=12000)
        expect(hero).to_contain_text(WODTITLE)
        if TARGET:
            expect(hero).to_have_class(re.compile("gg-adaptive-daily-row" if assigned else "gg-reference-daily"))
            expect(page.locator("[data-gg-kachel-daily]")).to_have_count(1)
            # The decorative offline-capable source is served by this build, not a remote CDN.
            page.wait_for_function("""() => {const e=document.querySelector("[data-gg-kachel-daily]");return !!e&&(!!e.querySelector("img")||getComputedStyle(e).backgroundImage.includes(".webp"))}""", timeout=5000)
            background=hero.evaluate("""(e)=>e.querySelector(".gg-adaptive-daily-row img")?.src || e.querySelector("img")?.src || getComputedStyle(e).backgroundImage""")
            src=background if background.startswith(ORIGIN+"/") else re.search(r'url\(["\']?([^"\')]+\.webp)',background).group(1)
            assert src.startswith(ORIGIN+"/"),background
            size=page.evaluate("""async(url)=>{const img=new Image();img.src=url;await img.decode();return [img.naturalWidth,img.naturalHeight]}""",src)
            assert size==[960,320],size
            if (staff or coach):
                prep=page.locator(".gg-coach-home-prep")
                expect(prep).to_contain_text("Teknikk på romaskin")
                assert hero.bounding_box()["y"]<prep.bounding_box()["y"]
                expect(prep).to_contain_text("Planlagd")
            if os.getenv("FORM_CHECK_DATE","1")=="1":
                date=hero.locator("time")
                if "gg-reference-daily" in (hero.get_attribute("class") or ""):
                    expected=date.evaluate("""e=>{const d=new Date(e.dateTime+'T12:00:00Z');return [['sundag','måndag','tysdag','onsdag','torsdag','fredag','laurdag'][d.getUTCDay()],String(d.getUTCDate()),['jan','feb','mars','apr','mai','juni','juli','aug','sep','okt','nov','des'][d.getUTCMonth()]]}""")
                    assert date.locator("span,b").all_text_contents()==expected
                    expect(page.locator(".gg-reference-greeting h1")).to_contain_text("Hei,")
                else:
                    expected=date.evaluate("(e)=>new Intl.DateTimeFormat('nn-NO',{weekday:'short',day:'numeric',month:'short'}).format(new Date(e.dateTime+'T12:00:00'))")
                    expect(date).to_have_text(expected)
        expect(hero).to_contain_text("AMRAP")
        expect(hero).to_contain_text(re.compile("12\\s+min"))
        dashboard=page.locator(".gg-reference-dashboard")
        expect(dashboard).to_be_visible(timeout=12000)
        expect(dashboard.locator(".gg-dash-links")).to_have_count(0)
        expect(dashboard.get_by_text("2 økter",exact=True)).to_be_visible()
        expect(dashboard.get_by_text("50 kg",exact=True)).to_be_visible()
        expect(dashboard.locator(".gg-dash-trend")).to_have_attribute("aria-label",re.compile("2, 0, 3, 1$"))
        if complete:
            expect(dashboard.locator("[data-photo=rings]")).to_have_count(0)
            if scenario in ("all-finished","foreign-personal"):
                expect(dashboard.locator(".gg-dash-focus")).to_have_count(0)
                if scenario=="foreign-personal":
                    expect(page.get_by_text("Framand tildeling",exact=True)).to_have_count(0)
                    expect(page.get_by_text("Framand kursplan",exact=True)).to_have_count(0)
                expect(hero).to_have_class(re.compile("gg-reference-daily"))
            else:
                expect(dashboard.locator("[data-photo=handstand]")).to_contain_text("2 av")
                expect(dashboard.locator(".gg-dash-focus")).to_have_attribute("data-single","yes")
                if assigned:
                    upcoming=page.get_by_role("article",name="Neste tildelte WOD")
                    expect(upcoming).to_contain_text("Eiga styrkeøkt")
                    expect(upcoming).to_contain_text("TILDELT AV PT")
                    expect(hero).to_have_class(re.compile("gg-adaptive-daily-row"))
                    assert upcoming.bounding_box()["y"]<hero.bounding_box()["y"]
                    expect(page.get_by_role("button",name=re.compile("Neste PT-time.*Personleg PT-time"))).to_be_visible()
                else:
                    expect(hero).to_have_class(re.compile("gg-reference-daily"))
                    expect(page.get_by_role("article",name="Neste PT-økt")).to_have_count(0)
            if staff or coach:
                assert dashboard.bounding_box()["y"]<page.locator(".gg-coach-home-prep").bounding_box()["y"]
            else:
                expect(page.locator(".gg-coach-home-prep")).to_have_count(0)
            page.screenshot(path=str(OUT/((role+"-" if role!="member" else "")+scenario+".png")))
            if scenario=="new-assignment":
                upcoming.get_by_role("button",name="Opne økta",exact=True).click()
                expect(page.get_by_role("button",name="Opne treningstimer",exact=True)).to_be_visible(timeout=12000)
                expect(page.get_by_text("Eiga styrkeøkt",exact=True).first).to_be_visible()
                assert not opens
            assert not writes and not off and not errors
            print(json.dumps({"case":scenario,"writes":writes}),flush=True)
            return
        expect(dashboard.locator("[data-photo=rings]")).to_contain_text("Neste: steg 4")
        expect(dashboard.locator("[data-photo=handstand]")).to_contain_text("2 av")
        expect(dashboard.locator("[data-photo=handstand]")).not_to_contain_text("5 av")
        upcoming=page.get_by_role("article",name="Neste PT-økt")
        expect(upcoming.get_by_role("heading",name="Introkurs 4")).to_be_visible()
        launch=upcoming.get_by_role("button",name="Opne økta",exact=True)
        hero_box,deck_box,card_box,button,title=[part.bounding_box() for part in (hero,dashboard,upcoming,launch,upcoming.get_by_role("heading",name="Introkurs 4"))]
        assert card_box["y"]<hero_box["y"]<deck_box["y"]
        if staff or coach:
            prep_box=page.locator(".gg-coach-home-prep").bounding_box()
            assert deck_box["y"]+deck_box["height"]<=prep_box["y"]
            client_link=page.locator(".gg-pt-home-shortcut")
            expect(client_link).to_be_visible()
            assert deck_box["y"]+deck_box["height"]<=client_link.bounding_box()["y"]
        else:
            expect(page.locator(".gg-coach-home-prep")).to_have_count(0)
            expect(page.locator(".gg-pt-home-shortcut")).to_have_count(0)
        assert button["height"]>=48 and 100<=button["width"]<=156
        assert 0<=card_box["x"]+card_box["width"]-button["x"]-button["width"]<=12
        assert 0<=button["y"]-card_box["y"]<=12
        assert title["x"]+title["width"]<=button["x"]
        expect(launch).to_have_text("Opne økta")
        if role=="member" and w==390:
            prep=upcoming.locator(".gg-preparation-action")
            prep.locator(":scope > summary").click()
            expect(prep).to_have_attribute("open","")
            prep.locator(":scope > summary").click()
            expect(prep).not_to_have_attribute("open","")
            page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(220)
        sizes=page.evaluate("""() => {
          const box=s=>{const e=document.querySelector(s); if(!e)return null; const r=e.getBoundingClientRect();return [Math.round(r.y),Math.round(r.height),Math.round(r.bottom)]};
          return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,
            over:[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,16).map(e=>[e.tagName,typeof e.className==="string"?e.className:"",Math.round(e.getBoundingClientRect().right)]),
            top:box('.topbar'), hero:box('[data-gg-kachel-daily]'), customer:box('.simple-home'), nav:box('.app-mobile-nav')};
        }""")
        if TARGET: assert sizes["documentWidth"]<=w+1,sizes
        tag=f"{role}-{w}x{h}"
        page.screenshot(path=str(OUT/(tag+".png")))
        result={"case":tag,**sizes,"writes":writes}
        if w<700:
            nav=page.get_by_role("navigation",name="Hovudnavigasjon")
            expect(nav).to_be_visible()
            all_buttons=nav.get_by_role("button").all()
            assert len(all_buttons)>=5
            assert all(b.evaluate("(e)=>e.tagName==='BUTTON'&&e.getBoundingClientRect().height>=44&&e.getBoundingClientRect().width>=40") for b in all_buttons)
            active=nav.locator("[aria-current=page]")
            expect(active).to_have_count(1)
            expect(active).to_have_accessible_name("Heim")
            if TARGET:
                utility=page.get_by_role("button",name="Visingsval og konto",exact=True)
                expect(utility).to_be_visible(); utility.click()
                fullscreen=page.get_by_role("button",name="Fullskjerm",exact=True)
                expect(fullscreen).to_be_visible()
                expect(page.get_by_role("button",name="Logg ut",exact=True)).to_be_visible()
                fullscreen.focus(); fullscreen.press("Escape")
                expect(utility).to_be_focused()
                expect(fullscreen).not_to_be_visible()
            # Open the actual preferences and then return through the real nav.
            gear=page.get_by_role("button",name="Innstillingar",exact=True).first
            expect(gear).to_be_visible();gear.click()
            expect(page.get_by_role("heading",name=re.compile("Innstillingar")).first).to_be_visible(timeout=10000)
            nav.get_by_role("button",name="Heim",exact=True).click()
            expect(hero).to_be_visible()
        if w in (320,390):
            deck=page.locator(".gg-reference-dashboard")
            action=deck.get_by_role("button",name=re.compile("Progresjon"))
            expect(action).to_be_visible()
            action.click()
            expect(page.get_by_role("heading",name="Progresjonsstigar",exact=True)).to_be_visible()
            page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Heim",exact=True).click()
            expect(hero).to_be_visible()
        hero.click()
        detail=page.get_by_role("dialog",name=f"WOD-kort: {WODTITLE}")
        expect(detail.get_by_role("button",name="Tren no",exact=False).first).to_be_visible(timeout=12000)
        if TARGET and role=="member" and w==390:
            dialog=page.get_by_role("dialog",name=re.compile("WOD-kort")).first
            dialog.get_by_role("button",name="Tilbake",exact=True).click()
            search=page.get_by_role("textbox",name="Søk WOD",exact=True)
            expect(search).to_be_visible()
            search.fill("søk utan treff xyz")
            expect(page.get_by_text("Ingen WOD-ar samsvarar med søket.")).to_be_visible()
            expect(page.locator("[data-gg-kachel-daily]")).to_have_count(0)
            page.get_by_role("button",name="Tøm søket",exact=True).click()
            expect(page.locator("[data-gg-kachel-daily]")).to_be_visible()
            expect(page.get_by_text("Ingen WOD-ar i dette utvalet.")).to_have_count(0)
        if role=="member" and w==390:
            page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Heim",exact=True).click()
            launch.click()
            expect(page.get_by_role("button",name="Opne treningstimer",exact=True)).to_be_visible(timeout=12000)
            assert opens==["synthetic-session-4"],opens
        assert not off,off
        assert not writes,writes
        assert not errors,errors
        print(json.dumps(result,ensure_ascii=False),flush=True)
    except Exception:
        print(role,w,h,scenario,hero.evaluate("(e)=>getComputedStyle(e).backgroundImage") if hero.count() else None,page.locator("body").inner_text()[:3000],errors,writes,off[:6],flush=True)
        raise
    finally:
        context.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for role,w,h in ([] if os.getenv("FORM_SCENARIO") else [("member",320,568),("member",390,844),("member",430,932),("member",768,1024),("member",844,390),("member",1280,850),("admin",390,844),("manager",390,844),("coach",390,844),("advanced",390,844)]):
        if os.getenv("FORM_WIDTH") not in (None,str(w)): continue
        test(browser,role,w,h)
    if os.getenv("FORM_WIDTH") in (None,"390"):
        for scenario in ("finished-intro","all-finished","new-assignment","result-draft","result-draft-save","result-draft-retry","course-reappears","foreign-personal","history-routes","daily-oslo-midnight","daily-oslo-rollover"):
            if os.getenv("FORM_SCENARIO") not in (None,scenario): continue
            test(browser,"member",390,844,scenario)
            if scenario=="all-finished":
                for role in ("admin","manager","coach"):test(browser,role,390,844,scenario)
