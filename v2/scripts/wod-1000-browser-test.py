"""1000 independent real-component browser journeys; no production backend.
10 viewport shards × 4 formats × 25 dose variants. Each attempt is logged.
This is a baseline isolated builder test, NOT full production shell certification.
"""
import json, os, re
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
SIZES = [(320,568),(360,800),(390,844),(412,915),(430,932),(693,320),(844,390),(768,1024),(1024,768),(1440,900)]
SHARD = int(os.environ.get('WOD_SHARD','0'))
W,H = SIZES[SHARD]
OUT = Path('ui-audit-results') / f'wod1000-{SHARD}'
OUT.mkdir(parents=True,exist_ok=True)
report = []
AMRAP_ONLY = os.environ.get("WOD_AMRAP_ONLY") == "1"
FORMATS = ["AMRAP"] if AMRAP_ONLY else ["Chipper", "For Time", "AMRAP", "EMOM"]
TOTAL_CASES = 25 * len(FORMATS)
def geometry(page, selector, width, height, max_height=None):
    return page.locator(selector).evaluate_all("""(nodes,args)=>nodes.filter(e=>{
      const r=e.getBoundingClientRect();return r.width>0&&r.height>0
    }).slice(0,12).flatMap(e=>{
      const r=e.getBoundingClientRect();return r.width<args[0]-1||r.height<args[1]-1||(args[2]!==null&&r.height>args[2]+1)?
        [{text:e.textContent.trim().slice(0,60),w:r.width,h:r.height}]:[]
    })""", [width,height,max_height])
def run(page,fmt,n,issues):
    page.goto(BASE+'/ui-audit.html?scenario=audit-admin&screen=builder-contract',wait_until='domcontentloaded')
    wizard=page.locator('.gg-format-wizard')
    wizard.wait_for(timeout=15000)
    if not wizard.get_by_role('button',name=fmt,exact=True).count():
        wizard.get_by_role('button',name='Fleire format',exact=True).click()
    wizard.get_by_role('button',name=fmt,exact=True).click()
    if fmt in ('Chipper','For Time'):
        page.get_by_role('button',name='Utan tidsgrense' if n%2==0 else 'Med tidsgrense',exact=True).click()
    if fmt=='AMRAP':
        field=page.locator('.gg-studio-clock-field').filter(has=page.get_by_role('spinbutton',name='AMRAP-tid (min)',exact=True))
        toggle=field.get_by_role('button',name='Vis hurtigval',exact=True)
        if n==0:
            assert not field.locator('.gg-studio-clock-editor').count()
            assert field.bounding_box()['height']<=80, field.bounding_box()
            assert toggle.bounding_box()['width']>=43 and toggle.bounding_box()['height']>=43
        toggle.click()
        duration=field.get_by_role('spinbutton',name='AMRAP-tid (min)',exact=True)
        if n==0:
            box=field.locator('.gg-studio-clock-editor').bounding_box()
            assert box['height']<=200,box
            assert not geometry(page,'.gg-studio-clock-editor .gg-compact-time-presets > button',44,44)
            assert not field.locator('.gg-studio-clock-face').count()
            duration.fill('120')
            assert field.get_by_role('spinbutton').count()==1
            assert duration.input_value()=='120'
            field.get_by_role('button',name='12',exact=True).click()
            assert duration.input_value()=='12'
            duration.fill('0')
            duration.blur()
            assert duration.input_value()=='1'
            duration.fill('999')
            duration.blur()
            assert duration.input_value()==duration.get_attribute('max')
        duration.fill(str(5+n))
        field.get_by_role('button',name='Skjul hurtigval',exact=True).click()
        if n==0:
            assert not field.locator('.gg-studio-clock-editor').count()
            assert field.bounding_box()['height']<=80
    if fmt=='EMOM':
        page.get_by_text('Still nøyaktig tid',exact=True).click()
        page.get_by_label('Start nytt intervall kvart · minutt').fill('1')
        page.get_by_role('spinbutton',name='Tal intervall',exact=True).fill(str(5+n))
    page.get_by_role('button',name='Bygg økta →',exact=True).click()
    issues.extend(geometry(page,'.gg-exercise-actions .wod-open-library',108,44,100))
    page.get_by_role('button',name='Legg til øving',exact=True).first.click()
    picker=page.get_by_role('region',name='Vel øvingar til WOD')
    picker.wait_for()
    # Test the unfiltered catalogue first: searching previously hid the 22px-row defect.
    picker.locator('.wod-exercise-card').first.wait_for()
    issues.extend(geometry(page,'.wod-library-portal .wod-exercise-card',112,48))
    issues.extend(geometry(page,'.wod-library-portal .gg-picker-name',64,24))
    picker.get_by_role('searchbox',name='Finn øving',exact=True).fill('Air Squat')
    first=picker.get_by_role('button',name='Legg til Air Squat i WOD',exact=True)
    first.wait_for()
    issues.extend(geometry(page,'.wod-library-portal .wod-exercise-card',112,48))
    issues.extend(geometry(page,'.wod-library-portal .gg-picker-name',64,24))
    first.dblclick(delay=25)
    assert picker.get_by_role('button',name='Ferdig · 1 valde',exact=True).count()==1
    count=1 if fmt=='EMOM' else 2
    if count==2:
        page.wait_for_timeout(700)
        picker.get_by_role('button',name='Legg til Air Squat på nytt. Vald 1 gonger.',exact=True).click()
    picker.get_by_role('button',name=f'Ferdig · {count} valde',exact=True).click()
    grid=page.get_by_role('region',name='Snøggdosering')
    grid.wait_for()
    rows=grid.locator('.gg-compact-dose-row')
    assert rows.count()==count
    reps=str(n+1)
    for row in rows.all():
        row.get_by_role('button',name='Reps',exact=False).click()
        panel=grid.get_by_role('group',name='Snøggdosering · tastaturpanel',exact=True)
        pad=panel.get_by_role('group',name='Numerisk tastatur',exact=True)
        for digit in reps: pad.get_by_role('button',name=digit,exact=True).click()
        panel.get_by_role('button',name='Lukk tastatur',exact=True).click()
    nav=page.get_by_role('navigation',name='Framdrift i WOD-byggjaren')
    nav.get_by_role('button',name='Gjennomgang',exact=True).click()
    assert page.get_by_role('region',name='Gjennomgang av WOD').is_visible()
    page.get_by_role('button',name='Lagra for Testmedlem',exact=True).click()
    page.wait_for_function("document.querySelector('[data-testid=builder-payload]').textContent.length>0",timeout=10000)
    payload=json.loads(page.get_by_test_id('builder-payload').text_content())
    schema=payload['timer_settings']['workout_schema']
    assert len(schema['items'])==count
    assert all(str(i['levels']['rx']['reps'])==reps for i in schema['items']), schema['items']
    assert payload['format']==fmt,(fmt,payload['format'])
    if fmt=='AMRAP': assert payload['duration_minutes']==5+n and schema['time_cap_seconds']==60*(5+n)
    if fmt in ('Chipper','For Time') and n%2==0: assert schema['time_cap_seconds'] is None
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+3')
    return {'format':payload['format'],'items':count,'reps':reps}
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for fmt in FORMATS:
        for n in range(25):
            case=f'{SHARD}-{fmt.replace(" ","_")}-{n:02}'
            ctx=browser.new_context(viewport={'width':W,'height':H},has_touch=True,is_mobile=W<600,locale='nn-NO')
            external=[]; errors=[]; issues=[]
            def route(r):
                if r.request.url.startswith(BASE+'/'):r.continue_()
                else:external.append(r.request.url);r.abort()
            ctx.route('**/*',route)
            page=ctx.new_page();page.set_default_timeout(6000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            result={'case':case,'viewport':[W,H],'format':fmt,'variant':n,'status':'fail'}
            try:
                result['saved']=run(page,fmt,n,issues)
                assert not errors,errors
                assert not external,external
                assert not issues,issues
                result['status']='pass'
            except Exception as exc:
                result['error']=str(exc)[:1600]
                result['geometry']=issues
                if n==0:
                    try:page.screenshot(path=str(OUT/f'{case}-failure.png'))
                    except Exception:pass
            finally:
                if n==0 and result['status']=='pass':page.screenshot(path=str(OUT/f'{case}-pass.png'))
                ctx.close()
                report.append(result)
                (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
                print(json.dumps(result,ensure_ascii=False),flush=True)
    browser.close()
assert len(report)==TOTAL_CASES
passed=sum(r['status']=='pass' for r in report)
print(f'SHARD {SHARD}: {passed}/{TOTAL_CASES} PASS; {TOTAL_CASES-passed} FAIL',flush=True)
assert passed==TOTAL_CASES
