"""Synthetic-only Box Jump height and six-minute measured rowing persistence."""
import base64
import datetime as dt
import json
import os
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:" + os.getenv("DIRECTIVE5_MEASURES_PORT", "4252")
SYNTH = "formwerk-audit.supabase.test"
MEMBER, PLAN, SLOT, WOD, LOG, EX = [f"00000000-0000-4000-8000-{n:012}" for n in range(301, 307)]
NOW = dt.datetime(2026, 12, 9, 13, 0, tzinfo=dt.timezone.utc)


def encode(v):
    return base64.urlsafe_b64encode(json.dumps(v).encode()).decode().rstrip("=")


def check(browser, rowing, width):
    title = "Syntetisk seksminutts rodrag" if rowing else "Syntetisk bokshopp"
    exercise = {"exercise_id":EX,"exercise_name":"RowErg" if rowing else "Box Jump","equipment":"Romaskin" if rowing else "Plyoboks"}
    fmt = "Row Intervals" if rowing else "AMRAP"
    if not rowing:
        exercise.update(reps=8,levels={"rx":{"reps":"8","heightCmMen":"60","heightCmWomen":"50"}})
    schema = {"format":fmt,"items":[exercise],"duration_seconds":360 if rowing else 480,
              **({"flowReporting":"sets","rounds":1,"work_seconds":360,"rest_seconds":0} if rowing else {})}
    settings = {"workout_schema":schema,**({"rounds":1,"work_seconds":360,"rest_seconds":0,"duration_seconds":360} if rowing else {})}
    wod = {"id":WOD,"name":title,"format":fmt,"category":"standard","duration_minutes":6 if rowing else 8,
           "is_published":True,"is_archived":False,"audience":"all","timer_settings":settings}
    plan = {"id":PLAN,"client_id":MEMBER,"title":"Syntetisk plan","status":"active","program_type":"intro",
            "start_date":"2026-12-07","flow_unlock_mode":"open","archived_at":None,"weeks":1}
    session = {"id":SLOT,"program_id":PLAN,"title":title,"wod_id":WOD,"status":"planned","week_no":1,"day_no":3,
               "sequence_no":1,"session_kind":"training","scheduled_date":"2026-12-09","archived_at":None,
               "estimated_minutes":6 if rowing else 8,"workout_snapshot":{"format":fmt}}
    expiry = int(max(time.time(),NOW.timestamp()))+3600
    profile = {"id":MEMBER,"display_name":"Syntetisk utøvar","role":"member","active":True,"membership_status":"approved"}
    user = {"id":MEMBER,"role":"authenticated","aud":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{},"user_metadata":{}}
    token = encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":MEMBER,"aud":"authenticated","role":"authenticated","exp":expiry})+".fixture"
    auth = {"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_at":expiry,"expires_in":3600,"user":user}
    ctx = browser.new_context(viewport={"width":width,"height":844},has_touch=True,locale="nn-NO",timezone_id="Europe/Oslo",service_workers="block")
    ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    errors, escaped, writes, details = [], [], [], []
    saved = None

    def router(r):
        nonlocal saved
        req=r.request
        url=urlparse(req.url)
        if req.url.startswith(ORIGIN+"/"): return r.continue_()
        if url.hostname!=SYNTH:
            escaped.append(url.hostname)
            return r.abort()
        name=url.path.rsplit("/",1)[-1]
        q=parse_qs(url.query)
        scalar="object" in req.headers.get("accept","")
        def reply(data,status=200,count=None):
            headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","access-control-expose-headers":"content-range"}
            if count is not None: headers["content-range"]=f"0-{count-1}/{count}" if count else "*/0"
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers=headers)
        def rows(data):
            if scalar:
                return reply(data[0]) if len(data)==1 else reply({"code":"PGRST116","message":"No singleton","details":f"The result contains {len(data)} rows"},406)
            return reply(data,count=len(data))
        if req.method=="OPTIONS": return reply({})
        if req.method=="HEAD": return reply([],count=int(bool(saved)) if name=="workout_logs" else 0)
        if req.method=="POST" and name=="get_member_workout_leaderboard": return reply([])
        if req.method=="POST" and name=="pt_flow_can_start":
            return reply(req.post_data_json=={"p_session_id":SLOT})
        if req.method=="POST" and name=="save_workout_with_pt_links":
            body=req.post_data_json
            payload=body.get("p_workout",{})
            if saved or body.get("p_assignment_id") is not None or body.get("p_program_session_id")!=SLOT or payload.get("member_id")!=MEMBER or payload.get("source_wod_id")!=WOD:
                escaped.append(("unexpected save",body))
                return reply({"message":"Wrong synthetic save scope"},409)
            writes.append(body)
            saved={**payload,"id":LOG,
                   "workout_exercises":[{**x,"id":"fixture-exercise","workout_sets":[{**y,"id":"fixture-set","set_number":i+1} for i,y in enumerate(x["sets"]) if any(y.get(k) is not None for k in ("reps","load_kg","height_cm","time_seconds","time_text"))]} for x in payload["exercises"]]}
            session.update(status="completed",workout_log_id=LOG)
            return reply(LOG)
        if req.method!="GET":
            escaped.append((req.method,name))
            return reply({"message":"Unsupported synthetic mutation"},403)
        if name=="user": return reply(user)
        if name=="profiles": return rows([profile])
        if name=="member_preferences": return rows([{"preferred_display_mode":"simple"}])
        if name=="pt_programs": return rows([plan])
        if name=="pt_program_sessions":
            if "pt_programs!inner" in q.get("select",[""])[0]:
                if any(q.get(k)!=[v] for k,v in {"id":"eq."+SLOT,"wod_id":"eq."+WOD,"pt_programs.client_id":"eq."+MEMBER}.items()): return rows([])
                return rows([{**session,"pt_programs":plan}])
            return rows([session])
        if name=="wods": return rows([wod])
        if name=="exercises": return rows([{"id":EX,"name":exercise["exercise_name"],"equipment":exercise["equipment"],"is_active":True}])
        if name=="workout_logs" and saved:
            if "id" in q:
                if q.get("id")!=["eq."+LOG] or q.get("member_id")!=["eq."+MEMBER]: return rows([])
                details.append("log")
            return rows([saved])
        if name=="workout_exercises" and saved and q.get("workout_log_id")==["eq."+LOG]:
            details.append("sets")
            return rows(saved["workout_exercises"])
        return rows([])

    ctx.route("**/*",router)
    page=ctx.new_page()
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(7500)
    page.clock.install(time=NOW)
    try:
        page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
        page.get_by_role("article",name="Neste PT-økt").get_by_role("button",name="Opne økta").tap()
        page.get_by_role("button",name="Opne treningstimer",exact=True).tap()
        stage=page.locator(".gg-live-timer")
        if not stage.is_visible(): page.get_by_role("button",name="Stor klokke",exact=True).tap()
        stage.get_by_role("button",name="Start no",exact=True).tap()
        page.clock.fast_forward(361000 if rowing else 16000)
        stage.locator(".gg-live-timer__finish").tap()
        end=page.get_by_role("dialog",name="Stadfest avslutning")
        if end.is_visible(): end.get_by_role("button",name="Avslutt · resultat",exact=True).tap()
        result=page.locator(".gg-acta-result")
        expect(result).to_be_visible()
        if rowing:
            metres=result.locator('input[data-result-field="rowValue"]')
            expect(metres).to_have_count(1)
            metres.fill("1234")
        else:
            heights=result.get_by_label("Box Jump høgd cm",exact=True)
            expect(heights).to_have_value("")
            result.get_by_role("button",name="60 cm",exact=True).tap()
            expect(heights).to_have_value("60")
        keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
        if keypad.is_visible(): keypad.get_by_role("button",name="Lukk taltastatur").tap()
        review=result.get_by_role("button",name="Kontroller resultat",exact=True)
        if review.is_visible(): review.tap()
        result.get_by_role("button",name="Lagre økt",exact=True).tap()
        expect(page.get_by_text("Økta er lagra",exact=True)).to_be_visible()
        assert len(writes)==1
        payload=writes[0]["p_workout"]
        actual=payload["result_data"]["exercise_results"][0]
        dbrow=payload["exercises"][0]
        if rowing:
            assert payload["result_data"]["elapsed_seconds"]==360,payload["result_data"]
            assert dbrow["meters"]==1234 and actual["meters"]==1234 and actual["erg_attempt"] is None,(dbrow,actual)
        else:
            assert dbrow["sets"][0]["height_cm"]==60 and actual["sets"][0]["height_cm"]==60,(dbrow,actual)
        assert all(s["reps"] is None for r in (actual,dbrow) for s in r["sets"]), (actual,dbrow)
        assert not payload["result_data"].get("pr_victories")
        page.get_by_role("button",name="Treningslogg",exact=True).tap()
        page.get_by_text(title,exact=True).first.tap()
        dialog=page.get_by_role("dialog",name="Detaljar om treningsøkt")
        expect(dialog).to_contain_text("1234" if rowing else "60 cm")
        assert sorted(details)==["log","sets"] and not escaped and not errors,(details,escaped,errors)
        print(f"{width}px {title}: exact save + detail readback, no unentered reps or PR",flush=True)
    except Exception:
        draft=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)||'null')","garasjegym.workout-draft.v1."+MEMBER)
        print(f"{width}px {title} evidence",page.locator("body").inner_text()[-5500:],draft and draft["timerSnapshot"],writes,escaped,errors,flush=True)
        raise
    finally:
        ctx.close()


if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for width in (390,320):
            for rowing in (False,True):
                check(browser,rowing,width)
        browser.close()
