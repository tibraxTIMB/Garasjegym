"""Build, validate, save and run a generic parallel station plan using only isolated demo data."""
import json
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
URL=BASE+"/ui-audit.html?scenario=audit-builder-warmup&parallel-group=1&screen="
def add(card,name):
 card.get_by_role("textbox",name="Søk øving",exact=True).fill(name)
 picker=card.get_by_role("combobox",name="Legg til øving")
 options=picker.locator("option").all_text_contents()
 assert len(options)>1,(name,options)
 picker.select_option(label=options[1])
 card.get_by_role("button",name="+ Legg til øving",exact=True).click()
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(390,844),(1024,600)]:
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,service_workers="block")
  page=ctx.new_page();errors=[];offhost=[]
  def route_handler(route):
   if route.request.url.startswith(BASE+"/"):route.continue_()
   else:offhost.append(route.request.url);route.abort()
  ctx.route("**/*",route_handler)
  page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(URL+"builder",wait_until="domcontentloaded")
  # Studio picker uses the short label; older surface uses the full format label.
  page.get_by_role("button",name="Stasjon",exact=True).click()
  page.get_by_role("button",name="Fleire øvingar per stasjon · Gruppetime",exact=True).click()
  builder=page.get_by_role("region",name="Gruppetimebyggar")
  expect(builder).to_be_visible()
  builder.get_by_role("textbox",name="Namn på gruppetimen").fill("TEST PARALLELL")
  cards=builder.locator(".gg-group-builder-card")
  expect(cards).to_have_count(4)
  for i,label in enumerate(["ROW","BEIN OG RUMPE","OVERKROPP","CORE"]):
   cards.nth(i).get_by_role("textbox",name="Stasjonsnamn").fill(label)
  cards.nth(0).get_by_role("combobox",name="Format").select_option("continuous")
  add(cards.nth(0),"Row")
  add(cards.nth(1),"Deadlift")
  add(cards.nth(1),"Air Squat")
  add(cards.nth(2),"Push-up")
  add(cards.nth(3),"Sit-up")
  expect(builder.get_by_role("button",name="Sjå over gruppetimen")).to_be_enabled()
  builder.get_by_role("spinbutton",name="Sekund per stasjon").fill("241")
  expect(builder.get_by_role("button",name="Sjå over gruppetimen")).to_be_disabled()
  builder.get_by_role("spinbutton",name="Sekund per stasjon").fill("240")
  expect(builder.get_by_role("button",name="Sjå over gruppetimen")).to_be_enabled()
  builder.get_by_role("button",name="Sjå over gruppetimen").click()
  builder.get_by_role("button",name="Lagre gruppetime").click()
  expect(builder.get_by_text("Gruppetimen er lagra som kladd.")).to_be_visible()
  saved=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.parallel-group.wods'))[0]")
  assert saved["duration_minutes"]==38 and not saved["is_published"],saved["duration_minutes"]
  assert len(saved["timer_settings"]["workout_schema"]["wod_engine"]["blocks"])==2
  page.goto(URL+"parallel-group-timer",wait_until="domcontentloaded")
  live=page.get_by_role("region",name="Parallelle stasjonar")
  expect(live).to_be_visible()
  expect(live.locator(".gg-vierkraft-card")).to_have_count(4)
  expect(live.locator(".gg-vierkraft-card[data-own=true]")).to_have_count(1)
  page.clock.install()
  page.get_by_role("button",name="Start no",exact=True).first.click()
  expect(live.locator(".gg-vierkraft-card[data-station='1'] .gg-vierkraft-row>b")).to_have_text("04:00")
  page.clock.fast_forward(41000)
  expect(live.locator(".gg-vierkraft-card[data-station='1']")).to_have_attribute("data-phase","work")
  expect(live.locator(".gg-vierkraft-card[data-station='2']")).to_have_attribute("data-phase","rest")
  page.clock.fast_forward(229000)
  expect(live.locator(".gg-vierkraft-card[data-station='2']")).to_have_attribute("data-own","true")
  assert not errors,errors
  assert not offhost,offhost
  print(w,h,"group builder, saved data and timer PASS",flush=True)
  ctx.close()
 browser.close()
