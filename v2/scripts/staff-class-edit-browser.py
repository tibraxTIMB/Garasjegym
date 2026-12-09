"""Actual staff class-edit regression in an isolated Tablet Lab build.

Run GG_CHROMIUM=/path/to/chromium python3 v2/scripts/staff-class-edit-browser.py.
Uses the same optional dependency and loopback env vars as group-booking-trust-browser.py.
"""
import importlib.util
import os
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

PROJECT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('group_booking_lab',Path(__file__).with_name('group-booking-trust-browser.py'))
lab=importlib.util.module_from_spec(spec)
sys.dont_write_bytecode=True
spec.loader.exec_module(lab)


def seed_staff(path):
 def insert(source,anchor,replacement):
  assert source.count(anchor)==1,anchor
  return source.replace(anchor,replacement,1)

 source=path.read_text()
 source=insert(source,"role:'member'","role:'admin'")
 source=insert(source,'const read=table',"""
const start=new Date(Date.now()+7*86400000).toISOString()
const future={type:'Gruppetime',published:true,cancelled_at:null,starts_at:start,duration_minutes:40,capacity:6,wod_ids:[]}
tables.set('classes',[
 {...future,id:'edit-lab',title:'Syntetisk gruppetime'},
 {...future,id:'neighbour-lab',title:'Urørt nabotime'}
])
tables.set('class_bookings',[
 {id:'lab-booking-1',class_id:'edit-lab',member_id:'synthetic-member-1',status:'confirmed'},
 {id:'lab-booking-2',class_id:'edit-lab',member_id:'synthetic-member-2',status:'confirmed'},
 {id:'lab-booking-3',class_id:'neighbour-lab',member_id:'synthetic-member-3',status:'confirmed'}
])
window.__staffEdit={writes:[],nextSuccess:false}
const read=table""")
 source=insert(source,"  if(mode!=='select'){","""
  if(mode!=='select'){
   if(mode==='update'&&table==='classes'){
    const matched=rows.map(row=>row.id)
    window.__staffEdit.writes.push({matched,patch:payload})
    if(!window.__staffEdit.nextSuccess)return {data:[],error:null}
    const updated=rows.map(row=>({...row,...payload}))
    tables.set(table,read(table).map(row=>updated.find(changed=>changed.id===row.id)||row))
    return {data:updated.map(row=>({id:row.id})),error:null}
   }""")
 path.write_text(source)


def verify(base):
 launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
 if os.environ.get('GG_CHROMIUM'): launch['executable_path']=os.environ['GG_CHROMIUM']
 with sync_playwright() as pw:
  browser=pw.chromium.launch(**launch)
  for width,height in [(390,844),(844,390)]:
   ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
   external=[]; errors=[]
   def local(route):
    if route.request.url.startswith(base): return route.continue_()
    external.append(route.request.url); route.abort()
   ctx.route('**/*',local)
   page=ctx.new_page()
   page.on('pageerror',lambda error: errors.append(str(error)))
   page.goto(base+'/Garasjegym/tablet-lab.html',wait_until='networkidle')
   page.get_by_role('button',name='Kalender',exact=True).click()
   page.get_by_role('tab',name='Gruppetimar',exact=True).click()
   opener=page.get_by_role('button',name='Opne detaljar for Syntetisk gruppetime',exact=True)
   details=page.get_by_role('dialog',name='Detaljar om gruppetime',exact=True)
   editor=page.get_by_role('dialog',name='Rediger gruppetime',exact=True)
   open_editor=details.get_by_role('button',name='Rediger gruppetime',exact=True)
   opener.click()
   open_editor.click()
   expect(editor).to_be_visible()
   expect(editor).to_be_focused()
   expect(details).to_have_count(0)
   editor.get_by_label('Namn',exact=True).click() # normal unforced pointer hit
   page.keyboard.press('Escape')
   expect(editor).to_have_count(0)
   expect(open_editor).to_be_focused()
   open_editor.click()
   title=editor.get_by_label('Namn',exact=True)
   title.fill('Syntetisk oppdatert gruppetime')
   capacity=editor.get_by_label('Kapasitet',exact=True)
   save=editor.get_by_role('button',name='Lagra endringar',exact=True)
   capacity.fill('1')
   save.click()
   expect(editor.get_by_role('alert')).to_be_visible()
   assert page.evaluate('window.__staffEdit.writes.length')==0,'capacity must not issue any write'
   capacity.fill('6')
   save.click()
   expect(editor.get_by_role('alert')).to_contain_text('Kunne ikkje stadfesta at gruppetimen vart oppdatert.')
   expect(title).to_have_value('Syntetisk oppdatert gruppetime')
   expect(page.get_by_text('Gruppetimen er oppdatert.',exact=True)).to_have_count(0)
   assert page.evaluate('window.__staffEdit.writes.map(row=>row.matched)')==[['edit-lab']]
   page.evaluate('window.__staffEdit.nextSuccess=true')
   save.click()
   expect(editor).to_have_count(0)
   expect(page.get_by_text('Gruppetimen er oppdatert.',exact=True)).to_be_visible()
   expect(page.get_by_role('button',name='Opne detaljar for Syntetisk oppdatert gruppetime',exact=True)).to_be_visible()
   expect(page.get_by_role('button',name='Opne detaljar for Urørt nabotime',exact=True)).to_be_visible()
   assert page.evaluate('window.__staffEdit.writes.map(row=>row.matched)')==[['edit-lab'],['edit-lab']]
   assert page.evaluate('document.documentElement.scrollWidth')<=width
   assert not external,external
   assert not errors,errors
   print(f'{width}x{height}: one modal, real click, focus and Escape return, capacity blocked, zero receipt retains draft, one scoped save, neighbour unchanged, no overflow/errors/network',flush=True)
   ctx.close()
  browser.close()


if __name__=='__main__':
 lab.seed_adapter=seed_staff
 with lab.local_lab(PROJECT) as base: verify(base)
