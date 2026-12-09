"""Staff details attendance regression using isolated Tablet Lab and synthetic receipts.

Run: GG_CHROMIUM=/path/to/chromium python3 v2/scripts/staff-group-attendance-browser.py
The optional --expect-red reproduces the former false success on a no-row update.
"""
import importlib.util
import os
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

PROJECT=Path(__file__).resolve().parents[2]
sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location('staff_class_lab',Path(__file__).with_name('staff-class-edit-browser.py'))
staff=importlib.util.module_from_spec(spec)
spec.loader.exec_module(staff)


def seed_attendance(path):
 staff.seed_staff(path)
 source=path.read_text()
 anchor=" {id:'lab-booking-3',class_id:'neighbour-lab',member_id:'synthetic-member-3',status:'confirmed'}"
 assert source.count(anchor)==1
 source=source.replace(anchor," {id:'wait-list-lab',class_id:'edit-lab',member_id:'synthetic-member-wait',status:'waitlist'},\n"+anchor,1)
 anchor="window.__staffEdit={writes:[],nextSuccess:false}"
 assert source.count(anchor)==1
 source=source.replace(anchor,"window.__staffEdit={writes:[],nextSuccess:false};window.__attendance={writes:[],receipt:false}",1)
 anchor="   if(mode==='update'&&table==='classes'){"
 assert source.count(anchor)==1
 source=source.replace(anchor,"""
   if(mode==='update'&&table==='class_bookings'){
    window.__attendance.writes.push({matched:rows.map(row=>row.id),patch:payload})
    if(!window.__attendance.receipt)return {data:[],error:null}
    const updated=rows.map(row=>({...row,...payload}))
    tables.set(table,read(table).map(row=>updated.find(changed=>changed.id===row.id)||row))
    return {data:updated,error:null}
   }
"""+anchor,1)
 stem=" let filters=[],mode='select'"
 assert source.count(stem)==1
 source=source.replace(stem," const predicateLog=[]\n"+stem,1)
 check=',eq(k,v){filters.push'
 absent=',is(k,v){filters.push'
 assert source.count(check)==1 and source.count(absent)==1
 source=source.replace(check,",eq(k,v){predicateLog.push(['eq',k,v]);filters.push",1)
 source=source.replace(absent,",is(k,v){predicateLog.push(['is',k,v]);filters.push",1)
 source=source.replace("matched:rows.map(row=>row.id),patch:payload","matched:rows.map(row=>row.id),patch:payload,predicates:predicateLog",1)
 path.write_text(source)


def verify(base,red):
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
   page.get_by_role('button',name='Opne detaljar for Syntetisk gruppetime',exact=True).click()
   dialog=page.get_by_role('dialog',name='Detaljar om gruppetime',exact=True)
   attendee=dialog.locator('.class-attendance-row').filter(has_text='Påmeld').first
   waitlist=dialog.locator('.class-attendance-row').filter(has_text='Venteliste')
   expect(waitlist).to_have_count(1)
   expect(waitlist.get_by_role('button')).to_have_count(0)
   attendee.get_by_role('button',name='Møtt',exact=True).click()
   if red:
    expect(dialog.get_by_text('Oppmøte registrert.',exact=True)).to_be_visible()
    expect(attendee.get_by_text('Medlem · Påmeld',exact=True)).to_be_visible()
    trace=page.evaluate('window.__attendance.writes')
    assert len(trace)==1 and trace[0]['matched']==['lab-booking-1']
    print(f'{width}x{height}: no-row synthetic receipt, app still said "Oppmøte registrert" while unchanged',flush=True)
   else:
    expect(dialog.get_by_role('alert')).to_contain_text('Kunne ikkje stadfesta oppmøtet.')
    expect(dialog.get_by_text('Oppmøte registrert.',exact=True)).to_have_count(0)
    expect(attendee.get_by_text('Medlem · Påmeld',exact=True)).to_be_visible()
    page.evaluate('window.__attendance.receipt=true')
    attendee=dialog.locator('.class-attendance-row').first
    for action,state,message in [('Møtt','Møtt','Oppmøte registrert.'),('Fråvær','Fråvær','Fråvær registrert.'),('Nullstill','Påmeld','Oppmøteregistreringa er nullstilt.')]:
     attendee.get_by_role('button',name=action,exact=True).click()
     expect(dialog.get_by_text(message,exact=True)).to_be_visible()
     expect(attendee.get_by_text('Medlem · '+state,exact=True)).to_be_visible()
    trace=page.evaluate('window.__attendance.writes')
    assert [row['matched'] for row in trace]==[['lab-booking-1']]*4,trace
    assert [row['patch']['attendance_status'] for row in trace]==['present','present','absent',None]
    scopes=[['eq','id','lab-booking-1'],['eq','class_id','edit-lab'],['eq','member_id','synthetic-member-1'],['eq','status','confirmed']]
    for row,previous in zip(trace,[None,None,'present','absent']):
     assert row['predicates']==scopes+[['is' if previous is None else 'eq','attendance_status',previous]],row
    assert all(row['patch']['attendance_marked_by']=='werkstatt-isolated-tablet-member-v1' for row in trace[:3])
    assert trace[-1]['patch']['attendance_marked_by'] is None and trace[-1]['patch']['attendance_marked_at'] is None
    expect(attendee.get_by_role('button',name='Nullstill',exact=True)).to_be_disabled()
    expect(dialog.locator('.class-attendance-row').filter(has_text='Påmeld')).to_have_count(2)
    expect(waitlist.get_by_role('button')).to_have_count(0)
    expect(dialog).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth')<=width
    print(f'{width}x{height}: no false success; present→absent→reset verified; exact one intended booking per action; waitlist untouched; no overflow/errors/network',flush=True)
   assert not external,external
   assert not errors,errors
   ctx.close()
  browser.close()


if __name__=='__main__':
 staff.lab.seed_adapter=seed_attendance
 with staff.lab.local_lab(PROJECT) as base: verify(base,'--expect-red' in sys.argv[1:])
