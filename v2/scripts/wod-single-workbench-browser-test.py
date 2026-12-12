"""Ordinary new mobile WOD: compact controls without losing the exercise picker."""
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
OUT=Path('ui-audit-results'); OUT.mkdir(exist_ok=True)
BASE='http://127.0.0.1:4173'
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(320,640),(390,844),(430,932)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(BASE+'/ui-audit.html?scenario=audit-admin&screen=builder')
  p.locator('.gg-format-wizard').get_by_role('button',name='AMRAP',exact=True).click()
  header=p.locator('.gg-sixstep-header')
  nav=header.get_by_role('navigation')
  expect(nav).to_be_visible()
  assert header.bounding_box()['height']<=100,header.bounding_box()
  formats=p.locator('.gg-format-wizard')
  timing=p.locator('.gg-studio-time')
  name=p.get_by_placeholder('Namn på WOD',exact=True)
  a0,b0,c0=formats.bounding_box(),timing.bounding_box(),name.bounding_box()
  assert 0<=b0['y']-(a0['y']+a0['height'])<=20,(a0,b0)
  assert c0['y']>=b0['y']+b0['height']-1,(b0,c0)
  p.screenshot(path=str(OUT/f'lean-wod-setup-{w}x{h}.png'),full_page=True)
  p.get_by_role('button',name='Bygg økta →',exact=True).click()
  a=p.locator('.gg-exercise-actions')
  expect(a).to_be_visible()
  expect(p.locator('.gg-compact-dose-tabs')).to_have_count(0)
  assert not p.get_by_text('Kladd lagra i denne fana.',exact=True).is_visible()
  bar=p.locator('.gg-active-part-bar').bounding_box()
  hb=header.bounding_box()
  assert 0<=bar['y']-(hb['y']+hb['height'])<=100,(hb,bar)
  p.screenshot(path=str(OUT/f'lean-wod-empty-{w}x{h}.png'),full_page=True)
  expect(p.get_by_role('button',name='Gjennomgang',exact=True)).to_be_disabled()
  expect(p.get_by_role('button',name='Gjennomgang →',exact=True)).to_be_disabled()
  expect(p.locator('.gg-active-part-bar')).to_be_visible()
  assert not p.locator('.gg-part-workbench .gg-logical-parts').is_visible(),'Single-part timeline duplicates the active format'
  assert p.locator('.gg-active-part-bar strong').evaluate('(el)=>parseFloat(getComputedStyle(el).fontSize)')>=21
  assert p.locator('.gg-active-part-bar').evaluate('(el)=>getComputedStyle(el).borderTopWidth')=='0px'
  assert not p.locator('.gg-active-part-context').is_visible(),'Duplicate AMRAP title below timeline'
  buttons=a.get_by_role('button')
  assert buttons.count()==1, 'Only Add exercise is a primary exercise action'
  bounds=[b.bounding_box() for b in buttons.all()]
  assert all(b and b['height']>=44 for b in bounds),bounds
  assert max(b['y'] for b in bounds)-min(b['y'] for b in bounds)<4,bounds
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  buttons.first.click()
  picker=p.get_by_role('region',name='Vel øvingar til WOD')
  expect(picker).to_be_visible()
  picker.get_by_role('searchbox',name='Finn øving').fill('Air Squat')
  picker.get_by_role('button',name='Legg til Air Squat i WOD',exact=True).click()
  picker.get_by_role('button',name='Ferdig · 1 valde',exact=True).click()
  expect(p.get_by_role('region',name='Snøggdosering')).to_contain_text('Air Squat')
  p.screenshot(path=str(OUT/f'lean-wod-dosed-{w}x{h}.png'),full_page=True)
  assert not errors,errors
  expect(p.get_by_role('button',name='Gjennomgang',exact=True)).to_be_enabled()
  part_actions=p.get_by_role('region',name='Neste WOD-del')
  expect(part_actions.get_by_role('button',name='Ny del',exact=True)).to_be_visible()
  expect(part_actions.get_by_role('button',name='Gjenta førre del',exact=True)).to_be_enabled()
  assert not p.get_by_role('button',name='Legg til treningsdel',exact=True).is_visible()
  part_actions.get_by_role('button',name='Gjenta førre del',exact=True).click()
  timeline=p.get_by_role('navigation',name='Delar i WOD-en')
  expect(timeline.get_by_role('button',name='Del A · AMRAP',exact=True)).to_be_visible()
  expect(timeline.get_by_role('button',name='Del B · AMRAP',exact=True)).to_be_visible()
  assert p.get_by_role('region',name='Snøggdosering').locator('.gg-compact-dose-row').count()==1
  part_actions.get_by_role('button',name='Ny del',exact=True).click()
  setup=p.get_by_role('region',name='Oppsett for aktiv del')
  expect(setup.get_by_label('Format for delen')).to_be_visible()
  setup.get_by_label('Format for delen').select_option('AMRAP')
  expect(setup.get_by_role('button',name='4 min',exact=True)).to_be_visible()
  p.get_by_role('button',name='Legg til øving',exact=True).click()
  picker=p.get_by_role('region',name='Vel øvingar til WOD')
  picker.get_by_role('searchbox',name='Finn øving').fill('Back Squat')
  picker.get_by_role('button',name='Legg til Back Squat i WOD',exact=True).click()
  picker.get_by_role('button',name='Ferdig · 1 valde',exact=True).click()
  p.get_by_role('button',name='Detaljar for Back Squat',exact=True).click()
  sheet=p.get_by_role('dialog',name='Dosering · Back Squat')
  rir=sheet.get_by_role('button',name='RIR',exact=True)
  expect(rir).to_be_visible()
  before=rir.bounding_box()
  rir.click()
  pop=sheet.get_by_role('group',name='Hurtigval RIR',exact=True)
  expect(pop).to_be_visible()
  expect(sheet.locator('.gg-architect-error')).not_to_contain_text('RIR må') if sheet.locator('.gg-architect-error').count() else None
  pop.get_by_role('button',name='2–4',exact=True).click()
  expect(pop).not_to_be_visible()
  expect(rir).to_have_attribute('data-filled','true')
  expect(rir).to_contain_text('2–4')
  after=rir.bounding_box()
  assert abs(before['width']-after['width'])<=1 and abs(before['height']-after['height'])<=1,(before,after)
  assert rir.locator('span').evaluate('(e)=>parseFloat(getComputedStyle(e).fontSize)')<rir.locator('strong').evaluate('(e)=>parseFloat(getComputedStyle(e).fontSize)')
  assert sheet.locator('input[placeholder="T.d. 2–4"]').count()==0
  p.screenshot(path=str(OUT/f'lean-wod-rir-{w}x{h}.png'),full_page=True)
  sheet.get_by_role('button',name='Ferdig',exact=True).click()
  expect(p.get_by_role('region',name='Snøggdosering')).to_contain_text('RIR')
  assert not errors,errors
  assert not errors,errors
  print(f'{w}×{h}: one exercise action; Repeat copies a part and New part opens inline format')
  ctx.close()
 browser.close()
