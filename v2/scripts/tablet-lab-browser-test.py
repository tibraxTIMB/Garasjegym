"""Runs the built, actual App in a separate synthetic backend. No remote requests."""
import json
from playwright.sync_api import sync_playwright, expect
BASE='http://127.0.0.1:4182'
WOD={'name':'Ingeniørprøve AMRAP','format':'AMRAP','duration_minutes':4,'movements':'10 Air squat','timer_settings':{'workout_schema':{'version':6,'format':'AMRAP','duration_seconds':240,'items':[{'exercise_id':'lab-ex','exercise_name':'Air squat','category':'Styrke','equipment':'Kroppsvekt','sort_order':1,'reps':10}]}}}
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True)
 context=browser.new_context(viewport={'width':1440,'height':900},color_scheme='dark')
 external=[]
 def route_request(route):
  if route.request.url.startswith(BASE):route.continue_()
  else:external.append(route.request.url);route.abort()
 context.route('**/*',route_request)
 page=context.new_page()
 # Use Playwright's browser clock to cross a real three-minute boundary without a wall-clock wait.
 page.clock.install()
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.type+': '+m.text) if m.type=='error' else None)
 page.goto(BASE+'/host.html')
 page.evaluate("""() => {localStorage.setItem('production-sentinel','unchanged');window.labReady=false;window.addEventListener('message',e=>{if(e.data?.channel==='gg-werkstatt-tablet-v1'&&e.data.type==='ready')window.labReady=true});const wrapper=document.createElement('div');wrapper.style.cssText='position:relative;width:440px;height:704px;overflow:hidden';const f=document.createElement('iframe');f.id='lab';f.allowFullscreen=true;f.width=800;f.height=1280;f.style.cssText='display:block;border:0;transform:scale(.55);transform-origin:top left';f.setAttribute('sandbox','allow-scripts allow-same-origin');f.src='/Garasjegym/tablet-lab.html';wrapper.append(f);document.body.append(wrapper)}""")
 page.wait_for_function('window.labReady===true',timeout=30000)
 frame=page.frame_locator('#lab')
 frame.get_by_text('TESTLAB · ingen resultat blir lagra i produksjon',exact=True).wait_for()
 child=page.frames[-1]
 assert child.evaluate("localStorage.getItem('production-sentinel')") is None
 child.evaluate("localStorage.setItem('production-sentinel','test-only')")
 assert page.evaluate("localStorage.getItem('production-sentinel')")=='unchanged'
 page.evaluate("""wod=>document.getElementById('lab').contentWindow.postMessage({channel:'gg-werkstatt-tablet-v1',type:'wod',wod},location.origin)""",WOD)
 try:
  child.wait_for_function("document.documentElement.dataset.ggLabContent==='wod'",timeout=10000)
  frame.get_by_role('button',name='Tren no',exact=True).wait_for(timeout=30000)
 except Exception:
  print('LAB DIAGNOSTICS',json.dumps({'body':child.locator('body').inner_text()[:6000],'errors':errors,'dataset':child.evaluate('({...document.documentElement.dataset})')},ensure_ascii=False),flush=True)
  page.screenshot(path='ui-audit-results/tablet-lab-failure.png')
  raise
 assert frame.get_by_role('dialog').get_by_text('Ingeniørprøve AMRAP',exact=True).count()>=1
 assert child.evaluate("document.documentElement.dataset.ggDevice")=='tablet'
 assert child.evaluate("document.documentElement.dataset.ggOrientation")=='portrait'
 try:
  launch=frame.get_by_role('button',name='Tren no',exact=True)
  # A normal pointer click on the scaled viewport, not a forced/JS click.
  launch.click(timeout=15000)
  # Ready timer is the default, with preparation available on demand.
  frame.locator('.gg-live-timer').wait_for(state='visible',timeout=15000)
  frame.get_by_role('button',name='Tilpass økta før start',exact=True).click(timeout=15000)
  review=frame.get_by_role('region',name='Gjennomgang før start',exact=True)
  review.wait_for(timeout=20000)
  review.get_by_text('Air squat',exact=True).wait_for(timeout=10000)
  assert frame.locator('.gg-live-timer').count()==0
  review.get_by_role('button',name='Opne timer',exact=True).click(timeout=15000)
  # Optional warmup guidance must not gate the main timer.
  preparation=frame.get_by_role('region',name='Førebu hovudøkta')
  preparation.wait_for(timeout=20000)
  guide=preparation.get_by_text('Valfritt oppvarmingsforslag',exact=True)
  guide.wait_for(timeout=15000)
  assert preparation.get_by_role('button',name='Start hovudøkta',exact=True).count()==0
  # A launched WOD opens its full-screen timer over the preparation area.
  # The guide is present but is not a modal or mandatory interaction.
  # Exercise the foreground timer, not controls behind its overlay.
  frame.locator('.gg-live-timer').wait_for(state='visible',timeout=15000)
  frame.get_by_role('timer',name='TID ATT: 04:00').wait_for(state='visible',timeout=10000)
  start=frame.get_by_role('button',name='Start no',exact=True)
  start.wait_for(timeout=20000)
  start.click(timeout=15000)
  frame.get_by_text('PÅGÅR',exact=True).wait_for(timeout=10000)
  frame.get_by_role('button',name='Pause',exact=True).wait_for(timeout=10000)
  page.screenshot(path='ui-audit-results/tablet-lab-actual-timer.png')
  timer=frame.locator('.gg-live-timer')
  timer.get_by_role('button',name='Pause',exact=True).click(timeout=10000)
  timer.get_by_role('button',name='Hald fram',exact=True).wait_for(timeout=10000)
  timer.get_by_role('button',name='Hald fram',exact=True).click(timeout=10000)
  timer.get_by_role('button',name='Pause',exact=True).wait_for(timeout=10000)
  timer.get_by_role('button',name='Avslutt',exact=True).click(timeout=10000)
  frame.get_by_role('dialog',name='Stadfest avslutning').get_by_role('button',name='Avslutt · resultat',exact=True).click(timeout=10000)
  # ACTA 2.0: a standalone AMRAP saves directly; no duplicate summary screen.
  result=frame.locator('.gg-acta-direct')
  result.wait_for(state='visible',timeout=15000)
  result.get_by_role('button',name='Lagre økt',exact=True).wait_for(timeout=10000)
  rounds=result.locator('input[data-result-field="scoreRounds"]:visible')
  reps=result.locator('input[data-result-field="scoreReps"]:visible')
  assert rounds.count()==1 and reps.count()==1
  rounds.fill('1')
  reps.fill('3')
  assert frame.get_by_role('complementary',name='Garasjegym taltastatur').count()==0
  reps.press('Tab')
  assert rounds.input_value()=='1' and reps.input_value()=='3'
  page.screenshot(path='ui-audit-results/tablet-lab-result.png')
  # H09: real offline state, not a mocked application event. No RPC until online.
  context.set_offline(True)
  child.wait_for_function('navigator.onLine===false',timeout=10000)
  try:
   frame.get_by_role('button',name='Lagre økt',exact=True).click(timeout=15000)
   frame.get_by_text('Resultatet er sikra på eininga. Ventar på nett for automatisk lagring.',exact=True).wait_for(timeout=10000)
   assert frame.get_by_role('region',name='Etter økta').count()==0
   page.screenshot(path='ui-audit-results/tablet-lab-offline-save.png')
  finally:
   context.set_offline(False)
  after=frame.get_by_role('region',name='Etter økta')
  after.get_by_text('Økta er lagra',exact=True).wait_for(timeout=20000)
  after.get_by_role('button',name='Sjå øktresultat',exact=True).click(timeout=15000)
  detail=frame.get_by_role('dialog',name='Detaljar om treningsøkt',exact=True)
  detail.get_by_role('heading',name='Ingeniørprøve AMRAP',exact=True).wait_for(timeout=15000)
  expect(detail.get_by_role('button',name='Fleire val for økta',exact=True)).to_be_enabled(timeout=15000)
  expect(after).to_have_count(0)
  detail.get_by_role('button',name='Tilbake',exact=True).click(timeout=15000)
  expect(detail).to_have_count(0)
  history=frame.locator('.history-log-main').filter(has_text='Ingeniørprøve AMRAP')
  history.wait_for(timeout=20000)
  assert history.count()==1
  assert '1 rundar + 3 reps' in history.inner_text()
  page.screenshot(path='ui-audit-results/tablet-lab-history.png')
 except Exception:
  print('LAB TIMER DIAGNOSTICS',json.dumps({'body':child.locator('body').inner_text()[:6000],'errors':errors,'dataset':child.evaluate('({...document.documentElement.dataset})')},ensure_ascii=False),flush=True)
  page.screenshot(path='ui-audit-results/tablet-lab-timer-failure.png')
  raise
 # Retrospective entry: actual WOD card in built App, without a timer or watch.
 page.evaluate("window.labReady=false;document.getElementById('lab').src='/Garasjegym/tablet-lab.html?reset=retrospective'")
 page.wait_for_function('window.labReady===true',timeout=30000)
 child=page.frames[-1]
 page.evaluate("""wod=>document.getElementById('lab').contentWindow.postMessage({channel:'gg-werkstatt-tablet-v1',type:'wod',wod},location.origin)""",{**WOD,'name':'Retrospektiv Hardingboksen'})
 frame.get_by_role('button',name='Etterregistrer resultat',exact=True).click(timeout=30000)
 result=frame.locator('.gg-acta-result')
 result.wait_for(state='visible',timeout=15000)
 assert frame.locator('.gg-live-timer').count()==0
 assert frame.get_by_role('region',name='Gjennomgang før start',exact=True).count()==0
 assert frame.get_by_role('button',name='Start no',exact=True).count()==0
 draft_key='garasjegym.workout-draft.v1.werkstatt-isolated-tablet-member-v1'
 child.wait_for_function("key=>{const d=JSON.parse(localStorage.getItem(key)||'{}');return d.manualEntry===true&&d.manualLibraryEntry===true&&d.finishOpen===true&&d.sessionPrepared===false&&d.timerSnapshot?.elapsed===0&&d.timerSnapshot?.running===false}",arg=draft_key,timeout=10000)
 result.get_by_role('button',name='Samla oversikt',exact=True).click(timeout=10000)
 rounds=result.locator('input[data-result-field="scoreRounds"]:visible')
 reps=result.locator('input[data-result-field="scoreReps"]:visible')
 assert rounds.input_value()=='' and reps.input_value()==''
 rounds.fill('2')
 reps.fill('3')
 assert frame.get_by_role('complementary',name='Garasjegym taltastatur').count()==0
 assert rounds.input_value()=='2' and reps.input_value()=='3'
 result.get_by_label('Treningsstad (valfritt)').fill('Hardingboksen')
 result.get_by_role('button',name='Lagre økt',exact=True).click(timeout=15000)
 after=frame.get_by_role('region',name='Etter økta')
 after.get_by_text('Økta er lagra',exact=True).wait_for(timeout=20000)
 after.get_by_role('button',name='Sjå øktresultat',exact=True).click(timeout=15000)
 detail=frame.get_by_role('dialog',name='Detaljar om treningsøkt',exact=True)
 detail.get_by_role('heading',name='Retrospektiv Hardingboksen',exact=True).wait_for(timeout=15000)
 expect(detail.get_by_role('button',name='Fleire val for økta',exact=True)).to_be_enabled(timeout=15000)
 expect(after).to_have_count(0)
 detail.get_by_role('button',name='Tilbake',exact=True).click(timeout=15000)
 expect(detail).to_have_count(0)
 history=frame.locator('.history-log-main').filter(has_text='Retrospektiv Hardingboksen')
 history.wait_for(timeout=20000)
 assert history.count()==1
 assert '2 rundar + 3 reps' in history.inner_text()
 print('Retrospective WOD card: direct manual entry, no timer, actual score and saved history passed')
 # H08: real composite runtime, including the timed and manual portions of prep.
 page.evaluate("window.labReady=false;document.getElementById('lab').src='/Garasjegym/tablet-lab.html?reset=composite'")
 page.wait_for_function('window.labReady===true',timeout=30000)
 child=page.frames[-1]
 def movement(block,identity,name,reps=None,seconds=None):
  row={'block_id':block,'exercise_id':identity,'exercise_name':name,'category':'Styrke','equipment':'Kroppsvekt'}
  if reps is not None:
   row['reps']=reps
   row['levels']={level:{'reps':str(reps),'loadMode':'none'} for level in ('rx','scaled','foundation')}
  if seconds is not None:row.update({'work_seconds':seconds,'warmup_stage':'timed','equipment':'Romaskin'})
  return row
 blocks=[
  {'id':'prep','title':'Oppvarming','format':'Eigen økt','duration_seconds':60,'flowPurpose':'prep','flowReporting':'done','transitionMode':'manual','items':[movement('prep','lab-row','Row',seconds=3),movement('prep','lab-bird','Bird dog',reps=8)]},
  {'id':'emom','title':'Press EMOM','format':'EMOM','duration_seconds':540,'emomIntervalSeconds':180,'emomLayout':'all','transitionMode':'timed','transitionSeconds':30,'items':[movement('emom','lab-push','Push-up',reps=5)]},
  {'id':'fran','title':'Fran','format':'For Time','duration_seconds':600,'transitionMode':'manual','items':[movement('fran','lab-thruster','Thruster',reps='21-15-9'),movement('fran','lab-pull','Pull-up',reps='21-15-9')]}
 ]
 all_items=[item for block in blocks for item in block['items']]
 for i,item in enumerate(all_items):item['sort_order']=i+1
 composite={'name':'HEILWERK samansett prøve','format':'Samansett økt','duration_minutes':20,'movements':'Row, Bird dog, Push-up, Thruster, Pull-up','timer_settings':{'workout_schema':{'version':6,'format':'Samansett økt','items':all_items,'composite_blocks':blocks,'wod_engine':{'version':2,'participation':'individual','participant_count':1,'collaboration':'solo','blocks':blocks}}}}
 page.evaluate("""wod=>document.getElementById('lab').contentWindow.postMessage({channel:'gg-werkstatt-tablet-v1',type:'wod',wod},location.origin)""",composite)
 try:
  frame.get_by_role('button',name='Tren no',exact=True).click(timeout=30000)
  frame.locator('.gg-live-timer').wait_for(state='visible',timeout=15000)
  frame.get_by_role('button',name='Tilpass økta før start',exact=True).click(timeout=15000)
  review=frame.get_by_role('region',name='Gjennomgang før start',exact=True)
  review.get_by_role('button',name='Scaled',exact=True).click(timeout=10000)
  review.get_by_role('button',name='Opne timer',exact=True).click(timeout=10000)
  timer=frame.locator('.gg-live-timer')
  timer.get_by_role('button',name='Skjul nettlesarfelt – ekte fullskjerm',exact=True).click(timeout=15000)
  child.wait_for_function("Boolean(document.fullscreenElement?.classList.contains('gg-composite-training'))",timeout=10000)
  child.evaluate("window.ggTestTimerRoot=document.fullscreenElement")
  def assert_same_timer_shell():
   assert child.evaluate("Boolean(window.ggTestTimerRoot && document.fullscreenElement===window.ggTestTimerRoot)")
   timer.get_by_role('button',name='Vis nettlesarfelt',exact=True).wait_for(timeout=10000)
  assert_same_timer_shell()
  timer.get_by_role('button',name='Start no',exact=True).click(timeout=15000)
  activation=timer.get_by_role('region',name='Aktivering og teknikk')
  activation.get_by_text('Bird dog',exact=True).wait_for(timeout=15000)
  assert_same_timer_shell()
  activation.get_by_role('button',name='Ferdig med oppvarming',exact=True).click(timeout=10000)
  timer.get_by_text('HEILWERK samansett prøve · Del A · Press EMOM',exact=True).wait_for(timeout=10000)
  timer.get_by_text('KLAR',exact=True).wait_for(timeout=10000)
  timer.get_by_text('Push-up',exact=False).wait_for(timeout=10000)
  assert_same_timer_shell()
  assert frame.get_by_role('button',name='Lagre økt',exact=True).count()==0
  assert frame.get_by_role('region',name='Oppvarming ferdig',exact=True).count()==0
  assert timer.get_by_role('button',name='Pause',exact=True).count()==0
  start_next=timer.get_by_role('button',name='Start no',exact=True)
  assert start_next.evaluate('button=>button.getBoundingClientRect().height')>=42
  page.screenshot(path='ui-audit-results/tablet-lab-warmup-handoff.png')
  start_next.click(timeout=15000)
  timer.get_by_text('E3MOM',exact=True).wait_for(timeout=10000)
  timer.get_by_text('ARBEID ATT',exact=True).wait_for(timeout=10000)
  interval=timer.locator('.gg-live-timer__rounds')
  interval.get_by_text('INTERVALL',exact=True).wait_for(timeout=10000)
  interval.get_by_text('1/3',exact=True).wait_for(timeout=10000)
  assert_same_timer_shell()
  timer.get_by_role('button',name='Pause',exact=True).wait_for(timeout=10000)
  assert timer.get_by_role('button',name='Avslutt heile økta',exact=True).count()==0
  draft_key='garasjegym.workout-draft.v1.werkstatt-isolated-tablet-member-v1'
  child.wait_for_function("key=>JSON.parse(localStorage.getItem(key)||'{}').timerSnapshot?.block_results?.[1]?.elapsed>=1",arg=draft_key,timeout=10000)
  # E3MOM must advance automatically, without any manual round action.
  page.clock.fast_forward(180000)
  interval.get_by_text('2/3',exact=True).wait_for(timeout=10000)
  child.wait_for_function("key=>{const b=JSON.parse(localStorage.getItem(key)||'{}').timerSnapshot?.block_results?.[1];return b?.elapsed>=180&&b?.elapsed<360&&b?.roundsCompleted===1&&b?.running===true}",arg=draft_key,timeout=10000)
  assert_same_timer_shell()
  timer.get_by_role('button',name='Pause',exact=True).click(timeout=10000)
  timer.get_by_role('button',name='Avslutt heile økta',exact=True).wait_for(timeout=10000)
  timer.get_by_role('button',name='Hald fram',exact=True).click(timeout=10000)
  timer.get_by_role('button',name='Pause',exact=True).wait_for(timeout=10000)
  assert timer.get_by_role('button',name='Avslutt heile økta',exact=True).count()==0
  timer.get_by_role('button',name='Forkorta · neste del',exact=True).click(timeout=10000)
  finish=frame.get_by_role('dialog',name='Stadfest avslutning')
  finish.get_by_text('Heile intervall: 1 av 3.',exact=False).wait_for(timeout=10000)
  finish.get_by_role('button',name='Nei – berre tidlegare intervall',exact=True).click(timeout=10000)
  timer.get_by_role('timer',name='Pause mellom øktdelar').wait_for(timeout=10000)
  assert_same_timer_shell()
  child.wait_for_function("key=>JSON.parse(localStorage.getItem(key)||'{}').timerSnapshot?.composite_transition?.mode==='timed'",arg=draft_key)
  # Visibility and interval expiry may wake together when returning to the app.
  # Dispatch multiple observers in one task against the actual stored deadline.
  child.evaluate("""key=>{
   const pause=JSON.parse(localStorage.getItem(key)).timerSnapshot.composite_transition;
   const original=Date.now;Date.now=()=>pause.deadline+2000;
   try{for(let i=0;i<3;i++)document.dispatchEvent(new Event('visibilitychange'))}finally{Date.now=original}
  }""",draft_key)
  timer.get_by_text('0/6 øvingstrinn · 0 reps stadfesta',exact=True).wait_for(timeout=10000)
  timer.get_by_role('button',name='Pause',exact=True).wait_for(timeout=10000)
  assert_same_timer_shell()
  child.wait_for_function("key=>JSON.parse(localStorage.getItem(key)||'{}').timerSnapshot?.active_block_index===2",arg=draft_key)
  after_pause=child.evaluate("key=>JSON.parse(localStorage.getItem(key)).timerSnapshot",draft_key)
  assert after_pause['composite_breaks']==[{'from':1,'planned_seconds':30,'elapsed_seconds':32}],after_pause['composite_breaks']
  assert after_pause['block_summary'][0]['completed']
  assert after_pause['block_results']['1']['roundsCompleted']==1
  total=0
  for i,reps in enumerate((21,21,15,15,9)):
   timer.get_by_role('button',name='FERDIG · NESTE ØVING',exact=True).click(timeout=15000)
   total+=reps
   timer.get_by_text(f'{i+1}/6 øvingstrinn · {total} reps stadfesta',exact=True).wait_for(timeout=10000)
  page.screenshot(path='ui-audit-results/tablet-lab-fran-five.png')
  timer.get_by_role('button',name='FERDIG · RESULTAT',exact=True).click(timeout=15000)
  frame.get_by_role('button',name='Lagre økt',exact=True).or_(frame.get_by_role('button',name='Samla oversikt',exact=True)).wait_for(timeout=15000)
  child.wait_for_function('document.fullscreenElement===null',timeout=10000)
  page.screenshot(path='ui-audit-results/tablet-lab-composite-result.png')
  # Explicitly discard this synthetic composite so the following plan test
  # cannot accidentally inherit its unfinished draft.
  frame.get_by_role('button',name='Forkast økta · ikkje lagre',exact=True).click(timeout=15000)
  frame.get_by_role('alertdialog',name='Forkasta økta?').get_by_role('button',name='Forkast økt',exact=True).click(timeout=15000)
  frame.get_by_role('button',name='Forkast økta · ikkje lagre',exact=True).wait_for(state='hidden',timeout=15000)
 except Exception:
  print('COMPOSITE DIAGNOSTICS',json.dumps({'body':child.locator('body').inner_text()[:8000],'errors':errors[-12:]},ensure_ascii=False),flush=True)
  page.screenshot(path='ui-audit-results/tablet-lab-composite-failure.png')
  raise
 print('H08 same native fullscreen through row, activation, direct idle Del A, EMOM, timed pause and Fran; exits at result review')
 # A fresh document tests plan preview without overwriting an active test session.
 page.evaluate("window.labReady=false;document.getElementById('lab').src='/Garasjegym/tablet-lab.html?reset=1'")
 page.wait_for_function('window.labReady===true',timeout=30000)
 plan={'kind':'plan','title':'Ingeniørprøve plan','weeks':2,'sessions':[{'id':'lab-plan-session-1','sequence_no':1,'week_no':2,'day_no':1,'title':'Prøveøkt plan','estimated_minutes':30,'session_kind':'training','status':'planned','wod_id':None,'workout_snapshot':None}],'wods':[]}
 page.evaluate("""plan=>document.getElementById('lab').contentWindow.postMessage({channel:'gg-werkstatt-tablet-v1',type:'plan',plan},location.origin)""",plan)
 frame.get_by_text('Ingeniørprøve plan',exact=True).wait_for(timeout=30000)
 page.screenshot(path='ui-audit-results/tablet-lab-actual-plan.png')
 assert not external,external
 print('Tablet Lab: storage isolation, actual WOD card/timer, pause/resume, score/save/history, actual plan, no remote requests passed')
 browser.close()
