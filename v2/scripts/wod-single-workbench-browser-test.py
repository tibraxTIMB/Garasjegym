"""Ordinary new mobile WOD: compact controls without losing the exercise picker."""
from playwright.sync_api import expect,sync_playwright
BASE='http://127.0.0.1:4173'
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(320,640),(390,844),(430,932)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(BASE+'/ui-audit.html?scenario=audit-admin&screen=builder')
  p.locator('.gg-format-wizard').get_by_role('button',name='AMRAP',exact=True).click()
  p.get_by_role('button',name='Bygg økta →',exact=True).click()
  a=p.locator('.gg-exercise-actions')
  expect(a).to_be_visible()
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
  assert not errors,errors
  print(f'{w}×{h}: one exercise action; Repeat copies a part and New part opens inline format')
  ctx.close()
 browser.close()
