"""Actual WodBuilder v2 create/reopen/edit on a synthetic stand-alone WOD at two sizes."""
import json, sys
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:4173'
START=BASE+'/ui-audit.html?scenario=audit-admin&screen=freiwerk-roundtrip'
MOVES=['Thruster','Pull-up']
def fail(*args):
 try: print('SYNTHETIC UI:',page.locator('body').inner_text(timeout=1000)[:4300],errors,flush=True)
 except Exception: pass
 sys.__excepthook__(*args)
sys.excepthook=fail
def read():
 return json.loads(page.get_by_test_id('builder-payload').text_content())
def check(payload):
 assert payload['format']=='For Time',payload['format']
 s=payload['timer_settings']['workout_schema']
 assert s['time_cap_seconds'] is None
 assert s['round_rep_sequence']==[21,15,9],s.get('round_rep_sequence')
 assert [x['exercise_name'] for x in s['items']]==MOVES
 assert [str(x['levels']['rx']['reps']) for x in s['items']]==['21-15-9']*2
 assert str(s['items'][0]['levels']['scaled']['reps'])=='10',s['items'][0]['levels']
 assert str(s['items'][1]['levels']['scaled']['reps'])=='21-15-9',s['items'][1]['levels']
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
   page.locator('.gg-format-wizard').get_by_role('button',name='For Time',exact=True).click(timeout=15000)
   page.get_by_role('button',name='Utan tidsgrense',exact=True).click()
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
   picker.get_by_role('button',name='Ferdig · 2 valde',exact=True).click()
   grid=page.get_by_role('region',name='Snøggdosering')
   rows=grid.locator('.gg-compact-dose-row')
   expect(rows).to_have_count(2)
   grid.get_by_role('button',name='Scaled',exact=True).click()
   rows.first.get_by_role('button',name='Reps',exact=False).click()
   panel=grid.get_by_role('group',name='Snøggdosering · tastaturpanel',exact=True)
   pad=panel.get_by_role('group',name='Numerisk tastatur',exact=True)
   for digit in ['1','0']: pad.get_by_role('button',name=digit,exact=True).click()
   panel.get_by_role('button',name='Lukk tastatur',exact=True).click()
   grid.get_by_role('button',name='RX',exact=True).click()
   page.get_by_role('button',name='Reps per runde',exact=False).click()
   page.get_by_role('button',name='21-15-9',exact=True).click()
   page.get_by_role('button',name='Bruk mønster',exact=True).click()
   page.get_by_role('navigation',name='Framdrift i WOD-byggjaren').get_by_role('button',name='Gjennomgang',exact=True).click()
   page.get_by_role('button',name='Lagra kladd',exact=True).click()
   page.wait_for_function("document.querySelector('[data-testid=builder-payload]')?.textContent.length>0")
   check(read());print('PASS saved 21–15–9 with one independent Scaled dose and one inherited dose',w,h,flush=True)
   page.goto(START+'&reopen=1')
   for move in MOVES: expect(page.locator('.gg-direct-name').get_by_text(move,exact=True)).to_be_visible(timeout=15000)
   page.get_by_role('button',name='WOD-innstillingar',exact=True).click()
   dialog=page.get_by_role('dialog')
   dialog.get_by_label('Namn',exact=True).fill('FREIWERK · endra namn')
   dialog.get_by_role('button',name='Ferdig',exact=True).click()
   page.get_by_role('button',name='Lagre endringar',exact=True).click()
   page.wait_for_function("JSON.parse(sessionStorage.getItem('gg.audit.freiwerk.wod')||'{}').name==='FREIWERK · endra namn'")
   check(read());print('PASS reopened and saved edit without losing independent Scaled dose',w,h,flush=True)
   assert not errors,errors
   assert read()['id']=='freiwerk-fixture' and read()['is_published'] is False
  except Exception:
   print('SYNTHETIC UI:',page.locator('body').inner_text(timeout=1000)[:4500],errors,flush=True)
   raise
  ctx.close()
 browser.close()
