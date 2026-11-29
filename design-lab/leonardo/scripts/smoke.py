"""Built prototype only; no production service, external network or credentials."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:4189"
OUT=Path("artifacts"); OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch()
 for w,h in [(390,844),(800,1280),(844,390)]:
  for e in ["C","B"]:
   ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
   external=[];errors=[]
   def route(r):
    if r.request.url.startswith(BASE+"/"):r.continue_()
    else:external.append(r.request.url);r.abort()
   ctx.route("**/*",route)
   page=ctx.new_page();page.on("pageerror",lambda x:errors.append(str(x)))
   try:
    page.goto(BASE+"/",wait_until="domcontentloaded")
    page.get_by_test_id("engine-"+e).click()
    expect(page.get_by_test_id("edit-bench")).to_be_visible(timeout=15000)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(250)
    page.screenshot(path=str(OUT/f"{e}-{w}-{h}-builder.png"),animations="disabled")
    page.get_by_test_id("edit-bench").click()
    expect(page.get_by_test_id("dose-matrix")).to_be_visible()
    f=page.get_by_test_id("bench-Scaled-reps")
    if e=="C":f=f.locator("input")
    f.click();f.press("Control+a");f.press("9");f.press("Tab")
    expect(f).to_have_value("9")
    page.wait_for_timeout(350)
    page.screenshot(path=str(OUT/f"{e}-{w}-{h}-dosering.png"),animations="disabled")
    page.get_by_test_id("part-B").click()
    expect(page.get_by_test_id("edit-arnold")).to_be_visible()
    page.get_by_role("button",name="Flytt Devil press opp",exact=True).click()
    expect(page.locator(".exercise-name").first).to_contain_text("Devil press")
    page.get_by_test_id("add-exercise").click()
    page.get_by_role("textbox",name="Søk øving").fill("Air squat")
    page.get_by_test_id("add-squat").click()
    expect(page.get_by_test_id("edit-squat")).to_be_visible()
    page.get_by_test_id("part-A").click()
    page.get_by_test_id("prepare").click()
    expect(page.get_by_text("Klar til trening",exact=True)).to_be_visible()
    if e=="C":page.locator("ion-segment-button").filter(has_text="Scaled").click()
    else:page.get_by_role("button",name="Scaled",exact=True).click()
    expect(page.get_by_test_id("preview-bench")).to_have_text("9 reps · 35 / 20 kg")
    expect(page.locator(".preview")).to_contain_text("Air squat")
    page.get_by_test_id("simulate-start").click()
    expect(page.get_by_role("status")).to_contain_text("Ingen timer")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.querySelector('.lab').scrollWidth<=document.querySelector('.lab').clientWidth+1")
    page.wait_for_timeout(250)
    page.screenshot(path=str(OUT/f"{e}-{w}-{h}-klar.png"),animations="disabled")
    assert not external,external
    assert not errors,errors
    print("PASS",e,w,h,flush=True)
   except Exception:
    page.screenshot(path=str(OUT/f"FAIL-{e}-{w}-{h}.png"));print("FAIL",e,w,h,errors,external,page.locator("body").inner_text()[:1800],flush=True);raise
   finally:ctx.close()
 browser.close()
