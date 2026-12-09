from datetime import datetime, timezone
from playwright.sync_api import sync_playwright,expect
base='http://127.0.0.1:4173'
path=base+'/scripts/formwerk60-timeview/index.html?role='
with sync_playwright() as p:
 browser=p.chromium.launch()
 for role in ['member','staff']:
  context=browser.new_context(viewport={'width':390,'height':844},timezone_id='Europe/Oslo',has_touch=True)
  context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  page=context.new_page()
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('response',lambda r:errors.append(str(r.status)+':'+r.url) if r.status>=400 else None);page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
  page.clock.install(time=datetime(2026,12,9,11,tzinfo=timezone.utc))
  page.goto(path+role)
  try:
   expect(page.get_by_role('button',name='Timeplan',exact=True)).to_have_attribute('aria-pressed','true')
  except Exception:
   print('TIMEVIEW STARTUP',page.locator('body').inner_text()[:4000],errors,flush=True)
   raise
  items=page.locator('.gg-timeview .gg-cal-agenda-item')
  expect(items).to_have_count(4)
  ordered=[(x.locator('strong').inner_text(),x.locator('.gg-cal-agenda-time').inner_text()) for x in items.all()]
  assert [title for title,time in ordered]==['Gruppetime tysdag','Dagens test-WOD','PT tidleg','PT sein'],(ordered,page.locator('.gg-timeview').inner_text(),errors)
  expect(items.nth(0)).to_contain_text('Venteliste')
  expect(items.nth(3)).to_contain_text('Avlyst')
  expect(items.nth(1)).to_contain_text('Heile dagen')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  items.nth(2).get_by_role('button',name='Opne',exact=True).click()
  expect(page.locator('output')).to_have_text('pt:fixture-member:early')
  items.nth(1).get_by_role('button',name='Opne WOD',exact=True).click()
  expect(page.locator('output')).to_have_text('daily:wod-daily')
  if role=='staff':
   items.nth(2).locator('xpath=ancestor::section[contains(@class,"gg-timeview-day")]').get_by_role('button',name='Legg til',exact=False).click()
   page.get_by_role('dialog',name='Legg til på vald dato').get_by_role('button',name='PT-time',exact=True).click()
   expect(page.locator('output')).to_have_text('pt:2026-12-09')
  else:
   expect(page.locator('.gg-timeview').get_by_role('button',name='Legg til',exact=False)).to_have_count(0)
  page.get_by_role('button',name='Neste periode').click()
  expect(page.get_by_text('Ingen aktivitetar denne veka.')).to_be_visible()
  page.get_by_role('button',name='I dag',exact=True).click()
  expect(items).to_have_count(4)
  page.get_by_role('button',name='Månad',exact=True).click()
  expect(page.locator('.gg-cal-board--month')).to_be_visible()
  assert not errors,errors
  print('PASS Timeview chronological rows/open/status/create controls',role,flush=True)
  context.close()
 browser.close()
