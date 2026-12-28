"""Mobile customer and unified editor smoke tests with isolated synthetic data."""
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
import re

BASE='http://127.0.0.1:4173'
OUT=Path('ui-audit-results')
OUT.mkdir(exist_ok=True)

def open_page(browser, w, h, scenario, screen):
    ctx=browser.new_context(viewport={'width':w,'height':h}, has_touch=True,
        is_mobile=w<600, locale='nn-NO', timezone_id='Europe/Oslo')
    ctx.route('**/*', lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'{BASE}/ui-audit.html?scenario={scenario}&screen={screen}')
    return ctx,p,errors

def fits(p):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), 'Horizontal overflow'

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w,h in [(360,800),(390,844),(430,932)]:
        ctx,p,errors=open_page(browser,w,h,'audit-member','customer-home')
        home=p.locator('.gg-home-zones')
        expect(home).to_have_attribute('data-simple','yes')
        assert home.locator('.gg-member-task').count()<=1
        expect(home.get_by_role('button',name='Mine WOD-ar',exact=True)).to_be_visible()
        home.locator('.gg-extra summary').click()
        expect(home.get_by_role('button',name='Fri trening',exact=True)).to_be_visible()
        home.get_by_role('button',name='Treningslogg',exact=True).click()
        expect(p.get_by_label('Opna side')).to_have_text('Historikk')
        home.get_by_role('button',name='Avansert vising',exact=False).click()
        if home.locator('.gg-extra').evaluate("el=>el.open"):
            home.locator('.gg-extra summary').click()
        expect(home).to_have_attribute('data-simple','no')
        expect(home.locator('.gg-visible-history .gg-dash-card')).to_have_count(3)
        expect(home.get_by_role('button',name='Fri trening',exact=True)).to_have_count(0)
        home.get_by_role('button',name='Gruppetimar',exact=True).click()
        expect(p.get_by_label('Opna side')).to_have_text('Gruppetimar')
        fits(p)
        p.screenshot(path=str(OUT/f'customer-home-{w}.png'),full_page=True)
        assert not errors,errors
        ctx.close()

        ctx,p,errors=open_page(browser,w,h,'audit-admin','builder')
        p.locator('.gg-format-wizard').get_by_role('button',name='AMRAP',exact=True).click()
        p.get_by_role('button',name='Legg til øving',exact=True).click()
        picker=p.get_by_role('region',name='Vel øvingar til WOD')
        picker.get_by_role('searchbox',name='Finn øving').fill('Air Squat')
        picker.get_by_role('button',name='Legg til Air Squat i WOD',exact=True).click()
        picker.get_by_role('button',name='Ferdig · 1 valde',exact=True).click()
        row=p.locator('.gg-compact-dose-row').filter(has_text='Air Squat')
        expect(row).to_have_count(1)
        reps=row.get_by_role('textbox',name=re.compile('Air Squat.*RX.*Reps'))
        reps.fill('13')
        reps.press('Enter')
        p.get_by_role('button',name='Sjå WOD',exact=True).click()
        review=p.get_by_role('region',name='Gjennomgang av WOD')
        expect(review).to_contain_text('13 reps')
        expect(p.locator('.wod-final-preview')).to_have_count(0)
        p.get_by_role('navigation',name='Trinn i WOD-byggaren').get_by_role('button',name='Tilbake',exact=True).click()
        expect(row).to_be_visible()
        fits(p)
        p.screenshot(path=str(OUT/f'new-wod-{w}.png'),full_page=True)
        assert not errors,errors
        ctx.close()

        ctx,p,errors=open_page(browser,w,h,'audit-direct-edit','direct-edit')
        card=p.get_by_role('dialog',name='WOD-kort: Introkurs 4 · redigeringsprøve')
        card.get_by_role('button',name='Rediger WOD',exact=True).click()
        expect(p.get_by_role('navigation',name='Trinn i WOD-byggaren')).to_be_visible()
        expect(p.locator('.gg-direct-part')).to_have_count(0)
        expect(p.get_by_role('button',name='Lagre endringar',exact=True)).to_have_count(0)
        expect(p.locator('.gg-compact-dose-row').first).to_be_visible()
        p.locator('.gg-compact-dose-row').first.get_by_role('button',name=re.compile('Juster øving')).click()
        dialog=p.locator('dialog.gg-focus-dose-sheet')
        expect(dialog).to_be_visible()
        dialog.get_by_role('button',name='Ferdig',exact=True).click()
        expect(dialog).to_have_count(0)
        p.get_by_role('button',name='Sjå WOD',exact=True).click()
        expect(p.get_by_role('region',name='Gjennomgang av WOD')).to_be_visible()
        expect(p.get_by_role('button',name='Lagre endringar',exact=True)).to_be_visible()
        fits(p)
        p.screenshot(path=str(OUT/f'edit-wod-{w}.png'),full_page=True)
        assert not errors,errors
        ctx.close()
    browser.close()
print('Customer and unified WOD builder mobile scenarios passed.')
