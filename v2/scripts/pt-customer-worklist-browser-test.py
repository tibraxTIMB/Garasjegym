"""Exercise the built app against intercepted synthetic read and write responses."""
import base64
import json
import os
import re
import time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

BASE="http://127.0.0.1:"+os.getenv("FORM_PORT","4227")
HOST="formwerk-audit.supabase.test"
def uid(n):return f"00000000-0000-4000-8000-{n:012}"
def encode(x):return base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip("=")

def test(browser,size,role="admin",failed=False,receipt_faults=False):
    ctx=browser.new_context(viewport=dict(width=size[0],height=size[1]),service_workers="block")
    actor=uid(100)
    user={"id":actor,"aud":"authenticated","role":"authenticated","email":"roster@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    expiry=int(time.time())+3600
    auth={"access_token":encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":actor,"aud":"authenticated","exp":expiry})+".fixture","refresh_token":"fixture","token_type":"bearer","expires_at":expiry,"expires_in":3600,"user":user}
    ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    members=[{"id":uid(i),"display_name":f"Prøvekunde {i:02}","role":"member","active":True,"membership_status":"approved"} for i in range(1,16)]
    assigned=[uid(1),uid(14)]
    profile={**members[0],"id":actor,"display_name":"Syntetisk aktør","role":"member" if role=="coach" else "admin"}
    checkins=[{"id":uid(30),"member_id":uid(15),"status":"submitted","title":"Svar som ventar","questions":["Kva gjekk bra?"],"answers":{"0":"Prøvesvar"},"created_at":"2026-12-01"}, {"id":uid(31),"member_id":uid(7),"status":"pending","title":"Ikkje levert","created_at":"2026-12-01"}]
    program={"id":uid(50),"client_id":uid(14),"status":"active","title":"Syntetisk plan","flow_unlock_mode":"sequence","start_date":"2026-12-01","weeks":2}
    session={"id":uid(60),"program_id":uid(50),"status":"completed","title":"Knebøysteg","session_kind":"training","week_no":1,"day_no":1,"flow_requires_approval":True,"flow_approved":False}
    off, errors, coach_reads, approvals=[],[],[],[]
    receipt_attempts=[]
    def route(r):
        req=r.request; url=urlparse(req.url); name=url.path.rsplit("/",1)[-1]; q=parse_qs(url.query)
        if req.url.startswith(BASE+"/"):return r.continue_()
        if url.hostname!=HOST:off.append(req.url);return r.abort()
        def reply(data,status=200):
            return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","content-range":"*/0"})
        if req.method=="OPTIONS":return reply({})
        if req.method=="HEAD":return reply([])
        single="object" in req.headers.get("accept","")
        if req.method=="POST" and name in ("get_member_workout_leaderboard","get_pt_intake_request_state"):return reply([] if name=="get_member_workout_leaderboard" else "not_requested")
        if req.method=="PATCH" and name=="pt_program_sessions" and q.get("id")==["eq."+uid(60)] and q.get("program_id")==["eq."+uid(50)] and req.post_data_json=={"flow_approved":True}:
            receipt_attempts.append(uid(60))
            if receipt_faults and len(receipt_attempts)==1:return reply({"id":uid(61)})
            if receipt_faults and len(receipt_attempts)==2:return reply(None)
            session["flow_approved"]=True
            approvals.append(uid(60))
            return reply({"id":uid(60)})
        if req.method!="GET":off.append((req.method,req.url));return reply({},403)
        if name=="user":return reply(user)
        if name=="pt_coaches" and role=="coach" and q.get("user_id")==["eq."+actor]:
            return reply({"id":uid(101)} if single else [{"id":uid(101)}])
        if name=="pt_client_assignments":
            return reply([{"member_id":n,"status":"active"} for n in assigned]
                         if role=="coach" and q.get("coach_user_id")==["eq."+actor] and q.get("status")==["eq.active"] else [])
        if name=="profiles":
            if q.get("role")==["eq.member"]:
                if role=="coach":
                    values=next((value for value in q.get("id",[]) if value.startswith("in.(")),"")
                    scope=set(values[4:-1].split(",")) if values.startswith("in.(") else set()
                    coach_reads.append(scope)
                    return reply([m for m in members if m["id"] in scope])
                return reply(members)
            return reply(profile if single else [profile])
        if name=="member_preferences":return reply({"preferred_display_mode":"advanced"} if single else [{"preferred_display_mode":"advanced"}])
        if name=="pt_checkins":return reply({"message":"Prøvefeil"},400) if failed else reply(checkins)
        if name=="pt_programs":return reply([program])
        if name=="pt_program_sessions":return reply([session])
        return reply(None if single else [])
    ctx.route("**/*",route)
    page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(BASE+"/Garasjegym/",wait_until="domcontentloaded")
    page.locator(".gg-pt-home-shortcut").click()
    dialog=page.get_by_role("dialog",name="Vel aktiv PT-kunde")
    search=dialog.get_by_role("searchbox",name="Søk etter kunde")
    expect(dialog.get_by_role("button",name=re.compile("Alle kundar"))).to_contain_text("2" if role=="coach" else "15")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
    assert dialog.get_by_role("button",name=re.compile("Plangodkjenning")).evaluate("(el)=>{const r=el.getBoundingClientRect();return r.width>0&&r.bottom<=innerHeight&&r.height>=44}")
    expect(dialog.locator(".pt2-customer-picker-list > button").first).to_contain_text("Prøvekunde 14")
    status=dialog.get_by_role("button",name=re.compile("Statussvar"))
    plan=dialog.get_by_role("button",name=re.compile("Plangodkjenning"))
    status.click()
    if failed:
        expect(dialog.get_by_text("Dette filteret er ikkje tilgjengeleg no.")).to_be_visible()
        expect(status).to_contain_text("–")
    elif role=="coach":
        expect(dialog.get_by_text("Ingen statussvar ventar på vurdering.")).to_be_visible()
        expect(dialog.get_by_text("Prøvekunde 15",exact=True)).to_have_count(0)
        assert coach_reads and all(scope==set(assigned) for scope in coach_reads),coach_reads
    else:
        search.fill("14")
        expect(dialog.get_by_text("Ingen kundar passar søket.")).to_be_visible()
        search.fill("15")
        dialog.get_by_role("button",name=re.compile("Prøvekunde 15")).click()
        expect(page.get_by_role("region",name="Statussjekkar")).to_contain_text("Svar som ventar")
        page.get_by_role("button",name="Kundearbeidsliste").click()
        expect(status).to_have_attribute("aria-pressed","true")
        expect(search).to_have_value("15")
    if role=="admin" and not failed:
        search.fill("14")
        plan.click()
        expect(search).to_have_value("14",timeout=1200)
        expect(dialog.locator(".pt2-customer-picker-list > button")).to_have_count(1)
        status.click()
        expect(search).to_have_value("14")
        expect(dialog.get_by_text("Ingen kundar passar søket.")).to_be_visible()
        dialog.get_by_role("button",name=re.compile("Alle kundar")).click()
        expect(search).to_have_value("14")
        expect(dialog.locator(".pt2-customer-picker-list > button")).to_have_count(1)
        search.fill("")
    plan.click()
    dialog.get_by_role("button",name=re.compile("Prøvekunde 14")).click()
    expect(page.get_by_role("region",name="Kunden sin treningsplan")).to_contain_text("Syntetisk plan")
    page.get_by_role("navigation",name="Oppfølging for Prøvekunde 14").get_by_role("button",name="Oversikt",exact=True).click()
    queue=page.get_by_role("region",name="Oppfølging på tvers av PT-kundar")
    plan_link=queue.get_by_role("button",name=re.compile("Plangodkjenning"))
    expect(plan_link).to_contain_text("1 kunde")
    status_link=queue.get_by_role("button",name=re.compile("Statussvar"))
    expect(status_link).to_contain_text("Utilgjengeleg" if failed else "0 kundar" if role=="coach" else "1 kunde")
    if failed or role=="coach": expect(status_link).to_be_disabled()
    assert plan_link.evaluate("(el)=>el.getBoundingClientRect().height>=44")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
    plan_link.click()
    expect(plan).to_have_attribute("aria-pressed","true")
    expect(search).to_have_value("")
    expect(dialog.locator(".pt2-customer-picker-list > button")).to_have_count(1)
    dialog.get_by_role("button",name=re.compile("Prøvekunde 14")).click()
    expect(queue).to_have_count(0)
    review=page.get_by_role("article",name="Til vurdering")
    expect(review).to_contain_text("Knebøysteg")
    review.get_by_role("button",name="Opna økta").click()
    sheet=page.get_by_role("dialog",name="Øktmeny: Knebøysteg")
    approve=sheet.get_by_role("button",name="Godkjenn og gå vidare")
    if receipt_faults:
        for _ in range(2):
            approve.click()
            expect(sheet.get_by_role("alert")).to_contain_text("Fekk ikkje stadfesting for denne økta",timeout=3000)
            expect(approve).to_be_enabled()
            expect(review).to_contain_text("Knebøysteg")
            expect(page.get_by_text("Økta er oppdatert.",exact=True)).to_have_count(0)
            assert not approvals and not session["flow_approved"]
    approve.click()
    expect(sheet.get_by_role("button",name="Godkjenn og gå vidare")).to_have_count(0)
    assert approvals==[uid(60)] and len(receipt_attempts)==(3 if receipt_faults else 1)
    sheet.get_by_role("button",name="Lukk").click()
    page.get_by_role("button",name="Kundearbeidsliste").click()
    expect(plan).to_contain_text("0")
    expect(dialog.get_by_text("Ingen plansteg ventar på godkjenning.")).to_be_visible()
    assert not errors and not off,(errors,off)
    print(f"{size} {role} read_failure={failed}: role scope, filters, and exact target passed",flush=True)
    ctx.close()
if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
        if os.getenv("GG_PT_RECEIPT_ONLY")=="1":test(b,(320,568),receipt_faults=True)
        else:
            for size in [(320,568),(390,844),(1280,900)]:test(b,size,receipt_faults=size==(320,568))
            test(b,(390,844),role="coach")
            test(b,(390,844),failed=True)
