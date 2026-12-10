"""Actual built PT check-in workflow with a disposable synthetic REST fixture."""
import base64
import datetime as dt
import json
import os
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

BASE="http://127.0.0.1:"+os.getenv("FORM_PORT","4227")
HOST="formwerk-audit.supabase.test"
ACTOR,CLIENT,OTHER,ANSWER,OLD,NEW=[f"00000000-0000-4000-8000-{i:012}" for i in range(710,716)]
NOW=dt.datetime(2026,12,10,9,tzinfo=dt.timezone.utc)
def encode(x):return base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip("=")

def test(browser,size):
    ctx=browser.new_context(viewport=dict(width=size[0],height=size[1]),has_touch=True,service_workers="block")
    user={"id":ACTOR,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"identities":[]}
    expiry=int(time.time())+3600
    auth={"access_token":encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":ACTOR,"exp":expiry})+".fixture","refresh_token":"fixture","token_type":"bearer","expires_at":expiry,"expires_in":3600,"user":user}
    ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    client={"id":CLIENT,"display_name":"Syntetisk kunde","role":"member","active":True,"membership_status":"approved"}
    actor={**client,"id":ACTOR,"display_name":"Syntetisk admin","role":"admin"}
    row={"member_id":CLIENT,"questions":["Korleis går det?"],"answers":{"0":"Fiktivt svar til vurdering"},"created_at":NOW.isoformat(),"submitted_at":NOW.isoformat()}
    rows=[{**row,"id":ANSWER,"title":"Siste oppfølging","status":"submitted"},{**row,"id":OLD,"title":"Førre oppfølging","status":"reviewed","answers":{"0":"Fiktivt arkivsvar"}},{**row,"id":OTHER,"member_id":OTHER,"title":"Framand skjema","status":"submitted"}]
    writes,off,errors=[],[],[]
    def route(r):
        req=r.request; url=urlparse(req.url); name=url.path.rsplit("/",1)[-1]; q=parse_qs(url.query)
        if req.url.startswith(BASE+"/"):return r.continue_()
        if url.hostname!=HOST:off.append(req.url);return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS","content-range":"*/0"})
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        scalar="object" in req.headers.get("accept","")
        if req.method=="POST" and name in ("get_member_workout_leaderboard","get_pt_intake_request_state"):return reply([] if name=="get_member_workout_leaderboard" else "not_requested")
        if req.method=="PATCH" and name=="pt_checkins" and q.get("id")==["eq."+ANSWER] and req.post_data_json.get("status")=="reviewed":
            writes.append("review");rows[0]["status"]="reviewed";return reply({})
        if req.method=="POST" and name=="pt_checkins":
            draft=req.post_data_json
            assert draft["member_id"]==CLIENT and draft["created_by"]==ACTOR and draft["status"]=="pending" and draft["questions"],draft
            if size[0]==320 and "send-failed" not in writes:
                writes.append("send-failed");return reply({"message":"Syntetisk lagringsfeil"},400)
            writes.append("send");rows.append({"id":NEW,"created_at":NOW.isoformat(),**draft});return reply({})
        if req.method!="GET":off.append((req.method,req.url));return reply({},403)
        if name=="user":return reply(user)
        if name=="profiles":return reply([client] if q.get("role")==["eq.member"] else actor if scalar else [actor])
        if name=="member_preferences":return reply({"preferred_display_mode":"advanced"} if scalar else [{"preferred_display_mode":"advanced"}])
        if name=="pt_checkins":return reply(rows)
        return reply(None if scalar else [])
    ctx.route("**/*",route)
    page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)));page.clock.set_fixed_time(NOW)
    page.goto(BASE+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").tap()
    page.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name="Syntetisk kunde",exact=False).tap()
    page.get_by_role("navigation",name="Oppfølging for Syntetisk kunde").get_by_role("button",name="Meir",exact=True).tap()
    page.get_by_role("button",name="Statussjekkar",exact=True).tap()
    hub=page.get_by_role("region",name="Statussjekkar",exact=True)
    expect(hub.get_by_text("1 svar til vurdering",exact=True)).to_be_visible()
    expect(hub.get_by_text("Framand skjema",exact=True)).to_have_count(0)
    expect(hub.get_by_text("Fiktivt svar til vurdering",exact=True)).not_to_be_visible()
    hub.get_by_text("Siste oppfølging",exact=True).tap()
    expect(hub.get_by_text("Fiktivt svar til vurdering",exact=True)).to_be_visible()
    hub.get_by_role("button",name="Marker som gjennomgått").tap()
    expect(hub.get_by_text("Gjennomgåtte svar (2)",exact=True)).to_be_visible()
    hub.get_by_text("Gjennomgåtte svar (2)",exact=True).tap()
    hub.get_by_text("Førre oppfølging",exact=True).tap()
    expect(hub.get_by_text("Fiktivt arkivsvar",exact=True)).to_be_visible()
    hub.get_by_role("button",name="Ny statussjekk",exact=True).tap()
    dialog=page.get_by_role("dialog",name="Ny statussjekk")
    expect(dialog.get_by_text("Syntetisk kunde",exact=True)).to_be_visible()
    dialog.locator("summary").tap()
    assert dialog.locator("ol li").count()>0
    dialog.get_by_role("textbox",name="Tittel på skjema").fill("Min kladd")
    dialog.get_by_role("button",name="Send til kunden",exact=True).tap()
    if size[0]==320:
        expect(dialog.get_by_role("alert")).to_contain_text("Syntetisk lagringsfeil")
        expect(dialog.get_by_role("textbox",name="Tittel på skjema")).to_have_value("Min kladd")
        dialog.get_by_role("button",name="Send til kunden",exact=True).tap()
    expect(hub.get_by_role("button",name="Ny statussjekk",exact=True)).to_have_count(0)
    expect(hub.get_by_text("Ventar på svar",exact=True)).to_be_visible()
    assert writes==(["review","send-failed","send"] if size[0]==320 else ["review","send"]) and not errors and not off,(writes,errors,off)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
    print(f"{size}: review, archive, send and pending guard passed; synthetic only",flush=True)
    ctx.close()

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for size in [(320,568),(390,844),(1280,900)]:test(b,size)
