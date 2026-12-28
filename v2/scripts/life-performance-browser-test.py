"""Actual customer home/recovery components with isolated synthetic health data.
Never contact a real backend or store any real health metrics."""
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import expect, sync_playwright

BASE='http://127.0.0.1:4173'
OUT=Path('ui-audit-results')
OUT.mkdir(exist_ok=True)
API='/functions/v1/garasjegym-garmin-health'

def context(browser,width,height,deny=False):
    ctx=browser.new_context(viewport={'width':width,'height':height},
        has_touch=True,is_mobile=width<600,locale='nn-NO',timezone_id='Europe/Oslo')
    calls=[]
    def dispatch(route):
        req=route.request
        u=urlsplit(req.url)
        if not req.url.startswith(BASE+'/'):
            return route.abort()
        if u.path!=API:
            return route.continue_()
        assert req.method=='POST'
        assert req.headers.get('authorization')=='Bearer synthetic-audit-owner-token'
        assert req.headers.get('apikey')=='sb_publishable_synthetic_fixture_only'
        q=parse_qs(u.query)
        if 'status' in q:
            calls.append('status')
            return route.fulfill(status=403 if deny else 200,
                json={'status':'forbidden' if deny else 'configured','mode':'read-only'})
        assert not deny, 'No data request from unauthorized user'
        start=date.fromisoformat(q['start'][0]);end=date.fromisoformat(q['end'][0])
        assert (end-start).days==27
        calls.append('read')
        days=[{'date':(end-timedelta(days=i)).isoformat(),'hrvMs':44,'restingBpm':56,
               'stress':25,'sleepSeconds':25200,'steps':6000} for i in range(28)]
        activities=[{'date':(end-timedelta(days=i)).isoformat(),'kind':kind,'durationSeconds':1800,
                     'distanceMeters':3000,'averageBpm':125} for i,kind in [(0,'rowing'),(3,'running'),(4,'cycling')]]
        return route.fulfill(status=200,json={'status':'read-only','syncedAt':end.isoformat()+'T12:00:00Z',
            'days':days,'activities':activities,'sources':{k:'available' for k in ['hrv','summary','steps','sleep','activities']}})
    ctx.route('**/*',dispatch)
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(BASE+'/ui-audit.html?scenario=audit-life&screen=customer-home')
    return ctx,p,calls,errors

def fits(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), 'Horizontal overflow in customer home'

def check_home_geometry(home):
    # Every ordinary member/manager retains six evenly sized training shortcuts.
    # Primary and metric cards share the same left/right edges and equal heights.
    rects=home.evaluate("""el => {
      const bounds=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,font:getComputedStyle(e).fontSize}};
      const collect=s=>Array.from(el.querySelectorAll(s)).map(bounds);
      return {
        primary:collect('.gg-primary-training > button'),
        tools:collect('.gg-edel-tools > button'),
        metrics:collect('.gg-visible-history .gg-dash-metrics > .gg-dash-card,.gg-visible-history .gg-dash-metrics > .gg-life-tile-wrap > .gg-dash-card')
      }
    }""")
    assert len(rects['primary'])==1,rects
    assert len(rects['tools'])==3,rects
    assert len(rects['metrics'])==3,rects
    def aligned(items):
        assert max(x['y'] for x in items)-min(x['y'] for x in items)<2,items
        assert max(x['w'] for x in items)-min(x['w'] for x in items)<2,items
        assert max(x['h'] for x in items)-min(x['h'] for x in items)<2,items
        assert all(x['h']>=43 for x in items),items
    aligned(rects['primary'])
    aligned(rects['tools'][:3])
    aligned(rects['metrics'])
    assert len({x['font'] for x in rects['tools']})==1,rects
    for row in (rects['primary'],rects['metrics']):
        assert abs(row[0]['x']-rects['tools'][0]['x'])<2,rects
        assert abs(row[-1]['right']-rects['tools'][2]['right'])<2,rects
    # No duplicated record button or hidden route.
    expect(home.get_by_role('button',name='Rekordar',exact=True)).to_have_count(1)

def check_mode(page,calls,expected_mode):
    home=page.locator('.gg-home-zones')
    expect(home).to_have_attribute('data-simple',expected_mode)
    tile=home.locator('.gg-dash-metrics .gg-recovery-tile')
    expect(tile).to_be_visible()
    expect(tile).to_have_attribute('aria-haspopup','dialog')
    dialog=page.get_by_role('dialog',name='Restitusjon',exact=True)
    expect(dialog).to_have_count(0)
    expect(home.locator('.gg-life-body')).to_have_count(0)
    expect(home.locator('.gg-recovery-traffic')).to_have_count(0)
    expect(home.get_by_role('button',name='Fri trening',exact=True)).to_have_count(0)
    expect(home.get_by_role('button',name='Mine WOD-ar',exact=True)).to_be_visible()
    expect(home.get_by_role('button',name='Gruppetimar',exact=True)).to_be_visible()
    before=len(calls)
    fits(page)
    check_home_geometry(home)
    medal=home.locator('.gg-rank-insignia-card')
    expect(medal).to_be_visible()
    expect(medal).to_have_attribute('aria-label','Rang Garasjekadett · nivå 1 · 3 av 3 stjerner')
    expect(medal).to_have_accessible_description('3 økter')
    level=medal.locator('svg.gg-rank-medal text.gg-rank-level')
    expect(level).to_have_text('1')
    expect(level).to_be_visible()
    stars=medal.locator('svg.gg-rank-medal .gg-earned-stars use')
    expect(stars).to_have_count(3)
    for star in stars.all(): expect(star).to_be_visible()
    expect(medal).not_to_contain_text('til neste')
    assert medal.bounding_box()['height']<=80
    # On entry, assignments must occupy only a single touch-sized row.
    assigned=home.locator('.gg-assigned-entry')
    expect(assigned).to_be_visible()
    expect(assigned).to_have_attribute('aria-expanded','false')
    expect(home.locator('.gg-member-task')).to_have_count(0)
    assert assigned.bounding_box()['height']<=58
    expect(home.locator('.gg-home-mode')).not_to_be_visible()
    assigned.click()
    expect(assigned).to_have_attribute('aria-expanded','true')
    expect(home.locator('.gg-member-task')).to_have_count(1)
    expect(home.locator('.gg-member-task').get_by_role('button',name='Førebu')).to_be_visible()
    if home.locator('.gg-task-heading button').count():
        home.locator('.gg-task-heading button').click()
        expect(home.locator('.gg-task-line')).to_have_count(5)
        home.locator('.gg-task-heading button').click()
    assigned.click()
    expect(assigned).to_have_attribute('aria-expanded','false')
    expect(home.locator('.gg-member-task')).to_have_count(0)
    with page.expect_response(lambda r: API in r.url and 'status=1' in r.url):
        tile.click()
    expect(dialog).to_be_visible()
    expect(dialog.locator('.rp-verdict')).to_have_attribute('data-tone','orange',timeout=15000)
    expect(dialog.locator('.rp-metrics b').first).to_have_text('44 ms')
    expect(dialog.get_by_role('button',name='Hent frå Garmin')).to_be_visible()
    expect(dialog.locator('.gg-adaptive')).not_to_be_visible()
    dialog.locator('.rp-more > summary').click()
    expect(dialog.locator('.rp-view > .rp-more > .rp-inside > table tbody tr')).to_have_count(3)
    dialog.get_by_role('button',name='Graf',exact=True).click()
    expect(dialog.locator('.rp-chart svg')).to_be_visible()
    dialog.get_by_role('button',name='Liste',exact=True).click()
    dialog.locator('.rp-list button').first.click()
    dialog.locator('.rp-advanced > summary').click()
    expect(dialog.get_by_role('heading',name='Individuell respons')).to_be_visible()
    adaptive=dialog.locator('.gg-adaptive')
    # The first visit reads automatically, without a questionnaire or button press.
    expect(adaptive.locator('.gg-adaptive-metrics').get_by_text('44 ms',exact=True)).to_be_visible(timeout=15000)
    initial_calls=calls[before:].copy()
    assert initial_calls in (['status','read'],['status']),calls
    if before==0:
        assert initial_calls==['status','read'],calls
    expect(dialog.locator('.gg-life-checkin')).to_have_count(0)
    expect(dialog.get_by_role('button',name='Smerte / ubehag',exact=True)).not_to_be_visible()
    expect(dialog.locator('.rp-verdict')).to_have_attribute('data-tone','orange')
    # The short timeline is the default; tap a recorded training day and inspect
    # all three subsequent days, including real Garmin values.
    expect(adaptive.locator('.gg-adaptive-row').nth(1).locator('.gg-adaptive-cell')).to_have_count(7)
    date_button=adaptive.locator('.gg-adaptive-dates button').nth(3)
    date_button.click()
    expect(date_button).to_have_attribute('aria-pressed','true')
    expect(adaptive.locator('.gg-adaptive-metrics').get_by_text('44 ms',exact=True)).to_be_visible()
    follow=adaptive.locator('section.gg-analysis-quality').filter(has=page.get_by_role('heading',name='Respons etter treningsdagen'))
    expect(follow.get_by_role('row')).to_have_count(4)
    expect(follow.locator('tbody tr').first.get_by_text('44 ms',exact=True)).to_be_visible()
    options=dialog.get_by_label('Vel analysedag').locator('option')
    dialog.get_by_label('Vel analysedag').select_option(options.nth(1).get_attribute('value'))
    expect(adaptive.locator('.gg-adaptive-metrics').get_by_text('44 ms',exact=True)).to_be_visible()
    dialog.get_by_label('Vel tidslinje').select_option('28')
    expect(adaptive.locator('.gg-adaptive-row').nth(1).locator('.gg-adaptive-cell')).to_have_count(28)
    assert dialog.evaluate('el => el.scrollWidth <= el.clientWidth+2'), 'Horizontal modal overflow, 28-day timeline'
    adaptive.get_by_text('Treffsikkerheitskontroll',exact=True).click()
    expect(adaptive.get_by_text('For lite data til samanlikning (minst åtte testdagar).',exact=True).first).to_be_visible()
    adaptive.get_by_text('Treffsikkerheitskontroll',exact=True).click()
    dialog.get_by_label('Vel tidslinje').select_option('14')
    expect(adaptive.locator('.gg-adaptive-row').nth(1).locator('.gg-adaptive-cell')).to_have_count(14)

    dialog.get_by_role('button',name='Veker',exact=True).click()
    expect(dialog.get_by_role('heading',name='Veketrendar')).to_be_visible()
    expect(dialog.get_by_role('heading',name='Endring siste 14 dagar')).to_be_visible()
    expect(dialog.locator('.gg-analysis-table-wrap table').first.locator('tbody tr')).to_have_count(4)
    assert calls[before:]==initial_calls, 'Analysis must reuse the recent Garmin read'
    dialog.get_by_label('Vel trendmåling').select_option('sleepSeconds')
    assert dialog.evaluate('el => el.scrollWidth <= el.clientWidth+2'), 'Horizontal modal overflow'
    if page.viewport_size['width']==360 and expected_mode=='yes':
        # Exactly one additional read on explicit 56-day expansion (shared cooldown).
        with page.expect_response(lambda r: API in r.url and 'start=' in r.url,timeout=30000):
            dialog.get_by_role('button',name='Utvid til 56 dagar').click()
        expect(dialog.locator('.gg-analysis-table-wrap table').first.locator('tbody tr')).to_have_count(8,timeout=12000)
        assert calls[before:]==initial_calls+['read'],calls
        dialog.get_by_role('button',name='Vis 28 dagar').click()
        expect(dialog.locator('.gg-analysis-table-wrap table').first.locator('tbody tr')).to_have_count(4)
    dialog.get_by_role('button',name='Mønster',exact=True).click()
    expect(dialog.get_by_role('heading',name='Søvn og HRV')).to_be_visible()
    dialog.get_by_role('button',name='Grunnlag',exact=True).click()
    dialog.get_by_text('Treningsplan og detaljar',exact=True).click()
    panel=dialog.locator('.gg-life')
    expect(dialog.get_by_role('button',name='Hent frå Garmin')).to_be_visible()
    expect(panel.get_by_text('44 ms',exact=True)).to_be_visible()
    panel.get_by_text('Grunnlag for vurderinga',exact=True).click()
    expect(panel.get_by_text('Registrerte treningsdagar siste veke: 5 av 7 (Garmin + GarasjeGym)',exact=True)).to_be_visible()
    expect(panel.get_by_text('Garmin på 2 dagar utan GG-logg; 1 dagar med GG-logg.',exact=True)).to_be_visible()
    panel.locator('.gg-life-exception summary').click()
    panel.get_by_role('button',name='Smerte / ubehag',exact=True).click()
    expect(panel.locator('.gg-life-advice')).to_have_attribute('data-level','adapt')
    expect(panel.locator('.gg-recovery-traffic')).to_have_attribute('data-tone','orange')
    expect(panel.get_by_role('button',name='Smerte / ubehag',exact=True)).to_have_attribute('aria-pressed','true')
    panel.get_by_role('button',name='Sjukdomskjensle',exact=True).click()
    expect(panel.locator('.gg-recovery-traffic')).to_have_attribute('data-tone','red')
    panel.get_by_role('button',name='Fjern meldingar',exact=True).click()
    expect(panel.locator('.gg-recovery-traffic')).to_have_attribute('data-tone','orange')
    expect(panel.get_by_role('button',name='Sjukdomskjensle',exact=True)).to_have_attribute('aria-pressed','false')
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    expect(home.locator('.gg-life-body')).to_have_count(0)
    expect(home.locator('.gg-recovery-traffic')).to_have_count(0)
    expect(home.get_by_role('button',name='Fri trening',exact=True)).to_have_count(0)
    expect(home.get_by_role('button',name='Mine WOD-ar',exact=True)).to_be_visible()
    fits(page)

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width,height in [(360,800),(430,932),(820,1180)]:
        ctx,p,calls,errors=context(browser,width,height)
        expect(p.locator('.gg-home-zones')).to_have_attribute('data-simple','yes')
        assert calls==[], 'Garmin must not poll on startup'
        check_mode(p,calls,'yes')
        home=p.locator('.gg-home-zones')
        home.locator('.gg-extra summary').click()
        home.get_by_role('button',name='Avansert vising',exact=False).click()
        if home.locator('.gg-extra').evaluate("el=>el.open"):
            home.locator('.gg-extra summary').click()
        check_mode(p,calls,'no')
        assert not errors,errors
        p.screenshot(path=str(OUT/f'recovery-home-{width}.png'),full_page=True)
        ctx.close()
    ctx,p,calls,errors=context(browser,390,844,deny=True)
    tile=p.locator('.gg-dash-metrics .gg-recovery-tile')
    with p.expect_response(lambda r: API in r.url and 'status=1' in r.url):
        tile.click()
    dialog=p.get_by_role('dialog',name='Restitusjon',exact=True)
    expect(dialog).to_be_visible()
    expect(dialog.get_by_role('button',name='Hent frå Garmin')).to_have_count(0)
    expect(dialog.locator('.rp-sync').get_by_text('Garmin er ikkje kopla til denne kontoen.')).to_be_visible()
    dialog.locator('.rp-more > summary').click()
    dialog.locator('.rp-advanced > summary').click()
    dialog.get_by_role('button',name='Grunnlag',exact=True).click()
    dialog.get_by_text('Treningsplan og detaljar',exact=True).click()
    panel=dialog.locator('.gg-life')
    expect(panel.get_by_text('Garmin er ikkje kopla til denne kontoen.',exact=True)).to_be_visible()
    expect(dialog.get_by_role('button',name='Hent frå Garmin')).to_have_count(0)
    assert calls==['status'],calls
    dialog.get_by_role('button',name='Lukk restitusjonsanalyse').click()
    expect(dialog).to_have_count(0)
    assert not errors,errors
    ctx.close()
    browser.close()
print('Life Performance: 3 viewport sizes × 2 customer modes, owner flow and denied access; synthetic browser tests passed.')
