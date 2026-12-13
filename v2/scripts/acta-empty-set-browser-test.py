"""ACTA: first actual set must be editable even when the WOD has zero sets.
Uses local synthetic training drafts and intercepts saves. Never connects to live accounts.
"""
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
    browser = pw.chromium.launch()
    # Same UI as production at two mobile sizes; exercise sets start genuinely empty.
    for w, h in ((320, 640), (390, 844)):
        ctx, page, result, errors = open_training(browser, width=w, height=h)
        grid = result.locator('.gg-flow-grid')
        expect(grid).to_be_visible()
        box = grid.get_by_label('Box Jump · sett 1 · cm', exact=True)
        kb = grid.get_by_label('Kettlebell Swing · sett 1 · kg', exact=True)
        expect(box).to_have_value('')
        expect(kb).to_have_value('')
        box.fill('60')
        dismiss_pad(page)
        kb.fill('19')
        dismiss_pad(page)
        expect(box).to_have_value('60')
        expect(kb).to_have_value('19')
        # Recording 60 cm and 19 kg did not invent the prescribed 8 reps.
        for item in grid.locator('.gg-flow-grid-exercise').all():
            reps = item.locator('[data-result-field="reps"]').first
            if reps.count():
                expect(reps).to_have_value('')
        page.reload(wait_until='domcontentloaded')
        result = page.locator('.gg-acta-result')
        expect(result.get_by_label('Box Jump · sett 1 · cm', exact=True)).to_have_value('60')
        expect(result.get_by_label('Kettlebell Swing · sett 1 · kg', exact=True)).to_have_value('19')
        control = result.get_by_role('button', name='Kontroller resultat', exact=True)
        if control.is_visible():
            control.click()
        result.get_by_role('button', name='Lagre økt', exact=True).click()
        page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)||'[]').length===1",
                               arg=WRITES, timeout=9000)
        payload = page.evaluate("(k)=>JSON.parse(localStorage.getItem(k))[0].payload", WRITES)
        for records in (payload['exercises'], payload['result_data']['exercise_results']):
            stored = {r['exercise_name']: r['sets'] for r in records}
            assert stored['Box Jump'][0]['height_cm'] == 60 and stored['Box Jump'][0]['reps'] is None, stored
            assert stored['Kettlebell Swing'][0]['load_kg'] == 19 and stored['Kettlebell Swing'][0]['reps'] is None, stored
        assert not errors, errors
        print('PASS Strength: empty first sets → measured height/weight → reload → saved payload', w, h)
        ctx.close()

    # The detailed editor also needs an immediately accessible first field.
    ctx, page, result, errors = open_training(browser)
    grid = result.locator('.gg-flow-grid')
    first = grid.locator('.gg-flow-grid-exercise').filter(has_text='Box Jump')
    first.get_by_role('button', name='Detaljar', exact=True).click()
    detail = result.get_by_label('Sett 1 høgd i centimeter', exact=True)
    expect(detail).to_be_visible()
    detail.fill('75')
    dismiss_pad(page)
    expect(detail).to_have_value('75')
    assert detail.locator('..').evaluate("el=>el.classList.contains('gg-floating-label-field')")
    expect(result.get_by_role('alertdialog')).to_have_count(0)
    assert not errors, errors
    print('PASS Strength: open empty first set in detail editor and type actual 75 cm')
    ctx.close()

    # The explicit 'Hent plan' action should populate the FIRST set even if none exist.
    # Without that button the planned eight repetitions must never appear as performed.
    ctx, page, result, errors = open_training(browser)
    grid = result.locator('.gg-flow-grid')
    reps = grid.get_by_label('Box Jump · sett 1 · Reps', exact=True)
    expect(reps).to_have_value('')
    result.get_by_role('button', name='Hent plan', exact=True).first.click()
    expect(reps).to_have_value('8')
    expect(grid.get_by_label('Kettlebell Swing · sett 1 · Reps', exact=True)).to_have_value('')
    assert not errors, errors
    print('PASS Strength: explicit Hent plan opens first set without autofilling other exercises')
    ctx.close()

    # A time-based interval should expose the quick weight editor even without prior sets.
    ctx, page, result, errors = open_training(browser, fmt='Intervall')
    weight = result.get_by_label('Kettlebell Swing arbeidsvekt kg', exact=True)
    expect(weight).to_be_visible()
    expect(weight).to_have_value('')
    weight.fill('35')
    dismiss_pad(page)
    expect(weight).to_have_value('35')
    assert weight.locator('..').evaluate("el=>el.classList.contains('gg-floating-label-field')")
    weight.fill('40')
    expect(weight).to_have_value('40')
    expect(result.get_by_role('alertdialog')).to_have_count(0)
    assert weight.bounding_box()['height']>=48
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('.gg-acta-result').get_by_label('Kettlebell Swing arbeidsvekt kg', exact=True)).to_have_value('40')
    assert not errors, errors
    print('PASS Intervall: quick kg input available with no existing sets')
    ctx.close()
    browser.close()
