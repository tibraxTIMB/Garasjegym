"""Actual WodBuilder v2 create/reopen/edit on a synthetic stand-alone WOD at two sizes."""
import json, sys
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:4173'
START=BASE+'/ui-audit.html?scenario=audit-admin&screen=freiwerk-roundtrip'
MOVES=['Power Snatch','Hang Snatch','Overhead Squat']
def fail(*args):
 try: print('SYNTHETIC UI:',page.locator('body').inner_text(timeout=1000)[:4300],errors,flush=True)
 except Exception: pass
 sys.__excepthook__(*args)
sys.excepthook=fail
def read():
 return json.loads(page.get_by_test_id('builder-payload').text_content())
def check(payload):
 assert payload['format']=='EMOM',payload['format']
 s=payload['timer_settings']['workout_schema']
 assert s['interval']['work_every_seconds']==90,s['interval']
 assert s['duration_seconds']==720
 assert s['emom_layout']=='all'
 assert [x['exercise_name'] for x in s['items']]==MOVES
 assert [str(x['levels']['rx']['reps']) for x in s['items']]==['1']*3
 assert [x['minute_slot'] for x in s['items']]==['1,2,3,4,5,6,7,8']*3
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(390,844),(800,1280)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=w<600,locale='nn-NO')
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  page=ctx.new_page();errors=[];page.set_default_timeout(10000)
  page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   page.goto(START)
   page.evaluate("window.clickLog=[];document.addEventListener('click', e=>{const b=e.target.closest('button');if(b)window.clickLog.push([b.getAttribute('aria-label'),e.isTrusted]);},true)")
   page.locator('.gg-format-wizard').get_by_role('button',name='EMOM',exact=True).click(timeout=15000)
   presets=page.get_by_role('group',name='Intervall · hurtigval',exact=True)
   preset=presets.get_by_role('button',name='1:30',exact=True)
   expect(presets.get_by_role('button',name='1 min',exact=True)).to_be_visible()
   expect(presets.get_by_role('button',name='7 min',exact=True)).to_be_visible()
   preset.click()
   expect(preset).to_have_attribute('aria-pressed','true')
   expect(page.get_by_label('Start nytt intervall kvart · minutt',exact=True)).to_have_value('1')
   expect(page.get_by_label('Sekund',exact=True)).to_have_value('30')
   page.get_by_role('group',name='Tal intervall · hurtigval',exact=True).get_by_role('button',name='8',exact=True).click()
   page.get_by_role('button',name='Alle øvingane (supersett)',exact=True).click()
   page.get_by_role('button',name='Bygg økta →',exact=True).click()
   page.get_by_role('button',name='Legg til øving',exact=True).first.click()
   picker=page.get_by_role('region',name='Vel øvingar til WOD')
   for i,move in enumerate(MOVES,1):
    search=picker.get_by_role('searchbox',name='Finn øving',exact=True)
    search.fill(move)
    search.press('Enter')
    label='Vel øving: '+move if i!=2 else 'Legg til '+move+' i WOD'
    add=picker.get_by_role('button',name=label,exact=True)
    if w<600: add.tap()
    else: add.click()
    assert [label,True] in page.evaluate('window.clickLog'),page.evaluate('window.clickLog')
    expect(picker.get_by_role('button',name=f'Ferdig · {i} valde',exact=True)).to_be_enabled()
    print('PASS add',move,w,h,flush=True)
   picker.get_by_role('button',name='Ferdig · 3 valde',exact=True).click()
   grid=page.get_by_role('region',name='Snøggdosering')
   rows=grid.locator('.gg-compact-dose-row')
   expect(rows).to_have_count(3)
   for row in rows.all():
    row.get_by_role('button',name='Reps',exact=False).click()
    panel=grid.get_by_role('group',name='Snøggdosering · tastaturpanel',exact=True)
    panel.get_by_role('group',name='Numerisk tastatur',exact=True).get_by_role('button',name='1',exact=True).click()
    panel.get_by_role('button',name='Lukk tastatur',exact=True).click()
   page.get_by_role('navigation',name='Framdrift i WOD-byggjaren').get_by_role('button',name='Gjennomgang',exact=True).click()
   page.get_by_role('button',name='Lagra kladd',exact=True).click()
   page.wait_for_function("document.querySelector('[data-testid=builder-payload]')?.textContent.length>0")
   check(read());print('PASS created 12 min grouped 1:30 EMOM, 3 × 1 each',w,h,flush=True)
   page.goto(START+'&reopen=1')
   for move in MOVES: expect(page.locator('.gg-direct-name').get_by_text(move,exact=True)).to_be_visible(timeout=15000)
   page.get_by_role('button',name='WOD-innstillingar',exact=True).click()
   dialog=page.get_by_role('dialog')
   dialog.get_by_label('Namn',exact=True).fill('FREIWERK · endra namn')
   dialog.get_by_role('button',name='Ferdig',exact=True).click()
   page.get_by_role('button',name='Lagre endringar',exact=True).click()
   page.wait_for_function("JSON.parse(sessionStorage.getItem('gg.audit.freiwerk.wod')||'{}').name==='FREIWERK · endra namn'")
   check(read());print('PASS reopened and saved edit without losing independent rows or grouping',w,h,flush=True)
   assert not errors,errors
   assert read()['id']=='freiwerk-fixture' and read()['is_published'] is False
  except Exception:
   print('SYNTHETIC UI:',page.locator('body').inner_text(timeout=1000)[:4500],errors,flush=True)
   raise
  ctx.close()
 office=browser.new_context(viewport={'width':1280,'height':800},locale='nn-NO')
 office.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
 page=office.new_page()
 page.goto(START+'&office=1')
 page.get_by_label('WOD-format',exact=True).select_option('EMOM')
 pc=page.get_by_role('group',name='EMOM · hurtigval på PC',exact=True)
 expect(pc.get_by_role('button',name='1 min',exact=True)).to_be_visible()
 expect(pc.get_by_role('button',name='7 min',exact=True)).to_be_visible()
 button=pc.get_by_role('button',name='1:30',exact=True)
 button.click()
 expect(button).to_have_attribute('aria-pressed','true')
 expect(page.get_by_label('Intervall (min)',exact=True)).to_have_value('1')
 seconds=page.get_by_label('Ekstra sekund',exact=True)
 expect(seconds).to_have_value('30')
 seconds.fill('45')
 expect(button).to_have_attribute('aria-pressed','false')
 print('PASS native PC preset and manual-second override',flush=True)
 office.close()
 browser.close()
