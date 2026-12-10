"""Synthetic local Chromium journey; requests outside the audit host are blocked."""
import os
from playwright.sync_api import sync_playwright, expect

BASE='http://127.0.0.1:'+os.environ.get('WOD_DRAFT_AUDIT_PORT','4173')
URL=BASE+'/ui-audit.html?scenario=audit-builder-warmup&screen=builder'
NAME='Audit · same-tab WOD'
PREFIX='gg:new-wod-session:v1:'
SAVED='Kladd lagra i denne fana.'
RESTORED='Kladd henta frå denne fana.'

def button(page,label):
    return page.get_by_role('button',name=label,exact=True)

def draft(page, account='demo-admin'):
    return page.evaluate('(key)=>JSON.parse(sessionStorage.getItem(key))',PREFIX+account)

def rir_value(page, expected, keys=()):
    grid=page.get_by_role('region',name='Snøggdosering',exact=True)
    levels=grid.get_by_role('group',name='Doseringsnivå')
    if keys:
        button(levels,'Alle nivå').tap()
        grid.get_by_role('combobox',name='Front Squat · RX · belastningstype',exact=True).select_option('rir')
    button(levels,'RX').tap()
    cell=grid.locator('.gg-compact-cell').filter(has=page.get_by_text('RIR',exact=True)).get_by_role('button')
    expect(cell).to_have_count(1)
    if keys:
        cell.tap()
        pad=grid.get_by_role('group',name='Snøggdosering · tastaturpanel')
        for key in keys:
            button(pad,key).tap()
        button(pad,'Lukk tastatur').tap()
    expect(cell).to_have_text(expected)
    assert grid.get_by_role('textbox').count()==0

def build(page):
    button(page,'Chipper').tap()
    page.get_by_role('textbox').first.fill(NAME)
    button(page,'Bygg økta →').tap()
    button(page,'Legg til øving').tap()
    search=page.locator('input[type=search]')
    search.fill('Front Squat')
    search.press('Enter')
    button(page,'Legg til Front Squat i WOD').tap()
    page.locator('.wod-library-ok-top').tap()
    expect(page.get_by_role('status').filter(has_text=SAVED)).to_be_visible()
    assert any(x['name']=='Front Squat' for x in draft(page)['fields']['selected'])
    button(page,'Front Squat · Reps · 10').tap()
    pad=page.get_by_role('group',name='Snøggdosering · tastaturpanel')
    button(pad,'1').tap()
    button(pad,'4').tap()
    button(pad,'Lukk tastatur').tap()
    expect(button(page,'Front Squat · Reps · 14')).to_be_visible()

with sync_playwright() as pw:
    chrome=os.environ.get('CHROMIUM_PATH')
    browser=pw.chromium.launch(headless=True,**({'executable_path':chrome,'args':['--no-sandbox','--disable-dev-shm-usage']} if chrome else {}))
    for width,height in [(390,844),(844,390)]:
        ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=True,locale='nn-NO',service_workers='block')
        rejected=[]; errors=[]
        def only_local(route):
            if route.request.url.startswith(BASE+'/src/videoDemoSupabase.js'):
                mocked=route.fetch()
                old='async function execute() {'
                assert old in mocked.text()
                # Dev/audit fixture only: simulate an unacknowledged synthetic insert.
                new=old+" if(table==='wods'&&operation==='insert'&&sessionStorage.getItem('audit:no-save-id'))return {data:null,error:null};"
                return route.fulfill(response=mocked,body=mocked.text().replace(old,new,1))
            if route.request.url.startswith(BASE+'/'): return route.continue_()
            rejected.append(route.request.url);return route.abort()
        ctx.route('**/*',only_local)
        page=ctx.new_page()
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(URL,wait_until='domcontentloaded')
        # Reload with the same generated default, then deliberately reset the
        # sole edited field to that default. The discarded name must not reappear.
        page.add_init_script("""let seed=311; Math.random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}""")
        page.reload(wait_until='domcontentloaded')
        title=page.get_by_role('textbox').first
        expect(title).to_be_visible()
        default_name=title.input_value()
        title.fill('Mellombels namn')
        expect(page.get_by_text(SAVED,exact=True)).to_be_visible()
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_text(RESTORED,exact=True)).to_be_visible()
        expect(title).to_have_value('Mellombels namn')
        title.fill(default_name)
        expect(page.get_by_text(SAVED,exact=True)).to_be_visible(timeout=2500)
        assert draft(page)['fields']['name']==default_name
        page.reload(wait_until='domcontentloaded')
        expect(title).to_have_value(default_name)
        build(page)
        expected, keys=('2-4',('2','−','4')) if width<500 else ('-1',('−','1'))
        rir_value(page,expected,keys)
        original=draft(page)
        # Visiting another account in the same tab must neither show nor replace it.
        page.goto(BASE+'/ui-audit.html?scenario=audit-draft-other&screen=builder',wait_until='domcontentloaded')
        expect(button(page,'Chipper')).to_be_visible()
        expect(page.get_by_text(RESTORED,exact=True)).to_have_count(0)
        assert draft(page)==original and draft(page,'demo-member') is None
        # Returning and reloading the true builder recovers entered name/format/movement.
        page.goto(URL,wait_until='domcontentloaded')
        expect(page.get_by_text(RESTORED,exact=True)).to_be_visible()
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_text(RESTORED,exact=True)).to_be_visible()
        expect(page.locator('.gg-sixstep-header strong')).to_have_text(NAME)
        expect(button(page,'Front Squat · Reps · 14')).to_be_visible()
        rir_value(page,expected)
        assert draft(page)==original

        # A rejected discard confirmation must keep the draft.
        page.once('dialog',lambda dlg:dlg.dismiss())
        button(page,'Forkast kladd').tap()
        assert draft(page)==original
        # An insert without an acknowledged ID must keep the locally authored draft.
        button(page,'Gjennomgang →').tap()
        page.evaluate("sessionStorage.setItem('audit:no-save-id','1')")
        button(page,'Lagra kladd').tap()
        expect(page.get_by_text('Lagringa vart ikkje stadfesta. Kladden er framleis i fana. Sjekk biblioteket før du prøver igjen.',exact=True)).to_be_visible()
        assert draft(page)['fields']['selected']==original['fields']['selected']
        page.evaluate("sessionStorage.removeItem('audit:no-save-id')")
        # Successful synthetic library save returns its ID and removes the local draft.
        button(page,'Lagra kladd').tap()
        expect(page.get_by_role('status').filter(has_text='WOD lagra i det interne biblioteket')).to_be_visible(timeout=2500)
        assert draft(page) is None

        page.reload(wait_until='domcontentloaded')
        build(page)
        page.once('dialog',lambda dlg:dlg.accept())
        button(page,'Forkast kladd').tap()
        expect(button(page,'Chipper')).to_be_visible()
        assert draft(page) is None
        assert not rejected and not errors,(rejected,errors)
        print(f'{width}×{height} PASS: fresh authoring, account isolation, local reload of reps and RIR {expected}, save and intentional discard (synthetic backend)')
        ctx.close()
    browser.close()
