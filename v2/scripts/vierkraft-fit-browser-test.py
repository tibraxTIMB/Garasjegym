"""Isolated real timer layout: all four station cards must fit without scrolling."""
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:4173"
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(1280,800),(1024,600),(800,1280),(768,1024),(844,390),(390,844),(320,568)]:
  ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=True,service_workers="block")
  ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith(BASE+"/") else route.abort())
  page=ctx.new_page()
  page.goto(BASE+"/ui-audit.html?screen=vierkraft-fit",wait_until="domcontentloaded")
  live=page.locator(".gg-live-timer--vierkraft")
  expect(live).to_be_visible(timeout=15000)
  cards=live.locator(".gg-vierkraft-card")
  expect(cards).to_have_count(4)
  expect(live.locator(".gg-vierkraft-card[data-own=true]")).to_have_count(1)
  for header in live.locator(".gg-vierkraft-card>header").all():
   expect(header).not_to_contain_text("· DU")
  expect(cards.nth(1).locator("header")).to_contain_text("BEIN OG RUMPE")
  for card in cards.all():
   assert card.evaluate("""e=>{const r=e.getBoundingClientRect(),p=e.closest('.gg-live-timer__context').getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=p.top-1&&r.bottom<=p.bottom+1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1}"""),(w,h,card.inner_text(),card.bounding_box())
   assert card.evaluate("e=>e.scrollHeight<=e.clientHeight+2"),(w,h,card.inner_text())
  assert live.locator(".gg-live-timer__context").evaluate("e=>e.scrollHeight<=e.clientHeight+2"),(w,h)
  print(w,h,"all four cards fit",flush=True)
  ctx.close()
 browser.close()
