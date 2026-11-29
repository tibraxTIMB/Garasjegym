"""FELDTEST 20K browser coverage, separate from the engine cases.
Only assert-backed actions count. 50 role-labelled runs, 5 per PT.
All format labels exercised; format selection is not full execution.
"""
import os,json,hashlib,collections,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
SHARD=int(os.environ["FELDTEST_SHARD"])
OUT=Path("feldtest-builder-results");OUT.mkdir(exist_ok=True)
spec=json.loads(Path("feldtest/builder-coverage.json").read_text())
roster=json.loads(Path("feldtest/roster.json").read_text())
results=[]; captures=[]; counts=collections.defaultdict(collections.Counter)
def capture(page,pt,case,action):
 name=f"{case}-{len(captures):04d}.png"
 image=page.screenshot(animations="disabled",full_page=False)
 (OUT/name).write_bytes(image)
 captures.append({"file":name,"pt":pt,"case":case,"action":action,"sha256":hashlib.sha256(image).hexdigest(),"overflow":page.evaluate("document.documentElement.scrollWidth>innerWidth+3")})
def exercise(page,pt,case,feature,fn):
 try:
  fn()
  capture(page,pt,case,feature)
  counts[pt][feature]+=1
  results.append({"pt":pt,"case":case,"feature":feature,"status":"pass"})
 except Exception as e:
  results.append({"pt":pt,"case":case,"feature":feature,"status":"fail","error":str(e)[:1800]})
  try:capture(page,pt,case,feature+"-failure")
  except Exception:pass
  raise
def goto(page):
 page.goto(BASE+"/ui-audit.html?scenario=audit-admin&screen=builder-contract",wait_until="domcontentloaded")
 page.locator(".gg-format-wizard").wait_for(timeout=20000)
def formats(page,pt,case):
 goto(page)
 group=page.get_by_role("group",name="Vel format",exact=True)
 expect(group).to_be_visible()
 for name in spec["format_labels"]:
  button=group.get_by_role("button",name=name,exact=True)
  def act():
   button.click()
   expect(button).to_have_attribute("aria-pressed","true")
  exercise(page,pt,case,"format:"+name,act)
 counts[pt]["format_selection"]+=1
def build(page,pt,case,i,filters_only=False):
 goto(page)
 wizard=page.locator(".gg-format-wizard")
 wizard.get_by_role("button",name="Chipper",exact=True).click()
 page.get_by_role("button",name="Utan tidsgrense",exact=True).click()
 def category():
  select=page.locator(".wod-category-early select")
  select.select_option("benchmark")
  expect(select).to_have_value("benchmark")
  select.select_option("standard")
  expect(select).to_have_value("standard")
 exercise(page,pt,case,"category_selection",category)
 page.get_by_role("button",name="Bygg økta →",exact=True).click()
 page.get_by_role("button",name="Legg til øving",exact=True).first.click()
 picker=page.get_by_role("region",name="Vel øvingar til WOD")
 picker.wait_for()
 if filters_only:
  toolbar=picker.locator(".wod-filter-toolbar")
  expect(toolbar).to_be_visible()
  expect(toolbar.get_by_role("button")).to_have_count(4)
  first_card=picker.locator(".wod-exercise-card").first
  expect(first_card).to_be_visible()
  assert first_card.bounding_box()["height"]>=64, "exercise card collapsed"
  assert first_card.locator(".gg-picker-name").bounding_box()["height"]>=40, "exercise name collapsed"
  for feature,label,panel in [("category_filter","KATEGORI",".wod-category-filter"),("movement_filter","RØRSLER",".wod-movement-filter"),("equipment_filter","UTSTYR",".wod-equipment-filter"),("body_area_filter","KROPPSDEL",".wod-area-filter")]:
   def filter_action():
    toolbar.get_by_role("button",name=label,exact=True).click()
    panel_buttons=picker.locator(panel).get_by_role("button")
    panel_buttons.first.wait_for()
    choices=panel_buttons.all()
    target=next((x for x in choices if not x.inner_text().strip().startswith("Alle") and x.inner_text().strip()!="Alt utstyr"),None)
    assert target is not None
    target.click()
    expect(picker.locator(".wod-active-filters")).to_be_visible()
   exercise(page,pt,case,feature,filter_action)
   def reset():
    picker.get_by_role("button",name="Nullstill alle",exact=False).click()
    expect(picker.locator(".wod-active-filters")).to_have_count(0)
   exercise(page,pt,case,"reset_filters",reset)
  return
 search=picker.get_by_placeholder("Søk øving, kroppsdel eller utstyr …")
 def search_action():
  search.fill("Air Squat")
  expect(picker.get_by_role("button",name="Legg til Air Squat i WOD",exact=True)).to_be_visible()
 exercise(page,pt,case,"search",search_action)
 def info():
  summary=picker.locator('summary[aria-label="Vis rørsle og info om Air Squat"]')
  summary.click()
  expect(summary.locator("..")).to_have_attribute("open","")
 exercise(page,pt,case,"exercise_info",info)
 def add():
  picker.get_by_role("button",name="Legg til Air Squat i WOD",exact=True).click()
  expect(picker.get_by_role("button",name="Legg til Air Squat på nytt. Vald 1 gonger.",exact=True)).to_be_visible()
 exercise(page,pt,case,"add_exercise",add)
 def duplicate():
  picker.get_by_role("button",name="Legg til Air Squat på nytt. Vald 1 gonger.",exact=True).click()
  expect(picker.get_by_role("button",name="Ferdig · 2 valde",exact=True)).to_be_enabled()
 exercise(page,pt,case,"repeat_exercise",duplicate)
 picker.get_by_role("button",name="Ferdig · 2 valde",exact=True).click()
 grid=page.get_by_role("region",name="Snøggdosering")
 rows=grid.locator(".gg-compact-dose-row");expect(rows).to_have_count(2)
 panel=grid.get_by_role("group",name="Snøggdosering · tastaturpanel",exact=True)
 pad=panel.get_by_role("group",name="Numerisk tastatur",exact=True)
 def digits(amount):
  for n in str(amount):pad.get_by_role("button",name=n,exact=True).click()
  expect(panel.locator(".gg-keypad-value")).to_have_text(str(amount))
 def rx():
  rows.first.get_by_role("button",name="Reps",exact=False).click()
  digits(12+i)
 exercise(page,pt,case,"rx_quantity",rx)
 def next_field():
  pad.get_by_role("button",name="Neste talfelt",exact=True).click()
  digits(10)
  panel.get_by_role("button",name="Lukk tastatur",exact=True).click()
  expect(rows.last.get_by_role("button",name="Reps",exact=False)).to_contain_text("10")
 exercise(page,pt,case,"keypad_next",next_field)
 def scaled():
  grid.get_by_role("button",name="Scaled",exact=True).click()
  rows.first.get_by_role("button",name="Reps",exact=False).click()
  digits(8);panel.get_by_role("button",name="Lukk tastatur",exact=True).click()
  expect(rows.first.get_by_role("button",name="Reps",exact=False)).to_contain_text("8")
 exercise(page,pt,case,"scaled_quantity",scaled)
 nav=page.get_by_role("navigation",name="Framdrift i WOD-byggjaren")
 def review():
  nav.get_by_role("button",name="Gjennomgang",exact=True).click()
  expect(page.get_by_role("region",name="Gjennomgang av WOD")).to_be_visible()
 exercise(page,pt,case,"review",review)
 def back():
  nav.get_by_role("button",name="Bygg økta",exact=True).click()
  expect(rows).to_have_count(2)
  expect(rows.first.get_by_role("button",name="Reps",exact=False)).to_contain_text("8")
 exercise(page,pt,case,"back_to_dose",back)
 matrix=grid.locator(".gg-leonardo-dose-level")
 def all_levels():
  grid.get_by_role("button",name="Alle nivå",exact=True).click()
  expect(matrix).to_have_count(6)
 exercise(page,pt,case,"all_levels",all_levels)
 def foundation():
  matrix.nth(2).get_by_role("button",name="Reps",exact=False).click()
  digits(6);panel.get_by_role("button",name="Lukk tastatur",exact=True).click()
  expect(matrix.nth(2).get_by_role("button",name="Reps",exact=False)).to_contain_text("6")
 exercise(page,pt,case,"foundation_quantity",foundation)
 nav.get_by_role("button",name="Gjennomgang",exact=True).click()
 def save():
  page.get_by_role("button",name="Lagra for Testmedlem",exact=True).click()
  page.wait_for_function("document.querySelector('[data-testid=builder-payload]').textContent.length>0")
  payload=json.loads(page.get_by_test_id("builder-payload").text_content())
  schema=payload["timer_settings"]["workout_schema"]
  assert payload["format"]=="Chipper" and schema["library_category"]=="standard"
  assert len(schema["items"])==2 and schema["time_cap_seconds"] is None
  assert [str(x["levels"]["rx"]["reps"]) for x in schema["items"]]==[str(12+i),"10"]
  assert str(schema["items"][0]["levels"]["scaled"]["reps"])=="8"
  assert str(schema["items"][0]["levels"]["foundation"]["reps"])=="6"
  (OUT/(case+"-payload.json")).write_text(json.dumps(payload,ensure_ascii=False,indent=2))
 exercise(page,pt,case,"save_plan_payload",save)
def open_chipper(page,names):
 goto(page)
 page.locator(".gg-format-wizard").get_by_role("button",name="Chipper",exact=True).click()
 page.get_by_role("button",name="Utan tidsgrense",exact=True).click()
 page.get_by_role("button",name="Bygg økta →",exact=True).click()
 page.get_by_role("button",name="Legg til øving",exact=True).first.click()
 picker=page.get_by_role("region",name="Vel øvingar til WOD")
 search=picker.get_by_placeholder("Søk øving, kroppsdel eller utstyr …")
 for name in names:
  search.fill(name)
  picker.get_by_role("button",name="Legg til "+name+" i WOD",exact=True).click()
 picker.get_by_role("button",name="Ferdig · "+str(len(names))+" valde",exact=True).click()
 return page.get_by_role("region",name="Snøggdosering")

def notes_intensity(page,pt,case):
 grid=open_chipper(page,["Air Squat"])
 page.get_by_role("navigation",name="Framdrift i WOD-byggjaren").get_by_role("button",name="Gjennomgang",exact=True).click()
 note_section=page.locator(".gg-review-notes")
 note_section.locator("summary").click()
 def coach_notes():
  field=note_section.get_by_label("Instruktørnotat",exact=True)
  field.fill("Syntetisk PT: "+pt+" · kontrollert teknikk")
  expect(field).to_have_value("Syntetisk PT: "+pt+" · kontrollert teknikk")
 exercise(page,pt,case,"coach_notes",coach_notes)
 def intensity():
  field=note_section.get_by_label("Intensitet",exact=True)
  field.tap()
  sheet=page.get_by_role("dialog",name="Intensitet",exact=True)
  sheet.get_by_role("option",name="Kontrollert / teknikk",exact=True).tap()
  expect(field).to_have_value("1")
  expect(sheet).to_have_count(0)
 exercise(page,pt,case,"intensity",intensity)
 def persist():
  page.get_by_role("button",name="Lagra for Testmedlem",exact=True).click()
  page.wait_for_function("document.querySelector('[data-testid=builder-payload]').textContent.length>0")
  payload=json.loads(page.get_by_test_id("builder-payload").text_content())
  schema=payload["timer_settings"]["workout_schema"]
  assert schema["intensity"]==1
  assert schema["coach_notes"]=="Syntetisk PT: "+pt+" · kontrollert teknikk"
  assert schema["coach_notes"] in payload["notes"]
  (OUT/(case+"-notes-payload.json")).write_text(json.dumps(payload,ensure_ascii=False,indent=2))
 try:persist()
 except Exception:
  for feature in ["coach_notes","intensity"]:
   counts[pt][feature]-=1
  raise

def order_pause(page,pt,case):
 grid=open_chipper(page,["Air Squat","Push-up"])
 rows=grid.locator(".gg-compact-dose-row")
 expect(rows).to_have_count(2)
 def pause():
  page.locator(".gg-add-pause").click()
  expect(rows).to_have_count(3)
  expect(rows.last).to_contain_text("Pause")
  rows.last.get_by_role("button",name="Detaljar for Pause",exact=True).click()
  field=page.get_by_label("Pausevarigheit · sekund",exact=True)
  field.fill("45")
  expect(field).to_have_value("45")
 exercise(page,pt,case,"pause",pause)
 def reorder():
  rows.nth(1).get_by_role("button",name="Detaljar for Push-up",exact=True).click()
  page.get_by_role("button",name="Flytt Push-up opp",exact=True).click()
  expect(rows.first).to_contain_text("Push-up")
 exercise(page,pt,case,"reorder_exercise",reorder)
 def remove():
  # Change the active row to the pause, then remove only that row.
  rows.last.get_by_role("button",name="Detaljar for Pause",exact=True).click()
  page.get_by_role("button",name="Fjern øving",exact=True).click()
  expect(rows).to_have_count(2)
  expect(rows.first).to_contain_text("Push-up")
  expect(rows.last).to_contain_text("Air Squat")
 exercise(page,pt,case,"remove_exercise",remove)

def weights(page,pt,case):
 grid=open_chipper(page,["Back Squat"])
 grid.get_by_role("button",name="Detaljar for Back Squat",exact=True).click()
 card=page.locator(".wizard-dose-card")
 rx=card.locator(".gg-level-rx")
 mode=rx.get_by_label("Belastning",exact=True)
 def select_mode(value,label):
  mode.tap()
  sheet=page.get_by_role("dialog",name="Belastning",exact=True)
  sheet.get_by_role("option",name=label,exact=True).tap()
  expect(mode).to_have_value(value)
  expect(sheet).to_have_count(0)
 def men():
  select_mode("kg","Fast vekt (kg)")
  field=rx.get_by_label("Vekt M (kg)",exact=True)
  field.fill("40");expect(field).to_have_value("40")
 exercise(page,pt,case,"load_m_kg",men)
 def women():
  field=rx.get_by_label("Vekt K (kg)",exact=True)
  field.fill("30");expect(field).to_have_value("30")
 exercise(page,pt,case,"load_k_kg",women)
 def percent():
  select_mode("percent","% av 1RM")
  field=rx.get_by_label("% av 1RM",exact=True)
  field.fill("65");expect(field).to_have_value("65")
 exercise(page,pt,case,"percent_1rm",percent)
 def rir():
  select_mode("rir","RIR")
  field=rx.get_by_label("RIR",exact=True)
  field.fill("2–3");expect(field).to_have_value("2–3")
 exercise(page,pt,case,"rir",rir)
 def copy():
  select_mode("kg","Fast vekt (kg)")
  rx.get_by_label("Vekt M (kg)",exact=True).fill("42.5")
  rx.get_by_label("Vekt K (kg)",exact=True).fill("32.5")
  page.once("dialog",lambda d:d.accept())
  card.get_by_role("button",name="Kopier RX til Scaled og Foundation",exact=True).click()
  for level in ["scaled","foundation"]:
   scope=card.locator(".gg-level-"+level)
   expect(scope.get_by_label("Vekt M (kg)",exact=True)).to_have_value("42.5")
   expect(scope.get_by_label("Vekt K (kg)",exact=True)).to_have_value("32.5")
 exercise(page,pt,case,"copy_rx",copy)
 def tempo():
  card.get_by_text("Tempo, sett og instruksjonar",exact=True).click()
  field=card.get_by_label("Tempo",exact=True)
  field.fill("3–1–1–0");expect(field).to_have_value("3–1–1–0")
 exercise(page,pt,case,"tempo",tempo)

def measured_result(page,pt,case):
 page.goto(BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training",wait_until="domcontentloaded")
 page.get_by_role("button",name="Etterregistrering",exact=False).click(timeout=15000)
 page.get_by_role("button",name="WOD frå biblioteket",exact=False).click()
 page.get_by_role("button",name="Audit YGIG EMOM",exact=False).click()
 section=page.get_by_role("region",name="YGIG EMOM – individuelle bidrag")
 expect(section).to_be_visible()
 keypad=page.get_by_role("complementary",name="Garasjegym taltastatur")
 def dismiss():
  if keypad.is_visible():keypad.get_by_role("button",name="Lukk taltastatur").click()
 def actual():
  plan=section.get_by_role("button",name="Hent plan · 6 reps/intervall",exact=True).first
  plan.click()
  p1=page.locator('[data-result-field="samspel-1-paired-reps-0"]')
  expect(p1).to_have_value("18")
  p1.fill("16");dismiss()
  plan.click();expect(p1).to_have_value("16")
  section.get_by_text("Utøvar 2",exact=True).click()
  section.get_by_role("group",name="Dosering P2").get_by_role("button",name="Scaled",exact=True).click()
  page.locator('[data-result-field="samspel-2-paired-0"]').fill("2");dismiss()
  section.get_by_role("button",name="Hent plan · 4 reps/intervall",exact=True).first.click()
  expect(page.locator('[data-result-field="samspel-2-paired-reps-0"]')).to_have_value("8")
  dismiss()
 exercise(page,pt,case,"planned_vs_actual_result",actual)
 def save():
  page.get_by_role("button",name="Lagre økt",exact=True).click()
  page.wait_for_function("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]').length===1",timeout=20000)
  payload=page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes'))[0].payload")
  rows=payload["result_data"]["samspel"]["participant_results"]
  assert [r["paired_reps"][0] for r in rows]==[16,8]
  assert [r["prescription_level"] for r in rows]==["rx","scaled"]
  assert payload["result_data"]["completed"] is False
  assert not payload["result_data"].get("pr_victories")
  page.reload(wait_until="domcontentloaded")
  assert page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')).length")==1
  (OUT/(case+"-receipt.json")).write_text(json.dumps(payload,ensure_ascii=False,indent=2))
 exercise(page,pt,case,"result_save_receipt",save)

def run():
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  for pidx,p in enumerate(roster):
   if pidx//2!=SHARD:continue
   pt=p["id"]
   for n in range(5):
    for name,fn in [("formats",formats),("filters",lambda page,pt,case:build(page,pt,case,n,True)),("builder",lambda page,pt,case:build(page,pt,case,n)),("notes_intensity",notes_intensity),("order_pause",order_pause),("weights",weights),("measured_result",measured_result)]:
     case=f"{pt}-{name}-{n+1}"
     w,h=[(360,800),(390,844),(844,390),(800,1280),(430,932)][n]
     ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=w<600,locale="nn-NO",timezone_id="Europe/Oslo")
     ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
     page=ctx.new_page();page.set_default_timeout(8000);errors=[]
     page.on("pageerror",lambda e:errors.append(str(e)))
     try:fn(page,pt,case)
     except Exception as e:
      if not any(r["case"]==case and r["status"]=="fail" for r in results):
       results.append({"pt":pt,"case":case,"feature":"journey_precondition","status":"fail","error":str(e)[:1800]})
       try:capture(page,pt,case,"journey-precondition-failure")
       except Exception:pass
      print("FAIL",case,str(e)[:800],flush=True)
     finally:
      if errors:results.append({"pt":pt,"case":case,"feature":"pageerror","status":"fail","error":str(errors)})
      ctx.close()
     (OUT/"manifest.json").write_text(json.dumps({"shard":SHARD,"counts":counts,"results":results,"captures":captures},ensure_ascii=False,indent=2))
  browser.close()
if __name__=="__main__":run()
