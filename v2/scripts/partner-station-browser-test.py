"""Actual tablet/mobile timer. No production data or remote API access."""
import os
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:'+os.environ.get('ACTA_PORT','4173')
KEY='garasjegym.workout-draft.v1.demo-member'
def moves(pairs,n):
 return [{'exercise_name':name,'reps':reps} for _ in range(n) for name,reps in pairs]
schema={'format':'For Time','rounds':3,'planned_for_time_rounds':3,'time_cap_seconds':2100,'wod_engine':{'version':2,'participation':'partner','collaboration':'parallel','participant_count':2,'scoring':{'type':'time','fields':['time']}},'items':moves([('Power Clean',2),('Front squat',2),('Push Press',2)],3)+moves([('Box Step-up',8),('Barbell Row',6),('Devil Press',4)],1)+moves([('Dumbbell Reverse Lunge',6),('Kettlebell Around the World',8),('Sit-up',6)],2)}
rows=[{'key':str(i),'exercise_name':m['exercise_name'],'uses_height':False,'uses_load':False,'sets':[{'reps':str(m['reps']),'load_kg':'','height_cm':'','time_text':'','time_seconds':''}]} for i,m in enumerate(schema['items'])]
draft={'version':1,'memberId':'demo-member','mode':'active','saveToken':'10000000-0000-4000-8000-000000000085','title':'Doppelkraft 35','format':'For Time','duration':'35','sessionPrepared':True,'finishOpen':False,'items':rows,'source':{'id':'audit-partner','name':'Doppelkraft 35','format':'For Time','is_published':True,'duration_minutes':35,'timer_settings':{'rounds':3,'workout_schema':schema}}}
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for starter,complete in [('A',True),('B',False)]:
  ctx=browser.new_context(viewport={'width':1024,'height':768},has_touch=True,locale='nn-NO',service_workers='block')
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.clock.install()
  page.goto(BASE+'/ui-audit.html')
  page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[KEY,draft])
  page.goto(BASE+'/ui-audit.html?scenario=audit-frontdienst&screen=training')
  timer=page.locator('.gg-live-timer')
  if not timer.is_visible():page.get_by_role('button',name='Stor klokke',exact=True).click()
  timer.get_by_role('button',name=f'Utøvar {starter} startar på styrke',exact=True).click()
  expect(timer.locator('.gg-samspel-amrap')).to_contain_text('Utøvar '+starter)
  timer.get_by_role('button',name='3 stasjonar',exact=True).click()
  drawer=timer.get_by_role('complementary',name='Øvingar i WOD-en')
  expect(drawer).to_contain_text('S1 · Complex')
  expect(drawer).to_contain_text('S2 · Styrke')
  expect(drawer).to_contain_text('S3 · Kjerne og bein')
  expect(drawer.locator('section')).to_have_count(3)
  drawer.get_by_role('button',name='Lukk øvingslista').click()
  timer.get_by_role('button',name='Start no',exact=True).click()
  for turn in range(18 if complete else 2):
   page.clock.fast_forward(10000)
   name='STYRKE FERDIG · FULLFØR' if turn==17 else 'STYRKE FERDIG · BYT'
   timer.get_by_role('button',name=name,exact=True).click()
   if turn==1:expect(timer.get_by_label('Partnerstasjon')).to_contain_text('S2 · Styrke')
  if not complete:
   page.clock.fast_forward(2100000)
  page.wait_for_timeout(300)
  snapshot=page.evaluate('k=>JSON.parse(localStorage.getItem(k)).timerSnapshot',KEY)
  assert snapshot['partner_station_starter']==starter,snapshot
  totals=snapshot['partner_station_totals']
  assert totals['completed_turns']==(18 if complete else 2),totals
  assert totals['completed_rounds']==(3 if complete else 0),totals
  assert totals['participants']['A']['confirmed_reps']==(228 if complete else 18),totals
  assert totals['participants']['B']['confirmed_reps']==(228 if complete else 18),totals
  assert not snapshot['running'],snapshot
  assert snapshot['phase']==('FERDIG' if complete else 'TIDSGRENSE'),snapshot
  for participant in totals['participants'].values():
   assert participant['strength_seconds']+participant['conditioning_seconds']==totals['elapsed_seconds'],totals
  assert not errors,errors
  print(f'PASS partner station: start {starter}, complete={complete}, totals={totals}')
  ctx.close()
 browser.close()
