"""QA only: exercise the exact 905c8521 app with two isolated synthetic roles.

Run from v2 after installing locked dependencies:
  VITE_SUPABASE_URL=https://formwerk-audit.supabase.test VITE_SUPABASE_ANON_KEY=synthetic-only npm run build
  npm run preview -- --host 127.0.0.1 --port 4371
  FORM_PORT=4371 FORM_CHROME=/path/to/chromium python3 scripts/stufenwerk-coach-member-browser-test.py

Result on 905c8521: both scoped starts at level zero and member reload passed;
simulated first denial produced no false success, and the WOD chooser targeted
the same member. Requests use only the local app and intercepted .test fixtures.
No authorization or persistence on the production service was exercised.
"""
import base64
import datetime as dt
import json
import os
import re
import time
from urllib.parse import parse_qs,urlparse
from playwright.sync_api import sync_playwright,expect

ORIGIN="http://127.0.0.1:"+os.getenv("FORM_PORT","4371")
TARGET="formwerk-audit.supabase.test"
COACH="00000000-0000-4000-8000-000000000001"
MEMBER="00000000-0000-4000-8000-000000000002"
OTHER="00000000-0000-4000-8000-000000000003"
PLAN="00000000-0000-4000-8000-000000000004"
WORKOUT="00000000-0000-4000-8000-000000000005"
ASSIGN="00000000-0000-4000-8000-000000000006"
NOW=dt.datetime(2026,12,9,12,45,tzinfo=dt.timezone.utc)
SAVED={}
CALLS=[]
OFF=[]
UNEXPECTED=[]
def encode(val):return base64.urlsafe_b64encode(json.dumps(val).encode()).decode().rstrip("=")
def profile(uid,name):return {"id":uid,"role":"member","display_name":name,"membership_status":"approved","active":True}
PROFILES={COACH:profile(COACH,"Isolert trenar"),MEMBER:profile(MEMBER,"Testkunde for Introkurs"),OTHER:profile(OTHER,"Ikkje tildelt kunde")}
WOD={"id":WORKOUT,"name":"Syntetisk AMRAP","format":"AMRAP","category":"main","duration_minutes":8,"movements":"5 Air squat","is_published":True,"is_archived":False,"timer_settings":{"workout_schema":{"format":"AMRAP","duration_seconds":480,"items":[{"exercise_name":"Air squat","reps":5}]}}}
PROGRAM={"id":PLAN,"client_id":MEMBER,"title":"Syntetisk Introkurs","status":"active","program_type":"intro","weeks":2,"start_date":"2026-12-07","archived_at":None,"flow_unlock_mode":"open"}
SESSIONS=[{"id":"intro-"+str(i),"program_id":PLAN,"title":"Introkurs "+str(i),"status":"completed" if i==1 else "planned","sequence_no":i,"week_no":1,"day_no":i,"session_kind":"training","estimated_minutes":25,"archived_at":None,"wod_id":WORKOUT} for i in [1,2]]
INJECT_FOREIGN={"member_id":OTHER,"concept_id":"snatch","concept_version":1,"assessed_level":4,"assessed_by":COACH,"assessed_at":"2026-12-09T12:45:00Z"}

def surface(browser,actor,w):
 ctx=browser.new_context(viewport={"width":w,"height":844},locale="nn-NO",timezone_id="Europe/Oslo",service_workers="block")
 user={"id":actor,"aud":"authenticated","role":"authenticated","email":"synthetic@example.test","created_at":"2026-01-01T00:00:00Z","app_metadata":{"provider":"email"},"user_metadata":{},"identities":[]}
 exp=int(max(time.time(),NOW.timestamp()))+3600
 token=encode({"alg":"HS256","typ":"JWT"})+"."+encode({"sub":actor,"aud":"authenticated","role":"authenticated","exp":exp})+".fixture"
 session={"access_token":token,"refresh_token":"fixture","token_type":"bearer","expires_in":3600,"expires_at":exp,"user":user}
 ctx.add_init_script("localStorage.setItem('sb-formwerk-audit-auth-token',"+json.dumps(json.dumps(session))+")")
 browser_errors=[]
 def handle(r):
  req=r.request;u=urlparse(req.url)
  if req.url.startswith(ORIGIN+"/"):return r.continue_()
  if u.hostname!=TARGET:OFF.append(req.url);return r.abort()
  def reply(data,status=200):
   return r.fulfill(status=status,content_type="application/json",body=json.dumps(data),
    headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,HEAD,POST,OPTIONS","access-control-expose-headers":"content-range","content-range":"*/0"})
  if req.method=="OPTIONS":return reply({})
  if req.method=="HEAD":return reply([])
  q=parse_qs(u.query);name=u.path.rsplit("/",1)[-1];single="object" in req.headers.get("accept","")
  if req.method=="POST" and name=="get_member_workout_leaderboard":return reply([])
  if req.method=="POST" and name=="get_pt_intake_request_state":return reply("not_requested")
  if req.method=="POST" and name=="pt_skill_progress":
   data=req.post_data_json
   CALLS.append(("write",actor,data,q))
   expected={"member_id":MEMBER,"concept_version":1,"assessed_by":COACH,"assessed_level":0}
   if actor!=COACH or not all(data.get(k)==v for k,v in expected.items()) or data.get("concept_id") not in ("wall-handstand","pullup"):
    UNEXPECTED.append(("foreign insert",actor,data));return reply({"message":"Isolert tilgang avslått","code":"42501"},403)
   key=(MEMBER,data["concept_id"])
   if key in SAVED:
    UNEXPECTED.append(("duplicate insert",actor,data));return reply({"message":"Duplikat","code":"23505"},409)
   if len([c for c in CALLS if c[0]=="write"])==1:
    return reply({"message":"Isolert RLS-avslag for første forsøk","code":"42501"},403)
   stored={**data,"assessed_at":"2026-12-09T12:45:00Z"}
   SAVED[key]=stored
   return reply(stored if single else [stored],201)
  if req.method!="GET":UNEXPECTED.append((actor,req.method,u.path));return reply({},403)
  if name=="user":return reply(user)
  if name=="profiles":
   if q.get("role")==["eq.member"]:
    if actor==COACH and "in.("+MEMBER+")" in q.get("id",[]):
     CALLS.append(("roster",actor,q));return reply([PROFILES[MEMBER]])
    return reply([])
   row=PROFILES[actor];return reply(row if single else [row])
  if name=="pt_coaches":
   if actor==COACH and q.get("user_id")==["eq."+COACH] and q.get("is_active")==["eq.true"]:return reply({"id":"synthetic-coach"} if single else [{"id":"synthetic-coach"}])
   return reply(None if single else [])
  if name=="pt_client_assignments":
   if actor==COACH and q.get("coach_user_id")==["eq."+COACH] and q.get("status")==["eq.active"]:return reply([{"member_id":MEMBER,"status":"active"}])
   return reply([])
  if name=="member_preferences":
   row={"preferred_display_mode":"simple" if actor!=COACH else "advanced","super_simple_mode":actor!=COACH}
   return reply(row if single else [row])
  if name=="pt_programs":
   return reply([PROGRAM] if (actor==COACH and not q.get("client_id")) or (actor==MEMBER and q.get("client_id")==["eq."+MEMBER]) else [])
  if name=="pt_program_sessions":
   owner_query="in.("+PLAN+")" in q.get("program_id",[]) or q.get("program_id")==["eq."+PLAN]
   return reply(SESSIONS if actor==COACH or actor==MEMBER and owner_query else [])
  if name=="pt_skill_progress":
   CALLS.append(("read",actor,q))
   if q.get("member_id")==["eq."+MEMBER] and q.get("concept_version")==["eq.1"] and actor in (COACH,MEMBER):
    rows=list(SAVED.values())
    if actor==MEMBER and rows:rows+=[INJECT_FOREIGN]
    return reply(rows)
   return reply([])
  if name=="pt_wod_assignments":
   if q.get("member_id")==["eq."+MEMBER] and actor in (COACH,MEMBER):
    return reply([{"id":ASSIGN,"member_id":MEMBER,"wod_id":WORKOUT,"status":"assigned","due_date":"2026-12-13","wods":WOD}])
   return reply([])
  if name=="wods":return reply(WOD if single else [WOD])
  if name=="wod_daily_schedules":
   if q.get("scheduled_date",[""])[0].startswith("eq."):return reply({"wod_id":WORKOUT,"scheduled_date":"2026-12-09","wods":WOD})
   return reply([])
  return reply(None if single else [])
 ctx.route("**/*",handle)
 page=ctx.new_page();page.on("pageerror",lambda error:browser_errors.append(str(error)));page.clock.set_fixed_time(NOW)
 page.goto(ORIGIN+"/Garasjegym/",wait_until="domcontentloaded")
 return ctx,page,browser_errors

with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv("FORM_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage"])
 m,member,m_errors=surface(browser,MEMBER,390)
 c,coach,c_errors=surface(browser,COACH,390)
 deck=member.get_by_role("region",name="Di treningsoversikt")
 if deck.count()==0:deck=member.locator(".gg-reference-dashboard")
 expect(deck.get_by_role("button",name=re.compile("Introkurs.*Syntetisk Introkurs"))).to_be_visible()
 expect(deck.get_by_role("button",name=re.compile("Progresjon"))).to_have_count(0)
 expect(member.locator(".gg-pt-home-shortcut")).to_have_count(0)
 coach.locator(".gg-pt-home-shortcut").click()
 roster=coach.get_by_role("dialog",name="Vel aktiv PT-kunde")
 expect(roster.get_by_role("button",name=re.compile("Testkunde for Introkurs"))).to_be_visible()
 expect(roster.get_by_text("Ikkje tildelt kunde")).to_have_count(0)
 roster.get_by_role("button",name=re.compile("Testkunde for Introkurs")).click()
 nav=coach.get_by_role("navigation",name="Oppfølging for Testkunde for Introkurs")
 expect(nav).to_be_visible()
 expect(coach.get_by_role("region",name="Plan og programmering").get_by_role("heading",name="Syntetisk Introkurs")).to_be_visible()
 skill=coach.get_by_role("region",name="Ferdigheitsprogresjon")
 skill.get_by_role("button",name="Start ny progresjon",exact=True).click()
 skill.get_by_role("button",name=re.compile("handstand",re.I)).click()
 expect(skill.get_by_role("group",name="Vurdert nivå").get_by_role("button",name="Start",exact=True)).to_have_attribute("aria-pressed","true")
 skill.get_by_role("button",name="Start progresjon",exact=True).click()
 expect(skill.get_by_role("alert")).to_contain_text("Vurderinga vart ikkje lagra")
 assert not SAVED
 expect(skill.locator(".gg-skill-progress-row")).to_have_count(0)
 print("DENIED synthetic save: visible error, no state written and no false level row",flush=True)
 skill.get_by_role("button",name="Start progresjon",exact=True).click()
 expect(skill.locator(".gg-skill-progress-row")).to_have_count(1)
 expect(skill.get_by_text("Aktiv progresjon · ingen steg godkjende",exact=False)).to_have_count(1)
 skill.get_by_role("button",name=re.compile("Strict pull-up")).click()
 expect(skill.get_by_role("group",name="Vurdert nivå").get_by_role("button",name="Start",exact=True)).to_have_attribute("aria-pressed","true")
 skill.get_by_role("button",name="Start progresjon",exact=True).click()
 expect(skill.locator(".gg-skill-progress-row")).to_have_count(2)
 expect(skill.get_by_text("Aktiv progresjon · ingen steg godkjende",exact=False)).to_have_count(2)
 expect(coach.get_by_role("region",name="Plan og programmering").get_by_role("heading",name="Syntetisk Introkurs")).to_be_visible()
 coach.get_by_role("region",name="Neste handling").get_by_role("button",name="Tildel WOD",exact=True).click()
 picker=coach.get_by_role("dialog",name="Tildel WOD til Testkunde for Introkurs")
 expect(picker).to_be_visible()
 expect(picker).not_to_contain_text("Ikkje tildelt kunde")
 picker.get_by_role("button",name="Lukk tildeling",exact=True).click()
 member.reload(wait_until="domcontentloaded")
 expect(deck.get_by_role("button",name=re.compile("Introkurs.*Syntetisk Introkurs"))).to_be_visible()
 for title,level in [("handstand","0 av 6"),("Strict pull-up","0 av 5")]:
  button=deck.get_by_role("button",name=re.compile("Progresjon.*"+title,re.I))
  expect(button).to_contain_text(level)
 expect(deck.get_by_role("button",name=re.compile("Progresjon"))).to_have_count(2)
 expect(deck.locator(".gg-dash-focus")).not_to_contain_text("snatch")
 expect(member.get_by_role("article",name="Neste PT-økt")).to_contain_text("Introkurs 2")
 assert set(SAVED)=={(MEMBER,"wall-handstand"),(MEMBER,"pullup")} and all(x["assessed_level"]==0 for x in SAVED.values())
 assert all(x.get("select")==["member_id,concept_id,concept_version,assessed_level,assessed_at"] for op,actor,data,*args in CALLS if op=="write" for x in args)
 assert any(x[0]=="read" and x[1]==MEMBER and x[2].get("member_id")==["eq."+MEMBER] and x[2].get("concept_version")==["eq.1"] for x in CALLS)
 assert any(x[0]=="roster" for x in CALLS)
 assert not UNEXPECTED and not OFF and not c_errors and not m_errors,(UNEXPECTED,OFF,c_errors,m_errors)
 print("ACCEPTED: two exact level-zero writes for the selected customer; Intro and next plan session retained; member refresh sees both, foreign assessment suppressed; exact-customer WOD picker opens; no real traffic",flush=True)
 c.close();m.close()
