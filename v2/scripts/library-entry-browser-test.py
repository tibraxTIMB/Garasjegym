"""Actual WOD library -> local launch or single appointment, isolated demo backend."""
import json
from datetime import date,timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
OUT=Path("ui-audit-results");OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(390,844),(844,390)]:
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
  ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
  page=ctx.new_page();errors=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  try:
   page.goto(BASE+"/ui-audit.html?scenario=audit-library-entry&screen=library-entry")
   card=page.get_by_role("button",name="Opna WOD-kort: Stålsnakke · 12 min",exact=True)
   card.click(timeout=15000)
   page.get_by_role("button",name="Tren no",exact=True).click()
   expect(page.get_by_test_id("library-launch")).to_have_text("demo-wod")
   expect(page.get_by_role("dialog",name="Tren no",exact=True)).to_have_count(0)
   page.get_by_role("button",name="Handlingar: Stålsnakke · 12 min",exact=True).click()
   actions=page.get_by_role("dialog",name="Handlingar for Stålsnakke · 12 min",exact=True)
   actions.get_by_role("button",name="Fellesøkt med andre",exact=True).click()
   dialog=page.get_by_role("dialog",name="Tren no",exact=True)
   expect(dialog.get_by_role("button",name="Fellesøkt med andre",exact=True)).to_be_disabled()
   expect(dialog.get_by_text("Synkronisering krev ein publisert, støtta Chipper med éin del.",exact=True)).to_be_visible()
   dialog.get_by_role("button",name="Lukk",exact=True).click()
   card.click()
   page.get_by_role("button",name="Planlegg",exact=True).click()
   dialog=page.get_by_role("dialog",name="Planlegg trening",exact=True)
   expect(dialog.get_by_role("button",name="Opprett PT-avtale")).to_be_disabled()
   customer=dialog.get_by_role("group",name="Kven trenar du med?",exact=True)
   expect(customer.get_by_role("button",name="Demomedlem med eit langt visningsnamn",exact=True)).to_have_attribute("aria-pressed","false")
   customer.get_by_role("button",name="Demomedlem med eit langt visningsnamn",exact=True).tap()
   expect(customer.get_by_role("button",name="Demomedlem med eit langt visningsnamn",exact=True)).to_have_attribute("aria-pressed","true")
   future=(date.today()+timedelta(days=3)).isoformat()
   dialog.get_by_label("Dato",exact=True).fill(future)
   dialog.get_by_label("Klokkeslett",exact=True).fill("17:30")
   durations=dialog.get_by_role("group",name="Vanlege varigheiter i minutt")
   durations.get_by_role("button",name="30",exact=True).tap()
   expect(dialog.get_by_label("Varigheit (min)",exact=True)).to_have_value("30")
   dialog.get_by_label("Varigheit (min)",exact=True).fill("37")
   expect(durations.get_by_role("button",name="30",exact=True)).to_have_attribute("aria-pressed","false")
   durations.get_by_role("button",name="45",exact=True).tap()
   expect(dialog.get_by_label("Varigheit (min)",exact=True)).to_have_value("45")
   dialog.get_by_role("button",name="Opprett PT-avtale").click()
   expect(dialog.get_by_role("alert")).to_contain_text("Isolert kvitteringsfeil")
   expect(customer.get_by_role("button",name="Demomedlem med eit langt visningsnamn",exact=True)).to_be_disabled()
   expect(durations.get_by_role("button",name="30",exact=True)).to_be_disabled()
   rows=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.library.appointments'))")
   assert len(rows)==1 and rows[0]["wod_ids"]==["demo-wod"] and rows[0]["client_id"]=="demo-member" and rows[0]["duration_minutes"]==45,rows
   page.screenshot(path=str(OUT/f"library-entry-{w}-uncertain.png"))
   dialog.get_by_role("button",name="Kontroller same avtale").click()
   expect(dialog).to_have_count(0)
   assert page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.library.appointments'))")==rows
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
   assert not errors,errors
   page.screenshot(path=str(OUT/f"library-entry-{w}-saved.png"))
  except Exception:
   print("LIBRARY ENTRY",w,h,page.locator("body").inner_text()[:3000],errors,flush=True);raise
  finally:ctx.close()
 browser.close()
print("Library entry: actual card/local launch, unsupported sync disabled, appointment receipt recovery and no duplicate passed.")
