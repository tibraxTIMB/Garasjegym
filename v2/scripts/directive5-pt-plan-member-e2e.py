"""Synthetic two-context PT plan acceptance against a built local app, never live data.

Serve a build using VITE_SUPABASE_URL=https://formwerk-audit.supabase.test under
/Garasjegym/ on local DIRECTIVE5_PORT (default 4229), then run this with Playwright.
Set DIRECTIVE5_REQUIRE_EARLY_TRUTH=1 to require corrected AMRAP completion/reps.
Set DIRECTIVE5_SEQUENCE_REVIEW=1 to verify partial → PT review → next slot.
In that mode REST responses simulate the candidate trigger; they do not run SQL.
"""
import base64
import datetime as dt
import json
import os
import time
import subprocess
from pathlib import Path
from contextlib import contextmanager
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("DIRECTIVE5_PORT", "4229")
SYNTH = "formwerk-audit.supabase.test"
PT, MEMBER, PLAN, SLOT, WOD, LOG, OTHER, EXERCISE = [
    f"00000000-0000-4000-8000-{n:012}" for n in range(201, 209)
]
NOW = dt.datetime(2026, 12, 9, 13, 0, tzinfo=dt.timezone.utc)
ROW_NAME, WOD_NAME = "Syntetisk flyttbar planøkt", "Syntetisk styrke-AMRAP"
SEQUENCE = os.getenv("DIRECTIVE5_SEQUENCE_REVIEW") == "1"
NEXT = "00000000-0000-4000-8000-000000000209"
NEXT_NAME = "Syntetisk neste steg"
version = "2026-12-09T11:30:00+00:00"
COLD_WOD = os.getenv("DIRECTIVE5_COLD_WOD", "")
PLAN_READBACK = os.getenv("DIRECTIVE5_PLAN_READBACK", "partial")


DB = None

@contextmanager
def local_database():
    global DB, PLAN, SLOT, NEXT, EXERCISE
    if os.getenv("DIRECTIVE5_LOCAL_DB") != "1":
        yield
        return
    if not SEQUENCE:
        raise RuntimeError("Local database mode requires DIRECTIVE5_SEQUENCE_REVIEW=1")
    proc=subprocess.Popen(
        ["node", str(Path(__file__).with_name("pt-sequence-local-db.mjs"))],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
    )
    def read():
        line=proc.stdout.readline()
        if not line:
            raise RuntimeError(f"Local PGlite fixture exited: {proc.poll()}")
        value=json.loads(line)
        if not value["ok"]:
            raise RuntimeError(value["error"])
        return value
    try:
        boot=read()
        PLAN,SLOT,NEXT,EXERCISE=(boot[key] for key in ("plan","first","next","exercise"))
        print(f"Local PostgreSQL fixture: {boot['migrations']} migrations; candidate={boot['candidate']}",flush=True)
        def invoke(op,**kwargs):
            proc.stdin.write(json.dumps(dict(op=op,**kwargs))+"\n")
            proc.stdin.flush()
            return read()["value"]
        DB=invoke
        yield
    finally:
        DB=None
        proc.stdin.close()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()

def b64(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")


def run(browser):
    row = dict(id=SLOT, program_id=PLAN, title=ROW_NAME, status="planned", sequence_no=1,
               week_no=1, day_no=3, scheduled_date="2026-12-09", session_kind="training",
               estimated_minutes=8, archived_at=None, workout_log_id=None, updated_at=version,
               wod_id=WOD, workout_snapshot={"schedule_time": "17:20", "format": "AMRAP"})
    next_row = {**row, "id": NEXT, "title": NEXT_NAME, "sequence_no": 2, "day_no": 4, "scheduled_date": "2026-12-10"}
    plan_rows = [row, next_row] if SEQUENCE else [row]
    approvals = []
    foreign = {**row, "id": OTHER, "title": "FRAMAND TESTØKT", "program_id": OTHER}
    plan = dict(id=PLAN, client_id=MEMBER, title="Syntetisk introkurs", status="active", program_type="intro",
                start_date="2026-12-07", weeks=2, flow_unlock_mode="sequence" if SEQUENCE else "open", archived_at=None)
    wod = dict(id=WOD, name=WOD_NAME, format="AMRAP", category="standard", duration_minutes=8,
               is_published=True, is_archived=False, audience="all",
               timer_settings={"workout_schema": {"format": "AMRAP", "items": [
                   {"exercise_id": EXERCISE, "exercise_name": "Kettlebell Swing", "equipment": "Kettlebell", "reps": 8}
               ]}})
    moves, saves, flow_reads, link_reads, result_reads, rejected, page_errors = [], [], [], [], [], [], []
    exact_wod_reads, deferred_wod, plan_result_reads = [], [], []
    saved = None

    def open_context(actor):
        profile = dict(id=actor, display_name="Syntetisk PT" if actor == PT else "Syntetisk medlem",
                       role="admin" if actor == PT and not SEQUENCE else "member", active=True, membership_status="approved")
        customer = {**profile, "id": MEMBER, "display_name": "Syntetisk medlem", "role": "member"}
        user = dict(id=actor, aud="authenticated", role="authenticated", email="fixture@example.test",
                    created_at="2026-01-01T00:00:00Z", app_metadata={"provider":"email"},user_metadata={},identities=[])
        expiry = int(max(time.time(), NOW.timestamp())) + 3600
        token = b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":actor,"aud":"authenticated","role":"authenticated","exp":expiry})+".fixture"
        auth = dict(access_token=token, refresh_token="fixture", token_type="bearer", expires_at=expiry, expires_in=3600, user=user)
        context = browser.new_context(viewport={"width":390,"height":844}, has_touch=True,
                                      locale="nn-NO", timezone_id="Europe/Oslo", service_workers="block")
        context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")

        def route(r):
            nonlocal saved
            global LOG
            request=r.request
            url=urlparse(request.url)
            if request.url.startswith(ORIGIN+"/"): return r.continue_()
            if url.hostname!=SYNTH:
                rejected.append((actor,"external",url.hostname))
                return r.abort()
            name=url.path.rsplit("/",1)[-1]
            q=parse_qs(url.query)
            scalar="object" in request.headers.get("accept","")

            def reply(data,status=200,count=None):
                headers={"access-control-allow-origin":"*","access-control-allow-headers":"*",
                         "access-control-allow-methods":"GET,HEAD,PATCH,OPTIONS,POST","access-control-expose-headers":"content-range"}
                if count is not None:
                    headers["content-range"]=f"0-{count-1}/{count}" if count else "*/0"
                return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers=headers)

            def rows(data):
                if scalar:
                    return reply(data[0]) if len(data)==1 else reply({"code":"PGRST116","message":"No singleton","details":f"The result contains {len(data)} rows"},406)
                return reply(data,count=len(data))

            if request.method=="OPTIONS": return reply({})
            if request.method=="HEAD": return reply([],count=1 if saved and name=="workout_logs" else 0)
            if request.method=="POST" and name=="get_member_workout_leaderboard": return reply([])
            if request.method=="POST" and name=="get_pt_intake_request_state": return reply("not_requested")
            if request.method=="POST" and name=="pt_flow_can_start":
                payload=request.post_data_json
                flow_reads.append((actor,payload))
                if DB:
                    return reply(actor==MEMBER and DB("can-start",session=payload["p_session_id"]))
                return reply(actor==MEMBER and (payload=={"p_session_id":SLOT} or (SEQUENCE and row.get("flow_approved") is True and payload=={"p_session_id":NEXT})))
            if request.method=="PATCH" and name=="member_preferences" and actor==MEMBER:
                payload=request.post_data_json
                if q.get("user_id")==["eq."+MEMBER] and set(payload)=={"last_seen_pt_wod_at"}:
                    return rows([{"user_id":MEMBER}])
            if request.method=="PATCH" and name=="pt_program_sessions":
                payload=request.post_data_json
                if SEQUENCE:
                    if actor!=PT or payload!={"flow_approved":True} or q.get("id")!=["eq."+SLOT] or q.get("program_id")!=["eq."+PLAN] or not saved or row.get("flow_requires_approval") is not True or approvals:
                        rejected.append((actor,"wrong or repeated approval",q,payload))
                        return reply({"message":"Wrong synthetic review scope"},409)
                    if DB:
                        receipt=DB("review",session=SLOT,program=PLAN)
                        truth=DB("read")
                        assert receipt=={"id":SLOT} and truth["slots"][0]["flow_approved"] is True and truth["log"]["result_data"]==saved["result_data"]
                        assert DB("can-start",session=NEXT) is True
                    approvals.append(payload)
                    row["flow_approved"]=True
                    return rows([{"id":SLOT}])
                guards={"id":"eq."+SLOT,"program_id":"eq."+PLAN,"status":"eq.planned","updated_at":"eq."+row["updated_at"],
                       "workout_log_id":"is.null","archived_at":"is.null","week_no":"eq."+str(row["week_no"]),
                       "day_no":"eq."+str(row["day_no"]),"scheduled_date":"eq."+row["scheduled_date"],
                       "workout_snapshot->>schedule_time":"eq."+row["workout_snapshot"]["schedule_time"]}
                if actor!=PT or not all(q.get(k)==[v] for k,v in guards.items()):
                    rejected.append((actor,"move guard",q))
                    return reply({"message":"Wrong synthetic move scope"},409)
                moves.append(payload)
                row.update(payload)
                return rows([{"id":SLOT}])
            if request.method=="POST" and name=="save_workout_with_pt_links":
                body=request.post_data_json
                payload=body.get("p_workout",{})
                if actor!=MEMBER or body.get("p_program_session_id")!=SLOT or body.get("p_assignment_id") is not None or payload.get("member_id")!=MEMBER or payload.get("source_wod_id")!=WOD or saved:
                    rejected.append((actor,"save scope or duplicate",body))
                    return reply({"message":"Wrong synthetic result scope"},409)
                db_import=None
                if DB:
                    LOG=DB("save",payload=payload,session=SLOT)
                    db_import=DB("read")
                    assert db_import["log"]["id"]==LOG and db_import["log"]["result_data"]==payload["result_data"]
                saved={**payload,"id":LOG,
                       "workout_exercises":[{**x,"id":"fixture-exercise-result","workout_sets":[{**s,"id":"fixture-set","set_number":i+1} for i,s in enumerate(x["sets"])]} for x in payload["exercises"]]}
                saves.append(body)
                row.update(status="completed",workout_log_id=LOG,completed_at=NOW.isoformat())
                if SEQUENCE:
                    assert payload["result_data"]["completed"] is False and payload["result_data"]["completion_status"]=="incomplete"
                    if db_import:
                        row.update(db_import["slots"][0])
                        next_row.update(db_import["slots"][1])
                        print("Database after partial:",{"review":row["flow_requires_approval"],"approved":row["flow_approved"],"next_ready":DB("can-start",session=NEXT)},flush=True)
                    else:
                        row.update(flow_requires_approval=True,flow_approved=False)
                return reply(LOG)
            if request.method!="GET":
                rejected.append((actor,"unexpected mutation",request.method,name))
                return reply({"message":"Not part of synthetic flow"},403)
            if name=="user": return reply(user)
            if name=="pt_coaches" and SEQUENCE and actor==PT: return rows([{"id":PT}])
            if name=="pt_client_assignments" and SEQUENCE and actor==PT:
                if q.get("coach_user_id")==["eq."+PT] and q.get("status")==["eq.active"]: return rows([{"member_id":MEMBER}])
                return rows([])
            if name=="profiles": return rows([customer if q.get("role")==["eq.member"] else profile])
            if name=="member_preferences": return rows([{"preferred_display_mode":"advanced" if actor==PT else "simple"}])
            if name=="pt_programs": return rows([plan] if q.get("client_id",[f"eq.{MEMBER}"])==[f"eq.{MEMBER}"] else [])
            if name=="pt_program_sessions":
                if "pt_programs!inner" in q.get("select",[""])[0]:
                    link_reads.append((actor,q))
                    selected=next_row if SEQUENCE and q.get("id")==["eq."+NEXT] else row
                    allowed=(actor==MEMBER and q.get("id")==["eq."+selected["id"]] and q.get("wod_id")==["eq."+WOD] and q.get("pt_programs.client_id")==["eq."+MEMBER])
                    return rows([{**selected,"pt_programs":plan}] if allowed else [])
                if SEQUENCE: return rows([x for x in plan_rows if not q.get("id") or q["id"]==["eq."+x["id"]]])
                if q.get("id")==["eq."+SLOT] or q.get("program_id") or q.get("select")==["*"]: return rows([row])
                return rows([row] if actor==MEMBER else [row,foreign])
            if name=="wods":
                if actor==MEMBER and COLD_WOD:
                    if "id" not in q:
                        return rows([])
                    exact_wod_reads.append(q)
                    if q.get("id")!=["eq."+WOD] or q.get("is_archived")!=["eq.false"]:
                        rejected.append((actor,"wrong exact WOD",q))
                        return rows([])
                    if COLD_WOD=="leave":
                        deferred_wod.append(lambda: rows([wod]))
                        return
                    return rows([] if COLD_WOD=="missing" else [wod])
                return rows([wod])
            if name=="exercises": return rows([{"id":EXERCISE,"name":"Kettlebell Swing","equipment":"Kettlebell","category":"Styrke","is_active":True}])
            if name=="workout_logs" and saved and actor==MEMBER:
                if q.get("id")==["in.("+LOG+")"]:
                    fields="id,member_id,completed:result_data->completed,completion_status:result_data->>completion_status,time_cap_reached:result_data->time_cap_reached"
                    if q.get("member_id")!=["eq."+MEMBER] or q.get("select")!=[fields] or q.get("limit")!=["1"]:
                        rejected.append((actor,"plan result read scope",q))
                        return rows([])
                    plan_result_reads.append(q)
                    if PLAN_READBACK=="missing": return rows([])
                    outcome=saved["result_data"]
                    return rows([{"id":LOG,"member_id":MEMBER,"completed":outcome["completed"],"completion_status":outcome["completion_status"],"time_cap_reached":PLAN_READBACK=="time_cap"}])
                if "id" in q:
                    if q.get("id")!=["eq."+LOG] or q.get("member_id")!=["eq."+MEMBER]:
                        rejected.append((actor,"log read scope",q))
                        return rows([])
                    result_reads.append("log")
                return rows([saved])
            if name=="workout_exercises" and saved and actor==MEMBER:
                if q.get("workout_log_id")!=["eq."+LOG]:
                    rejected.append((actor,"set read scope",q))
                    return rows([])
                result_reads.append("exercises")
                return rows(saved["workout_exercises"])
            return rows([])

        context.route("**/*",route)
        page=context.new_page()
        page.on("pageerror",lambda e:page_errors.append(str(e)))
        page.clock.install(time=NOW)
        page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
        return context,page

    if not SEQUENCE:
        ctx,coach=open_context(PT)
        try:
            coach.locator(".gg-pt-home-shortcut").tap()
            coach.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk medlem",exact=False).tap()
            coach.get_by_role("navigation",name="Oppfølging for Syntetisk medlem").get_by_role("button",name="Treningsplan").tap()
            coach.get_by_role("button",name="Handlingar for "+ROW_NAME).tap()
            coach.get_by_role("dialog",name="Øktmeny: "+ROW_NAME).get_by_role("button",name="Flytt økt").tap()
            editor=coach.get_by_role("dialog",name="Flytt planøkt")
            editor.get_by_label("Ny dato").fill("2026-12-17")
            editor.get_by_label("Klokkeslett (valfritt)").fill("20:05")
            editor.get_by_role("button",name="Lagre tidspunkt").tap()
            expect(editor).to_have_count(0)
            assert len(moves)==1 and row["scheduled_date"]=="2026-12-17" and row["week_no"]==2 and row["day_no"]==4
            assert row["wod_id"]==WOD and row["workout_snapshot"]["schedule_time"]=="20:05" and foreign["scheduled_date"]=="2026-12-09"
            print("PT moved one exact plan/WOD row to week 2, 20:05",flush=True)
        finally:
            ctx.close()

    ctx,page=open_context(MEMBER)
    try:
        page.get_by_role("button",name="Opna hurtigmeny",exact=True).tap()
        page.get_by_role("dialog",name="Hurtigmeny").get_by_role("button",name="Min treningsplan",exact=True).tap()
        plan_panel=page.get_by_role("region",name="Aktiv treningsplan frå PT")
        expect(plan_panel.get_by_role("heading",name=ROW_NAME)).to_be_visible()
        expect(plan_panel).to_contain_text("17:20" if SEQUENCE else "20:05")
        expect(plan_panel.get_by_text("FRAMAND TESTØKT")).to_have_count(0)
        plan_panel.get_by_role("button",name="Gjennomfør økta",exact=True).tap()
        if COLD_WOD=="leave":
            expect(page.get_by_text("Hentar økta …",exact=True)).to_be_visible()
            nav=page.get_by_role("navigation",name="Hovudnavigasjon")
            nav.get_by_role("button",name="Heim",exact=True).tap()
            expect(page.get_by_role("region",name="Heim")).to_be_visible()
            assert len(deferred_wod)==1
            # Even if the earlier HTTP response arrives after leaving, it may not start the timer.
            deferred_wod[0]()
            nav.get_by_role("button",name="Tren",exact=True).tap()
            expect(page.get_by_role("heading",name="Kva vil du trena?")).to_be_visible()
            expect(page.get_by_text("Hentar økta …",exact=True)).to_have_count(0)
            expect(page.get_by_role("button",name="Opne treningstimer",exact=True)).to_have_count(0)
            assert len(exact_wod_reads)==1 and not link_reads and not saves and not rejected and not page_errors
            print("Left while fetching WOD: late response did not start a workout",flush=True)
            return
        if COLD_WOD=="missing":
            expect(page.get_by_role("alert").filter(has_text="Økta er ikkje tilgjengeleg no. Oppdater planen eller WOD-biblioteket og prøv igjen.")).to_be_visible()
            expect(page.get_by_role("button",name="Opne treningstimer",exact=True)).to_have_count(0)
            assert len(exact_wod_reads)==1 and not link_reads and not saves and not rejected and not page_errors
            print("Unavailable exact WOD: one scoped read and a clear recovery message; no timer or save",flush=True)
            return
        expect(page.get_by_role("button",name="Opne treningstimer",exact=True)).to_be_visible()
        assert flow_reads==[(MEMBER,{"p_session_id":SLOT})] and len(link_reads)==1
        if COLD_WOD:
            assert len(exact_wod_reads)==1,exact_wod_reads
            print("Cold library: one exact read recovered the intended WOD",flush=True)
        page.get_by_role("button",name="Opne treningstimer",exact=True).tap()
        stage=page.locator(".gg-live-timer")
        if not stage.is_visible(): page.get_by_role("button",name="Stor klokke",exact=True).tap()
        expect(stage).to_be_visible()
        expect(stage.locator(".gg-live-timer__origin")).to_have_text("FRÅ TRENINGSPLANEN")
        stage.get_by_role("button",name="Start no",exact=True).tap()
        page.clock.fast_forward(16000)
        stage.locator(".gg-live-timer__finish").tap()
        dialog=page.get_by_role("dialog",name="Stadfest avslutning")
        if dialog.is_visible(): dialog.get_by_role("button",name="Avslutt · resultat",exact=True).tap()
        result=page.locator(".gg-acta-result")
        expect(result).to_be_visible()
        result.locator('[data-result-field="scoreRounds"]').fill("1")
        kg=result.get_by_label("Kettlebell Swing arbeidsvekt kg",exact=True)
        kg.fill("17")
        keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
        if keypad.is_visible(): keypad.get_by_role("button",name="Lukk taltastatur").tap()
        draft=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)||'null')","garasjegym.workout-draft.v1."+MEMBER)
        assert draft and draft["launchLinkContext"]["programSessionId"]==SLOT
        result.get_by_role("button",name="Lagre økt",exact=True).tap()
        expect(page.get_by_text("Økta er lagra",exact=True)).to_be_visible()
        assert len(saves)==1 and row["workout_log_id"]==LOG and row["scheduled_date"]==("2026-12-09" if SEQUENCE else "2026-12-17")
        payload=saves[0]["p_workout"]
        seen_set=payload["exercises"][0]["sets"][0]
        assert payload["score_rounds"]==1 and seen_set["load_kg"]==17, payload
        timer=draft["timerSnapshot"]
        print("Result evidence (synthetic):",{"draft_phase":timer["phase"],"draft_elapsed":timer["elapsed"],"draft_set":draft["items"][0]["sets"][0],"saved_status":payload["result_data"]["completion_status"],"saved_reps":seen_set["reps"]},flush=True)
        page.get_by_role("button",name="Treningslogg",exact=True).tap()
        page.get_by_text(WOD_NAME,exact=True).first.tap()
        details=page.get_by_role("dialog",name="Detaljar om treningsøkt")
        expect(details).to_contain_text("17 kg")
        details.get_by_role("button",name="Tilbake",exact=True).tap()
        expect(details).to_have_count(0)
        page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Heim",exact=True).tap()
        expect(page.get_by_role("region",name="Heim")).to_be_visible()
        assert not plan_result_reads,"Compact Home must not load plan result projections"
        page.get_by_role("button",name="Opna hurtigmeny",exact=True).tap()
        page.get_by_role("dialog",name="Hurtigmeny").get_by_role("button",name="Min treningsplan",exact=True).tap()
        if DB and os.getenv("GG_PT_REVIEW_BASELINE")=="1":
            expect(plan_panel.get_by_role("heading",name=NEXT_NAME)).to_be_visible()
            assert DB("can-start",session=NEXT) is True and not approvals
            assert DB("read")["log"]["result_data"]["completion_status"]=="incomplete"
            print("Unpatched baseline reproduced: the next slot is available with no approval after a partial attempt.",flush=True)
            return
        if SEQUENCE:
            expect(plan_panel).to_contain_text("Ventar på PT-godkjenning.")
            expect(plan_panel.get_by_role("button",name="Gjennomfør økta",exact=True)).to_have_count(0)
            plan_panel.get_by_text("Andre økter og heile planen",exact=False).tap()
            expect(plan_panel.locator("article").filter(has_text=ROW_NAME)).to_contain_text("Delvis gjennomført")
            blocked=plan_panel.locator("article").filter(has_text=NEXT_NAME)
            expect(blocked).to_be_visible()
            expect(blocked.get_by_role("button",name="Start",exact=True)).to_have_count(0)
            assert all(read[1]!={"p_session_id":NEXT} for read in flow_reads)
            print("Member: exact partial result is visible and the second slot cannot start before PT approval",flush=True)
            return review_and_reopen(open_context,approvals,saved,flow_reads,rejected,page_errors)
        expect(plan_panel).to_contain_text("1 av 1 øktpunkt registrerte")
        expect(plan_panel.get_by_text("Alle øktene i denne planen er gjennomførte!",exact=True)).to_have_count(0)
        plan_panel.get_by_text("Andre økter og heile planen",exact=False).tap()
        exact_week=plan_panel.locator("section").filter(has=page.get_by_role("heading",name="Veke 2",exact=True))
        exact_row=exact_week.locator("article").filter(has_text=ROW_NAME)
        expect(exact_row).to_contain_text("20:05")
        readback_label={"partial":"Delvis gjennomført","time_cap":"Tidsgrense nådd","missing":"Resultatstatus ukjend"}[PLAN_READBACK]
        expect(exact_row).to_contain_text(readback_label)
        expect(exact_row.get_by_text("Ferdig",exact=True)).to_have_count(0)
        page.get_by_text("Kalender og avtalar",exact=True).tap()
        calendar=page.get_by_role("region",name="Treningskalender")
        calendar.get_by_role("button",name="Neste veke",exact=True).tap()
        expect(calendar.get_by_role("article").filter(has_text=ROW_NAME)).to_contain_text(readback_label)
        assert len(plan_result_reads)==1,plan_result_reads
        assert len(saves)==1 and sorted(result_reads)==["exercises","log"] and not rejected and not page_errors,(len(saves),result_reads,rejected,page_errors)
        if os.environ.get("DIRECTIVE5_REQUIRE_EARLY_TRUTH")=="1":
            received=(payload["result_data"]["completed"],payload["result_data"]["completion_status"],seen_set["reps"])
            assert received==(False,"incomplete",None),received
        print("Member followed exact plan to timer, one linked save, result readback, and exact moved week/state",flush=True)
    except Exception:
        print(page.locator("body").inner_text()[-6000:],flush=True)
        print("Synthetic diagnostics",moves,flow_reads,link_reads,rejected,page_errors,flush=True)
        raise
    finally:
        ctx.close()


def review_and_reopen(open_context,approvals,saved,flow_reads,rejected,page_errors):
    actor,coach=open_context(PT)
    try:
        coach.locator(".gg-pt-home-shortcut").tap()
        coach.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk medlem",exact=False).tap()
        coach.get_by_role("navigation",name="Oppfølging for Syntetisk medlem").get_by_role("button",name="Treningsplan").tap()
        first=coach.locator(".pt-plan-card").filter(has_text=ROW_NAME)
        expect(first).to_contain_text("Til godkjenning")
        expect(coach.locator(".pt-plan-card").filter(has_text=NEXT_NAME)).to_contain_text("Låst")
        assert not approvals
        first.get_by_role("button",name="Godkjenn",exact=True).tap()
        expect(coach.locator(".pt-plan-card").filter(has_text=NEXT_NAME)).to_contain_text("Klar")
        assert approvals==[{"flow_approved":True}]
    finally:
        actor.close()
    fresh,page=open_context(MEMBER)
    try:
        page.get_by_role("button",name="Opna hurtigmeny",exact=True).tap()
        page.get_by_role("dialog",name="Hurtigmeny").get_by_role("button",name="Min treningsplan",exact=True).tap()
        panel=page.get_by_role("region",name="Aktiv treningsplan frå PT")
        expect(panel.get_by_role("heading",name=NEXT_NAME)).to_be_visible()
        panel.get_by_text("Andre økter og heile planen",exact=False).tap()
        expect(panel.locator("article").filter(has_text=ROW_NAME)).to_contain_text("Delvis gjennomført")
        panel.get_by_role("button",name="Gjennomfør økta",exact=True).tap()
        expect(page.get_by_role("button",name="Opne treningstimer",exact=True)).to_be_visible()
        assert flow_reads[-1]==(MEMBER,{"p_session_id":NEXT})
        assert saved["result_data"]["completion_status"]=="incomplete" and not rejected and not page_errors,(rejected,page_errors)
        print("Assigned non-admin PT approved exactly slot 1. A new member context can open slot 2 and slot 1 stays partial.",flush=True)
    finally:
        fresh.close()


if __name__=="__main__":
    with local_database(), sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        run(b)
        b.close()
