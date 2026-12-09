"""Actual single-device YGIG EMOM plus one isolated synthetic save; never connects to production."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
DRAFT="garasjegym.workout-draft.v1.demo-member"
OUT=Path("ui-audit-results");OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(390,844),(844,390)]:
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
  ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
  page=ctx.new_page();errors=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  page.clock.install()
  try:
   page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=paired",wait_until="domcontentloaded")
   navigations=[]
   page.on("framenavigated",lambda frame:navigations.append(frame.url) if frame==page.main_frame else None)
   page.get_by_role("button",name="Opne treningstimer",exact=True).click()
   expect(page.get_by_text("Valfritt oppvarmingsforslag",exact=True)).to_be_attached()
   expect(page.get_by_role("button",name="Start hovudøkta",exact=True)).to_have_count(0)
   expect(page.locator(".engine-timer")).to_be_visible(timeout=15000)
   if not page.locator(".gg-live-timer").is_visible():
    page.get_by_role("button",name="Stor klokke",exact=True).click()
   live=page.locator(".gg-live-timer")
   live.get_by_role("group",name="Startdosering P1").get_by_role("button",name="RX",exact=True).click()
   live.get_by_role("group",name="Startdosering P2").get_by_role("button",name="Foundation",exact=True).click()
   live.get_by_role("button",name="Start no",exact=True).first.click()
   page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.running===true",arg=DRAFT)
   level=live.locator(".gg-current-doses .gg-paired-active-level")
   expect(level).to_have_text("P1 · RX")
   expect(live.locator(".gg-current-doses")).to_contain_text("Bench press")
   expect(live.locator(".gg-current-doses")).to_contain_text("6")
   page.clock.fast_forward(61000)
   expect(level).to_have_text("P2 · Foundation")
   expect(live.locator(".gg-current-doses")).to_contain_text("Bench press")
   expect(live.locator(".gg-current-doses")).to_contain_text("2")
   page.screenshot(path=str(OUT/f"ygig-{w}-second-slot.png"))
   page.clock.fast_forward(60000)
   expect(level).to_have_text("P1 · RX")
   expect(live.locator(".gg-current-doses")).to_contain_text("Dips")
   live.get_by_role("button",name="Avslutt",exact=True).click()
   dialog=page.get_by_role("dialog",name="Stadfest avslutning")
   expect(dialog).to_be_visible()
   # The previous Locator.click hung during its automatic scroll-into-view.
   # Check actual viewport and hit target before sending a physical touch.
   def tap_visible(button):
    expect(button).to_be_visible()
    expect(button).to_be_enabled()
    page.clock.run_for(100)
    hit=button.evaluate("""e=>{
      const r=e.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
      const target=document.elementFromPoint(x,y);
      return {x,y,width:r.width,height:r.height,inViewport:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,hit:!!target&&(target===e||e.contains(target)),target:target?.outerHTML?.slice(0,400)}
    }""")
    print("YGIG CONFIRM HIT",w,h,hit,flush=True)
    assert hit['inViewport'] and hit['hit'] and hit['height']>=44,hit
    page.touchscreen.tap(hit['x'],hit['y'])
   # Cancel must keep the running session and allow the same confirmation again.
   tap_visible(dialog.get_by_role("button",name="Avbryt · tilbake til klokka",exact=True))
   expect(dialog).to_have_count(0)
   page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'{}').timerSnapshot?.running===true",arg=DRAFT)
   live.get_by_role("button",name="Avslutt",exact=True).click()
   expect(dialog).to_be_visible()
   page.screenshot(path=str(OUT/f"ygig-{w}-confirmation.png"))
   tap_visible(dialog.get_by_role("button",name="Avslutt · resultat",exact=True))
   expect(dialog).to_have_count(0)
   result=page.get_by_role("region",name="YGIG EMOM – individuelle bidrag")
   expect(result).to_be_visible()
   p1=result.locator("details").filter(has=page.get_by_text("Utøvar 1",exact=True))
   p2=result.locator("details").filter(has=page.get_by_text("Utøvar 2",exact=True))
   expect(p1.get_by_role("button",name="RX",exact=True)).to_have_attribute("aria-pressed","true")
   p2.locator("summary").click()
   expect(p2.get_by_role("button",name="Foundation",exact=True)).to_have_attribute("aria-pressed","true")
   for actor,row,reps in [(1,p1,"6"),(2,p2,"2")]:
    row.get_by_role("button",name=f"Hent plan · {reps} reps/intervall",exact=True).first.click()
    expect(row.locator(f'[data-result-field="samspel-{actor}-paired-0"]')).to_have_value("1")
    expect(row.locator(f'[data-result-field="samspel-{actor}-paired-reps-0"]')).to_have_value(reps)
    expect(row.locator(f'[data-result-field="samspel-{actor}-paired-2"]')).to_have_count(0)
    expect(row.get_by_text("Air Squat · Ikkje nådd",exact=True)).to_be_visible()
    expect(row.get_by_role("button",name=f"Hent plan · {reps} reps/intervall",exact=True)).to_have_count(1)
   assert page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')") is None
   save=page.get_by_role("button",name="Lagre økt",exact=True)
   expect(save).to_be_enabled()
   save.click()
   page.wait_for_function("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]').length===1")
   expect(page.get_by_text("Økta er lagra i treningsloggen.",exact=False)).to_be_visible()
   writes=json.loads(page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')"))
   assert len(writes)==1 and page.evaluate("localStorage.getItem('gg.audit.frontdienst.attempts')")== "1",writes
   payload=writes[0]["payload"]
   assert payload["member_id"]=="demo-member" and payload["source_wod_id"]=="audit-paired",payload
   assert payload["format"]=="EMOM" and payload["title"]=="Audit YGIG EMOM" and payload.get("save_token"),payload
   rd=payload["result_data"]
   rows=rd["samspel"]["participant_results"]
   assert [(r["slot"],r["prescription_level"],r["paired_intervals"],r["paired_reps"]) for r in rows]==[
    (1,"rx",[1,None,None],[6,None,None]),(2,"foundation",[1,None,None],[2,None,None])
   ],rows
   assert all("member_id" not in r and "user_id" not in r for r in rows),rows
   print("YGIG synthetic save receipt:",(w,h),payload["member_id"],payload["source_wod_id"],[(r["slot"],r["paired_reps"][0]) for r in rows],flush=True)
   assert not navigations,("unexpected navigation during active session",navigations)
   assert not errors,errors
   page.screenshot(path=str(OUT/f"ygig-{w}-partial-result.png"))
  except Exception:
   print("YGIG NAVIGATION",locals().get("navigations",[]),flush=True)
   page.screenshot(path=str(OUT/f"ygig-{w}-failure.png"))
   print("YGIG DIAGNOSTIC",w,h,page.locator("body").inner_text()[:4000],errors,flush=True);raise
  finally:ctx.close()
 browser.close()
print("YGIG browser: separate start levels, two athletes on same exercise, next movement and partial result passed.")
