"""Real Death By timer: a missed target must stop, not silently create a completed round.
Synthetic browser session only; no network beyond the local UI audit.
"""
import os
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:'+os.environ.get('ACTA_PORT','4173')
KEY='garasjegym.workout-draft.v1.demo-member'
row={'key':'b','exercise_name':'Burpee','uses_height':False,'uses_load':False,'sets':[{'reps':'','load_kg':'','height_cm':'','time_text':'','time_seconds':''}]}
schema={'format':'Death By','ladder':{'interval_seconds':20,'start':2,'step':3},'items':[{'exercise_name':'Burpee','reps':'2'}]}
draft={'version':1,'memberId':'demo-member','mode':'active','saveToken':'10000000-0000-4000-8000-000000000005','title':'Death By test','format':'Death By','duration':'4','sessionPrepared':True,'finishOpen':False,'items':[row],'source':{'id':'audit-death-by','name':'Death By test','format':'Death By','timer_settings':{'workout_schema':schema}}}
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for confirmed,expected,failed in [(False,0,1),(True,1,2)]:
  ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,locale='nn-NO',service_workers='block')
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.clock.install()
  page.goto(BASE+'/ui-audit.html')
  page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[KEY,draft])
  page.goto(BASE+'/ui-audit.html?scenario=audit-frontdienst&screen=training')
  timer=page.locator('.gg-live-timer')
  if not timer.is_visible():page.get_by_role('button',name='Stor klokke',exact=True).click()
  timer.get_by_role('button',name='Start no',exact=True).click()
  if confirmed:
   page.clock.fast_forward(10000)
   timer.get_by_role('button',name='FULLFØRT 2 REPS',exact=True).click()
   page.clock.fast_forward(11000)
   expect(timer).to_contain_text('RUNDE 2')
   page.clock.fast_forward(21000)
  else:
   page.clock.fast_forward(22000)
  expect(timer).to_contain_text(f'STOPPA I RUNDE {failed}')
  expect(timer.get_by_role('button',name='Før resultat',exact=True)).to_be_visible()
  expect(timer.get_by_text(f'TIMEOUT I RUNDE {failed}',exact=True)).to_be_visible()
  timer.get_by_role('spinbutton',name='Reps i ufullført runde').fill('1')
  expect(timer).to_contain_text(f'{expected} rundar + 1 reps')
  snapshot=page.evaluate('k=>JSON.parse(localStorage.getItem(k)).timerSnapshot',[KEY][0])
  assert snapshot['death_by_completed_rounds']==expected,snapshot
  assert snapshot['death_by_failed_round']==failed,snapshot
  assert snapshot['roundsCompleted']==expected,snapshot
  assert snapshot['death_by_extra_reps']==1,snapshot
  assert not snapshot['running'],snapshot
  assert not errors,errors
  print(f'PASS Death By: confirmed={confirmed}, completed={expected}, failure={failed}')
  ctx.close()
 browser.close()
