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
    ctx=browser.new_context(is_mobile=True,has_touch=True,viewport=dict(width=size[0],height=size[1]),service_workers="block")
    actor=uid(100)
    user={"id":actor,"aud":"authenticated","role":"authenticated","email":"roster@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
    expiry=int(time.time())+3600
    auth={"access_token":encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":actor,"aud":"authenticated","exp":expiry})+".fixture","refresh_token":"fixture","token_type":"bearer","expires_at":expiry,"expires_in":3600,"user":user}
    ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(auth))+")")
    members=[{"id":uid(i),"display_name":f"Prøvekunde {i:02}","role":"member","active":True,"membership_status":"approved"} for i in range(1,16)]
    assigned=[uid(1),uid(14)]
    profile={**members[0],"id":actor,"display_name":"Testbrukar","role":"admin" if role=="admin" else "member"}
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
        if name=="member_preferences":return reply({"preferred_display_mode":("simple" if size[0]==390 else "advanced")} if single else [{"preferred_display_mode":("simple" if size[0]==390 else "advanced")}])
        if name=="member_builder_access" and role=="member":return reply({"member_id":actor} if single else [{"member_id":actor}])
        if name=="pt_checkins":return reply({"message":"Prøvefeil"},400) if failed else reply(checkins)
        if name=="pt_programs":return reply([program])
        if name=="pt_program_sessions":return reply([session])
        return reply(None if single else [])
    ctx.route("**/*",route)
    page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(BASE+"/Garasjegym/",wait_until="domcontentloaded")
    page.set_default_timeout(5000)
    page.locator('.app-mobile-nav').wait_for(state="attached")
    page.locator("#gg-startup").wait_for(state="detached",timeout=10000)
    return page
if __name__=='__main__':
 with sync_playwright() as p:
    import shutil,traceback
    b=p.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
    issues=[]
    for width,role in [(360,'member'),(390,'member'),(320,'basic'),(430,'admin'),(820,'member')]:
      def shot(name):
        q.wait_for_timeout(500)
        q.screenshot(path=f'shots/{name}-{width}.png')
        print(name,width,q.locator('body').inner_text()[:130],q.evaluate("document.documentElement.scrollWidth"))
        if q.evaluate("document.documentElement.scrollWidth>innerWidth+2"):issues.append((width,name,'overflow'))
      try:
        q=test(b,(width,800 if width<500 else 1060),role)
        shot('home')
        if (q.locator('.gg-own-build').count()>0)!=(role=='member'):issues.append((width,'access'))
        if role=='member' and q.locator('.gg-own-build').count():
            q.locator('.gg-own-build').click()
            shot('builder')
        nav=q.locator('.app-mobile-nav-item--start')
        if nav.is_visible():nav.click()
        else:q.goto(BASE+'/Garasjegym/');q.locator('.app-mobile-nav-item--start').click()
        shot('train')
        if width==360:
            btn=q.get_by_text('Fri trening',exact=True).first
            if btn.is_visible():
              btn.click();shot('free')
      except Exception as ex:
        traceback.print_exc();issues.append((width,role,str(ex)[:100]))
      ctx=b.new_context(viewport={'width':width,'height':780},is_mobile=True)
      ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
      q=ctx.new_page()
      for n in ['flow','card']:
        q.goto(BASE+'/ui-audit.html?screen='+n)
        shot(n)
        if n=="flow":
          assert q.locator(".gg-flow-level-buttons button").evaluate_all("bs=>bs.length===4 && bs.every(b=>b.scrollWidth<=b.clientWidth+1)")
          q.locator(".gg-result-discard").click()
          q.get_by_text("Ja, forkast",exact=True).wait_for(timeout=2500)
          q.get_by_text("Avbryt",exact=True).click()
        if not q.locator('[role=dialog],dialog').count():issues.append((width,n,'missing'))
    print(issues)
    assert not issues
