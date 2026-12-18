"""Local component smoke test. Synthetic catalogue only, no database or network."""
import functools, json, pathlib, re, threading, http.server
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
names=json.loads(re.search(r'const activeCatalogueNames=(\[.*\])', (root/'scripts/anatomical-intelligence.test.mjs').read_text())[1])
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path!='/': return super().do_GET()
        self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers()
        self.wfile.write(b'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/components/impuls.css"><body></body>')
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    import shutil
    browser=pw.chromium.launch()
    for w,h in [(320,568),(360,800),(390,844),(430,932),(844,390),(768,1024),(1440,900)]:
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=True)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.set_default_timeout(3500)
        page.goto('http://127.0.0.1:%s/'%server.server_port)
        page.evaluate("""async names=>{
         let seed=381; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296); const {openImpuls}=await import('/src/components/impulsPanel.js')
         window.showPanel=(member=false)=>openImpuls({loadExercises:async()=>names.map((name,i)=>({id:String(i+1),name})),loadLogs:async()=>[],onUse:member?null:x=>window.payload=x})
         window.showPanel()
        }""",names)
        def tap(label):page.get_by_role('button',name=label,exact=True).tap()
        def fit():
            assert page.locator('dialog').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().bottom<=innerHeight+1&&el.querySelector(".iw-content").scrollWidth<=el.clientWidth+1')
        fit();tap('Styrke');tap('30')
        page.locator('summary').first.tap()
        page.get_by_text('Ta med oppvarming',exact=True).tap()
        page.get_by_text('Varier frå siste 7 dagar',exact=True).tap()
        fit();tap('Lag forslag');fit()
        assert page.locator('section').count()==3
        tap('Nytt forslag');fit()
        tap('Endre val');tap('Styrke');tap('20')
        page.get_by_text('Tilpass utstyr og fokus').tap()
        page.get_by_text('Ta med oppvarming',exact=True).tap()
        tap('Lag forslag')
        before=page.locator('.iw-item>span').all_text_contents()
        page.locator('.iw-item button').first.tap()
        after=page.locator('.iw-item>span').all_text_contents()
        assert before[1:]==after[1:] and before[0]!=after[0], (before,after)
        tap('Opne i byggjaren')
        assert page.evaluate("payload.minutes===20&&payload.format==='AMRAP'&&payload.items.every(r=>r.exercise.id)")
        page.evaluate('() => { window.showPanel(true) }');tap('Lag forslag')
        assert page.get_by_role('button',name='Opne i byggjaren').count()==0
        assert page.get_by_role('button',name='Kopier økt').count()==1
        page.keyboard.press('Escape')
        assert not errors,errors
        print(w,h,'OK')
        page.close()
    browser.close()
server.shutdown()
