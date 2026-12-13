"""ACTA: remove an erroneous result without shifting the plan, with scoped undo."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:' + os.environ.get('ACTA_PORT', '4173')
URL = BASE + '/ui-audit.html?scenario=audit-frontdienst&screen=training'
KEY = 'garasjegym.workout-draft.v1.demo-member'
WRITES = 'gg.audit.frontdienst.writes'

def draft(fmt='Strength'):
    levels = {'rx': {'reps': '8', 'heightCmMen': '60', 'heightCmWomen': '50'}}
    box = {'key': 'box', 'exercise_name': 'Box Jump', 'equipment': 'Plyoboks',
           'uses_height': True, 'uses_load': False, 'rowValue': '',
           'rowUnit': 'm', 'sets': [], 'prescription_levels': levels}
    kb = {'key': 'kb', 'exercise_name': 'Kettlebell Swing', 'equipment': 'Kettlebell',
          'uses_height': False, 'uses_load': True, 'rowValue': '',
          'rowUnit': 'm', 'sets': []}
    return {'version': 1, 'memberId': 'demo-member', 'mode': 'active',
            'saveToken': '10000000-0000-4000-8000-000000000115',
            'title': 'Empty measured set audit', 'format': fmt, 'duration': '5',
            'manualEntry': False, 'finishOpen': True, 'sessionPrepared': False,
            'scoreRounds': '', 'scoreReps': '', 'scoreTime': '',
            'timerSnapshot': {'elapsed': 80, 'phase': 'FERDIG', 'running': False,
                              'roundsCompleted': 0, 'laps': []},
            'items': [box, kb],
            'source': {'id': 'audit-first-set', 'name': 'Empty measured set audit',
                       'format': fmt, 'timer_settings': {'workout_schema': {
                           'format': fmt, 'flowReporting': 'sets' if fmt == 'Strength' else 'done',
                           'items': [{**box, 'levels': levels}, kb]}}}}

def open_training(browser, fmt='Strength', width=390, height=844):
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              has_touch=True, locale='nn-NO', service_workers='block')
    ctx.route('**/*', lambda route: route.continue_()
              if route.request.url.startswith(BASE + '/') else route.abort())
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE + '/ui-audit.html')
    page.evaluate('([key,record])=>localStorage.setItem(key,JSON.stringify(record))',
                  [KEY, draft(fmt)])
    page.goto(URL)
    result = page.locator('.gg-acta-result')
    expect(result).to_be_visible(timeout=15000)
    return ctx, page, result, errors

def dismiss_pad(page):
    pad = page.get_by_role('complementary', name='Garasjegym taltastatur')
    if pad.is_visible():
        pad.get_by_role('button', name='Lukk taltastatur').click()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for w, h in ((320, 640), (390, 844), (844, 390), (1280, 800)):
        ctx, page, result, errors = open_training(browser, width=w, height=h)
        grid = result.locator('.gg-flow-grid')
        height_field=grid.get_by_label('Box Jump · sett 1 · cm', exact=True)
        height_field.fill('60')
        expect(height_field).to_have_value('60')
        expect(height_field.locator('..').locator('.gg-floating-label')).to_be_visible()
        expect(page.get_by_role('complementary', name='Garasjegym taltastatur')).to_have_count(0)
        kb = grid.locator('.gg-flow-grid-exercise').filter(has_text='Kettlebell Swing')
        kb.get_by_label('Kettlebell Swing · sett 1 · Reps', exact=True).fill('6')
        kb.get_by_label('Kettlebell Swing · sett 1 · kg', exact=True).fill('19')
        dismiss_pad(page)
        kb.get_by_role('button', name='Sett', exact=True).click()
        kb.get_by_label('Kettlebell Swing · sett 2 · Reps', exact=True).fill('7')
        kb.get_by_label('Kettlebell Swing · sett 2 · kg', exact=True).fill('22')
        dismiss_pad(page)
        kb.get_by_role('button', name='Detaljar', exact=True).click()
        weight = result.get_by_label('Sett 1 vekt i kilo', exact=True)
        expect(weight).to_have_value('19')
        remove = result.get_by_role('button', name='Fjern resultat for sett 1', exact=True)
        expect(remove).to_be_visible(timeout=3000)
        remove.dblclick()
        expect(weight).to_have_value('')
        undo = result.get_by_role('button', name='Angre fjerning av sett 1', exact=True)
        expect(undo).to_be_visible()
        undo.click()
        expect(weight).to_have_value('19')
        remove.click()
        weight.fill('17')
        expect(undo).to_have_count(0)
        dismiss_pad(page)
        remove.click()
        page.reload(wait_until='domcontentloaded')
        expect(weight).to_have_value('')
        expect(undo).to_have_count(0)
        saved = page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))', KEY)
        sets = next(i['sets'] for i in saved['items'] if i['key']=='kb')
        assert len(sets)==2 and sets[0]['reps']=='' and sets[0]['load_kg']=='', sets
        assert sets[1]['reps']=='7' and sets[1]['load_kg']=='22', sets
        result.get_by_role('button', name='← Tilbake', exact=True).click()
        control = result.get_by_role('button', name='Kontroller resultat', exact=True)
        if control.is_visible():
            control.click()
        result.get_by_role('button', name='Lagre økt', exact=True).click()
        page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'[]').length===1",
                               arg=WRITES, timeout=9000)
        payload = page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))[0].payload", WRITES)
        for records in (payload['exercises'], payload['result_data']['exercise_results']):
            kb_sets = next(r['sets'] for r in records if r['exercise_name']=='Kettlebell Swing')
            assert kb_sets[0]['reps'] is None and kb_sets[0]['load_kg'] is None, kb_sets
            assert kb_sets[1]['reps']==7 and kb_sets[1]['load_kg']==22, kb_sets
        assert not errors, errors
        print('PASS remove and undo only addressed set; unrelated set and draft persist', w, h)
        ctx.close()
    browser.close()
