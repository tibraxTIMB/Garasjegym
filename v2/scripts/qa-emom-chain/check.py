import os
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:4234'
names=['Power Clean','Hang Clean','Jerk']
def setup(pg,rotate,errors,off):
 def tap(n,scope=pg):scope.get_by_role('button',name=n,exact=True).tap()
 direct=os.environ.get('GG_J_MODE')=='direct'
 pg.goto(BASE+'/scripts/qa-emom-chain/index.html?scenario=audit-admin'+('&direct=1' if direct else ''),wait_until='domcontentloaded')
 pg.wait_for_timeout(450)
 emom=pg.get_by_role('button',name='EMOM',exact=True)
 emom.tap()
 expect(emom).to_have_attribute('aria-pressed','true')
 tap('Byt øving kvar gong' if rotate else 'Alle i same intervall')
 tap('2 min',pg.get_by_role('group',name='Intervall · hurtigval'))
 tap('3',pg.get_by_role('group',name='Tal intervall · hurtigval'))
 tap('Bygg økta →')
 if rotate:
  tap('Legg til øving')
  picker=pg.get_by_role('region',name='Vel øvingar til WOD')
  for name in names:
   tap('Legg til '+name+' i WOD',picker)
  tap('Ferdig · 3 valde',picker)
  grid=pg.get_by_role('region',name='Snøggdosering')
  for row in grid.locator('.gg-compact-dose-row').all():
   row.get_by_role('button',name='Reps',exact=False).tap()
   panel=grid.get_by_role('group',name='Snøggdosering · tastaturpanel',exact=True)
   pad=panel.get_by_role('group',name='Numerisk tastatur',exact=True)
   tap('1',pad);tap('Lukk tastatur',panel)
 else:
  tap('Legg til kompleks')
  dialog=pg.get_by_role('dialog',name='Lag eige kompleks')
  for name in names:
   dialog.get_by_role('searchbox').fill(name)
   tap('+ '+name,dialog)
  tap('Legg til kompleks · 3 øvingar',dialog)
 if direct:
  expected=os.environ.get('GG_J_EXPECT_DIRECT','E1MOM')
  expect(pg.get_by_role('region',name='Direkte WOD-redigering')).to_contain_text(expected+' · 1 øvingar')
  tap('Lagre endringar')
 else:
  pg.get_by_role('navigation',name='Framdrift i WOD-byggjaren').get_by_role('button',name='Gjennomgang',exact=True).tap()
  expect(pg.locator('.gg-review-context')).to_contain_text('Éi øving per intervall, i rekkjefølgje' if rotate else 'Alle øvingane i kvart intervall')
  tap('Lagra kladd')
 tap('Sjå lagra prøve-WOD')
 payload=pg.evaluate('window.syntheticWod')
 s=payload['timer_settings']['workout_schema']
 assert s['duration_seconds']==360 and s['interval']['work_every_seconds']==120 and payload['timer_settings']['rounds']==3,s
 assert s['emom_layout']==('rotate' if rotate else 'all'),s
 assert len(s['items'])==(3 if rotate else 1)
 assert [x['minute_slot'] for x in s['items']]==([None]*3 if rotate else ['1,2,3'])
 if rotate:assert [x['exercise_name'] for x in s['items']]==names,s
 else:assert [(x['name'],x['reps']) for x in s['items'][0]['complex_steps']]==[(n,1) for n in names],s
 card=pg.get_by_role('dialog',name='WOD-kort:',exact=False)
 expect(card.get_by_text('kvart 2:00',exact=False).first).to_be_visible()
 for n in names: expect(card.locator('.gg-wod-movement').get_by_text(n,exact=rotate).first).to_be_visible()
 print('GREEN builder → actual save payload → real WOD Card',s['emom_layout'],'direct label '+expected if direct else 'ordinary',flush=True)
 tap('Tren no',card)
 tap('Opne treningstimer')
 clock=pg.get_by_role('timer').first
 expect(clock).to_be_visible()
 tap('Start no')
 for index in range(3):
  rows=pg.locator('.gg-current-doses>div>strong')
  expect(rows).to_have_count(1)
  expect(rows.first).to_contain_text(names[index] if rotate else '1 Power Clean + 1 Hang Clean + 1 Jerk')
  if index<2:pg.clock.fast_forward(121000)
 print('GREEN real running timer rounds 1–3',s['emom_layout'],flush=True)
 if not rotate:
  pg.clock.fast_forward(121000)
  expect(pg.locator('.gg-live-timer__phase')).to_contain_text('FERDIG')
  for cycle in range(1,4): expect(pg.get_by_text('Syklus '+str(cycle),exact=True)).to_be_visible()
  print('GREEN completion and three result cycle rows for one complex',flush=True)
  if os.environ.get('GG_J_FULL_RESULT')=='1':
   tap('Avslutt')
   grid=pg.get_by_label('Alle sett i denne delen')
   expect(grid.locator('.gg-flow-grid-row[data-flow-set]')).to_have_count(3)
   for index,kg,mark in [(1,'20','Fullført'),(2,'25','Mislukka')]:
    grid.get_by_label('1 Power Clean + 1 Hang Clean + 1 Jerk · sett '+str(index)+' · kg',exact=True).fill(kg)
    keypad=pg.get_by_role('complementary',name='Garasjegym taltastatur')
    if keypad.is_visible():tap('Lukk taltastatur',keypad)
    tap(mark+' · sett '+str(index),grid)
   tap('Kontroller resultat')
   tap('Lagre økt')
   pg.wait_for_function('window.syntheticLogs?.length===1')
   rx=pg.evaluate('window.syntheticLogs[0]')
   assert pg.evaluate('window.syntheticWod')==payload
   print('ACTUAL SYNTHETIC RESULT', {k:rx.get(k) for k in ('source_wod_id','score_rounds','score_load_kg','exercises')}, 'COMPLEX',rx.get('result_data',{}).get('complex_results'),flush=True)
   assert rx.get('source_wod_id')=='synthetic-wod',rx
   rd=rx['result_data']
   assert rd['elapsed_seconds']==360 and rd['completed'] is True
   summary=rd['complex_results'][0]
   assert (summary['attempts'],summary['completed'],summary['failed'],summary['best_load_kg'])==(2,1,1,20),summary
   logged=rd['exercise_results'][0]['sets']
   assert [(x['complex_status'],x.get('load_kg'),x.get('reps')) for x in logged]==[('complete',20,1),('failed',25,0),(None,None,None)],logged
   assert len(rx['exercises'])==1 and [x['load_kg'] for x in rx['exercises'][0]['sets']]==[20,None,None]
   print('GREEN actual result save: success 20 kg / failed 25 kg, blank third excluded; one write; original WOD unchanged',flush=True)
 assert not errors and not off,(errors,off)
def main():
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
  for rotate in ((False,) if os.environ.get('GG_J_MODE')=='direct' else (True,) if os.environ.get('GG_J_MODE')=='rotate' else (False,True)):
   c=b.new_context(viewport={'width':390,'height':844},locale='nn-NO',timezone_id='Europe/Oslo',has_touch=True,service_workers='block')
   off=[];errors=[]
   def route(r):
    if r.request.url.startswith(BASE+'/'):return r.continue_()
    off.append(r.request.url);return r.abort()
   c.route('**/*',route);pg=c.new_page();pg.set_default_timeout(5500);pg.clock.install()
   pg.on('pageerror',lambda e:errors.append(str(e)))
   pg.on('dialog',lambda d:d.accept())
   try:setup(pg,rotate,errors,off)
   except Exception:
    print('BODY:',pg.locator('body').inner_text()[-5000:],'SNAP:',pg.evaluate('window.timerEvidence||null'),'ERR:',errors,'OFF:',off,flush=True)
    raise
   c.close()
if __name__=='__main__':main()
