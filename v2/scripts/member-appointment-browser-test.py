"""Built-app probe using only intercepted synthetic appointments; no production reads or writes."""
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

def test(browser, mode, w=390, h=844):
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
    exact, off, mutations = [], [], []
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
    card = calendar.locator("article").filter(has_text="Syntetisk PT-time")
    if mode=="advanced":
        page.get_by_role("navigation",name="Hovudnavigasjon").get_by_role("button",name="Kalender",exact=True).click()
        expect(calendar).to_be_visible()
        if w>=700:
            calendar.get_by_role("button",name="Timeplan",exact=True).click()
        card.get_by_role("button",name="Opne",exact=True).click()
        expect(page.get_by_role("tab",name="PT-timar")).to_have_attribute("aria-selected","true")
        expect(page.locator("#pt-session-"+APPOINTMENT)).to_contain_text("Syntetisk PT-time")
        assert not exact
    else:
        page.get_by_role("button",name=re.compile("Neste PT-time.*Syntetisk PT-time")).click()
        if mode=="baseline":
            expect(calendar).to_be_visible()
            expect(page.get_by_role("dialog")).to_have_count(0)
            card.get_by_role("button",name="Opne",exact=True).click()
            expect(calendar).to_be_visible()
            expect(page.get_by_role("dialog")).to_have_count(0)
            assert not exact
        else:
            dialog = page.get_by_role("dialog")
            expect(dialog).to_be_visible()
            expect(page.get_by_role("tab",name="PT-timar",exact=True)).to_have_count(0)
            if mode in ("foreign","missing"):
                expect(dialog.get_by_role("alert")).to_have_text("PT-timen er ikkje tilgjengeleg.")
                expect(dialog).not_to_contain_text("Annans avtaleløyndom")
                expect(dialog).not_to_contain_text("Syntetisk PT-time")
            else:
                expect(dialog).to_have_accessible_name("Syntetisk PT-time")
                for value in ("14:15","30 min","Planlagd"):
                    expect(dialog).to_contain_text(value)
                expect(dialog).not_to_contain_text("MÅ IKKJE VISAST")
                assert dialog.bounding_box()["width"]<w
                assert dialog.get_by_role("button",name="Lukk").bounding_box()["height"]>=48
                page.keyboard.press("Escape")
                expect(dialog).not_to_be_visible()
                if w>=700:
                    calendar.get_by_role("button",name="Timeplan",exact=True).click()
                expect(calendar.get_by_text("Annans avtaleløyndom")).to_have_count(0)
                card.get_by_role("button",name="Opne",exact=True).click()
                expect(dialog).to_have_accessible_name("Syntetisk PT-time")
                dialog.get_by_role("button",name="Lukk").click()
                expect(dialog).not_to_be_visible()
                expect(calendar).to_be_visible()
            assert len(exact)==(2 if mode=="own" else 1),exact
            for q in exact:
                assert q=={"select":["id,client_id,title,starts_at,duration_minutes,status"],"id":["eq."+APPOINTMENT],"client_id":["eq."+OWNER]}, q
    assert not errors and not off and not mutations,(errors,off,mutations)
    print(f"{mode} {w}×{h}: exact navigation/privacy behaved as expected",flush=True)
    context.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(headless=True,executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        if os.getenv("APPOINTMENT_BASELINE")=="1":
            test(chromium,"baseline")
        else:
            for role in ("own","foreign","missing","advanced"):
                test(chromium,role)
            for size in ((320,568),(768,1024)):
                test(chromium,"own",*size)
