"""Require both fixture entry points to use the production VOLT shell."""
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:4173"
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(320,568),(390,844),(844,390),(800,1280)]:
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True)
  ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
  page=ctx.new_page()
  for path in ["/ui-audit.html?screen=builder","/video-demo.html?scenario=home"]:
   page.goto(BASE+path)
   expect(page.locator("html")).to_have_attribute("data-gg-ui","leonardo-c")
   expect(page.locator("html")).to_have_attribute("data-gg-design","freiwerk")
   expect(page.locator("#root > ion-app")).to_be_attached()
   assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fw-accent').trim()")=="#ff9b42"
   assert page.evaluate("""() => {
    const style = getComputedStyle(document.documentElement);
    const token = n => style.getPropertyValue('--fw-' + n).trim();
    const luminance = hex => hex.slice(1).match(/../g).map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
    const ratio = (a,b) => (Math.max(luminance(token(a)),luminance(token(b)))+.05)/(Math.min(luminance(token(a)),luminance(token(b)))+.05);
    return ['bg','surface','raised'].every(s => ratio('control-line',s)>=3 && ratio('text',s)>=4.5 && ratio('muted',s)>=4.5) && ['bg','surface','raised','selected'].every(s => ratio('accent',s)>=4.5) && ratio('on-accent','accent')>=4.5;
   }"""), ("VOLT palette contrast",path,w,h)
   if path.startswith("/ui-audit.html") and w<=390:
    choices=page.locator(".gg-sixstep-formats button[aria-pressed]")
    expect(choices.first).to_be_visible()
    expect(page.locator(".gg-sixstep-formats button[aria-pressed=true]")).to_have_count(1)
    target=page.locator(".gg-sixstep-formats button[aria-pressed=false]").first
    target.click()
    expect(page.locator(".gg-sixstep-formats button[aria-pressed=true]")).to_have_count(1)
    selected=page.locator(".gg-sixstep-formats button[aria-pressed=true]")
    expect(selected).to_have_css("background-color","rgb(99, 56, 25)")
    expect(selected).to_have_css("border-top-color","rgb(255, 155, 66)")
    assert selected.evaluate("el=>getComputedStyle(el,'::after').content.includes('✓')")
  # Check actual visible controls, not only declared palette tokens.
  page.goto(BASE+"/ui-audit.html?screen=select")
  field=page.get_by_label("Testval")
  expect(field).to_be_visible()
  expect(field).to_have_css("background-color","rgb(29, 41, 66)")
  expect(field).to_have_css("color","rgb(241, 245, 255)")
  page.goto(BASE+"/ui-audit.html?screen=pt")
  tabs=page.locator(".pt2-workspace-switch button.selected")
  expect(tabs.first).to_be_visible()
  expect(tabs.first).to_have_css("background-color","rgb(99, 56, 25)")
  expect(tabs.first).to_have_css("color","rgb(255, 155, 66)")
  # Real fullscreen card and picker portals must share the shell palette.
  page.goto(BASE+"/ui-audit.html?screen=card")
  expect(page.locator(".gg-wod-screen")).to_have_css("background-color","rgb(11, 16, 32)")
  expect(page.locator(".gg-wod-paper")).to_have_css("background-color","rgb(20, 29, 50)")
  page.goto(BASE+"/ui-audit.html?screen=picker")
  expect(page.locator(".wod-picker")).to_have_css("background-color","rgb(20, 29, 50)")
  choice=page.locator(".wod-picker-option").first
  choice.click()
  expect(choice).to_have_attribute("aria-pressed","true")
  expect(choice).to_have_css("background-color","rgb(99, 56, 25)")
  page.goto(BASE+"/video-demo.html?scenario=home")
  page.wait_for_function("Boolean(window.__ggVideo)")
  for screen in ["home","wod","pt","group","my-page"]:
   page.evaluate("(s)=>window.__ggVideo.setScreen(s)",screen)
   expect(page.locator(".app-mobile-nav ion-button").first).to_be_visible()
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(screen,w,h)
  ctx.close()
 browser.close()
print("VOLT visual entry: both fixture routes use production renderer and palette; member screen navigation checked.")
