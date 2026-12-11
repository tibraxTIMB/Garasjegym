"""A composite Double EMOM stopped before the first swap records each reached track."""
import os
from playwright.sync_api import expect, sync_playwright

BASE="http://127.0.0.1:"+os.environ.get("ACTA_PORT","4173")
DRAFT="garasjegym.workout-draft.v1.demo-member"
WRITE="gg.audit.frontdienst.writes"
FORMAT="Samansett økt"
slots=[("double","Push-up"),("double","Air squat"),("later","Sit-up")]
items=[dict(block_id=block,exercise_name=name,reps=8,sort_order=i) for i,(block,name) in enumerate(slots)]
config=dict(version=2,mode="parallel_round_swap",main_track="double_emom",participant_count=2,individual_scores=True,switch_rule="time",switch_seconds=60,duration_seconds=240,tracks=["Push-up","Air squat"])
blocks=[dict(id="double",title="Double EMOM",format="EMOM",minutes=4,emomIntervalSeconds=60,scoreMode="none",samspel=config),dict(id="later",title="Neste del",format="AMRAP",minutes=3,scoreMode="rounds")]
source=dict(id="audit-double-composite",name="Double EMOM + AMRAP",format=FORMAT,duration_minutes=7,timer_settings=dict(workout_schema=dict(format=FORMAT,items=items,wod_engine=dict(version=2,participation="partner",participant_count=2,blocks=blocks))))
draft=dict(version=1,memberId="demo-member",mode="active",saveToken="10000000-0000-4000-8000-000000000078",title=source["name"],format=FORMAT,sessionPrepared=True,source=source,items=[dict(**item,key=str(i),sets=[dict(reps="",load_kg="",height_cm="",time_text="",time_seconds="")],rowValue="",rowUnit="m") for i,item in enumerate(items)])

with sync_playwright() as pw:
 for w,h in [(390,844),(844,390)]:
  browser=pw.chromium.launch()
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
  page=ctx.new_page();errors=[];off=[]
  def route(r):
   if r.request.url.startswith(BASE+"/"):return r.continue_()
   off.append(r.request.url);return r.abort()
  ctx.route("**/*",route)
  page.on("pageerror",lambda error:errors.append(str(error)))
  page.set_default_timeout(7000)
  page.set_default_navigation_timeout(12000)
  try:
   page.goto(BASE+"/ui-audit.html",wait_until="domcontentloaded")
   page.evaluate("([k,d])=>localStorage.setItem(k,JSON.stringify(d))",[DRAFT,draft])
   page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training",wait_until="domcontentloaded")
   stage=page.locator(".gg-live-timer")
   if not stage.is_visible():page.get_by_role("button",name="Stor klokke",exact=True).click(timeout=8000)
   stage.get_by_role("button",name="Start no",exact=True).click()
   page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.elapsed>=1",arg=DRAFT)
   expect(stage.locator(".gg-samspel-live")).to_contain_text("Push-up")
   expect(stage.locator(".gg-samspel-live")).to_contain_text("Air squat")
   stage.get_by_role("button",name="Pause",exact=True).click()
   stage.get_by_role("button",name="Avslutt heile økta",exact=True).click(timeout=6000)
   page.get_by_role("dialog").get_by_role("button",name="Avslutt · før resultat",exact=True).click()
   result=page.locator(".gg-acta-result")
   expect(result).to_be_visible()
   result.get_by_role("button",name="Gå til resultatkontroll",exact=True).click()
   a=result.locator('[data-result-field="samspel-block-double-1-trackA"]')
   b=result.locator('[data-result-field="samspel-block-double-2-trackB"]')
   expect(a).to_be_visible();expect(b).to_be_visible()
   expect(result.get_by_text("A · Push-up · 1 mogleg intervall",exact=True)).to_be_visible()
   expect(result.get_by_text("B · Air squat · 1 mogleg intervall",exact=True)).to_be_visible()
   expect(result.locator(".gg-paired-not-reached")).to_have_count(2)
   expect(result.locator('[data-result-field="samspel-block-double-1-trackB"]')).to_have_count(0)
   expect(result.locator('[data-result-field="samspel-block-double-2-trackA"]')).to_have_count(0)
   a.fill("1");b.fill("0")
   page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').blockScores?.['samspel:double']?.participants?.[2]?.trackB==='0'",arg=DRAFT)
   page.reload()
   expect(a).to_have_value("1");expect(b).to_have_value("0")
   result.get_by_role("button",name="Lagre økt",exact=True).click()
   page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'[]').length===1",arg=WRITE)
   [row]=page.evaluate("k=>JSON.parse(localStorage.getItem(k))",WRITE)
   data=row["payload"]["result_data"]
   [part]=data["samspel_blocks"]
   assert data["participation_verified"]=="team" and data["completed"] is False and part["completed"] is False,data
   assert part["distance"] is None and part["calories"] is None and row["payload"]["member_id"]=="demo-member",row
   assert [(r["slot"],r["track_a_intervals"],r["track_b_intervals"]) for r in part["samspel"]["participant_results"]]==[(1,1,None),(2,None,0)],part
   assert not errors and not off,(errors,off)
   print(f"{w}×{h}: Double EMOM abort, only reached tracks, reload and one team result passed")
  except Exception:
   print(page.locator("body").inner_text(timeout=2000)[-6500:],errors,off,flush=True)
   raise
  finally:
   ctx.close();browser.close()
