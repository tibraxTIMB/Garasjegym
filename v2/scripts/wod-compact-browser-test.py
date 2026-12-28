"""Actual mobile WOD builder -> catalogue -> keypad -> saved plan payload. Synthetic only."""
import json,re
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:4173'
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True)
 for width,height in [(360,800),(390,844),(844,390),(800,1280)]:
  ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=width<600,locale='nn-NO')
  external=[]
  def route(r):
   if r.request.url.startswith(BASE):r.continue_()
   else:external.append(r.request.url);r.abort()
  ctx.route('**/*',route)
  page=ctx.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(BASE+'/ui-audit.html?scenario=audit-admin&screen=builder-contract')
  wizard=page.locator('.gg-format-wizard')
  wizard.wait_for(timeout=20000)
  assert page.get_by_role('navigation',name='Framdrift i WOD-byggjaren').count()==0
  assert page.get_by_role('button',name='Sjå WOD',exact=True).is_disabled()
  assert not page.locator('.gg-preview-empty').is_visible()
  assert not page.locator('.wizard-publish-stage').is_visible()
  assert wizard.is_visible()
  more=wizard.get_by_role('button',name='Fleire format',exact=True)
  more.click()
  expect(more).to_have_attribute('aria-expanded','true')
  wizard.get_by_role('button',name='Chipper',exact=True).click()
  expect(more).to_have_attribute('aria-expanded','false')
  page.get_by_role('button',name='Utan tidsgrense',exact=True).click()
  page.get_by_role('button',name='Legg til øving',exact=True).first.click()
  picker=page.get_by_role('region',name='Vel øvingar til WOD')
  try:
   picker.wait_for(timeout=10000)
  except Exception:
   print('PICKER DIAGNOSTICS',errors,page.locator('body').inner_text()[:4000],flush=True)
   raise
  picker.get_by_role("searchbox",name="Finn øving",exact=True).fill('Air Squat')
  try:
   picker.get_by_role('button',name='Legg til Air Squat i WOD',exact=True).click(timeout=10000)
   picker.get_by_role('button',name='Ferdig · 1 valde',exact=True).click()
   expect(page.get_by_role('navigation',name='Trinn i WOD-byggaren').get_by_role('button',name='Bygg økta',exact=True)).to_have_attribute('aria-current','step')
   assert page.get_by_role('region',name='Dosering',exact=True).locator('.gg-compact-dose-row').count()==1
   page.get_by_role('button',name='Legg til øving',exact=True).first.click()
   picker.get_by_role('searchbox',name='Finn øving',exact=True).fill('Air Squat')
   picker.get_by_role('button',name='Legg til Air Squat på nytt. Vald 1 gonger.',exact=True).click(timeout=10000)
  except Exception:
   print('CATALOGUE DIAGNOSTICS',errors,page.locator('body').inner_text(timeout=2500)[:5000],flush=True)
   raise
  picker.get_by_role('button',name='Ferdig · 2 valde',exact=True).click()
  grid=page.get_by_role('region',name='Dosering',exact=True)
  grid.wait_for(timeout=10000)
  rows=grid.locator('.gg-compact-dose-row')
  assert rows.count()==2
  assert page.locator('.wod-selected-list').count()==0
  expect(page.get_by_role('navigation',name='Trinn i WOD-byggaren').get_by_role('button',name='Bygg økta',exact=True)).to_have_attribute('aria-current','step')
  # Direct typing is the default: no second panel. Enter moves to the next field.
  first=rows.first.get_by_role('textbox',name='Air Squat · RX · Reps',exact=True)
  first.fill('23')
  first.press('Enter')
  assert rows.nth(1).get_by_role('textbox',name='Air Squat · RX · Reps',exact=True).evaluate('(el)=>el===document.activeElement')
  assert first.input_value()=='23'
  assert grid.get_by_role('group',name='Dosering · talpanel',exact=True).count()==0
  levels=grid.locator('details.gg-level-options')
  expect(levels.locator('summary')).to_be_visible()
  if not levels.evaluate('(el)=>el.open'): levels.locator('summary').click()
  grid.get_by_role('button',name='Bruk eige tastatur',exact=True).click()
  rows.first.get_by_role('button',name='Reps',exact=False).click()
  panel=grid.get_by_role('group',name='Dosering · talpanel',exact=True)
  pad=panel.get_by_role('group',name='Numerisk tastatur',exact=True)
  pad.get_by_role('button',name='2',exact=True).click()
  pad.get_by_role('button',name='5',exact=True).click()
  assert '25' in rows.first.get_by_role('button',name='Reps',exact=False).inner_text()
  # Re-enter a filled field with a single tap, including narrow landscape screens.
  panel.get_by_role('button',name='Lukk tastatur',exact=True).click()
  rows.first.get_by_role('button',name='Reps',exact=False).click()
  pad.get_by_role('button',name='2',exact=True).click()
  assert rows.first.get_by_role('button',name='Reps',exact=False).inner_text().strip()=='2'
  pad.get_by_role('button',name='5',exact=True).click()
  assert rows.first.get_by_role('button',name='Reps',exact=False).inner_text().strip()=='25'
  pad.get_by_role('button',name='Neste øving',exact=True).click()
  assert '2/2' in panel.locator('.gg-keypad-context small').inner_text()
  pad.get_by_role('button',name='1',exact=True).click()
  pad.get_by_role('button',name='5',exact=True).click()
  pad.get_by_role('button',name='Ferdig',exact=True).click()
  assert grid.get_by_role('group',name='Dosering · talpanel',exact=True).count()==0
  grid.get_by_role('button',name='Scaled',exact=True).click()
  rows.first.get_by_role('button',name='Reps',exact=False).click()
  pad.get_by_role('button',name='8',exact=True).click()
  panel.get_by_role('button',name='Lukk tastatur',exact=True).click()
  page.get_by_role('button',name='Sjå WOD',exact=True).click()
  assert page.get_by_role('region',name='Gjennomgang av WOD').is_visible()
  page.locator('.gg-workspace-header').get_by_role('button',name='Tilbake',exact=True).click()
  assert rows.count()==2
  if not levels.evaluate('(el)=>el.open'): levels.locator('summary').click()
  assert grid.get_by_role('button',name='Scaled',exact=True).get_attribute('aria-pressed')=='true'
  if grid.get_by_role('button',name='Bruk eige tastatur',exact=True).count(): grid.get_by_role('button',name='Bruk eige tastatur',exact=True).click()
  assert '8' in rows.first.get_by_role('button',name='Reps',exact=False).inner_text()
  grid.get_by_role('button',name='Alle nivå',exact=True).click()
  matrix=grid.locator('.gg-leonardo-dose-level')
  assert matrix.count()==6
  matrix.nth(2).get_by_role('button',name='Reps',exact=False).click()
  pad.get_by_role('button',name='6',exact=True).click()
  panel.get_by_role('button',name='Lukk tastatur',exact=True).click()
  assert '6' in matrix.nth(2).get_by_role('button',name='Reps',exact=False).inner_text()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  page.get_by_role('button',name='Sjå WOD',exact=True).click()
  assert page.locator('.gg-sixstep-header small').inner_text()=='Førehandsvising'
  assert page.get_by_role('button',name='Lagra privat og start økta →',exact=True).count()==0
  page.locator('.gg-workspace-header').get_by_role('button',name='Tilbake',exact=True).click()
  assert not page.get_by_role('region',name='Gjennomgang av WOD').is_visible()
  assert rows.count()==2
  expect(page.locator('.gg-workspace-save-actions').get_by_role('button',name='Lagra for Testmedlem',exact=True)).to_have_count(0)
  page.get_by_role('button',name='Sjå WOD',exact=True).click()
  expect(page.get_by_role('region',name='Gjennomgang av WOD')).to_be_visible()
  page.get_by_role('button',name='Lagra for Testmedlem',exact=True).click()
  try:
   page.wait_for_function("document.querySelector('[data-testid=builder-payload]').textContent.length>0",timeout=10000)
  except Exception:
   print('SAVE DIAGNOSTICS',errors,page.locator('body').inner_text()[:5000],flush=True)
   raise
  payload=json.loads(page.get_by_test_id('builder-payload').text_content())
  assert payload['is_published'] is False,payload
  s=payload['timer_settings']['workout_schema'];assert payload['format']=='Chipper'
  assert s['time_cap_seconds'] is None
  assert [i['levels']['rx']['reps'] for i in s['items']]==['25','15']
  assert s['items'][0]['levels']['scaled']['reps']=='8'
  assert s['items'][0]['levels']['foundation']['reps']=='6'
  assert s['wod_engine']['blocks'][0]['items']==s['items']
  assert not errors,errors
  assert not external,external
  print('PASS actual Chipper duplicate exercise / keypad / independent levels / saved schema',width,height,flush=True)
  ctx.close()
 browser.close()
