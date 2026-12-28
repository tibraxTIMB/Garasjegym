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
  header=page.get_by_role('navigation',name='Trinn i WOD-byggaren',exact=True)
  expect(header).to_have_attribute('data-view','build')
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
   expect(header).to_have_attribute('data-view','build')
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
  expect(header).to_have_attribute('data-view','build')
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
  expect(header).to_have_attribute('data-view','review')
  assert page.get_by_role('region',name='Gjennomgang av WOD').is_visible()
  header.get_by_role('button',name='Tilbake',exact=True).click()
  expect(header).to_have_attribute('data-view','build')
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
  expect(header).to_have_attribute('data-view','review')
  expect(header).to_contain_text('Førehandsvising')
  assert page.get_by_role('button',name='Lagra privat og start økta →',exact=True).count()==0
  header.get_by_role('button',name='Tilbake',exact=True).click()
  expect(header).to_have_attribute('data-view','build')
  assert not page.get_by_role('region',name='Gjennomgang av WOD').is_visible()
  assert rows.count()==2
  expect(page.locator('.gg-workspace-save-actions').get_by_role('button',name='Lagra for Testmedlem',exact=True)).to_have_count(0)
  # Verify that a single shared weight can be split and reaches the timer payload.
  page.get_by_role('button',name='Legg til øving',exact=True).click()
  picker.get_by_role('searchbox',name='Finn øving',exact=True).fill('Back Squat')
  picker.get_by_role('button',name='Legg til Back Squat i WOD',exact=True).click()
  picker.get_by_role('button',name='Ferdig · 3 valde',exact=True).click()
  expect(rows).to_have_count(3)
  if not levels.evaluate('(el)=>el.open'): levels.locator('summary').click()
  levels.get_by_role('button',name='RX',exact=True).click()
  if levels.get_by_role('button',name='Skriv direkte',exact=True).count():
   levels.get_by_role('button',name='Skriv direkte',exact=True).click()
  levels.locator('summary').click()
  expect(rows.last).to_contain_text('Back Squat')
  load=rows.last.locator('.gg-dose-load button')
  expect(load).to_have_count(1)
  load.click()
  dialog=page.get_by_role('dialog',name='Vekt · Back Squat',exact=True)
  shared=dialog.get_by_role('textbox',name='Vekt (kg)',exact=True)
  shared.fill('37,5')
  shared.press('Enter')
  expect(load).to_have_text('37,5 kg')
  load.click()
  dialog.get_by_role('checkbox',name='Ulik vekt for menn og kvinner',exact=True).check()
  expect(dialog.get_by_label('Menn (kg)',exact=True)).to_have_value('37,5')
  women=dialog.get_by_label('Kvinner (kg)',exact=True)
  expect(women).to_have_value('37,5')
  women.fill('25')
  dialog.get_by_role('button',name='Ferdig',exact=True).click()
  expect(load).to_contain_text('M 37,5')
  expect(load).to_contain_text('K 25')
  levels.locator('summary').click()
  levels.get_by_role('button',name='Scaled',exact=True).click()
  levels.locator('summary').click()
  load.click()
  women.fill('20')
  dialog.get_by_role('button',name='Ferdig',exact=True).click()
  expect(load).to_contain_text('K 20')

  # Number of implements is independent of the M/K split. The kilogram
  # prescription is always per implement, including after changing level.
  def select_level(label):
   if not levels.evaluate('(el)=>el.open'): levels.locator('summary').click()
   levels.get_by_role('button',name=label,exact=True).click()
   levels.locator('summary').click()
  select_level('RX')
  page.get_by_role('button',name='Legg til øving',exact=True).click()
  picker.get_by_role('searchbox',name='Finn øving',exact=True).fill('Devil Press')
  picker.get_by_role('button',name='Legg til Devil Press i WOD',exact=True).click()
  picker.get_by_role('button',name='Ferdig · 4 valde',exact=True).click()
  expect(rows).to_have_count(4)
  press=rows.filter(has_text='Devil Press').locator('.gg-dose-pair')
  weights=page.get_by_role('dialog',name='Vekt · Devil Press',exact=True)
  count=weights.get_by_role('group',name='Talet på vekter',exact=True)
  one=count.get_by_role('button',name='Éi vekt',exact=True)
  two=count.get_by_role('button',name='To vekter',exact=True)
  done=weights.get_by_role('button',name='Ferdig',exact=True)
  press.click()
  two.click()
  expect(two).to_have_attribute('aria-pressed','true')
  weights.get_by_label('Vekt (kg per vekt)',exact=True).fill('12,5')
  done.click()
  expect(press).to_have_text('2×12,5 kg')
  press.click()
  one.click()
  expect(weights.get_by_label('Vekt (kg)',exact=True)).to_have_value('12,5')
  weights.get_by_role('button',name='Avbryt',exact=True).click()
  expect(press).to_have_text('2×12,5 kg')
  select_level('Scaled')
  press.click()
  expect(two).to_have_attribute('aria-pressed','true')
  one.click()
  weights.get_by_label('Vekt (kg)',exact=True).fill('8')
  done.click()
  expect(press).to_have_text('8 kg')
  select_level('RX')
  press.click()
  weights.get_by_role('checkbox',name='Ulik vekt for menn og kvinner',exact=True).check()
  expect(weights.get_by_label('Menn (kg per vekt)',exact=True)).to_have_value('12,5')
  weights.get_by_label('Kvinner (kg per vekt)',exact=True).fill('10')
  assert weights.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
  done.click()
  select_level('Foundation')
  expect(press).to_contain_text('M 2×12,5')
  expect(press).to_contain_text('K 2×10')
  select_level('Scaled')
  expect(press).to_have_text('8 kg')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  page.get_by_role('button',name='Sjå WOD',exact=True).click()
  review=page.get_by_role('region',name='Gjennomgang av WOD')
  expect(review).to_be_visible()
  dose=review.locator('.gg-review-dose-card').filter(has_text='Devil Press').locator('.gg-review-levels > div:visible')
  expect(dose).to_contain_text('8 kg')
  review.get_by_role('button',name='RX',exact=True).click()
  expect(dose).to_contain_text(re.compile(r'2\s*×'))
  expect(dose).to_contain_text(re.compile(r'12[,.]5 kg'))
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
  assert len(s['items'])==4
  assert [i['levels']['rx']['reps'] for i in s['items'][:2]]==['25','15']
  assert s['items'][0]['levels']['scaled']['reps']=='8'
  assert s['items'][0]['levels']['foundation']['reps']=='6'
  weight=s['items'][2]['levels']['rx']
  assert weight['loadMode']=='kg' and weight['loadKgMen']=='37.5' and weight['loadKgWomen']=='25',weight
  assert s['items'][2]['levels']['scaled']['loadKgWomen']=='20'
  press_item=s['items'][3]
  assert press_item['exercise_name']=='Devil Press'
  assert press_item['load_kg']==12.5,press_item
  for level,n,men,ladies in [('rx',2,'12.5','10'),('scaled',1,'8','8'),('foundation',2,'12.5','10')]:
   d=press_item['levels'][level]
   assert (d['implementCount'],d['loadMode'],d['loadKgMen'],d['loadKgWomen'])==(n,'kg',men,ladies),(level,d)
  assert s['wod_engine']['blocks'][0]['items']==s['items']
  assert not errors,errors
  assert not external,external
  print('PASS actual Chipper duplicate exercise / keypad / split weights / one or two implements / independent levels / saved schema',width,height,flush=True)
  ctx.close()
 browser.close()
