"""Compact ordinary EMOM -> catalogue -> dosed synthetic PT plan payload."""
import json
from playwright.sync_api import expect, sync_playwright

BASE='http://127.0.0.1:4173'

def button(root,name):
    return root.get_by_role('button',name=name,exact=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w,h in [(320,640),(390,844),(844,390)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
        for mode,label,slots in [('rotate','Byt øving kvar gong',[None,None]),('all','Alle i same intervall',['1,2,3,4']*2)]:
            p=ctx.new_page()
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(BASE+'/ui-audit.html?scenario=audit-admin&screen=builder-contract')
            button(p.locator('.gg-format-wizard'),'EMOM').click()
            panel=p.locator('.gg-studio-time .gg-emom-layout').locator('..')
            expect(panel).to_be_visible()
            precision=panel.locator('details.gg-emom-precision')
            minute_field=precision.get_by_label('Start nytt intervall kvart · minutt',exact=True)
            expect(minute_field).not_to_be_visible()
            next_step=button(p,'Bygg økta →')
            panel_box=panel.bounding_box()
            assert 0<panel_box['height']<=475,panel_box
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            if mode=='rotate':
                print(f'{w}×{h}: Timing panel {round(panel_box["height"])}px, build action +{round(next_step.bounding_box()["y"]-panel_box["y"])}px',flush=True)
            button(panel,label).click()
            presets=panel.get_by_role('group',name='Intervall · hurtigval',exact=True)
            tiles=[tile.bounding_box() for tile in presets.get_by_role('button').all()]
            assert len(tiles)==5 and all(tile and tile['width']>=44 and tile['height']>=44 for tile in tiles),tiles
            assert max(tile['y'] for tile in tiles)-min(tile['y'] for tile in tiles)<2,tiles
            rounds=panel.get_by_role('group',name='Tal intervall · hurtigval',exact=True)
            button(presets,'2 min').click()
            button(rounds,'4').click()
            expect(panel.get_by_role('status')).to_have_text('8:00 totalt · 4 intervall à 2:00')
            precision.get_by_text('Still nøyaktig tid',exact=True).click()
            expect(minute_field).to_have_value('2')
            expect(button(precision.get_by_role('group',name='Lengre intervall · hurtigval'),'7 min')).to_be_visible()
            precision.get_by_text('Still nøyaktig tid',exact=True).click()
            expect(minute_field).not_to_be_visible()
            next_step.click()
            button(p,'Legg til øving').first.click()
            picker=p.get_by_role('region',name='Vel øvingar til WOD')
            for name in ['Air Squat','Burpee']:
                picker.get_by_role('searchbox',name='Finn øving',exact=True).fill(name)
                button(picker,f'Legg til {name} i WOD').click()
            button(picker,'Ferdig · 2 valde').click()
            grid=p.get_by_role('region',name='Snøggdosering')
            for idx,num in enumerate(['7','9']):
                grid.locator('.gg-compact-dose-row').nth(idx).get_by_role('button',name='Reps').click()
                panel=grid.get_by_role('group',name='Snøggdosering · tastaturpanel',exact=True)
                button(panel.get_by_role('group',name='Numerisk tastatur'),num).click()
                button(panel,'Lukk tastatur').click()
            nav=p.get_by_role('navigation',name='Framdrift i WOD-byggjaren')
            button(nav,'Gjennomgang').click()
            button(p,'Lagra for Testmedlem').click()
            out=p.get_by_test_id('builder-payload')
            expect(out).not_to_be_empty()
            payload=json.loads(out.text_content())
            schema=payload['timer_settings']['workout_schema']
            assert not payload['is_published']
            assert schema['emom_layout']==mode
            assert schema['duration_seconds']==480 and schema['interval']['work_every_seconds']==120
            assert [(item['exercise_name'],item['levels']['rx']['reps'],item['minute_slot']) for item in schema['items']]==list(zip(['Air Squat','Burpee'],['7','9'],slots))
            assert not errors,errors
            p.close()
        ctx.close()
    browser.close()
