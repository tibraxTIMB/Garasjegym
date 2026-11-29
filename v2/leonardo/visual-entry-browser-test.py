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
   assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fw-accent').trim()")=="#d5fb55"
  page.wait_for_function("Boolean(window.__ggVideo)")
  for screen in ["home","wod","pt","group","my-page"]:
   page.evaluate("(s)=>window.__ggVideo.setScreen(s)",screen)
   expect(page.locator(".app-mobile-nav ion-button").first).to_be_visible()
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(screen,w,h)
  ctx.close()
 browser.close()
print("VOLT visual entry: both fixture routes use production renderer and palette; member screen navigation checked.")
