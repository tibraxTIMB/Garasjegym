"""Exact synthetic PT programme journey; requires npm run help:demo."""
import re, sys
old_hook=sys.excepthook
def failure(*err):
 try: print('Synthetic page:',page.locator('body').inner_text(timeout=1000)[:4000], 'page errors:', errors, flush=True)
 except Exception: pass
 old_hook(*err)
sys.excepthook=failure
from playwright.sync_api import sync_playwright, expect
BASE='http://127.0.0.1:4173'
def url(actor):
 return BASE+'/ui-audit.html?scenario=audit-stufenwerk-pt&screen=stufenwerk-pt&actor='+actor
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(390,844),(1280,800)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=w<600)
  blocked=[]
  def route(r):
   if r.request.url.startswith(BASE+'/'):r.continue_()
   else:blocked.append(r.request.url);r.abort()
  ctx.route('**/*',route)
  page=ctx.new_page()
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url('coach'))
  page.get_by_role('button',name=re.compile(r'Planlegg .* i PT-økt')).click(timeout=15000)
  form=page.get_by_role('dialog',name='Planlegg progresjonsarbeid')
  expect(form).to_be_visible()
  expect(form.get_by_label('Vel planlagd økt',exact=True)).to_have_value('skill-session')
  form.get_by_role('button',name='5 min',exact=True).click()
  form.get_by_role('button',name='Etter oppvarming',exact=True).click()
  form.get_by_role('button',name='Legg til i kunden si økt',exact=True).click()
  page.wait_for_function("JSON.parse(sessionStorage.getItem('gg.audit.stufenwerk.session')||'{}').workout_snapshot?.pt_skill_parts?.length===1")
  saved=page.evaluate("JSON.parse(sessionStorage.getItem('gg.audit.stufenwerk.session'))")
  assert saved['wod_id']=='skill-original' and saved['estimated_minutes']==25
  assert saved['workout_snapshot']['note']=='bevar'
  assert saved['workout_snapshot']['pt_skill_parts']==[{'conceptId':'wall-handstand','stage':1,'minutes':5,'placement':'after-warmup'}]
  print('PASS coach snapshot',w,h,flush=True)
  page.goto(url('member'))
  page.get_by_role('button',name='Start økt',exact=True).click(timeout=15000)
  key='garasjegym.workout-draft.v1.demo-member'
  page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'{}').source?.pt_program_wod_id==='skill-original'",arg=key)
  draft=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))",key)
  source=draft['source']
  assert source['session_wod_ids']==['skill-original']
  blocks=source['timer_settings']['workout_schema']['wod_engine']['blocks']
  assert len(blocks)==3 and blocks[0]['warmup_group'] and blocks[2]['format']=='AMRAP'
  assert blocks[1]['kind']=='skill' and blocks[1]['skill']['concept_id']=='wall-handstand' and blocks[1]['skill']['minutes']==5
  print('PASS member original WOD launch',w,h,flush=True)
  page.goto(url('outsider'))
  expect(page.get_by_text(re.compile('PT-øktplanen kunne ikkje stadfestast'))).to_be_visible(timeout=15000)
  assert page.evaluate("localStorage.getItem('garasjegym.workout-draft.v1.demo-outsider')") is None
  assert not errors,errors
  assert not [u for u in blocked if 'supabase' in u],blocked
  ctx.close()
 browser.close()
print('PASS synthetic coach saves optional skill; fresh member opens original WOD; outsider blocked (fixture only)')
