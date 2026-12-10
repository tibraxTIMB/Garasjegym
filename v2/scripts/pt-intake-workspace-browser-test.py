"""Test built GarasjeGym onboarding with isolated, synthetic account records."""
import base64
import json
import os
import re
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

BASE="http://127.0.0.1:"+os.getenv("FORM_PORT","4250")
HOST="formwerk-audit.supabase.test"
def uid(n):return f"00000000-0000-4000-8000-{n:012}"
def encode(x):return base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip("=")

def test(browser,size,staff):
    ctx=browser.new_context(viewport=dict(width=size[0],height=size[1]),locale="nn-NO",service_workers="block")
    actor=uid(1 if staff else 2)
    user={"id":actor,"aud":"authenticated","role":"authenticated","email":"fixture@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    expiry=int(time.time())+3600
    auth={"access_token":encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":actor,"aud":"authenticated","exp":expiry})+".fixture","refresh_token":"fixture","token_type":"bearer","expires_at":expiry,"expires_in":3600,"user":user}
    ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    member={"id":uid(2),"display_name":"Prøvekunde","role":"member","active":True,"membership_status":"approved"}
    profile={**member,"id":actor,"display_name":"Prøve-PT" if staff else "Prøvekunde","role":"admin" if staff else "member"}
    row={"id":uid(5),"member_id":uid(2),"goals":["Mobil prøve"],"primary_goal":"Nytt mål for kunden","level":"Nybyrjar","frequency":"1–2 dagar","weekly_days":2,"reason":"Prøvetekst i svaret","expectations":"Ønskjer rettleiing","preferred_training":["styrke","roing"],"constraints":"Fiktivt praktisk omsyn","created_at":"2026-12-09T10:00:00Z","status":"new"}
    rows=[row,{**row,"id":uid(6),"created_at":"2026-12-10T10:00:00Z","status":"reviewed","primary_goal":"Gammalt, gjennomgått mål","reason":"Historisk prøvesvar","constraints":"Historisk omsyn"},{**row,"id":uid(7),"member_id":uid(3),"primary_goal":"FRAMAND KUNDE"}] if staff else []
    notices=[{"id":uid(10),"title":"Oppstartskartlegging frå PT","body":"Svar før første samtale","category":"pt","href":"pt-intake-start","priority":"normal","requires_action":True,"status":"open","is_read":True,"created_at":"2026-12-10T09:00:00Z"}]
    writes, errors, off=[],[],[]
    pending=False
    def route(r):
        nonlocal pending
        req=r.request;u=urlparse(req.url); name=u.path.rsplit("/",1)[-1];q=parse_qs(u.query)
        if req.url.startswith(BASE+"/"):return r.continue_()
        if u.hostname!=HOST:off.append(req.url);return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS","content-range":"*/0"})
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        single="object" in req.headers.get("accept","")
        if req.method=="POST" and name=="get_member_workout_leaderboard":return reply([])
        if req.method=="POST" and name=="get_pt_intake_request_state":
            assert staff and req.post_data_json=={"p_member_id":uid(2)}
            return reply("pending" if pending else "received")
        if req.method=="POST" and name=="request_pt_intake":
            assert staff and req.post_data_json=={"p_member_id":uid(2)}
            if "request-fail" not in writes:writes.append("request-fail");return reply({"message":"Fiktiv sendefeil"},400)
            writes.append("request");pending=True;return reply(uid(10))
        if req.method=="PATCH" and name=="pt_intakes":
            assert staff and q.get("id")==["eq."+uid(5)] and q.get("member_id")==["eq."+uid(2)] and q.get("status")==["eq.new"]
            assert req.post_data_json["status"]=="reviewed" and req.post_data_json["reviewed_by"]==actor
            writes.append("review")
            row["status"]="reviewed"
            return reply({"id":uid(5)} if single else [{"id":uid(5)}])
        if req.method=="POST" and name=="pt_intakes":
            data=req.post_data_json
            assert not staff and data["member_id"]==actor and data["status"]=="new" and data["goals"]==["Bli sterkare"] and data["reason"]=="Ein realistisk plan" and data["expectations"]=="Rettleiing i teknikk" and data["preferred_training"]==["styrke","roing"],data
            if "submit-fail" not in writes:writes.append("submit-fail");return reply({"message":"Fiktiv lagringsfeil"},400)
            writes.append("submit");rows.append({**data,"id":uid(20)});notices.clear();return reply({})
        if req.method!="GET":off.append((req.method,req.url));return reply({},403)
        if name=="user":return reply(user)
        if name=="profiles":return reply([member] if q.get("role")==["eq.member"] else profile if single else [profile])
        if name=="member_preferences":return reply({"preferred_display_mode":"advanced"} if single else [{"preferred_display_mode":"advanced"}])
        if name=="notifications":return reply([] if staff else notices)
        if name=="pt_intakes":return reply(rows)
        return reply(None if single else [])
    ctx.route("**/*",route)
    page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(BASE+"/Garasjegym/",wait_until="domcontentloaded")
    if staff:
        page.locator(".gg-pt-home-shortcut").click()
        picker=page.get_by_role("dialog",name="Vel aktiv PT-kunde")
        picker.get_by_role("button",name=re.compile("Prøvekunde")).click()
        page.get_by_role("navigation",name="Oppfølging for Prøvekunde").get_by_role("button",name="Meir",exact=True).click()
        page.get_by_role("button",name="Kartlegging og svar").click()
        view=page.get_by_role("region",name="Kartlegging for Prøvekunde")
        expect(view).to_contain_text("Nytt mål for kunden")
        expect(view.get_by_text("Prøvetekst i svaret")).not_to_be_visible()
        expect(view.get_by_text("FRAMAND KUNDE")).to_have_count(0)
        view.get_by_text("Les heile svaret").click()
        expect(view.get_by_text("Fiktivt praktisk omsyn")).to_be_visible()
        view.get_by_role("button",name="Marker som vurdert").click()
        expect(view.get_by_text("Siste svar · gjennomgått")).to_be_visible()
        view.get_by_text("Kartleggingshistorikk (1)").click()
        history=view.locator("details").filter(has_text="Kartleggingshistorikk (1)")
        history.locator("details summary").click()
        expect(history.get_by_text("Prøvetekst i svaret")).to_be_visible()
        view.get_by_role("button",name="Sjå og send oppstartsskjema").click()
        dialog=page.get_by_role("dialog",name=re.compile("Oppstartskartlegging til"))
        expect(dialog.get_by_text("Mottakar: Prøvekunde")).to_be_visible()
        dialog.get_by_text("Sjå dei 12 spørsmåla").click()
        expect(dialog.locator("ol li")).to_have_count(12)
        dialog.get_by_role("button",name="Avbryt – ikkje send").click()
        assert writes==["review"]
        view.get_by_role("button",name="Sjå og send oppstartsskjema").click()
        dialog.get_by_role("button",name="Send skjema til Prøvekunde").click()
        expect(dialog.get_by_role("alert")).to_contain_text("Fiktiv sendefeil")
        dialog.get_by_role("button",name="Send skjema til Prøvekunde").click()
        view.get_by_role("button",name="Sjå utsendt skjema").click()
        expect(dialog.get_by_role("button",name="Send skjema til Prøvekunde")).to_have_count(0)
        assert writes==["review","request-fail","request"],writes
    else:
        page.locator(".notification-trigger").click()
        page.get_by_role("button",name="Svar på oppstartskartlegging").click()
        form=page.get_by_role("form",name="Kartlegging")
        form.get_by_role("button",name="Neste").click()
        expect(form.get_by_role("alert")).to_contain_text("Vel minst eitt mål")
        form.get_by_role("checkbox",name="Bli sterkare").check()
        form.get_by_role("button",name="Neste").click()
        expect(form.get_by_role("heading",name="Kva passar i kvardagen din?")).to_be_focused()
        form.get_by_role("button",name="Førre steg").click()
        expect(form.get_by_role("checkbox",name="Bli sterkare")).to_be_checked()
        form.get_by_role("button",name="Neste").click()
        form.get_by_role("button",name="Neste").click()
        form.get_by_role("textbox",name="Kvifor ønskjer du PT?").fill("Ein realistisk plan")
        form.get_by_role("textbox",name="Kva forventar du av PT-en?").fill("Rettleiing i teknikk")
        form.get_by_text("Meir PT bør vita (valfritt)").click()
        form.get_by_role("textbox",name=re.compile("Kva trening likar du")).press_sequentially("styrke, roing")
        form.get_by_role("button",name="Send svar til PT").click()
        expect(form.get_by_role("alert")).to_contain_text("Fiktiv lagringsfeil")
        expect(form.get_by_role("textbox",name="Kvifor ønskjer du PT?")).to_have_value("Ein realistisk plan")
        form.get_by_role("button",name="Send svar til PT").click()
        expect(page.get_by_text("Kartlegginga er sendt til PT.")).to_be_visible()
        expect(form).to_have_count(0)
        assert writes==["submit-fail","submit"],writes
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
    assert not errors and not off,(errors,off)
    print(f"{size} {'PT' if staff else 'kunde'}: synthetic flow passed",flush=True)
    ctx.close()

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for size,staff in [((320,568),False),((390,844),False),((320,568),True),((1280,900),True)]:test(b,size,staff)
