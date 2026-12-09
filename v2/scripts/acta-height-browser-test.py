"""Run against npm run help:demo. Synthetic mock storage only; never a live URL."""
import os
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:"+str(int(os.environ.get("ACTA_PORT","4173")))
URL=BASE+"/ui-audit.html?scenario=audit-frontdienst&screen=training"
KEY='garasjegym.workout-draft.v1.demo-member'
WRITE='gg.audit.frontdienst.writes'
def draft(format,manual,partial):
  layers={'rx':{'reps':'8','heightCmMen':'60','heightCmWomen':'50'}}
  box={'key':'box','exercise_name':'Box Jump','equipment':'Plyoboks','uses_height':True,'uses_load':False,'rowValue':'','rowUnit':'m','sets':[],'prescription_levels':layers,'reps_mode':'fixed'}
  kg={'key':'kb','exercise_name':'Kettlebell Swing','equipment':'Kettlebell','uses_height':False,'uses_load':True,'rowValue':'','rowUnit':'m','sets':[],'reps_mode':'fixed'}
  box_plan={**box,'levels':layers,'reps':8}
  return dict(version=1,memberId='demo-member',mode='active',saveToken='10000000-0000-4000-8000-000000000001',title='Synthetic heights',format=format,duration='5',manualEntry=manual,finishOpen=True,sessionPrepared=False,scoreRounds='2',scoreReps='0',scoreTime='',timerSnapshot=dict(elapsed=80,phase='FERDIG',running=False,roundsCompleted=2,laps=[],session_ended_early=partial),items=[box,kg],source=dict(id='audit-acta-score',name='Synthetic heights',format=format,timer_settings=dict(workout_schema=dict(format=format,items=[box_plan,kg],flowReporting='score'))))
with sync_playwright() as pw:
  for format,manual,height,timed in (("AMRAP",False,60,False),("For Time",False,63,True),("Chipper",False,75,True),("AMRAP",True,None,False),("AMRAP",True,55,False)):
    custom=os.environ.get("CHROMIUM_PATH")
    browser=pw.chromium.launch(headless=True,**({"executable_path":custom,"args":["--no-sandbox","--disable-dev-shm-usage","--single-process"]} if custom else {}))
    context=browser.new_context(viewport={"width":390,"height":844},has_touch=True,locale='nn-NO')
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(BASE+"/ui-audit.html",wait_until='domcontentloaded')
    page.evaluate("([k,d])=>localStorage.setItem(k,JSON.stringify(d))",[KEY,draft(format,manual,timed)])
    page.goto(URL,wait_until='domcontentloaded')
    result=page.locator('.gg-acta-result');expect(result).to_be_visible(timeout=10000)
    heights=result.get_by_label('Box Jump høgd cm',exact=True);expect(heights).to_have_value('')
    hint=result.get_by_text('Planlagt:',exact=False);expect(hint).to_be_visible()
    expect(result.get_by_role('group',name='Box Jump bokshøgd').get_by_role('button')).to_have_count(3)
    kg=result.get_by_label('Kettlebell Swing arbeidsvekt kg',exact=True);expect(kg).to_have_value('')
    kg.fill('19')
    keypad=page.get_by_role('complementary',name='Garasjegym taltastatur')
    if keypad.is_visible(): keypad.get_by_role('button',name='Lukk taltastatur').click()
    if height in (50,60,75): result.get_by_role('button',name=f'{height} cm',exact=True).click()
    elif height is not None:
      heights.fill(str(height))
      if keypad.is_visible(): keypad.get_by_role('button',name='Lukk taltastatur').click()
    expect(heights).to_have_value(str(height) if height else '')
    page.reload(wait_until='domcontentloaded')
    expect(result.get_by_label('Box Jump høgd cm',exact=True)).to_have_value(str(height) if height else '')
    expect(result.get_by_label('Kettlebell Swing arbeidsvekt kg',exact=True)).to_have_value('19')
    control=result.get_by_role('button',name='Kontroller resultat',exact=True)
    if control.is_visible(): control.click()
    if timed:
      manual_time=result.locator('[data-result-field="scoreTime"]')
      manual_time.fill('01:60')
      keypad=page.get_by_role('complementary',name='Garasjegym taltastatur')
      if keypad.is_visible(): keypad.get_by_role('button',name='Lukk taltastatur').click()
      result.get_by_role('button',name='Lagre økt',exact=True).click()
      expect(result.get_by_role('heading',name='Kontroller og lagre',exact=True)).to_be_visible()
      assert page.evaluate("JSON.parse(localStorage.getItem('gg.audit.frontdienst.writes')||'[]').length")==0
      manual_time.fill('01:21')
      if keypad.is_visible(): keypad.get_by_role('button',name='Lukk taltastatur').click()
    result.get_by_role('button',name='Lagre økt',exact=True).click()
    try: page.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'[]').length===1",arg=WRITE,timeout=5000)
    except Exception:
      print(page.locator("body").inner_text()[-6500:],errors,flush=True);raise
    payload=page.evaluate("(key)=>JSON.parse(localStorage.getItem(key))[0].payload",WRITE)
    if timed:
      assert payload['score_time_seconds']==81 and payload['result_data']['score_time_seconds']==81,payload
      assert payload['result_data']['completed'] is False and payload['result_data']['completion_status']=='incomplete',payload
    rows={r['exercise_name']:r['sets'] for r in payload['exercises']}
    shadow={r['exercise_name']:r['sets'] for r in payload['result_data']['exercise_results']}
    assert rows['Kettlebell Swing'][0]['load_kg']==19 and rows['Kettlebell Swing'][0]['reps'] is None,rows
    for actual in (rows,shadow):
      if height is None: assert not actual.get('Box Jump'),actual
      else: assert actual['Box Jump'][0]['height_cm']==height and actual['Box Jump'][0]['reps'] is None,actual
    assert not errors,errors
    print(format,manual,height,'PASS/390px: separate hint, presets, draft reload, single save and payload')
    context.close()
    browser.close()
