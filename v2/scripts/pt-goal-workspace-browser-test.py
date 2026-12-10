"""Use the built application with disposable PT, member, and history records."""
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
    def goal(n,title,status="active",**kwargs):
        return {"id":uid(n),"member_id":uid(2),"title":title,"area":"Styrke","status":status,"is_visible":True,"created_at":"2026-12-09T10:00:00Z",**kwargs}
    main=goal(8,"Knebøy til 65 kg",target_date="2026-12-16",baseline="50",target="65",unit="kg")
    rows=[goal(9,"Mobilitet før januar",target_date="2026-12-30"),main,
          {**goal(10,"SKJULT PT-MÅL","achieved"),"is_visible":False},
          {**goal(11,"Framand kunde","active",target_date="2026-12-11"),"member_id":uid(3)},
          goal(12,"Styrkemål på pause","paused")]
    rows += [goal(i,"Historisk mål "+str(i),"achieved") for i in range(50,68)]
    notice={"id":uid(15),"title":"Svar på PT-førespurnaden","body":"Sjå oppfølging","category":"pt","href":"pt-studio","priority":"normal","requires_action":True,"status":"open","is_read":True,"created_at":"2026-12-10T09:00:00Z"}
    writes, errors, off=[],[],[]
    def route(r):
        req=r.request;u=urlparse(req.url); name=u.path.rsplit("/",1)[-1];q=parse_qs(u.query)
        if req.url.startswith(BASE+"/"):return r.continue_()
        if u.hostname!=HOST:off.append(req.url);return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,PATCH,OPTIONS","content-range":"*/0"})
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        single="object" in req.headers.get("accept","")
        if req.method=="POST" and name in ("get_pt_intake_request_state","get_member_workout_leaderboard"):return reply([] if name.startswith("get_member") else "not_requested")
        if req.method=="PATCH" and name=="pt_client_goals":
            current=main["status"]; new=req.post_data_json["status"]
            assert staff and q.get("id")==["eq."+uid(8)] and q.get("member_id")==["eq."+uid(2)] and q.get("status")==["eq."+current],q
            assert (current,new) in (("active","paused"),("paused","active"),("active","achieved"))
            writes.append(new);main["status"]=new
            return reply({"id":uid(8)} if single else [{"id":uid(8)}])
        if req.method=="POST" and name=="pt_client_goals":
            assert staff
            data=req.post_data_json
            assert data["member_id"]==uid(2) and data["title"]=="Nytt prøvemål" and data["target"]=="2" and data["unit"]=="km",data
            if "create-fail" not in writes:writes.append("create-fail");return reply({"message":"Fiktiv lagringsfeil"},400)
            writes.append("create");rows.append({"id":uid(45),"status":"active",**data});return reply({})
        if req.method!="GET":off.append((req.method,req.url));return reply({},403)
        if name=="user":return reply(user)
        if name=="profiles":return reply([member] if q.get("role")==["eq.member"] else profile if single else [profile])
        if name=="member_preferences":return reply({"preferred_display_mode":"advanced"} if single else [{"preferred_display_mode":"advanced"}])
        if name=="notifications":return reply([] if staff else [notice])
        if name=="pt_client_goals":return reply(rows)
        return reply(None if single else [])
    ctx.route("**/*",route)
    page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(BASE+"/Garasjegym/",wait_until="domcontentloaded")
    if staff:
        page.locator(".gg-pt-home-shortcut").click()
        page.get_by_role("dialog",name="Vel aktiv PT-kunde").get_by_role("button",name=re.compile("Prøvekunde")).click()
        page.get_by_role("navigation",name="Oppfølging for Prøvekunde").get_by_role("button",name="Meir",exact=True).click()
        page.get_by_role("button",name="Mål og fokus").click()
        view=page.get_by_role("region",name="Kunden sine mål")
    else:
        page.locator(".notification-trigger").click()
        page.locator(".notification-open-action").click()
        page.get_by_role("button",name="Mine mål",exact=True).click()
        view=page.get_by_role("region",name="Mine mål")
    lead=view.get_by_role("article")
    expect(lead.get_by_text("Knebøy til 65 kg")).to_be_visible()
    expect(lead.get_by_text("50 kg")).to_be_visible()
    expect(view.get_by_text("Framand kunde")).to_have_count(0)
    expect(view.get_by_text("Historisk mål 50")).not_to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
    if staff:
        primary=lead.get_by_role("button",name="Marker nådd")
        assert primary.evaluate("(e)=>{const b=e.getBoundingClientRect(),n=document.querySelector('[aria-label=Hovudnavigasjon]').getBoundingClientRect();return b.top>=0&&b.bottom<=(n.height?n.top:innerHeight)+2&&b.height>=44}"),size
        lead.get_by_role("button",name="Set på pause").click()
        expect(lead.get_by_text("Mobilitet før januar")).to_be_visible()
        history=view.locator(".gg-goal-disclosure").filter(has_text="Mål i historikken")
        history.locator(":scope > summary").click()
        row=history.locator(".gg-goal-row").filter(has_text="Knebøy til 65 kg")
        row.locator("summary").click()
        row.get_by_role("button",name="Aktiver igjen").click()
        expect(lead.get_by_text("Knebøy til 65 kg")).to_be_visible()
        lead.get_by_role("button",name="Marker nådd").click()
        expect(lead.get_by_text("Mobilitet før januar")).to_be_visible()
        view.get_by_role("button",name="Legg til mål").click()
        dialog=page.get_by_role("dialog",name="Nytt mål")
        expect(dialog.get_by_text("Prøvekunde ser målet.")).to_be_visible()
        dialog.get_by_role("textbox",name="Konkret mål").fill("Nytt prøvemål")
        dialog.get_by_text("Målverdi og dato (valfritt)").click()
        dialog.get_by_role("textbox",name="Målverdi").fill("2")
        dialog.get_by_role("textbox",name="Eining").fill("km")
        dialog.get_by_role("button",name="Lagra mål").click()
        expect(dialog.get_by_role("alert")).to_contain_text("Fiktiv lagringsfeil")
        expect(dialog.get_by_role("textbox",name="Konkret mål")).to_have_value("Nytt prøvemål")
        dialog.get_by_role("button",name="Lagra mål").click()
        expect(dialog).to_have_count(0)
        assert writes==["paused","active","achieved","create-fail","create"],writes
    else:
        expect(view.get_by_text("SKJULT PT-MÅL")).to_have_count(0)
        expect(view.get_by_text("Styrkemål på pause")).to_have_count(0)
        expect(view.get_by_role("button",name="Legg til mål")).to_have_count(0)
        assert not writes,writes
    assert not off and not errors,(off,errors)
    print(f"{size} {'PT' if staff else 'kunde'}: synthetic goals journey passed",flush=True)
    ctx.close()

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for size,staff in [((320,568),True),((390,844),True),((1280,900),True),((390,844),False)]:test(b,size,staff)
