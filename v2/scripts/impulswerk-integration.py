"""Real WodHub -> WodBuilder, using only the Vite video-demo Supabase stub."""
from pathlib import Path
import json,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
names=json.loads(re.search(r'const activeCatalogueNames=(\[.*\])',(root/'scripts/anatomical-intelligence.test.mjs').read_text())[1])
path=root/'impuls-test-only.html'
assert not path.exists()
try:
    path.write_text("""<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root" class="app-shell"><div class="content-card" id="mount"></div></div>
<script type="module">
import React from 'react'
import {createRoot} from 'react-dom/client'
import WodHub from './src/components/WodHub.jsx'
import {MusicProvider} from './src/components/Music.jsx'
import {supabase} from './src/videoDemoSupabase.js'
import './src/styles.css'
import './src/app-shell-mobile.css'
import './src/styles/freiwerk.css'
document.documentElement.dataset.ggDesign='freiwerk'
const query=supabase.from
supabase.from=table=>table!=='exercises'?query(table):{select(){return this},eq(){return this},async order(){return {error:null,data:window.catalogue}}}
const user=(await supabase.auth.getUser()).data.user
if(location.search==='?home'){
 const {default:Home}=await import('./src/components/SimpleCustomerHome.jsx')
 const node=document.querySelector('#mount')
 node.classList.add('training-content','gg-reference-home-panel')
 const noop=()=>{}
 const action=name=>()=>document.body.dataset.action=name
 createRoot(node).render(React.createElement(Home,{
   nextTraining:React.createElement('h3',null,'Dagens WOD'),
   onFree:action('free'),onManual:action('manual'),onNewWod:action('new-wod'),onDrafts:action('drafts'),onPlan:action('plan'),onWod:action('library'),onSchedule:action('schedule'),onOpenLog:action('log'),onProgress:action('progress'),
   onCoffee:noop,onCommunity:noop,onHelp:()=>document.body.dataset.help='yes'
 }))
}else createRoot(document.querySelector('#mount')).render(React.createElement(MusicProvider,{memberId:user.id},React.createElement(WodHub,{staff:true,isAdmin:true,contextOwner:user.id,onLaunchWod:()=>{}})))
</script>""")
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for w,h in [(390,844),(1440,900)]:
            page=browser.new_page(viewport={'width':w,'height':h},has_touch=True)
            page.set_default_timeout(10000)
            page.route('**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:4173/') else route.abort())
            page.on('pageerror',lambda e:print('page error',e,flush=True))
            page.add_init_script('window.catalogue='+json.dumps([{'id':'synthetic-'+str(i),'name':n,'category':'Styrke','equipment':'Romaskin' if n=='Row' else 'Kroppsvekt'} for i,n in enumerate(names)]))
            page.goto('http://127.0.0.1:4173/impuls-test-only.html')
            page.locator('.iw-open').tap()
            dialog=page.locator('.iw-dialog')
            dialog.get_by_role('button',name='Styrke',exact=True).tap()
            dialog.get_by_role('button',name='30',exact=True).tap()
            dialog.get_by_role('button',name='Lag forslag').tap()
            assert dialog.locator('section').count()==2
            dialog.get_by_role('button',name='Opne i byggjaren').tap()
            page.locator('.gg-builder-notice').filter(has_text='HurtigWOD er klar').wait_for(state='attached')
            assert page.locator('.gg-builder-error').count()==0
            assert page.locator('.iw-dialog').count()==0
            print('Builder import OK',w,h,flush=True)
            page.close()
        # Compare actual 5- and 35-minute suggestions, then import the
        # structured long session into the real WOD builder.
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
        page.set_default_timeout(10000)
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:4173/') else route.abort())
        page.add_init_script('window.catalogue='+json.dumps([{'id':'synthetic-'+str(i),'name':n,'category':'Styrke','equipment':'Romaskin' if n=='Row' else 'Kroppsvekt'} for i,n in enumerate(names)]))
        page.goto('http://127.0.0.1:4173/impuls-test-only.html')
        page.locator('.iw-open').tap()
        dialog=page.locator('.iw-dialog')
        dialog.get_by_role('button',name='5',exact=True).tap()
        dialog.get_by_role('button',name='Lag forslag').tap()
        assert dialog.locator('section').count()==1
        assert dialog.locator('.iw-item').count()==2
        dialog.get_by_role('button',name='Endre val').tap()
        dialog.get_by_role('button',name='35',exact=True).tap()
        dialog.get_by_role('button',name='Lag forslag').tap()
        assert dialog.locator('section').count()>=2
        assert dialog.locator('.iw-item').count()>=6
        assert dialog.get_by_text(re.compile('Intervall ·')).count()>=1
        dialog.get_by_role('button',name='Opne i byggjaren').tap()
        page.locator('.gg-builder-notice').filter(has_text='HurtigWOD er klar').wait_for(state='attached')
        assert page.locator('.gg-builder-error').count()==0
        print('5/35 minute browser structure and builder import OK',flush=True)
        page.close()
        for w,h in [(360,740),(768,1024),(1440,900)]:
            page=browser.new_page(viewport={'width':w,'height':h},has_touch=True)
            page.set_default_timeout(10000)
            page.route('**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:4173/') else route.abort())
            page.goto('http://127.0.0.1:4173/impuls-test-only.html?home')
            home=page.locator('.gg-start')
            home.get_by_text('Dagens WOD',exact=True).wait_for()
            # The current Home has one direct dashboard, not the retired
            # Plan/Status/I dag tab switch. Verify the corresponding live routes.
            assert home.locator('.gg-home-zone').count()==1
            assert home.locator('.gg-start-switch').count()==0
            assert not home.get_by_text('Fri trening',exact=True).is_visible()
            assert home.get_by_text('Bygg WOD',exact=True).bounding_box()['y']<h-70
            for label,action in [('Treningsplan','plan'),('WOD-bibliotek','library'),('Bygg WOD','new-wod'),('Gruppetimar','schedule'),('Etterregistrer','manual'),('Kladdar','drafts')]:
                control=home.get_by_role('button',name=label,exact=True)
                assert control.is_visible(),(label,w)
                control.tap()
                assert page.locator('body').get_attribute('data-action')==action
                assert home.evaluate('el=>el.scrollWidth<=el.clientWidth+1'),(label,w)
            more=home.locator('details.gg-extra')
            more.locator('summary').tap()
            for label,action in [('Fri trening','free'),('Treningslogg','log')]:
                home.get_by_role('button',name=label,exact=True).tap()
                assert page.locator('body').get_attribute('data-action')==action
            home.get_by_role('button',name='Progresjonsstigar',exact=True).tap()
            assert page.locator('body').get_attribute('data-action')=='progress'
            home.get_by_role('button',name='Hjelp',exact=True).tap()
            assert page.locator('body').get_attribute('data-help')=='yes'
            print('Home navigation OK',w,h,flush=True)
            page.close()
        browser.close()
finally:
    path.unlink(missing_ok=True)
