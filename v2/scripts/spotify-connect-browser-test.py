"""Run from v2 with Python Playwright, npm dependencies and optional FORM_CHROME.
All Spotify and Supabase responses are synthetic. All external navigation is blocked.
"""
from pathlib import Path
import json, os, subprocess, tempfile
from playwright.sync_api import sync_playwright

BUNDLE = """
import {build} from 'esbuild'
await build({stdin:{contents:`
import {createRoot} from 'react-dom/client'
import {Music, MusicProvider} from './src/components/Music.jsx'
import './src/styles.css'
import './src/app-shell-mobile.css'
import './src/styles/freiwerk.css'
import './src/styles/mobile-session.css'
const root=createRoot(document.getElementById('root'))
window.mount=(member='demo',admin=true)=>root.render(<MusicProvider key={member} autoLocal={admin} memberId={member}><Music/></MusicProvider>)
mount('demo',window.admin)
`,loader:'jsx',resolveDir:process.cwd()},
define:{'import.meta.env.VITE_SPOTIFY_CLIENT_ID':'"test"'},plugins:[{name:'fake',setup(b){
 b.onResolve({filter:/supabase[.]js/},()=>({path:'suite',namespace:'fake'}))
 b.onLoad({filter:/.*/,namespace:'fake'},()=>({contents:`export const supabase={from(){return this},select(){return this},eq(){return this},maybeSingle(){return Promise.resolve({data:{spotify_genre_playlists:{'hard-rock':'spotify:playlist:fixture'}}})}}`}))
 b.onResolve({filter:/.*/},args=>args.kind==='url-token'?{path:args.path,external:true}:undefined)
}}],jsx:'automatic',bundle:true,outfile:process.env.OUTFILE})
"""
FAKE = """admin=>{
 window.admin=admin
 const token={scope:'streaming user-read-email user-read-private',access_token:'test',expires_at:Date.now()+600000}
 for(const member of ['demo','other'])localStorage.setItem('garasjegym:spotify-token:'+member,JSON.stringify(token))
 window.writes=[];window.active='a';window.muted=false;window.playing=true
 window.ggControlAudioName='Tablet'
 const devices=()=>['a','b'].filter(id=>id!==window.missing).map(id=>({id,is_active:id===window.active,name:id==='a'?'Tablet':'Phone',volume_percent:window.muted?0:35}))
 window.fetch=async(url,options)=>{
  if(options.method){
   writes.push(url)
   if(url.endsWith('/me/player'))window.active=JSON.parse(options.body).device_ids[0]
   else if(url.includes('/pause?'))window.playing=false
   else window.playing=true
   return new Response(null,{status:204})
  }
  return Response.json(url.endsWith('/me')?{id:'demo',display_name:'User'}:url.endsWith('/devices')?{devices:devices()}:url.endsWith('/me/player')?{device:devices().find(d=>d.is_active),is_playing:playing,item:{name:'Mock '+active,uri:'spotify:track:fixture'}}:{items:[]})
 }
}"""

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    js=Path(tmp)/'music.js'
    subprocess.run(['node','--input-type=module','-e',BUNDLE],env={**os.environ,'OUTFILE':str(js)},check=True)
    browser=pw.chromium.launch(executable_path=os.getenv('FORM_CHROME'),args=['--no-sandbox'])
    def fixture(control=True,admin=True):
        page=browser.new_page(user_agent="WebView GGControl/2.6" if control else "Chrome",viewport={'width':360,'height':740})
        page.set_default_timeout(4500)
        page.route('**/*',lambda r:r.fulfill(body='<meta charset=utf-8><div id=root></div>',content_type='text/html') if r.request.url=='https://demo.test/' else r.abort())
        page.goto('https://demo.test/')
        page.evaluate(FAKE,admin)
        page.add_style_tag(path=js.with_suffix('.css'))
        page.add_script_tag(path=js)
        page.get_by_text('Mock a',exact=True).wait_for()
        assert page.locator("script[src*='spotify-player']").count()==0
        return page

    p=fixture()
    pick=p.locator('[aria-label="Spotify-eining"]')
    pick.select_option('b')
    p.get_by_text('Ingen song spelar no',exact=True).wait_for()
    assert p.evaluate('writes')==[]
    p.locator('.spotify-play-button').click()
    p.get_by_text('Mock b',exact=True).wait_for()
    p.wait_for_function('!window.ggControlMusic("state").busy')
    assert p.evaluate('writes.length')==2 and p.evaluate('writes[1].endsWith("play?device_id=b")')
    p.evaluate('window.muted=true;window.ggControlMusic("refresh")')
    p.locator('.spotify-error').wait_for()
    assert 'volumet' in p.locator('.spotify-error').first.inner_text()
    for width in [320,360,840]:
        p.set_viewport_size({'width':width,'height':740})
        assert p.evaluate("""()=>{
          const el=document.querySelector('.spotify-error'),btn=el.querySelector('button')
          const range=document.createRange()
          range.selectNodeContents(el.firstChild)
          return btn.getBoundingClientRect().top>=range.getBoundingClientRect().bottom && el.scrollWidth<=el.clientWidth+1
        }"""),width
    p.evaluate('window.active="a";window.missing="b";window.ggControlMusic("refresh")')
    p.wait_for_function('!window.ggControlMusic("state").busy')
    p.get_by_text('Ingen song spelar no',exact=True).wait_for()
    assert not p.evaluate('ggControlMusic("state").playing')
    p.locator('.spotify-play-button').click()
    p.wait_for_timeout(200)
    assert p.evaluate('writes.length')==2
    p.evaluate('window.muted=false;window.missing=null;mount("other")')
    p.get_by_text('Mock a',exact=True).wait_for()
    assert pick.input_value()==''
    p.evaluate('mount()')
    p.get_by_text('Ingen song spelar no',exact=True).wait_for()
    p.wait_for_function('document.querySelector("[aria-label=Spotify-eining]").value==="b"')
    p.evaluate('window.active=null')
    pick.select_option('')
    p.locator('.spotify-play-button').click()
    p.wait_for_timeout(200)
    assert p.evaluate('writes.length')==2
    print('PASS Android Spotify Connect auto, manual, transfer, mute, layout, stale, user isolation, no SDK')
    p.close()
    web=fixture(False,False)
    web.locator('[aria-label="Hard Rock"]').first.click()
    web.wait_for_function('writes.some(u=>u.includes("/shuffle?state=true&device_id=a"))')
    assert web.evaluate('writes.length')==2
    print('PASS Spotify web member genre playlist and shuffle')
    web.close()
    browser.close()
