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
    wizard.get_by_role('button',name=fmt,exact=True).click()
    if fmt in ('Chipper','For Time'):
        page.get_by_role('button',name='Utan tidsgrense' if n%2==0 else 'Med tidsgrense',exact=True).click()
    if fmt=='AMRAP':
        duration=page.get_by_role('spinbutton',name=re.compile('Kor lenge skal AMRAP-en vara'))
        if n==0:
            # Exercise the actual clock widget at every viewport. The range
            # must remain fixed when moving from a long duration to a short one.
            field=duration.locator('xpath=ancestor::div[contains(@class,"gg-studio-clock-field")]')
            toggle=field.get_by_role('button',name='Still med klokke',exact=True)
            assert not field.locator('.gg-studio-clock-editor').count()
            assert field.bounding_box()['height']<=80, field.bounding_box()
            assert toggle.bounding_box()['width']>=43 and toggle.bounding_box()['height']>=43
            duration.fill('120')
            toggle.click()
            assert field.locator('.gg-studio-clock-editor').bounding_box()['height']<=200
            assert not field.locator('.gg-studio-clock-face').count()
            assert not field.locator('input[type=range]').count()
            field.get_by_role('button',name='Reduser med 5 min',exact=True).click()
            assert duration.input_value()=='115'
            field.get_by_role('button',name='Auk med 1 min',exact=True).click()
            assert duration.input_value()=='116'
            duration.fill('1')
            field.get_by_role('button',name='Reduser med 1 min',exact=True).click()
            assert duration.input_value()=='1'
            field.get_by_role('button',name='Ferdig med klokke',exact=True).click()
            assert not field.locator('.gg-studio-clock-editor').count()
            assert field.bounding_box()['height']<=80
        duration.fill(str(5+n))
    if fmt=='EMOM':
        page.get_by_label('Start nytt intervall kvart · minutt').fill('1')
        page.get_by_label(re.compile('Øktlengd · minutt')).fill(str(5+n))
        if n==0:
            page.get_by_role('button',name='1:30',exact=True).click()
            page.get_by_label(re.compile('Øktlengd · minutt')).fill('12')
    page.get_by_role('button',name='Bygg økta →',exact=True).click()
    issues.extend(geometry(page,'.gg-exercise-actions .wod-open-library',108,44,100))
    page.get_by_role('button',name='Legg til øving',exact=True).first.click()
    picker=page.get_by_role('region',name='Vel øvingar til WOD')
    picker.wait_for()
    # Test the unfiltered catalogue first: searching previously hid the 22px-row defect.
    picker.locator('.wod-exercise-card').first.wait_for()
    issues.extend(geometry(page,'.wod-library-portal .wod-exercise-card',112,48))
    issues.extend(geometry(page,'.wod-library-portal .gg-picker-name',64,24))
    picker.get_by_placeholder('Søk øving, kroppsdel eller utstyr …').fill('Air Squat')
    first=picker.get_by_role('button',name='Legg til Air Squat i WOD',exact=True)
    first.wait_for()
    issues.extend(geometry(page,'.wod-library-portal .wod-exercise-card',112,48))
    issues.extend(geometry(page,'.wod-library-portal .gg-picker-name',64,24))
    first.click()
    count=1 if fmt=='EMOM' and n!=0 else 2
    if count==2:
        picker.get_by_role('button',name='Legg til Air Squat på nytt. Vald 1 gonger.',exact=True).click()
    picker.get_by_role('button',name=f'Ferdig · {count} valde',exact=True).click()
    if fmt=='EMOM' and n==0:
        page.get_by_role('button',name='Alle kvar runde',exact=True).click()
        assert page.get_by_role('button',name='Alle kvar runde',exact=True).get_attribute('aria-pressed')=='true'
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
    if fmt=='EMOM' and n==0:
        assert schema['duration_seconds']==720
        assert all(i['minute_slot']=='1,2,3,4,5,6,7,8' for i in schema['items'])
    if fmt in ('Chipper','For Time') and n%2==0: assert schema['time_cap_seconds'] is None
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+3')
    return {'format':payload['format'],'items':count,'reps':reps}
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for fmt in ['Chipper','For Time','AMRAP','EMOM']:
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
assert len(report)==100
passed=sum(r['status']=='pass' for r in report)
print(f'SHARD {SHARD}: {passed}/100 PASS; {100-passed} FAIL',flush=True)
assert passed==100
