"""Build and exercise actual Gruppetimar with test-only, in-memory receipts.

Run: GG_CHROMIUM=/path/to/chromium python3 v2/scripts/group-booking-trust-browser.py
Install Python Playwright and normal v2/renderer npm dependencies first (see README).
GG_CHROMIUM (omit for Playwright default), GG_BOOKING_PORT (0 = choose free),
GG_BOOKING_SCREENSHOTS, GG_BOOKING_V2_NODE_MODULES and GG_BOOKING_RENDERER_NODE_MODULES
are optional. The working checkout is never modified; no production client is bundled.
"""
import contextlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect


def seed_adapter(path):
 def inject(text, anchor, replacement):
  if text.count(anchor) != 1:
   raise RuntimeError(f'Expected exactly one fixture anchor: {anchor}')
  return text.replace(anchor, replacement, 1)

 source = path.read_text()
 source = inject(source, 'const read=table', """
const starts_at=new Date(Date.now()+7*86400000).toISOString()
const future={published:true,cancelled_at:null,type:'Gruppetime',capacity:4,duration_minutes:40,starts_at}
const bookingTrace=window.__bookingTrace=[]
tables.set('classes',[{...future,id:'lab-confirm',title:'Syntetisk påmelding'},
 {...future,id:'lab-wait',title:'Syntetisk venteliste',capacity:1},
 {...future,id:'lab-no-receipt',title:'Syntetisk utan kvittering'},
 {...future,id:'lab-stale',title:'Syntetisk endra avmelding'}])
tables.set('class_bookings',[{id:'stale-appointment',class_id:'lab-stale',member_id:uid,status:'confirmed'}])
const read=table""")
 source = inject(source, "  if(mode!=='select'){", """
  if(mode==='select'&&table==='class_bookings')bookingTrace.push(['read',rows.map(r=>r.status)])
  if(mode!=='select'){
   if(mode==='update'&&table==='class_bookings'){
    bookingTrace.push(['update',rows.map(r=>r.id)])
    if(rows.some(r=>r.id==='stale-appointment'))return {data:[],error:null}
    const updated=rows.map(row=>({...row,...payload}))
    tables.set(table,read(table).map(row=>updated.find(newRow=>newRow.id===row.id)||row))
    return {data:updated,error:null}
   }""")
 source = inject(source, " if(name==='get_class_attendance_counts')return {data:[],error:null}", """
 if(name==='book_class'){
  const classId=args?.p_class_id
  bookingTrace.push(['rpc',classId])
  if(classId==='lab-no-receipt')return {data:[],error:null}
  const status=classId==='lab-wait'?'waitlist':'confirmed'
  const id='receipt-'+classId
  tables.set('class_bookings',[...read('class_bookings'),{id,class_id:classId,member_id:uid,status}])
  return {data:[{booking_id:id,booking_status:status}],error:null}
 }
 if(name==='get_class_attendance_counts')return {data:[{class_id:'lab-wait',confirmed_count:1}],error:null}""")
 path.write_text(source)


class LocalHandler(SimpleHTTPRequestHandler):
 def log_message(self, *args):
  pass


@contextlib.contextmanager
def local_lab(project):
 with tempfile.TemporaryDirectory(prefix='gg-booking-trust-test-') as sandbox:
  root=Path(sandbox)
  with subprocess.Popen(['git','archive','HEAD','v2'],cwd=project,stdout=subprocess.PIPE) as archive:
   with tarfile.open(mode='r|',fileobj=archive.stdout) as tar:
    tar.extractall(root,filter='data')
   if archive.wait()!=0: raise RuntimeError('Could not copy the committed app')
  v2=root/'v2'
  engine=os.environ.get('GG_UI_ENGINE','leonardo-c')
  deps=[('GG_BOOKING_V2_NODE_MODULES','v2/node_modules')]
  if engine=='leonardo-c': deps.append(('GG_BOOKING_RENDERER_NODE_MODULES','v2/leonardo/node_modules'))
  for var,relative in deps:
   src=Path(os.environ.get(var,project/relative)).resolve()
   if not src.is_dir(): raise RuntimeError(f'Install app dependencies or set {var}: {src}')
   (root/relative).symlink_to(src,target_is_directory=True)
  seed_adapter(v2/'src'/'tabletLabSupabase.js')
  subprocess.run([str(v2/'node_modules'/'.bin'/'vite'),'build','--config','vite.tablet-lab.config.js'],cwd=v2,env={**os.environ,'GG_UI_ENGINE':engine},check=True)
  www=root/'www'
  www.mkdir()
  (www/'Garasjegym').symlink_to(v2/'dist',target_is_directory=True)
  with ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('GG_BOOKING_PORT','0'))),partial(LocalHandler,directory=str(www))) as server:
   worker=threading.Thread(target=server.serve_forever,daemon=True)
   worker.start()
   try: yield f'http://127.0.0.1:{server.server_port}'
   finally:
    server.shutdown()
    worker.join()


def verify(base,screenshots=None):
 launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
 if os.environ.get('GG_CHROMIUM'): launch['executable_path']=os.environ['GG_CHROMIUM']
 with sync_playwright() as pw:
  browser=pw.chromium.launch(**launch)
  for width,height in [(390,844),(844,390)]:
   ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
   external=[]; errors=[]
   def stay_local(route):
    if route.request.url.startswith(base): return route.continue_()
    external.append(route.request.url);route.abort()
   ctx.route('**/*',stay_local)
   page=ctx.new_page()
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(base+'/Garasjegym/tablet-lab.html',wait_until='networkidle')
   page.get_by_role('button',name='Kalender',exact=True).click(timeout=15000)
   page.get_by_role('tab',name='Gruppetimar',exact=True).click()
   details=lambda name:page.get_by_role('button',name='Opne detaljar for Syntetisk '+name,exact=True)
   card=lambda name:page.locator('article.class-card').filter(has=details(name))
   normal=card('påmelding')
   normal_details=details('påmelding')
   dialog=page.get_by_role('dialog',name='Detaljar om gruppetime',exact=True)
   expect(normal_details).to_be_visible()
   assert normal_details.evaluate("el=>el.tagName==='BUTTON'&&!el.closest('article').hasAttribute('role')")
   assert normal_details.get_by_role('button').count()==0
   for _ in range(12):
    page.keyboard.press('Tab')
    if normal_details.evaluate('el=>document.activeElement===el'): break
   expect(normal_details).to_be_focused()
   assert normal_details.evaluate("el=>el.matches(':focus-visible')")
   page.keyboard.press('Enter')
   expect(dialog.get_by_role('heading',name='Syntetisk påmelding',exact=True)).to_be_visible()
   close=dialog.get_by_role('button',name='Lukk',exact=True)
   expect(close).to_be_focused()
   page.keyboard.press('Shift+Tab')
   expect(dialog.get_by_role('button',name='Meld på denne timen',exact=True)).to_be_focused()
   page.keyboard.press('Tab')
   expect(close).to_be_focused()
   page.keyboard.press('Escape')
   expect(dialog).to_have_count(0)
   expect(normal_details).to_be_focused()
   def clear(): page.evaluate('window.__bookingTrace.length=0')
   def trace(action): assert page.evaluate('window.__bookingTrace.map(row=>row[0])')==[action,'read'],page.evaluate('window.__bookingTrace')
   clear()
   normal.get_by_role('button',name='Meld på',exact=True).click()
   expect(normal.get_by_text('Påmeld',exact=True)).to_be_visible()
   expect(page.get_by_text('Du er påmeld. Påmeldinga er lagra.',exact=True)).to_be_visible()
   trace('rpc')
   expect(dialog).to_have_count(0)
   clear()
   normal.get_by_role('button',name='Avmeld',exact=True).click()
   expect(normal.get_by_role('button',name='Meld på',exact=True)).to_be_visible()
   expect(page.get_by_text('Påmeldinga er avbestilt.',exact=True)).to_be_visible()
   trace('update')
   expect(dialog).to_have_count(0)
   wait=card('venteliste')
   clear()
   wait.get_by_role('button',name='Venteliste',exact=True).click()
   expect(wait.get_by_text('På venteliste',exact=True)).to_be_visible()
   expect(page.get_by_text('Gruppetimen er full.',exact=False)).to_be_visible()
   trace('rpc')
   clear()
   wait.get_by_role('button',name='Avmeld',exact=True).click()
   expect(page.get_by_text('Du er fjerna frå ventelista.',exact=True)).to_be_visible()
   trace('update')
   missing=card('utan kvittering')
   day=missing.locator('.class-date')
   day.scroll_into_view_if_needed()
   bounds=day.bounding_box()
   page.touchscreen.tap(bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2)
   expect(dialog.get_by_role('heading',name='Syntetisk utan kvittering',exact=True)).to_be_visible()
   clear()
   dialog.get_by_role('button',name='Meld på denne timen',exact=True).click()
   expect(dialog.get_by_role('alert')).to_contain_text('Kunne ikkje stadfesta påmeldinga')
   assert not page.get_by_text('Påmeldinga er lagra.',exact=False).count()
   trace('rpc')
   dialog.get_by_role('button',name='Lukk',exact=True).click()
   details('endra avmelding').click()
   clear()
   dialog.get_by_role('button',name='Meld deg av',exact=True).click()
   expect(dialog.get_by_role('alert')).to_contain_text('Kunne ikkje stadfesta avmeldinga')
   expect(dialog.get_by_text('Du er påmeld',exact=True)).to_be_visible()
   assert not page.get_by_text('Påmeldinga er avbestilt.',exact=True).count()
   trace('update')
   assert not external,external
   assert not errors,errors
   assert page.evaluate('document.documentElement.scrollWidth')<=width
   print(f'{width}x{height}: native Tab/Enter, date-area tap, separate confirmed/waitlist/cancel, missing receipt and stale cancellation; exact one synthetic write + own reread per action; no overflow, JS errors or remote requests',flush=True)
   if screenshots: page.screenshot(path=str(screenshots / f'group-booking-{width}x{height}.png'))
   ctx.close()
  browser.close()

if __name__=='__main__':
 project=Path(__file__).resolve().parents[2]
 screenshots=Path(os.environ['GG_BOOKING_SCREENSHOTS']).resolve() if os.environ.get('GG_BOOKING_SCREENSHOTS') else None
 if screenshots: screenshots.mkdir(exist_ok=True,parents=True)
 with local_lab(project) as base: verify(base,screenshots)
