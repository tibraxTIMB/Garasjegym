"""Open a completed workout from the built calendar with isolated synthetic results."""
import base64
import datetime
import json
import os
import re
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright, expect

PORT = os.getenv("FORM_PORT", "4186")
ORIGIN = f"http://127.0.0.1:{PORT}"
PROJECT = "formwerk-audit.supabase.test"
OWNER = "00000000-0000-4000-8000-000000000001"
APPOINTMENT = "00000000-0000-4000-8000-000000000002"
FOREIGN = "00000000-0000-4000-8000-000000000003"
OTHER_APPOINTMENT = "00000000-0000-4000-8000-000000000004"
SCHEDULE_DATE = "2026-12-09T13:15:00Z"
NOW = datetime.datetime(2026, 12, 9, 13, 0, tzinfo=datetime.timezone.utc)

def encode(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")

def test(browser, mode, w=390, h=844, unavailable=False):
    context = browser.new_context(viewport={"width":w,"height":h}, locale="nn-NO", timezone_id="Europe/Oslo", service_workers="block")
    user = {"id":OWNER,"aud":"authenticated","role":"authenticated","email":"synthetic@example.test",
            "created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    token = encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":OWNER,"aud":"authenticated","role":"authenticated","exp":int(max(time.time(), NOW.timestamp()))+3600})+".fixture"
    session = {"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,
               "expires_at":int(max(time.time(), NOW.timestamp()))+3600,"user":user}
    context.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(session))+")")
    own = {"id":APPOINTMENT,"client_id":OWNER,"title":"Syntetisk PT-time","starts_at":SCHEDULE_DATE,
           "status":"planned","duration_minutes":30,"coach_notes":"MÅ IKKJE VISAST"}
    foreign = {**own,"id":OTHER_APPOINTMENT,"client_id":FOREIGN,"title":"Annans avtaleløyndom"}
    exact, exercises, off, mutations = [], [], [], []
    def handler(route):
        req = route.request
        url = urlparse(req.url)
        if req.url.startswith(ORIGIN + "/"):
            return route.continue_()
        if url.hostname != PROJECT:
            off.append(req.url)
            return route.abort()
        def reply(value, status=200):
            return route.fulfill(status=status,content_type="application/json",body=json.dumps(value),
               headers={"access-control-allow-origin":"*","access-control-allow-headers":"*",
                        "access-control-allow-methods":"GET,HEAD,OPTIONS","access-control-expose-headers":"content-range",
                        "content-range":"*/0"})
        if req.method == "OPTIONS":
            return reply({})
        if req.method == "HEAD":
            return reply([])
        if req.method == "POST" and url.path.endswith("/rpc/get_member_workout_leaderboard"):
            return reply([])
        if req.method != "GET":
            mutations.append((req.method,url.path))
            return reply({},403)
        q = parse_qs(url.query)
        single = "object" in req.headers.get("accept", "")
        name = url.path.rsplit("/",1)[-1]
        if name == "user":
            return reply(user)
        if name == "profiles":
            profile={"id":OWNER,"display_name":"Syntetisk medlem","role":"member","active":True,"membership_status":"approved"}
            return reply(profile if single else [profile])
        if name == "member_preferences":
            pref={"super_simple_mode":mode!="advanced","preferred_display_mode":"advanced" if mode=="advanced" else "simple"}
            return reply(pref if single else [pref])
        if name == "workout_logs" and q.get("member_id")==["eq."+OWNER]:
            row={"id":"00000000-0000-4000-8000-000000000008","member_id":OWNER,
                 "title":"Syntetisk fullført økt","format":"AMRAP","workout_date":"2026-12-09",
                 "score_rounds":3,"score_reps":2}
            if "id" in q:
                exact.append(q)
                if unavailable:
                    return reply({"message":"Resultatet er ikkje tilgjengeleg."},404)
                return reply(row)
            return reply([row])
        if name == "workout_exercises":
            exercises.append(q)
            return reply([{"id":"exercise-test","exercise_name":"Syntetiske knebøy","sort_order":0,
                           "workout_sets":[{"id":"set-test","set_number":1,"reps":8}]}])
        if name == "pt_sessions":
            if "id" in q:
                exact.append(q)
                value = foreign if mode=="foreign" else None if mode=="missing" else own
                return reply(value if single else [value] if value else [])
            return reply([own] if q.get("limit")==["1"] or mode=="advanced" else [own,foreign])
        return reply(None if single else [])
    context.route("**/*",handler)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.set_fixed_time(NOW)
    page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
    calendar = page.get_by_role("region",name="Min timeplan")
    if w>=1100:
        page.locator("aside.sidebar").get_by_role("button",name="Timeplan og booking",exact=False).click()
    else:
        page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Kalender",exact=True).click()
    expect(calendar).to_be_visible()
    if w>=700:
        calendar.get_by_role("button",name="Timeplan",exact=True).click()
    card=calendar.locator("article").filter(has_text="Syntetisk fullført økt")
    expect(card).to_be_visible(timeout=12000)
    expect(card).to_contain_text("Utført økt")
    button=card.get_by_role("button",name="Opne resultat for Syntetisk fullført økt")
    expect(button).to_be_visible()
    period=calendar.locator(".gg-cal-period strong").text_content()
    button.click()
    detail=page.get_by_role("dialog",name="Detaljar om treningsøkt")
    expect(detail.get_by_role("heading",name="Syntetisk fullført økt")).to_be_visible()
    if unavailable:
        expect(detail.get_by_role("alert")).to_have_text("Resultatet er ikkje tilgjengeleg.")
        expect(detail.get_by_text("Syntetiske knebøy",exact=True)).to_have_count(0)
    else:
        expect(detail.get_by_text("Syntetiske knebøy",exact=True)).to_be_visible()
    expect(detail.get_by_role("heading",name="Syntetisk fullført økt")).to_be_focused()
    for key in ("Tab","Shift+Tab"):
        for _ in range(18):
            page.keyboard.press(key)
            assert detail.evaluate("(dialog)=>dialog.contains(document.activeElement)"),(w,key)
    if not unavailable:
        disclosure=detail.locator("summary").first
        disclosure.focus()
        page.keyboard.press("Enter")
        expect(disclosure.locator("..")).to_have_attribute("open","")
        for _ in range(35):
            page.keyboard.press("Tab")
            assert detail.evaluate("(dialog)=>dialog.contains(document.activeElement)"),(w,"open disclosure")
        disclosure.focus()
        page.keyboard.press("Enter")
        menu=detail.get_by_role("button",name="Fleire val for økta")
        menu.click()
        expect(menu).to_have_attribute("aria-expanded","true")
        detail.get_by_role("button",name="Rediger notat").focus()
        page.keyboard.press("Escape")
        expect(menu).to_have_attribute("aria-expanded","false")
        expect(menu).to_be_focused()
        menu.click()
        detail.get_by_role("button",name="Rediger notat").click()
        expect(detail.get_by_role("heading",name="Rediger notat")).to_be_focused()
        confirmations=[]
        def keep_editing(prompt):
            confirmations.append(prompt.message)
            prompt.dismiss()
        page.once("dialog",keep_editing)
        page.keyboard.press("Escape")
        assert confirmations==["Gå tilbake utan å lagra endringane?"]
        expect(detail.get_by_role("heading",name="Rediger notat")).to_be_visible()
        detail.get_by_role("button",name="Avbryt",exact=True).click()
        expect(detail.get_by_role("heading",name="Syntetisk fullført økt")).to_be_focused()
    page.keyboard.press("Escape")
    expect(detail).to_have_count(0)
    expect(calendar.locator(".gg-cal-period strong")).to_have_text(period)
    expect(button).to_be_focused()
    assert len(exact)==len(exercises)==1,(exact,exercises)
    assert exact[0]["id"]==["eq.00000000-0000-4000-8000-000000000008"],exact
    assert exact[0]["member_id"]==["eq."+OWNER],exact
    assert exercises[0]["workout_log_id"]==exact[0]["id"],exercises
    assert not errors and not off and not mutations,(errors,off,mutations)
    print(f"{w}×{h}, failed read={unavailable}: result scope, return and no writes PASS",flush=True)
    context.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(headless=True,executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        test(chromium,"advanced",390,844)
        test(chromium,"advanced",1280,900)
        test(chromium,"advanced",390,844,unavailable=True)
