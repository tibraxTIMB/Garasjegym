"""Native timer continuity, deliberate reload, and skipped prep. Isolated Vite UI audit only."""
import os
from playwright.sync_api import sync_playwright, expect

BASE=os.environ.get('GG_WARMUP_AUDIT_BASE','http://127.0.0.1:4173')
URL=BASE+'/ui-audit.html?scenario=audit-frontdienst&screen=training'
DRAFT='garasjegym.workout-draft.v1.demo-member'

def setup(browser,w,h,untimed=False):
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True)
    ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else route.abort())
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.add_init_script('const realNow=Date.now.bind(Date);Date.now=()=>realNow()+(window.warmupTestClockOffset||0)')
    page.goto(URL+'&launch=zuendung'+('&untimedPrep=1' if untimed else ''),wait_until='domcontentloaded')
    page.get_by_role('button',name='Opne treningstimer',exact=True).click(timeout=20000)
    timer=page.locator('.gg-live-timer')
    timer.get_by_role('button',name='Skjul nettlesarfelt – ekte fullskjerm',exact=True).click(timeout=15000)
    page.wait_for_function("Boolean(document.fullscreenElement?.classList.contains('gg-composite-training'))")
    page.evaluate('window.testTimerRoot=document.fullscreenElement')
    return ctx,page,timer,errors

def same_native_shell(page,timer):
    assert page.evaluate('Boolean(window.testTimerRoot && window.testTimerRoot===document.fullscreenElement)')
    expect(timer.get_by_role('button',name='Vis nettlesarfelt',exact=True)).to_be_visible()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('GG_WARMUP_CHROME'))
    for w,h in [(320,568),(390,844),(844,390)]:
        ctx,page,timer,errors=setup(browser,w,h,untimed=True)
        timer.get_by_role('button',name='Start no',exact=True).click()
        expect(timer.get_by_role('button',name='Pause',exact=True)).to_be_visible()
        timer.get_by_role('button',name='Fullfør oppvarming',exact=True).click()
        expect(page.get_by_role('dialog',name='Stadfest avslutning')).to_have_count(0)
        expect(timer.get_by_text('Audit ZÜNDUNG · Del A · Hovudøkt',exact=True)).to_be_visible()
        expect(timer.get_by_text('KLAR',exact=True)).to_be_visible()
        primary=timer.get_by_role('button',name='Start del A',exact=True)
        countdown=timer.get_by_role('button',name='Start del A med 10 sekund nedteljing',exact=True)
        expect(primary).to_be_visible()
        expect(countdown).to_be_visible()
        assert primary.evaluate("el=>getComputedStyle(el).backgroundColor")=="rgb(240, 163, 58)"
        assert countdown.evaluate("el=>getComputedStyle(el).backgroundColor")=="rgb(38, 55, 64)"
        for control in (primary,countdown):
            assert control.evaluate("el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&r.height>=42&&el.scrollWidth<=el.clientWidth}")
        if w==390:
            countdown.click()
            cancel_countdown=timer.get_by_role('button',name='Avbryt',exact=True)
            expect(cancel_countdown).to_be_visible()
            same_native_shell(page,timer)
            cancel_countdown.click()
            expect(primary).to_be_visible()
            expect(countdown).to_be_visible()
            same_native_shell(page,timer)
        expect(timer.get_by_role('button',name='Pause',exact=True)).to_have_count(0)
        same_native_shell(page,timer)
        expect(page.locator('.gg-acta-result')).to_have_count(0)
        expect(page.get_by_role('region',name='Oppvarming ferdig',exact=True)).to_have_count(0)
        page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.block_summary?.[0]?.completed',arg=DRAFT)
        end=timer.get_by_role('button',name='Avslutt heile økta',exact=True)
        expect(page.get_by_role('button',name='Avslutt heile økta',exact=True)).to_have_count(1)
        end.click(timeout=10000)
        confirm=page.get_by_role('alertdialog',name='Avslutta heile økta?')
        expect(confirm).to_be_visible()
        same_native_shell(page,timer)
        confirm.get_by_role('button',name='Hald fram',exact=True).click()
        expect(confirm).to_have_count(0)
        same_native_shell(page,timer)
        end.click(timeout=10000)
        confirm.get_by_role('button',name='Avslutt · før resultat',exact=True).click()
        expect(page.locator('.gg-acta-result')).to_be_visible(timeout=10000)
        page.wait_for_function('document.fullscreenElement===null')
        page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").finishOpen===true',arg=DRAFT)
        draft=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
        assert draft['timerSnapshot']['block_summary'][0]['completed'] and draft['timerSnapshot']['session_ended_early']
        assert not draft['timerSnapshot']['block_results']['1']['hasStarted']
        assert page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')") is None
        assert not errors,errors
        print(f'{w}×{h}: one-tap untimed prep, reachable native early-end, cancel stays fullscreen, confirm opens review, performed prep retained, no writes.',flush=True)
        ctx.close()
    for w,h in [(390,844),(844,390)]:
        ctx,page,timer,errors=setup(browser,w,h)
        for index in (0,1,2):
            same_native_shell(page,timer)
            timer.get_by_role('button',name='Start no',exact=True).click(timeout=10000)
            pause=timer.get_by_role('button',name='Pause',exact=True)
            expect(pause).to_be_visible(timeout=10000)
            if index<2:
                pause.click()
                timer.get_by_role('button',name='Neste del',exact=True).click()
                page.wait_for_function('([key,n])=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.active_block_index===n',arg=[DRAFT,index+1],timeout=12000)
            else:
                page.evaluate('()=>{window.warmupTestClockOffset=310000}')
        start=timer.get_by_role('button',name='Start del A',exact=True)
        expect(timer.get_by_text('Audit ZÜNDUNG · Del A · Hovudøkt',exact=True)).to_be_visible(timeout=12000)
        expect(timer.get_by_text('KLAR',exact=True)).to_be_visible()
        expect(timer.get_by_text('Air Squat',exact=False)).to_be_visible()
        same_native_shell(page,timer)
        expect(page.locator('.gg-acta-result')).to_have_count(0)
        expect(page.get_by_role('region',name='Oppvarming ferdig',exact=True)).to_have_count(0)
        expect(timer.get_by_role('button',name='Pause',exact=True)).to_have_count(0)
        page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.active_block_index===3',arg=DRAFT)
        draft=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
        assert draft['timerSnapshot']['block_summary'][2]['completed']
        assert not draft['timerSnapshot']['running'] and draft['timerSnapshot']['composite_transition'] is None
        # The landscape replay also exercises compatibility with a draft stranded on the old ready screen.
        if w==844:
            page.evaluate("([k,d])=>{const s=d.timerSnapshot;s.active_block_index=2;s.phase='NESTE DEL';s.composite_transition={from:2,mode:'warmup-ready'};delete s.block_results[3];localStorage.setItem(k,JSON.stringify(d))}", [DRAFT,draft])
        page.goto(URL,wait_until='domcontentloaded')
        expect(timer.get_by_text('Audit ZÜNDUNG · Del A · Hovudøkt',exact=True)).to_be_visible(timeout=15000)
        expect(start).to_be_visible(timeout=15000)
        assert start.evaluate("el=>{const r=el.getBoundingClientRect();return r.width<=innerWidth&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&r.height>=42}")
        assert page.evaluate('document.fullscreenElement===null')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        expect(timer.get_by_role('button',name='Pause',exact=True)).to_have_count(0)
        start.click()
        expect(timer.get_by_role('button',name='Pause',exact=True)).to_be_visible(timeout=10000)
        page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.active_block_index===3',arg=DRAFT)
        resumed=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
        assert resumed['saveToken']==draft['saveToken'] and resumed['timerSnapshot']['block_summary'][2]['completed']
        assert resumed['timerSnapshot']['composite_transition'] is None
        assert page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')") is None
        assert not errors,errors
        print(f'{w}×{h}: same fullscreen root into actual idle Del A; after reload Start del A fits and starts once; no writes.',flush=True)
        ctx.close()
    ctx,page,timer,errors=setup(browser,390,844)
    skip=timer.get_by_role('button',name='Hopp over Del 0',exact=True)
    skip.click(timeout=10000)
    confirm=page.get_by_role('alertdialog',name='Hoppa over oppvarminga?',exact=True)
    expect(confirm).to_be_visible()
    same_native_shell(page,timer)
    confirm.get_by_role('button',name='Hald fram med oppvarming',exact=True).click()
    expect(skip).to_be_visible()
    same_native_shell(page,timer)
    skip.click()
    confirm.get_by_role('button',name='Hopp over oppvarminga',exact=True).click()
    expect(timer.get_by_role('button',name='Start no',exact=True)).to_be_visible(timeout=10000)
    same_native_shell(page,timer)
    page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.active_block_index===3',arg=DRAFT)
    draft=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
    assert all(draft['timerSnapshot']['block_results'][str(i)]['prep_skipped'] for i in range(3))
    assert not draft['timerSnapshot']['running']
    timer.get_by_role('button',name='Vis nettlesarfelt',exact=True).click()
    page.wait_for_function('document.fullscreenElement===null')
    expect(timer.get_by_role('button',name='Start no',exact=True)).to_be_visible()
    assert not errors,errors
    print('Explicit skip: same fullscreen root; three prep parts skipped, next part not started.',flush=True)

    # Actual round registration survives both paused and running restoration.
    timer.get_by_role('button',name='Start no',exact=True).click()
    page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.block_results?.[3]?.elapsed>=1',arg=DRAFT,timeout=10000)
    timer.get_by_role('button',name='RUNDE FULLFØRT',exact=True).click()
    timer.get_by_role('button',name='Pause',exact=True).click()
    page.wait_for_function('key=>{const b=JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.block_results?.[3];return b?.phase==="PAUSE"&&b.laps.length===1&&!b.running}',arg=DRAFT)
    paused=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
    before=paused['timerSnapshot']['block_results']['3']
    assert before['elapsed']>=1 and before['laps'][0]>=1
    page.goto(URL,wait_until='domcontentloaded')
    resume=timer.get_by_role('button',name='Hald fram',exact=True)
    expect(resume).to_be_visible(timeout=15000)
    page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.block_results?.[3]?.phase==="PAUSE"',arg=DRAFT)
    reloaded=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
    recovered=reloaded['timerSnapshot']['block_results']['3']
    assert recovered['elapsed']==before['elapsed'] and recovered['laps']==before['laps']
    assert reloaded['saveToken']==paused['saveToken']
    resume.click()
    expect(timer.get_by_role('button',name='Pause',exact=True)).to_be_visible()
    page.wait_for_function('key=>JSON.parse(localStorage.getItem(key)||"{}").timerSnapshot?.block_results?.[3]?.running===true',arg=DRAFT)
    # Simulate a closed-document gap in the synthetic draft immediately before app boot.
    page.add_init_script("""const key='garasjegym.workout-draft.v1.demo-member';
      const d=JSON.parse(localStorage.getItem(key)||'null');
      if(d?.timerSnapshot?.block_results?.[3]?.running){
        d.timerSnapshot.block_results[3].savedAt-=12000;
        localStorage.setItem(key,JSON.stringify(d))
      }""")
    page.goto(URL,wait_until='domcontentloaded')
    expect(timer.get_by_role('button',name='Pause',exact=True)).to_be_visible(timeout=15000)
    page.wait_for_function('([k,n])=>JSON.parse(localStorage.getItem(k)||"{}").timerSnapshot?.block_results?.[3]?.elapsed>=n',arg=[DRAFT,before['elapsed']+12])
    after=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
    assert after['saveToken']==paused['saveToken'] and after['timerSnapshot']['active_block_index']==3
    assert after['timerSnapshot']['block_results']['3']['laps']==before['laps']
    assert all(after['timerSnapshot']['block_results'][str(i)]['prep_skipped'] for i in range(3))
    assert page.evaluate("localStorage.getItem('gg.audit.frontdienst.writes')") is None
    assert not errors,errors
    print('Paused/running reload: same part, same split and key, elapsed catch-up only while running, no writes.',flush=True)
    ctx.close()
    browser.close()
