"""Mobile Build keeps the next action in view without showing empty dosing controls."""
import os
from playwright.sync_api import expect, sync_playwright

base = 'http://127.0.0.1:4173'
with sync_playwright() as pw:
    executable = os.environ.get('CHROMIUM_PATH')
    browser = pw.chromium.launch(**({'executable_path': executable, 'args': ['--no-sandbox']} if executable else {}))
    for w, h in [(320, 568), (390, 844), (412, 915), (768, 1024), (844, 390)]:
        ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, service_workers='block')
        errors = []
        ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
        page = ctx.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/ui-audit.html?scenario=audit-builder-warmup&screen=builder')
        page.get_by_placeholder('Namn på WOD', exact=True).fill('Prøveøkt')
        def button(name, root=page):
            return root.get_by_role('button', name=name, exact=True)
        button('AMRAP').first.click()
        button('Bygg økta →').click()
        root = page.locator('.gg-studio-v2.gg-three-stage-2')
        levels = root.get_by_role('group', name='Doseringsnivå')
        add = button('Legg til øving', root).first
        expect(add).to_be_visible()
        expect(button('Legg til oppvarming', root)).to_be_visible()
        expect(button('Legg til treningsdel', root)).to_be_visible()
        gap = root.evaluate('e => parseFloat(getComputedStyle(e).rowGap)')
        offset = round(add.bounding_box()['y'] - root.bounding_box()['y'])
        print(f'{w}×{h}: blank build gap {gap}px, primary action +{offset}px, dose controls {levels.count()}', flush=True)
        if w <= 480:
            assert gap <= 8, gap
            assert add.bounding_box()['y'] + add.bounding_box()['height'] < h
        expect(levels).to_have_count(0)
        add.click()
        picker = page.get_by_role('region', name='Vel øvingar til WOD')
        picker.get_by_role('searchbox', name='Finn øving', exact=True).fill('Air Squat')
        button('Legg til Air Squat i WOD', picker).click()
        button('Ferdig · 1 valde', picker).click()
        expect(levels).to_be_visible()
        button('Scaled', levels).click()
        expect(button('Scaled', levels)).to_have_attribute('aria-pressed','true')
        expect(root.locator('.gg-compact-dose-row').first).to_contain_text('Air Squat')
        assert not errors, errors
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        ctx.close()
