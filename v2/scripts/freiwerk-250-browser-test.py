"""250 scoped checks, ten actual viewport configurations, isolated browser fixtures.
Each check is independently named; a failed scenario leaves its remaining checks
unexecuted, never implicitly passing them. No production connection.
"""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
OUT=Path("ui-audit-results");OUT.mkdir(exist_ok=True)
SIZES=[(320,568),(360,800),(390,844),(430,932),(693,320),(844,390),(768,1024),(1024,768),(1440,900),(1920,1080)]
report=[]
def check(name,fn):
 try:
  fn()
  report.append({"viewport":f"{w}x{h}","check":name,"status":"pass"})
 except Exception as e:
  report.append({"viewport":f"{w}x{h}","check":name,"status":"fail","error":str(e)[:1200]})
  raise
def require(value,message):
 assert value,message
def no_overflow(page):
 require(page.evaluate("document.documentElement.scrollWidth<=innerWidth+3"),"horizontal overflow")
def field(form,title):
 return form.locator(".pt2-field").filter(has=form.get_by_text(title,exact=True)).locator("textarea")
def sync_checks(page):
 page.goto(BASE+"/ui-audit.html?scenario=audit-preparation-matrix&screen=preparation-matrix")
 panel=page.get_by_role("region",name="Gjer klar Samspel")
 start=panel.get_by_role("button",name="Inviter og gjer klar")
 level=panel.get_by_role("group",name="Felles målnivå")
 check("S01 fixed WOD shown",lambda:expect(panel.get_by_text("Test · Svart Motor",exact=True)).to_be_visible())
 check("S02 no redundant WOD selector",lambda:expect(panel.get_by_role("combobox",name="WOD")).to_have_count(0))
 check("S03 cannot submit empty doses",lambda:expect(start).to_be_disabled())
 check("S04 RX selected",lambda:expect(level.get_by_role("button",name="RX",exact=True)).to_have_attribute("aria-pressed","true"))
 for i in range(2,8):panel.get_by_role("checkbox",name=f"Testkunde {i}",exact=True).check()
 check("S05 maximum participants",lambda:expect(panel.get_by_text("Deltakarar · 8/8",exact=True)).to_be_visible())
 check("S06 ninth blocked",lambda:expect(panel.get_by_role("checkbox",name="Testkunde 8",exact=True)).to_be_disabled())
 for i in range(2,8):panel.get_by_role("checkbox",name=f"Testkunde {i}",exact=True).uncheck()
 mine=panel.get_by_role("group",name="Mi dosering",exact=True)
 other=panel.get_by_role("group",name="Testkunde 1",exact=True)
 mine.get_by_label("Variant").fill("Standard")
 mine.get_by_role("button",name="Vekt i kg",exact=True).tap()
 mine.get_by_label("kg",exact=True).fill("9")
 level.get_by_role("button",name="RX",exact=True).tap()
 check("S07 repeated level preserves variant",lambda:expect(mine.get_by_label("Variant")).to_have_value("Standard"))
 check("S08 repeated level preserves kg",lambda:expect(mine.get_by_label("kg",exact=True)).to_have_value("9"))
 other.get_by_label("Variant").fill("Tilpassa")
 other.get_by_role("button",name="Utan ekstra vekt",exact=True).tap()
 check("S09 valid setup enabled",lambda:expect(start).to_be_enabled())
 start.tap()
 check("S10 uncertain response visible",lambda:expect(panel.get_by_role("status")).to_have_text("Isolert kvitteringsfeil"))
 check("S11 controls locked after attempt",lambda:expect(level.get_by_role("button",name="Scaled",exact=True)).to_be_disabled())
 panel.get_by_role("button",name="Kontroller same førespurnad").tap()
 expect(panel.get_by_role("status")).to_have_text("Økta er klargjord.")
 requests=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.preparation.requests'))")
 check("S12 identical request retry",lambda:require(len(requests)==2 and requests[0]==requests[1] and requests[0]["doses"]["movement-1"]["audit-pt"]["loadKg"]==9 and requests[0]["doses"]["movement-1"]["audit-customer-1"]["loadKg"] is None,"request mismatch"))
 check("S13 no horizontal overflow",lambda:no_overflow(page))
 page.screenshot(path=str(OUT/f"matrix-sync-{w}x{h}.png"))
def intake_checks(page):
 page.goto(BASE+"/ui-audit.html?scenario=audit-intake-matrix&screen=pt-intake-matrix")
 form=page.locator("form.pt2-form").filter(has=page.get_by_role("heading",name="Oppstartskartlegging frå PT"))
 check("P01 no goal prompt",lambda:expect(form.get_by_text("Kryss av minst eitt mål først.",exact=True)).to_be_visible())
 strong=form.get_by_role("checkbox",name="Bli sterkare",exact=True)
 cardio=form.get_by_role("checkbox",name="Betre kondisjon og uthald",exact=True)
 strong.check();cardio.check()
 goals=form.get_by_role("group",name="Viktigaste mål")
 goals.get_by_role("button",name="Bli sterkare",exact=True).tap()
 check("P02 primary goal selected",lambda:expect(goals.get_by_role("button",name="Bli sterkare",exact=True)).to_have_attribute("aria-pressed","true"))
 strong.uncheck()
 check("P03 removed goal absent",lambda:expect(goals.get_by_role("button",name="Bli sterkare",exact=True)).to_have_count(0))
 check("P04 removed primary cleared",lambda:expect(goals.get_by_role("button",name="Ikkje valt",exact=True)).to_have_attribute("aria-pressed","true"))
 goals.get_by_role("button",name="Betre kondisjon og uthald",exact=True).tap()
 experience=form.get_by_role("group",name="Treningsnivå")
 experience.get_by_role("button",name="Nybyrjar",exact=True).tap()
 check("P05 experience selected",lambda:expect(experience.get_by_role("button",name="Nybyrjar",exact=True)).to_have_attribute("aria-pressed","true"))
 frequency=form.get_by_role("group",name="Kor ofte trenar du no?")
 frequency.get_by_role("button",name="Sjeldan",exact=True).tap()
 check("P06 frequency selected",lambda:expect(frequency.get_by_role("button",name="Sjeldan",exact=True)).to_have_attribute("aria-pressed","true"))
 days=form.get_by_role("group",name="Treningsdagar per veke")
 days.get_by_role("button",name="4",exact=True).tap()
 check("P07 weekly days selected",lambda:expect(days.get_by_role("button",name="4",exact=True)).to_have_attribute("aria-pressed","true"))
 check("P08 no legacy selects",lambda:expect(form.locator("select")).to_have_count(0))
 check("P09 no horizontal overflow",lambda:no_overflow(page))
 field(form,"Kvifor ønskjer du PT?").fill("Isolert ønske")
 field(form,"Kva forventar du av PT-en?").fill("Isolert forventning")
 page.screenshot(path=str(OUT/f"matrix-intake-{w}x{h}.png"))
 form.evaluate("(f)=>{f.requestSubmit();f.requestSubmit()}")
 check("P10 confirmed submit",lambda:expect(page.get_by_text("Innmeldinga er sendt til PT-studioet.",exact=True)).to_be_visible())
 rows=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.intake.rows')||'[]')")
 check("P11 double submit writes once",lambda:require(len(rows)==1,"wrong insert count"))
 check("P12 payload scoped and correct",lambda:require(rows[0]["member_id"]=="demo-member" and rows[0]["goals"]==["Betre kondisjon og uthald"] and rows[0]["primary_goal"]=="Betre kondisjon og uthald" and rows[0]["level"]=="Nybyrjar" and rows[0]["frequency"]=="Sjeldan" and rows[0]["weekly_days"]==4,"incorrect payload"))
errors=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in SIZES:
  for name,scenario in [("synchron",sync_checks),("intake",intake_checks)]:
   ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,locale="nn-NO",timezone_id="Europe/Oslo")
   ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
   page=ctx.new_page();page.set_default_timeout(8000)
   js_errors=[];page.on("pageerror",lambda e:js_errors.append(str(e)))
   try:scenario(page)
   except Exception as e:
    errors.append({"scenario":name,"viewport":f"{w}x{h}","error":str(e)[:1200]})
    print("MATRIX FAILURE",name,w,h,str(e),flush=True)
    try:page.screenshot(path=str(OUT/f"matrix-{name}-{w}x{h}-failure.png"))
    except Exception:pass
   finally:
    if js_errors:errors.append({"scenario":name,"viewport":f"{w}x{h}","pageerrors":js_errors})
    ctx.close()
 browser.close()
passed=sum(r["status"]=="pass" for r in report)
failed=sum(r["status"]=="fail" for r in report)
result={"planned":250,"passed":passed,"failed":failed,"unexecuted":250-len(report),"scenario_errors":errors,"checks":report}
(OUT/"freiwerk-250-report.json").write_text(json.dumps(result,ensure_ascii=False,indent=2))
print(f"FREIWERK matrix: {passed}/250 passed; {failed} failed; {250-len(report)} unexecuted; {len(errors)} scenario errors",flush=True)
assert passed==250 and not errors,result
