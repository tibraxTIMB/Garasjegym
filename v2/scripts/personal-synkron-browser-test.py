"""Single-device Synkron AMRAP saves one signed-in athlete's result, never two."""
from playwright.sync_api import expect, sync_playwright

BASE="http://127.0.0.1:4173"
DRAFT="garasjegym.workout-draft.v1.demo-member"
WRITE="gg.audit.frontdienst.writes"
with sync_playwright() as pw:
 for width,height in [(390,844),(844,390)]:
  browser=pw.chromium.launch()
  context=browser.new_context(viewport={"width":width,"height":height},has_touch=True)
  off=[]
  def route(r):
   if r.request.url.startswith(BASE+"/"):return r.continue_()
   off.append(r.request.url);r.abort()
  context.route("**/*",route)
  page=context.new_page()
  errors=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  page.clock.install()
  try:
   page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training&launch=acta")
   page.get_by_role("button",name="Tilpass økta før start",exact=True).click(timeout=15000)
   review=page.get_by_role("region",name="Gjennomgang før start")
   expect(review.get_by_role("button",name="Tren med partnar · YGIG",exact=True)).to_be_visible()
   review.get_by_role("button",name="Tren med partnar · Synkron",exact=True).click()
   stage=page.locator(".gg-live-timer")
   expect(stage.get_by_text("AMRAP · Synkron",exact=True)).to_be_visible()
   expect(stage.get_by_role("region",name="Aktuelle partnarroller")).to_have_count(0)
   page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').source?.personal_synkron===true",arg=DRAFT)
   stage.get_by_role("button",name="Tilpass økta før start",exact=True).click()
   review.get_by_role("button",name="Opne treningstimer",exact=True).click()
   expect(stage.get_by_text("AMRAP · Synkron",exact=True)).to_have_count(0)
   page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').source?.personal_synkron===false",arg=DRAFT)
   assert page.evaluate("k=>localStorage.getItem(k)",WRITE) is None
   stage.get_by_role("button",name="Tilpass økta før start",exact=True).click()
   review.get_by_role("button",name="Tren med partnar · Synkron",exact=True).click()
   page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').source?.personal_synkron===true",arg=DRAFT)
   page.reload()
   expect(stage.get_by_text("AMRAP · Synkron",exact=True)).to_be_visible()
   stage.get_by_role("button",name="Start no",exact=True).click()
   page.clock.fast_forward(15000)
   stage.get_by_role("button",name="RUNDE FULLFØRT",exact=True).click()
   page.clock.fast_forward(300000)
   stage.get_by_role("button",name="Før resultat",exact=True).click()
   result=page.locator(".gg-acta-result")
   expect(result.get_by_text("Synkron · registrer berre ditt eige resultat. Partnaren lagrar sjølv.",exact=True)).to_be_visible()
   result.get_by_role("button",name="Lagre økt",exact=True).click()
   page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'[]').length===1",arg=WRITE)
   [row]=page.evaluate("k=>JSON.parse(localStorage.getItem(k))",WRITE)
   payload=row["payload"];data=payload["result_data"]
   assert payload["member_id"]=="demo-member" and payload["source_wod_id"]=="audit-acta-score",payload
   assert data["personal_partner"]["mode"]=="Synkron" and data["participation_verified"]=="partner" and data["session_adapted"] is True,data
   assert data["completed_rounds"]==1 and not data.get("samspel_blocks") and not data.get("personal_ygig"),data
   assert not off and not errors,(off,errors)
   print(f"{width}×{height}: Synkron selection, reload, round and one own marked save passed")
  except Exception:
   print(page.locator("body").inner_text()[-6000:],errors,off,flush=True)
   raise
  finally:
   context.close()
   browser.close()
