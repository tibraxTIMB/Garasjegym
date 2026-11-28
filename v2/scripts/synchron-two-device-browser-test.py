"""Two independent browser contexts, real Synchron panel/client/gateway, loopback fixture only."""
import json,subprocess,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
SERVER="http://127.0.0.1:4183"
OUT=Path("ui-audit-results");OUT.mkdir(exist_ok=True)
def report():
 with urllib.request.urlopen(SERVER+"/report",timeout=3) as r:return json.load(r)
def route_request(route,actor,connection):
 url=route.request.url
 if url==BASE+"/__gg_sync_audit":
  if not connection["online"]:return route.abort()
  req=urllib.request.Request(SERVER+"/dispatch",data=route.request.post_data.encode(),headers={"Content-Type":"application/json","Authorization":"Bearer fixture-"+actor},method="POST")
  with urllib.request.urlopen(req,timeout=5) as r:
   status,body=r.status,r.read()
  # Deliver the actual save to the server but deliberately lose its response.
  if connection.get("lose_save_ack") and json.loads(route.request.post_data).get("op")=="save_result":
   connection["lose_save_ack"]=False
   return route.abort()
  route.fulfill(status=status,content_type="application/json",body=body)
 elif url.startswith(BASE+"/"):route.continue_()
 else:route.abort()
def capture(page,name):page.screenshot(path=str(OUT/("synchron-"+name+".png")))
def active(page,name):expect(page.locator(".timer-active-under-clock b")).to_contain_text(name,timeout=15000)
def role(page,name):expect(page.locator(".timer-phase")).to_have_text(name,timeout=15000)
def correct(page,index,value):
 panel=page.get_by_role("region",name="Mitt resultat")
 panel.get_by_role("button",name="Kontroller / korriger",exact=True).nth(index).click()
 panel.get_by_role("spinbutton",name="Mengd (reps)" if index==0 else "Mengd (m)",exact=True).fill(str(value))
 panel.get_by_label("Korleis veit du mengda?").select_option("confirmed")
 panel.get_by_role("button",name="Stadfest endring",exact=True).click()
 expect(panel.get_by_role("button",name="Stadfest endring",exact=True)).to_have_count(0)
 # Wait for the actual server projection, not optimistic UI.
 expect(panel.locator("article").nth(index).locator(".gg-sync-status b")).to_contain_text(str(value),timeout=15000)
def wait_enabled(button):expect(button).to_be_enabled(timeout=15000)
def wait_revision(page):
 expect(page.get_by_test_id("sync-revision")).to_have_text(str(report()["revision"]),timeout=15000)
def takeover(page,actor):
 wait_revision(page)
 button=page.get_by_role("button",name="Ta over",exact=True)
 wait_enabled(button)
 previous=report()["revision"]
 button.tap()
 role(page,"ARBEID")
 state=report()
 assert state["revision"]==previous+1 and state["active"]==actor,state
 assert state["events"][-1]["type"]=="takeover",state
proc=subprocess.Popen(["node","scripts/synchron-browser-host.mjs"])
try:
 for _ in range(60):
  try:report();break
  except OSError:time.sleep(.1)
 else:raise RuntimeError("Isolated host did not start")
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  a=browser.new_context(viewport={"width":844,"height":390},has_touch=True)
  b=browser.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=1)
  ac,bc={"online":True},{"online":True}
  a.route("**/*",lambda route:route_request(route,"pt",ac))
  b.route("**/*",lambda route:route_request(route,"customer",bc))
  pt=a.new_page();customer=b.new_page();errors=[]
  for page in [pt,customer]:page.on("pageerror",lambda e:errors.append(str(e)))
  try:
   pt.goto(BASE+"/ui-audit.html?screen=synchron-audit&actor=pt")
   customer.goto(BASE+"/ui-audit.html?screen=synchron-audit&actor=customer")
   expect(pt.get_by_text("SYNCHRON · DU STYRER",exact=True)).to_be_visible()
   expect(customer.get_by_text("SYNCHRON · PT STYRER",exact=True)).to_be_visible()
   expect(customer.get_by_role("button",name="Start · ventar på PT")).to_be_disabled()
   pt.get_by_role("button",name="Delta i økta").click()
   expect(customer.get_by_text("1/2 klare",exact=True)).to_be_visible()
   customer.get_by_role("button",name="Delta i økta").click()
   expect(pt.get_by_text("2/2 klare",exact=True)).to_be_visible()
   expect(customer.get_by_text("2/2 klare",exact=True)).to_be_visible()
   capture(pt,"pt-ready");capture(customer,"customer-ready")
   pt.get_by_role("button",name="Start",exact=True).click()
   role(pt,"ARBEID");role(customer,"KVILE")
   active(pt,"Wall Ball Shot · 80 reps");active(customer,"Wall Ball Shot · 80 reps")
   takeover(customer,"audit-customer")
   role(pt,"KVILE")
   assert customer.get_by_role("button",name="Ferdig · neste øving",exact=False).count()==0
   # Test the actual landscape layout without relying on scroll-to-click.
   pt.evaluate("window.scrollTo(0,0)")
   pt.locator(".gg-synchron-panel").scroll_into_view_if_needed()
   bounds=pt.evaluate("""() => {
     const box=s=>document.querySelector(s).getBoundingClientRect().toJSON();
     return {clock:box('.gg-synchron-panel .timer-main-clock'),actions:box('.gg-synchron-panel > .gg-sync-actions'),height:innerHeight,width:innerWidth}
   }""")
   assert bounds["clock"]["top"]>=0 and bounds["clock"]["bottom"]<=bounds["height"],bounds
   assert bounds["actions"]["top"]>=0 and bounds["actions"]["bottom"]<=bounds["height"],bounds
   assert bounds["clock"]["right"]<=bounds["actions"]["left"],bounds
   capture(pt,"pt-running");capture(customer,"customer-running")
   pt.get_by_role("button",name="Pause",exact=True).click()
   role(pt,"PAUSE");role(customer,"PAUSE")
   pt.get_by_role("button",name="Gjenoppta",exact=True).click()
   role(pt,"KVILE");role(customer,"ARBEID")
   bc["online"]=False
   expect(customer.get_by_text("Fråkopla / utdaterte data",exact=True)).to_be_visible(timeout=15000)
   capture(customer,"customer-offline")
   pt.get_by_role("button",name="Ferdig · neste øving (80 reps)",exact=True).click()
   active(pt,"Row · 2000 m")
   bc["online"]=True
   active(customer,"Row · 2000 m")
   expect(customer.get_by_text("Tilkopla",exact=True)).to_be_visible(timeout=15000)
   capture(customer,"customer-reconnected")
   takeover(pt,"audit-pt")
   role(customer,"KVILE")
   takeover(customer,"audit-customer")
   role(pt,"KVILE")
   pt.get_by_role("button",name="Ferdig · fullfør (2000 m)",exact=True).click()
   role(pt,"FERDIG");role(customer,"FERDIG")
   for page in [pt,customer]:
    expect(page.get_by_text("Wall Ball Shot: 80 reps",exact=True)).to_be_visible()
    expect(page.get_by_text("Row: 2000 m",exact=True)).to_be_visible()
   # Explicit synthetic self-reported contributions, not inferred from time.
   # Customer edits while PT commits a different correction. Preserve typed input,
   # require explicit acknowledgement of the updated revision, then submit.
   wait_revision(customer)
   own=customer.get_by_role("region",name="Mitt resultat")
   own.get_by_role("button",name="Kontroller / korriger",exact=True).first.click()
   field=own.get_by_role("spinbutton",name="Mengd (reps)",exact=True)
   field.fill("36")
   own.get_by_label("Korleis veit du mengda?").select_option("confirmed")
   wait_revision(pt);correct(pt,0,44)
   wait_revision(pt);correct(pt,1,1100)
   wait_revision(customer)
   expect(own.get_by_text("Ditt ulagra tal er behalde.",exact=False)).to_be_visible()
   expect(field).to_have_value("36")
   submit=own.get_by_role("button",name="Stadfest endring",exact=True)
   expect(submit).to_be_disabled()
   capture(customer,"customer-concurrent-edit")
   own.get_by_role("button",name="Kontroller mot ny fordeling",exact=True).click()
   expect(field).to_have_value("36")
   submit.click()
   expect(submit).to_have_count(0)
   expect(own.locator("article").first.locator(".gg-sync-status b")).to_contain_text("36")
   wait_revision(customer);correct(customer,1,900)
   for page in [pt,customer]:
    wait_revision(page)
    button=page.get_by_role("button",name="Godkjenn mitt resultat",exact=True)
    wait_enabled(button);button.click()
    expect(page.get_by_role("button",name="Godkjent",exact=True)).to_be_visible(timeout=15000)
   # Commit PT log, drop acknowledgement, then explicitly retry the same save.
   wait_revision(pt)
   ac["lose_save_ack"]=True
   save=pt.get_by_role("button",name="Lagra mitt resultat",exact=True)
   wait_enabled(save);save.click()
   expect(pt.get_by_text("Lagringa er ikkje stadfesta.",exact=False)).to_be_visible(timeout=15000)
   first=report()["logs"]
   assert len(first)==1 and first[0]["actor"]=="audit-pt",first
   first_id=first[0]["workoutId"]
   capture(pt,"pt-lost-ack")
   wait_revision(pt);wait_enabled(save);save.click()
   expect(pt.get_by_text("Lagring stadfesta i treningshistorikken.",exact=True)).to_be_visible(timeout=15000)
   assert [x["workoutId"] for x in report()["logs"]]==[first_id]
   wait_revision(customer)
   save=customer.get_by_role("button",name="Lagra mitt resultat",exact=True)
   wait_enabled(save);save.click()
   expect(customer.get_by_text("Lagring stadfesta i treningshistorikken.",exact=True)).to_be_visible(timeout=15000)
   wait_revision(pt)
   pt.get_by_role("button",name="Kontroller lagring",exact=True).click()
   expect(pt.get_by_text("Lagring stadfesta i treningshistorikken.",exact=True)).to_be_visible(timeout=15000)
   state=report();assert state["phase"]=="finished"
   assert len(state["logs"])==2 and len({x["workoutId"] for x in state["logs"]})==2
   for row in state["logs"]:
    payload=row["payload"]
    assert payload["member_id"]==row["actor"] and payload["score_reps"] is None
    expected=[44,1100] if row["actor"]=="audit-pt" else [36,900]
    assert [r["amount"] for r in payload["result_data"]["synchron_result"]["rows"]]==expected
    assert not payload["exercises"]
   assert len(state["invitations"])==1
   assert any(x["op"]=="save_result" and x["actor"]=="audit-pt" and x["duplicate"] for x in state["attempts"]),state
   assert state["logs"][0]["workoutId"]==first_id
   assert not errors,errors
   capture(pt,"pt-result");capture(customer,"customer-result")
   (OUT/"synchron-two-device-report.json").write_text(json.dumps({"passed":True,"fixture":state,"browserErrors":errors},indent=2))
  except Exception:
   capture(pt,"pt-failure");capture(customer,"customer-failure")
   state=report();(OUT/"synchron-two-device-failure.json").write_text(json.dumps(state,indent=2));print("SERVER STATE",json.dumps(state),flush=True)
   print("PT",pt.locator("body").inner_text()[:3000],"CUSTOMER",customer.locator("body").inner_text()[:3000],errors,flush=True)
   raise
  finally:a.close();b.close();browser.close()
finally:
 proc.terminate();proc.wait(timeout=10)
print("SYNCHRON two independent contexts: shared progress, role control, reconnect, separate approved results and idempotent fixture save passed.")
