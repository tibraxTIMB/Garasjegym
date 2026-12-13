"""Real UI audit for optional AMRAP variation; isolated browser and synthetic data."""
import os
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:'+os.environ.get('ACTA_PORT','4173')
KEY='garasjegym.workout-draft.v1.demo-member'
def button(scope,name):return scope.get_by_role('button',name=name,exact=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,locale='nn-NO',service_workers='block')
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(BASE+'/ui-audit.html?scenario=audit-builder-warmup&screen=builder')
 button(page,'AMRAP').click()
 button(page,'Legg til øving').click()
 picker=page.get_by_role('region',name='Vel øvingar til WOD')
 for name in ('Air Squat','Burpee'):
  picker.get_by_role('searchbox',name='Finn øving').fill(name)
  button(picker,'Legg til '+name+' i WOD').click()
 button(picker,'Ferdig · 2 valde').click()
 button(page,'Varier rundane').click()
 plan=page.get_by_role('region',name='Varier rundane')
 plan.get_by_text('Ferdige mønster',exact=True).click()
 plan.get_by_label('Rundemønster').select_option('rotate')
 button(plan,'Bruk mønster').click()
 plan.get_by_role('textbox',name='Runde 1 · Air Squat · Reps').fill('5')
 plan.get_by_role('textbox',name='Runde 2 · Burpee · Reps').fill('7')
 button(plan,'Kopier runde 1').click()
 button(plan,'Fjern runde 2').click()
 button(plan,'Bruk rundeplan').click()
 button(page,'Sjå WOD').click()
 review=page.get_by_role('region',name='Gjennomgang av WOD')
 expect(review.get_by_role('region',name='Rundeplan')).to_contain_text('5 reps Air Squat')
 expect(review.get_by_role('region',name='Rundeplan')).to_contain_text('7 reps Burpee')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 assert not errors,errors
 ctx.close()
 ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,locale='nn-NO',service_workers='block')
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.clock.install()
 items=[{'exercise_name':name,'reps':reps,'amrap_rounds':{'version':1,'count':2,'cells':[{'index':i,'order':0}]}} for i,(name,reps) in enumerate([('Air Squat',5),('Burpee',7)])]
 rows=[{'key':str(i),'exercise_name':x['exercise_name'],'uses_height':False,'uses_load':False,'sets':[{'reps':'','load_kg':'','height_cm':'','time_text':'','time_seconds':''}]} for i,x in enumerate(items)]
 schema={'format':'AMRAP','time_cap_seconds':60,'duration_seconds':60,'items':items}
 draft={'version':1,'memberId':'demo-member','mode':'active','saveToken':'10000000-0000-4000-8000-000000000006','title':'AMRAP rundeplan','format':'AMRAP','duration':'1','sessionPrepared':True,'finishOpen':False,'items':rows,'source':{'id':'audit-amrap-matrix','name':'AMRAP rundeplan','format':'AMRAP','timer_settings':{'workout_schema':schema}}}
 page.goto(BASE+'/ui-audit.html')
 page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[KEY,draft])
 page.goto(BASE+'/ui-audit.html?scenario=audit-frontdienst&screen=training')
 timer=page.locator('.gg-live-timer')
 if not timer.is_visible():button(page,'Stor klokke').click()
 button(timer,'Start no').click()
 current=timer.get_by_role('region',name='Aktuell AMRAP-runde')
 expect(current).to_contain_text('RUNDE 1')
 expect(current).to_contain_text('5 reps')
 page.clock.fast_forward(5000)
 button(timer,'RUNDE FULLFØRT').click()
 expect(current).to_contain_text('RUNDE 2')
 expect(current).to_contain_text('7 reps')
 button(timer,'Angre siste registrering').click()
 expect(current).to_contain_text('RUNDE 1')
 page.clock.fast_forward(5000)
 button(timer,'RUNDE FULLFØRT').click()
 page.clock.fast_forward(5000)
 button(timer,'RUNDE FULLFØRT').click()
 expect(current).to_contain_text('RUNDE 3')
 page.clock.fast_forward(46000)
 snapshot=page.evaluate('k=>JSON.parse(localStorage.getItem(k)).timerSnapshot',KEY)
 assert snapshot['roundsCompleted']==2,snapshot
 assert not snapshot['running'],snapshot
 expect(timer.locator('.gg-manual-action')).to_have_count(0)
 expect(timer.get_by_role('button',name='Angre siste registrering')).to_have_count(0)
 result=button(timer,'Før resultat')
 expect(result).to_be_visible()
 assert result.bounding_box()['height']>=52
 assert not errors,errors
 print('PASS AMRAP variation: optional builder, review, round progression, undo and timeout')
 ctx.close()
 browser.close()
