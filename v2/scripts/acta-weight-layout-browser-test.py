"""Real result-review layout at phone widths. No production network or user data."""
import os
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:'+os.environ.get('ACTA_PORT','4173')
KEY='garasjegym.workout-draft.v1.demo-member'
weight={'key':'wall','exercise_name':'Wall Ball Shot','equipment':'Medisinball','uses_load':True,'uses_height':False,'rowValue':'','rowUnit':'m','sets':[{'reps':'9','load_kg':'22.5','height_cm':'','time_text':'','time_seconds':''}]}
schema={'format':'Intervall','flowPurpose':'perform','flowReporting':'done','items':[{'exercise_name':'Wall Ball Shot','reps':'9','load_mode':'kg'}]}
draft={'version':1,'memberId':'demo-member','mode':'active','saveToken':'10000000-0000-4000-8000-000000000006','title':'Intervall layout','format':'Intervall','duration':'5','finishOpen':True,'sessionPrepared':False,'timerSnapshot':{'elapsed':80,'phase':'FERDIG','running':False,'roundsCompleted':2,'laps':[]},'items':[weight],'source':{'id':'audit-weight','name':'Intervall layout','format':'Intervall','timer_settings':{'workout_schema':schema}}}
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(320,640),(360,800),(390,844),(844,390)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,locale='nn-NO',service_workers='block')
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(BASE+'/ui-audit.html')
  page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[KEY,draft])
  page.goto(BASE+'/ui-audit.html?scenario=audit-frontdienst&screen=training')
  result=page.locator('.gg-acta-result');expect(result).to_be_visible(timeout=12000)
  pad=result.locator('.gg-quick-weight')
  expect(pad).to_be_visible()
  num=pad.locator('input');expect(num).to_have_value('22.5')
  buttons=pad.locator('.gg-quick-weight-steps>button')
  assert buttons.count()==4
  geometry=pad.evaluate("""el=>{
   const box=e=>e.getBoundingClientRect()
   const own=box(el),num=box(el.querySelector('input'))
   const keys=[...el.querySelectorAll('button')].map(e=>{const b=box(e),style=getComputedStyle(e);return {w:b.width,h:b.height,nowrap:style.whiteSpace,txt:e.innerText}})
   return {w:own.width,numW:num.width,keys,windowW:innerWidth,scrollW:document.documentElement.scrollWidth}
  }""")
  assert all(k['w']>=44 and k['h']>=44 and k['nowrap']=='nowrap' for k in geometry['keys']),geometry
  assert geometry['numW']>=geometry['w']-4,geometry
  assert geometry['scrollW']<=geometry['windowW']+1,geometry
  assert not errors,errors
  print('PASS weight-stepper layout',w,h,geometry['keys'])
  ctx.close()
 browser.close()
