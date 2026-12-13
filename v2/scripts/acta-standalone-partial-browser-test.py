from playwright.sync_api import sync_playwright,expect
import os
BASE='http://127.0.0.1:'+str(int(os.environ.get('ACTA_PORT','4198')))
KEY='garasjegym.workout-draft.v1.demo-member'
WRITE='gg.audit.frontdienst.writes'
row=dict(key='exercise',exercise_name='Air Squat',uses_height=False,uses_load=False,rowValue='',rowUnit='m',sets=[dict(reps='',load_kg='',height_cm='',time_text='',time_seconds='')])
schema=dict(format='For Time',planned_for_time_rounds=3,items=[dict(exercise_name='Air Squat',reps=6)])
draft=dict(version=1,memberId='demo-member',mode='active',saveToken='10000000-0000-4000-8000-000000000002',title='Synthetic partial',format='For Time',sessionPrepared=True,finishOpen=False,items=[row],source=dict(id='audit-acta-score',name='Synthetic For Time',format='For Time',timer_settings=dict(workout_schema=schema)))
with sync_playwright() as pw:
  for label,target,rounds,reload,cap,status in (
      ('one of three',3,1,False,0,'incomplete'),('reload one of three',3,1,True,0,'incomplete'),
      ('all three',3,3,True,0,'completed'),('no prescribed rounds',0,0,True,0,'completed'),
      ('one of three before cap',3,1,True,45,'time_cap')):
    custom=os.environ.get('CHROMIUM_PATH')
    browser=pw.chromium.launch(**({'executable_path':custom,'args':['--no-sandbox','--disable-dev-shm-usage','--single-process']} if custom else {}))
    width,height=(1280,900) if label=='all three' else (390,844)
    ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=width<600,locale='nn-NO')
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
    page=ctx.new_page(); page.clock.install();page.goto(BASE+'/ui-audit.html')
    schema['planned_for_time_rounds']=target
    schema['time_cap_seconds']=cap
    page.evaluate('([k,d])=>localStorage.setItem(k,JSON.stringify(d))',[KEY,draft])
    page.goto(BASE+'/ui-audit.html?scenario=audit-frontdienst&screen=training')
    stage=page.locator('.gg-live-timer')
    if not stage.is_visible(): page.get_by_role('button',name='Stor klokke',exact=True).click()
    stage.get_by_role('button',name='Start no',exact=True).click()
    for i in range(rounds):
      page.clock.fast_forward(11000)
      stage.get_by_role('button',name='RUNDE FULLFØRT',exact=True).click()
    if not (target and rounds==target):
      page.clock.fast_forward(46000 if cap else 12000)
    stage.get_by_role('button',name='Før resultat' if (target and rounds==target) or cap else 'Avslutt',exact=True).click()
    confirmation=page.get_by_role('dialog',name='Stadfest avslutning')
    if confirmation.is_visible():
      confirmation.get_by_role('button',name='Avslutt · resultat',exact=True).click()
    result=page.locator('.gg-acta-result')
    expect(result).to_be_visible()
    if status=='incomplete': expect(result.get_by_text('Ikkje fullført',exact=False)).to_be_visible()
    before=page.evaluate('(k)=>JSON.parse(localStorage.getItem(k)).timerSnapshot',KEY)
    assert len(before['laps'])==rounds,before
    assert before.get('standalone_for_time_partial',False)==(status=='incomplete'),before
    expect(result.locator('#finish-workout-title')).to_be_focused()
    if reload:
      page.reload()
      expect(result).to_be_visible()
      expect(result.locator('#finish-workout-title')).to_be_focused()
    if label in ('one of three','all three'):
      for key in ('Tab','Shift+Tab'):
        for _ in range(36):
          page.keyboard.press(key)
          assert result.evaluate('(dialog)=>dialog.contains(document.activeElement)'),(label,key)
      keypad=result.get_by_role('complementary',name='Garasjegym taltastatur')
      if keypad.is_visible():
        keypad.get_by_role('button',name='Lukk taltastatur').click()
      discard=result.locator('button.gg-result-discard')
      expect(discard).to_be_visible()
      discard.focus()
      expect(discard).to_be_focused()
      page.keyboard.press('Enter')
      confirm=page.get_by_role('alertdialog')
      expect(confirm).to_be_visible()
      for key in ('Tab','Shift+Tab'):
        page.keyboard.press(key)
        assert confirm.evaluate('(dialog)=>dialog.contains(document.activeElement)'),(label,key)
      page.keyboard.press('Escape')
      expect(confirm).to_have_count(0)
      expect(discard).to_be_focused()
    if status=='incomplete': expect(result.get_by_text('Ikkje fullført',exact=False)).to_be_visible()
    state=page.evaluate('(k)=>JSON.parse(localStorage.getItem(k)).timerSnapshot',KEY)
    result.get_by_role('button',name='Lagre økt',exact=True).click()
    try: page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'[]').length===1",arg=WRITE,timeout=5000)
    except Exception:
      print(result.inner_text(),flush=True);raise
    if label in ('one of three','all three'):
      expect(result).to_have_count(0)
      page.wait_for_function("""() => {
        const active=document.activeElement;
        return active!==document.body&&active.closest('.training-module')!==null;
      }""")
    data=page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))[0].payload",WRITE)['result_data']
    assert data['completion_status']==status and data['completed']==(status!='incomplete'),data
    assert data['elapsed_seconds']==before['elapsed']==state['elapsed'],(before,state,data)
    assert data['split_seconds']==before['laps']==state['laps'],(before,state,data)
    assert data['time_cap_reached']==bool(cap),data
    assert data['exercise_results'][0]['sets'][0]['reps'] is None,data
    print(label,'PASS','elapsed',data['elapsed_seconds'],'laps',data['split_seconds'],'phase',data['timer_phase'],'completion',data['completion_status'],flush=True)
    ctx.close();browser.close()
