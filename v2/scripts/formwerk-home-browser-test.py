"""Isolated Playwright matrix against built, synthetic GarasjeGym; deny all external IO."""
import base64, datetime, json, os, re, time
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect
PORT=int(os.getenv("FORM_PORT","4186"))
ORIGIN=f"http://127.0.0.1:{PORT}"
BASE=ORIGIN+"/Garasjegym/"
PROJECT="formwerk-audit.supabase.test"
OUT=Path(os.getenv("FORM_OUT","ui-audit-results/formwerk-home")); OUT.mkdir(parents=True,exist_ok=True)
TARGET=os.getenv("FORM_TARGET","1")=="1"
ASSIGNMENT_LAUNCH=os.getenv("FORM_ASSIGNMENT_LAUNCH","")
PERSONAL=os.getenv("FORM_PERSONAL_TRAINING","0")=="1" or bool(ASSIGNMENT_LAUNCH)
WEEKS=os.getenv("FORM_WEEK_NAVIGATION","0")=="1"
OSLO_WOD=os.getenv("FORM_OSLO_WOD","0")=="1"
SKILL_FOCUS=os.getenv("FORM_SKILL_FOCUS","0")=="1"
DETAIL_LAZY=os.getenv("FORM_DETAIL_LAZY","0")
DETAIL_RACE=os.getenv("FORM_DETAIL_RACE","0")=="1"
DETAIL_STATUS=os.getenv("FORM_DETAIL_STATUS","")
DETAIL_NOTE=os.getenv("FORM_DETAIL_NOTE","")
DETAIL_RETRY=os.getenv("FORM_DETAIL_RETRY","")
PERSONAL_PLAN_KIND=os.getenv("FORM_PERSONAL_PLAN_KIND","intro")
LEGACY_CAP=os.getenv("FORM_WEEK_LEGACY_CAP","0")=="1"
DETAIL_LOG="00000000-0000-4000-8000-000000000099"
ORIGINAL_STAMP="2026-12-09T13:00:00.123456+00:00"
NEXT_STAMP="2026-12-09T13:00:00.123457+00:00"
SYSTEM_NOTE="Timer: AMRAP · 01:00"
DETAIL_JS=re.compile(r"/assets/WorkoutDetail-[^/]+[.]js$")
ACTOR="00000000-0000-4000-8000-000000000001"
WODID="00000000-0000-4000-8000-000000000021"
CLIENT="00000000-0000-4000-8000-000000000088"
APPOINTMENT="00000000-0000-4000-8000-000000000089"
WODTITLE="Stålsnakke · 12 min roing og kontrollert styrke"
PLAN="00000000-0000-4000-8000-000000000090"
PLAN_SESSION="00000000-0000-4000-8000-000000000091"
ASSIGNMENT="00000000-0000-4000-8000-000000000092"
ACTIVE_DAY="2026-12-09"
LONG="Testmedlem med eit uvanleg langt visningsnamn"
def b64(v): return base64.urlsafe_b64encode(json.dumps(v,separators=(",",":")).encode()).decode().rstrip("=")
def test(browser, role, w, h):
    context=browser.new_context(viewport={"width":w,"height":h}, has_touch=w<1024, locale="nn-NO",timezone_id="America/Los_Angeles" if OSLO_WOD else "Europe/Oslo",service_workers="block",reduced_motion="reduce")
    staff=role in ("admin","manager")
    coach=role=="coach"
    profile={"id":ACTOR,"display_name":LONG,"role":"member" if coach else role,"active":True,"membership_status":"approved"}
    user={"id":ACTOR,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    token=b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":ACTOR,"aud":"authenticated","role":"authenticated","exp":int(time.time())+3600,"iat":int(time.time())})+".fixture"
    session={"access_token":token,"refresh_token":"synthetic-refresh","token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+3600,"user":user}
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(session))+")")
    off=[]; writes=[]; assignment_reads=[]; exact_assignment_reads=[]; week_reads=[]; obsolete_badge_reads=[]; daily_reads=[]; skill_reads=[]; unexpected_history_reads=[]; detail_reads=[]; pending_details=[]
    note_fixture={"updated_at":ORIGINAL_STAMP,"note":"Første syntetiske notat\n"+SYSTEM_NOTE}
    note_saves=[]; exercise_reads=[]
    def handler(route):
        req=route.request; u=urlparse(req.url)
        if req.url.startswith(ORIGIN+"/"):
            if DETAIL_LAZY=="blocked" and DETAIL_JS.search(u.path): return route.abort("failed")
            return route.continue_()
        if u.hostname!=PROJECT:
            off.append(req.url.split("?")[0]);return route.abort()
        def reply(data,status=200,extra=None):
            return route.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-expose-headers":"content-range","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS",**(extra or {})})
        if req.method=="OPTIONS": return reply({})
        if req.method=="HEAD":return route.fulfill(status=200,headers={"access-control-allow-origin":"*","access-control-expose-headers":"content-range","content-range":"*/7"},body="")
        if req.method=="POST" and u.path=="/rest/v1/rpc/get_member_workout_leaderboard":return reply([])
        if DETAIL_NOTE and req.method=="PATCH" and u.path=="/rest/v1/workout_logs":
            query=parse_qs(u.query)
            assert query.get("member_id")==["eq."+ACTOR] and query.get("id")==["eq."+DETAIL_LOG],query
            payload=req.post_data_json
            assert set(payload)=={"note"} and payload["note"]=="Ny kladd\n"+SYSTEM_NOTE,payload
            note_saves.append(query)
            if "updated_at" in query:
                assert query["updated_at"]==["eq."+ORIGINAL_STAMP],query
                if note_fixture["updated_at"]!=ORIGINAL_STAMP: return reply(None)
            note_fixture.update({"updated_at":NEXT_STAMP,"note":payload["note"]})
            row={**note_fixture,"id":DETAIL_LOG,"member_id":ACTOR}
            return reply(row)
        if req.method!="GET":
            writes.append((req.method,u.path));return reply({"message":"No mutations in this audit"},403)
        q=parse_qs(u.query)
        wants_one="object" in req.headers.get("accept","")
        path=u.path.split("/")[-1]
        if path=="user":return reply(user)
        wod={"id":WODID,"name":WODTITLE,"format":"AMRAP","category":"main","duration_minutes":12,"movements":"Roing · Air squat","notes":"Berre testdata, ingen ekte kundar","is_archived":False,"is_published":True,"timer_settings":{"workout_schema":{"format":"AMRAP","items":[{"exercise_name":"Air squat","reps":8}]}}}
        if path=="profiles":
            return reply(profile if wants_one else [{"id":CLIENT,"display_name":"Syntetisk øvingskunde","role":"member","active":True,"membership_status":"approved"}] if q.get("role")==["eq.member"] else [profile])
        if path=="pt_coaches" and coach:return reply({"id":"coach-fixture"} if wants_one else [{"id":"coach-fixture"}])
        if path=="pt_client_assignments" and coach:return reply([{"member_id":CLIENT,"status":"active"}])
        if path=="pt_sessions" and (staff or coach):
            row={"id":APPOINTMENT,"client_id":CLIENT,"title":"Teknikk på romaskin","starts_at":(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=2)).isoformat(),"status":"planned"}
            if TARGET and "client_id" in q and q.get("order")==["starts_at.asc"]:
                assert "coach_note" not in "".join(q.get("select",[])) and "prep_notes" not in "".join(q.get("select",[])),q
            return reply(row if wants_one else [row])
        if path=="member_preferences":
            if PERSONAL and "last_seen_pt_wod_at" in "".join(q.get("select",[])): obsolete_badge_reads.append(q)
            vals={"super_simple_mode":role=="member","preferred_display_mode":"simple" if role=="member" else "standard"}
            return reply(vals if wants_one else [vals])
        wrong={**wod,"id":"00000000-0000-4000-8000-000000000096","name":"Førre dags økt"}
        if path=="wod_daily_schedules":
            date=q.get("scheduled_date",["eq."+datetime.date.today().isoformat()])[0].removeprefix("eq.")
            if OSLO_WOD:
                daily_reads.append((date,q.get("select")))
            assigned_wod=wrong if OSLO_WOD and date!=ACTIVE_DAY else wod
            row={"wod_id":assigned_wod["id"],"scheduled_date":date,"wods":assigned_wod}
            return reply([row] if PERSONAL and "target_class_id," in q.get("select",[""])[0] else row)
        if PERSONAL and path=="pt_programs":
            return reply([{"id":PLAN,"client_id":ACTOR,"title":"Kursplan","status":"active","start_date":ACTIVE_DAY,"weeks":2,"program_type":PERSONAL_PLAN_KIND,"flow_unlock_mode":"open"}])
        if PERSONAL and path=="pt_program_sessions":
            return reply([{"id":PLAN_SESSION,"program_id":PLAN,"title":"Kursøkt på laurdag","status":"planned","sequence_no":1,"week_no":1,"day_no":4,"scheduled_date":"2026-12-12","session_kind":"training","wod_id":WODID}])
        if PERSONAL and path=="pt_wod_assignments":
            assignment_reads.append(q)
            own={"id":ASSIGNMENT,"member_id":ACTOR,"wod_id":WODID,"wods":wod,"status":"assigned","scheduled_date":ACTIVE_DAY,"scheduled_time":"18:15:00","due_date":"2026-12-16"}
            if "id" in q:
                exact_assignment_reads.append(q)
                assert q.get("id")==["eq."+ASSIGNMENT] and q.get("member_id")==["eq."+ACTOR] and q.get("wod_id")==["eq."+WODID],q
                assert q.get("status")==["in.(assigned,in_progress)"],q
                exact=[own] if ASSIGNMENT_LAUNCH=="active" else []
                return reply(exact[0] if wants_one and exact else exact)
            foreign={**own,"id":"foreign","member_id":CLIENT,"status":"in_progress","wods":{**wod,"name":"Skjult namnetest"}}
            return reply([foreign,own],extra={"content-range":"0-1/2"})
        if SKILL_FOCUS and path=="pt_skill_progress":
            skill_reads.append(q)
            return reply([
                {"member_id":ACTOR,"concept_id":"pullup","assessed_level":1,"concept_version":1,"assessed_at":"2026-12-01T14:00:00Z"},
                {"member_id":ACTOR,"concept_id":"wall-handstand","assessed_level":2,"concept_version":1,"assessed_at":"2026-12-01T14:00:00Z"},
                {"member_id":ACTOR,"concept_id":"toes-to-bar","assessed_level":5,"concept_version":1,"assessed_at":"2026-12-01T14:00:00Z"},
            ])
        if SKILL_FOCUS and path=="workout_logs" and "result_data,note,workout_exercises" in "".join(q.get("select",[])):
            unexpected_history_reads.append(q)
        if DETAIL_RETRY and path=="workout_exercises" and q.get("workout_log_id")==["eq."+DETAIL_LOG]:
            exercise_reads.append(q)
            if DETAIL_RETRY=="exercises" and len(exercise_reads)==1:
                return reply({"message":"Synthetic exercise-read failure"},500)
            return reply([{"id":"retry-row","exercise_name":"Roergometer","sort_order":1,"workout_sets":[{"id":"retry-set","set_number":1,"time_seconds":360}]}])
        if WEEKS and path=="workout_logs":
            old={"id":DETAIL_LOG,"member_id":ACTOR,"title":"Eldre roøkt","workout_date":"2026-12-03","format":"AMRAP","completed":False,"completion_status":"incomplete"}
            recent={**old,"id":"00000000-0000-4000-8000-000000000098","title":"Dagens resultat","workout_date":ACTIVE_DAY,"completed":True,"completion_status":"completed"}
            if LEGACY_CAP: old.update({"completed":True,"completion_status":None,"time_cap_reached":True})
            fields="".join(q.get("select",[]))
            if "completion_status:result_data" in fields and q.get("order")==["workout_date.desc,id.desc"]:
                assert q.get("member_id")==["eq."+ACTOR],q
                week_reads.append(q.get("workout_date"))
                if q.get("workout_date")==["gte.2026-11-30","lte.2026-12-06"]:
                    return reply([old],extra={"content-range":"0-0/1"})
                if q.get("workout_date")==["gte.2026-12-07","lte.2026-12-09"]:
                    return reply([recent],extra={"content-range":"0-0/1"})
                raise AssertionError(q)
            if q.get("id")==["eq."+old["id"]]:
                assert q.get("member_id")==["eq."+ACTOR],q
                status_fixture={
                    "unknown":None,
                    "partial":{"completion_status":"aborted"},
                    "limit":{"completion_status":"time_cap"},
                    "complete":{"completion_status":"completed"},
                }
                detail={**old,"result_data":status_fixture.get(DETAIL_STATUS,{"completed":True,"time_cap_reached":True} if LEGACY_CAP else {"completed":False,"completion_status":"incomplete"})}
                if DETAIL_NOTE: detail.update(note_fixture)
                if DETAIL_RETRY:
                    detail_reads.append(q)
                    if len(detail_reads)==1:
                        if DETAIL_RETRY=="foreign": return reply({**detail,"member_id":CLIENT,"title":"Urelatert økt"})
                        if DETAIL_RETRY=="different": return reply({**detail,"id":recent["id"],"title":"Urelatert økt"})
                        if DETAIL_RETRY=="missing": return reply(None)
                if DETAIL_RACE:
                    detail_reads.append(q)
                    if len(detail_reads)==1:
                        pending_details.append(lambda:reply({**detail,"title":"Forelda roøkt"}))
                        return
                    detail={**detail,"title":"Nyaste roøkt"}
                return reply(detail)
            return reply([],extra={"content-range":"*/0"})
        if path=="wods": return reply(wod if wants_one else [wod,wrong] if OSLO_WOD else [wod])
        if wants_one:return reply({"code":"PGRST116","message":"JSON object requested, multiple (or no) rows returned","details":"The result contains 0 rows"},406)
        return reply([])
    context.route("**/*",handler)
    page=context.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    detail_assets=[]
    if DETAIL_LAZY!="0":
        page.on("request",lambda req:detail_assets.append(urlparse(req.url).path) if DETAIL_JS.search(urlparse(req.url).path) else None)
    if OSLO_WOD: page.clock.set_fixed_time(datetime.datetime(2026,12,8,23,30,tzinfo=datetime.timezone.utc))
    if PERSONAL or WEEKS: page.clock.set_fixed_time(datetime.datetime(2026,12,9,14,tzinfo=datetime.timezone.utc))
    page.goto(BASE,wait_until="domcontentloaded")
    hero=page.locator("[data-gg-kachel-daily]").first
    try:
        expect(hero).to_be_visible(timeout=12000)
        expect(hero).to_contain_text(WODTITLE)
        if OSLO_WOD:
            nav=page.get_by_role("navigation",name="Hovudnavigasjon")
            expect(hero.locator("time")).to_have_attribute("datetime",ACTIVE_DAY)
            nav.get_by_role("button",name="WOD-bibliotek",exact=True).click()
            expect(hero).to_contain_text(WODTITLE)
            expect(hero.locator("time")).to_have_attribute("datetime",ACTIVE_DAY)
            nav.get_by_role("button",name="Tren",exact=True).click()
            expect(page.locator(".gg-training-daily-action")).to_contain_text(WODTITLE)
            assert len(daily_reads)>=3 and all(day==ACTIVE_DAY for day,fields in daily_reads),daily_reads
            assert not off and not writes and not errors, (off,writes,errors)
            print(json.dumps({"case":f"oslo-daily-{w}x{h}","views":"home, library, training","daily_reads":daily_reads},ensure_ascii=False),flush=True)
            return
        if SKILL_FOCUS:
            home=page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Heim",exact=True)
            handstand="Første handstand mot vegg"
            pullup="Strict pull-up"
            for wanted,other in ((handstand,pullup),(pullup,handstand)):
                page.get_by_role("button",name=re.compile("Progresjon.*"+re.escape(wanted))).click()
                skills=page.get_by_role("region",name="Ferdigheitsprogresjon")
                expect(skills).to_be_visible()
                wanted_ladder=skills.locator(".gg-skill-progress-row").filter(has_text=wanted).locator("details")
                other_ladder=skills.locator(".gg-skill-progress-row").filter(has_text=other).locator("details")
                expect(wanted_ladder).to_have_attribute("open","")
                expect(other_ladder).not_to_have_attribute("open","")
                expect(skills.locator(".gg-skill-progress-row").first).to_contain_text(wanted)
                expect(wanted_ladder.get_by_text("Neste steg",exact=True)).to_be_visible()
                expect(skills.locator(".gg-skill-progress-row").filter(has_text="Strict toes-to-bar")).not_to_be_visible()
                skills.locator("summary").filter(has_text="Fullførte progresjonar").click()
                expect(skills.locator(".gg-skill-progress-row").filter(has_text="Strict toes-to-bar")).to_be_visible()
                home.click()
                expect(page.get_by_role("button",name=re.compile("Progresjon.*"+re.escape(other)))).to_be_visible()
                expect(page.get_by_role("button",name=re.compile("Progresjon.*Strict toes-to-bar"))).to_have_count(0)
            assert len(skill_reads)>=3 and all(q.get("member_id")==["eq."+ACTOR] for q in skill_reads),skill_reads
            assert not unexpected_history_reads and not off and not writes and not errors,(unexpected_history_reads,off,writes,errors)
            print(json.dumps({"case":f"skills-{w}x{h}","opened":[handstand,pullup],"own_reads":len(skill_reads)},ensure_ascii=False),flush=True)
            return
        if WEEKS:
            if DETAIL_LAZY!="0":
                assert not detail_assets,detail_assets
                print("Home reached without requesting the separate result-detail code",flush=True)
            page.get_by_role("button",name=re.compile("Denne veka")).click()
            picker=page.get_by_role("navigation",name="Vel treningsveke")
            past=picker.get_by_role("button",name="Førre veke")
            forward=picker.get_by_role("button",name="Neste veke")
            expect(forward).to_be_disabled()
            expect(page.get_by_role("button",name=re.compile("Dagens resultat"))).to_be_visible()
            assert past.bounding_box()["width"]>=44 and past.bounding_box()["height"]>=44
            past.click()
            expect(picker).to_contain_text("30.11.–6.12.")
            status="Tidsgrense" if LEGACY_CAP else "Delvis gjennomført"
            old=page.get_by_role("button",name=re.compile("Eldre roøkt.*"+status))
            expect(old).to_be_visible()
            expect(page.get_by_text("Dagens resultat")).to_have_count(0)
            page.screenshot(path=str(OUT/(f"week-{w}x{h}.png")))
            old.click()
            if DETAIL_RETRY:
                problem=page.get_by_role("dialog",name="Treningsresultat", exact=True)
                expect(problem.get_by_role("alert")).to_contain_text("Kunne ikkje henta treningsresultatet")
                expect(page.get_by_text("Urelatert økt",exact=True)).to_have_count(0)
                expect(page.get_by_text("Ingen øvingsdetaljar er lagra",exact=False)).to_have_count(0)
                expect(page.get_by_role("button",name="Fleire val for økta")).to_have_count(0)
                problem.get_by_role("button",name="Prøv igjen").click()
                modal=page.get_by_role("dialog",name="Detaljar om treningsøkt")
                expect(modal.get_by_role("button",name="Fleire val for økta")).to_be_enabled()
                expect(modal.get_by_text("Roergometer",exact=True)).to_be_visible()
                assert len(detail_reads)==len(exercise_reads)==2,(detail_reads,exercise_reads)
                modal.get_by_role("button",name="Tilbake",exact=True).click()
                print(f"Workout detail {DETAIL_RETRY}: hid invalid payload, recovered the same entry and kept the selected week",flush=True)
            elif DETAIL_NOTE:
                modal=page.get_by_role("dialog",name="Detaljar om treningsøkt")
                modal.get_by_role("button",name="Fleire val for økta").click()
                modal.get_by_role("button",name="Rediger notat").click()
                draft=modal.get_by_role("textbox",name="Mine notat")
                expect(draft).to_have_value("Første syntetiske notat")
                draft.fill("Ny kladd")
                if DETAIL_NOTE=="stale":
                    note_fixture.update({"updated_at":NEXT_STAMP,"note":"Nyare notat frå ei anna eining\n"+SYSTEM_NOTE})
                modal.get_by_role("button",name="Lagre endringar").click()
                if DETAIL_NOTE=="stale":
                    expect(modal.get_by_role("alert")).to_contain_text("Notatet kan ha blitt endra")
                    expect(draft).to_have_value("Ny kladd")
                    assert note_fixture["note"].startswith("Nyare notat"),note_fixture
                    modal.get_by_role("button",name="Avbryt",exact=True).click()
                else:
                    expect(modal.get_by_role("status")).to_contain_text("Notatet er lagra")
                    expect(modal.get_by_text("Notat frå økta",exact=False)).to_contain_text("Ny kladd")
                    assert note_fixture["note"]=="Ny kladd\n"+SYSTEM_NOTE,note_fixture
                assert len(note_saves)==1 and "updated_at" in note_saves[0],note_saves
                modal.get_by_role("button",name="Tilbake",exact=True).click()
                print(f"Saved workout note: {DETAIL_NOTE}, exact receipt and protected system note",flush=True)
            elif DETAIL_RACE:
                modal=page.get_by_role("dialog",name="Detaljar om treningsøkt")
                expect(modal.get_by_role("heading",name="Eldre roøkt")).to_be_visible()
                modal.get_by_role("button",name="Tilbake",exact=True).click()
                expect(old).to_be_visible()
                old.click()
                expect(modal.get_by_role("heading",name="Nyaste roøkt")).to_be_visible()
                assert len(detail_reads)==2 and len(pending_details)==1,detail_reads
                pending_details[0]()
                page.wait_for_timeout(350)
                expect(modal.get_by_role("heading",name="Nyaste roøkt")).to_be_visible()
                expect(modal.get_by_role("heading",name="Forelda roøkt")).to_have_count(0)
                modal.get_by_role("button",name="Tilbake",exact=True).click()
            elif DETAIL_LAZY=="blocked":
                expect(page.get_by_role("alert").filter(has_text="Kunne ikkje opna treningsresultatet")).to_be_visible()
                assert detail_assets,detail_assets
                page.get_by_role("button",name="Lukk",exact=True).press("Escape")
            else:
                expect(page.get_by_role("heading",name="Eldre roøkt")).to_be_visible()
                if DETAIL_LAZY=="1": assert len(detail_assets)==1,detail_assets
                if DETAIL_STATUS:
                    expected={"unknown":"Ikkje stadfesta fullført","partial":"Delvis fullført","limit":"Tidsgrense","complete":"Fullført"}
                    badge=page.locator(".workout-detail-header-tag")
                    expect(badge).to_have_text(expected[DETAIL_STATUS])
                    expect(badge).to_have_attribute("data-status",{"unknown":"unknown","partial":"partial","limit":"time_cap","complete":"complete"}[DETAIL_STATUS])
                    print(f"Verified exact saved workout detail status: {DETAIL_STATUS}",flush=True)
                if LEGACY_CAP:
                    expect(page.locator(".workout-detail-header-tag")).to_have_text("Tidsgrense")
                    expect(page.locator(".workout-detail-header-tag")).to_have_attribute("data-status","time_cap")
                page.get_by_role("button",name="Tilbake",exact=True).last.click()
            expect(old).to_be_visible()
            forward.click()
            expect(forward).to_be_disabled()
            expect(page.get_by_role("button",name=re.compile("Dagens resultat"))).to_be_visible()
            expect(page.get_by_text("Eldre roøkt")).to_have_count(0)
            this_week=["gte.2026-12-07","lte.2026-12-09"]
            previous_week=["gte.2026-11-30","lte.2026-12-06"]
            expected_reads=[this_week,previous_week]+([previous_week] if DETAIL_NOTE=="saved" else [])+[this_week]
            assert week_reads==expected_reads,week_reads
            assert not off and not writes and not errors, (off,writes,errors)
            print(json.dumps({"case":f"week-{w}x{h}","history":"back, exact detail, forward","reads":week_reads},ensure_ascii=False),flush=True)
            return
        if PERSONAL:
            personal=page.get_by_role("article",name="Neste tildelte WOD")
            expect(personal).to_be_visible(timeout=12000)
            expect(personal).to_contain_text(WODTITLE)
            expect(personal).to_contain_text(re.compile(r"9\.\s*des.*18:15"))
            expect(personal).not_to_contain_text("16. des")
            expect(page.get_by_text("Skjult namnetest")).to_have_count(0)
            expect(hero).to_contain_text("Dagens WOD")
            assert personal.bounding_box()["y"]<hero.bounding_box()["y"]
            assert personal.get_by_role("button",name="Opne økta").bounding_box()["height"]>=44
            if ASSIGNMENT_LAUNCH:
                personal.get_by_role("button",name="Opne økta").click()
                timer=page.get_by_role("button",name="Opne treningstimer",exact=True)
                if ASSIGNMENT_LAUNCH=="active":
                    expect(timer).to_be_visible()
                    timer.click()
                    expect(page.locator(".gg-live-timer__origin")).to_have_text("TILDELT FRÅ PT")
                else:
                    expect(page.get_by_role("alert").filter(has_text="PT-tildelinga er ikkje tilgjengeleg no.")).to_be_visible()
                    expect(timer).to_have_count(0)
                assert len(exact_assignment_reads)==1 and not writes and not off and not errors,(exact_assignment_reads,writes,off,errors)
                print(json.dumps({"case":f"assigned-start-{w}x{h}","receipt":ASSIGNMENT_LAUNCH,"exact_read":True}),flush=True)
                return
            nav=page.get_by_role("navigation",name="Hovudnavigasjon")
            plan_link=page.get_by_role("button",name="Sjå treningsplanen")
            if PERSONAL_PLAN_KIND=="intro":
                course=page.get_by_role("button",name=re.compile(r"Introkurs.*Kursplan"))
                expect(course).to_be_visible()
                expect(plan_link).to_have_count(0)
                course.click()
            else:
                plan_link.click()
            expect(page.get_by_role("heading",name="Min treningsplan")).to_be_visible()
            expect(page.get_by_role("heading",name="Kursøkt på laurdag")).to_be_visible()
            lead=page.get_by_role("article",name="Neste tildelte WOD")
            expect(lead).to_contain_text(WODTITLE)
            expect(lead).to_contain_text(re.compile(r"9\.\s*des.*18:15"))
            assert lead.bounding_box()["y"]<page.get_by_role("region",name="Aktiv treningsplan frå PT").bounding_box()["y"]
            page.get_by_role("button",name=re.compile("Mi progresjon")).click()
            expect(page.get_by_role("region",name="Ferdigheitsprogresjon")).to_be_visible()
            nav.get_by_role("button",name="Heim",exact=True).click()
            expect(personal).to_be_visible()
            page.screenshot(path=str(OUT/(f"personal-{w}x{h}.png")))
            hero.click()
            expect(page.get_by_role("dialog",name=f"WOD-kort: {WODTITLE}")).to_be_visible()
            assert assignment_reads and all(q.get("member_id")==["eq."+ACTOR] for q in assignment_reads), assignment_reads
            assert not off and not writes and not errors and not obsolete_badge_reads, (off,writes,errors,obsolete_badge_reads)
            print(json.dumps({"case":f"personal-{w}x{h}","selected":"own assignment today","other_entry":"unassigned daily WOD card"},ensure_ascii=False),flush=True)
            return
        if TARGET:
            expect(page.locator("[data-gg-kachel-daily]")).to_have_count(1)
            # The decorative offline-capable source is served by this build, not a remote CDN.
            background=hero.evaluate("(e)=>getComputedStyle(e).backgroundImage")
            found=re.search(r'url\(["\']?([^"\')]+\.webp)',background)
            assert found and found.group(1).startswith(ORIGIN+"/"),background
            size=page.evaluate("""async(url)=>{const img=new Image();img.src=url;await img.decode();return [img.naturalWidth,img.naturalHeight]}""",found.group(1))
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
        assert not off,off
        assert not writes,writes
        assert not errors,errors
        print(json.dumps(result,ensure_ascii=False),flush=True)
    except Exception:
        print(role,w,h,page.locator("body").inner_text()[:3000],errors,writes,off[:6],flush=True)
        raise
    finally:
        context.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for role,w,h in ([("member",320,568),("member",390,844),("member",844,390)] if PERSONAL or WEEKS or OSLO_WOD or SKILL_FOCUS else [("member",320,568),("member",390,844),("member",430,932),("member",768,1024),("member",844,390),("member",1280,850),("admin",390,844),("manager",390,844),("coach",390,844)]):
        if os.getenv("FORM_WIDTH") not in (None,str(w)): continue
        test(browser,role,w,h)
