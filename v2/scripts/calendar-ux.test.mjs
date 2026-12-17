import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {localCalendarDay,monthCalendarCells,weekCalendarDays} from '../src/lib/calendarView.js'
import {memberPlanCalendarEntries} from '../src/lib/ptSchedule.js'

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')

test('month view uses seven aligned weekday columns without dropping dates',()=>{
 const nov=monthCalendarCells(2026,10)
 assert.equal(nov.length,42)
 assert.equal(nov.slice(0,6).every(day=>day===null),true)
 assert.equal(nov[6].getDate(),1)
 assert.equal(nov.filter(Boolean).length,30)
 assert.equal(localCalendarDay(nov[6]),'2026-11-01')
})

test('week view starts on Monday even across a month boundary',()=>{
 assert.deepEqual(weekCalendarDays(new Date(2026,10,1)).map(localCalendarDay),[
  '2026-10-26','2026-10-27','2026-10-28','2026-10-29','2026-10-30','2026-10-31','2026-11-01'
 ])
})

test('database date-only values retain their local day',()=>{
 assert.equal(localCalendarDay('2026-11-21'),'2026-11-21')
 assert.equal(localCalendarDay(new Date(2026,10,21,23,30)),'2026-11-21')
 assert.equal(localCalendarDay('broken'), '')
})

test('mobile navigation centres a distinct Tren action and exposes timeplan for staff',()=>{
 const nav=read('../src/components/AppMobileNavigation.jsx')
 const app=read('../src/App.jsx')
 assert.match(nav,/const STAFF_IDS = \['oversikt', 'trening', 'wod', 'timeplan', 'mi-historikk'\]/)
 assert.match(nav,/id === 'trening'\) return 'Tren'/)
 assert.match(nav,/id === 'timeplan'\) return 'Kalender'/)
 assert.match(nav,/app-mobile-nav-item--start/)
 assert.match(app,/const staffNavigation=\[sections\[0\],sections\[1\],sections\[4\],sections\[2\],logSection/)
 assert.match(app,/if\(id==='timeplan'\)setScheduleTab\('mine'\)/)
 assert.doesNotMatch(app,/Bygd for å <em>prestera/)
})

test('timeplan has a true calendar grid and My Page no longer substitutes a date list on phones',()=>{
 const personal=read('../src/components/PersonalCalendar.jsx')
 const hub=read('../src/components/ScheduleHub.jsx')
 const styles=read('../src/styles/mobile/calendar-unified.css')
 assert.match(personal,/monthCalendarCells\(cursor\.getFullYear\(\),cursor\.getMonth\(\)\)/)
 assert.match(personal,/\['week','Veke'\],\['day','Dag'\],\['month','Månad'\],\['agenda','Liste'\]/)
 assert.match(personal,/aria-current=\{key===today\?'date':undefined\}/)
 assert.match(hub,/activeTab==='mine'\?<PersonalCalendar/)
 assert.match(styles,/\.my-page \.history-calendar \.calendar-grid \{ display:block !important;/)
 assert.match(styles,/\.my-page \.history-mobile-agenda \{ display:none !important;/)
})

test('member calendar uses shared schedule semantics and preserves assignment identity on launch',()=>{
 const personal=read('../src/components/PersonalCalendar.jsx')
 const hub=read('../src/components/ScheduleHub.jsx')
 const app=read('../src/App.jsx')
 assert.match(personal,/calendarEntries\(\{assignments:assignments\.data/)
 assert.match(personal,/onOpenAssignment\(event\.wodId,event\.assignmentId\)/)
 assert.doesNotMatch(personal,/\.gte\('due_date',lowerDay\)/)
 assert.match(hub,/onOpenAssignment\?\.\(wodId,assignmentId\)/)
 assert.match(app,/<ScheduleHub[^\n]*onOpenAssignment=\{\(wodId,assignmentId\)=>\{setLaunchWodId\(wodId\);setLaunchAssignmentId\(assignmentId\)/)
})

test('member calendar preserves program sequence locks across months and same-WOD repetitions',()=>{
 const program={id:'p',status:'active',start_date:'2026-11-30',flow_unlock_mode:'sequence'}
 const first={id:'first',program_id:'p',week_no:1,day_no:1,sequence_no:1,title:'WOD',wod_id:'w',status:'planned',session_kind:'training',workout_snapshot:{schedule_time:'17:00'}}
 const second={...first,id:'second',week_no:6,day_no:2,sequence_no:2,workout_snapshot:{schedule_time:'18:15'}}
 const other={...first,id:'other',program_id:'other'}
 const archive={...first,id:'old',archived_at:'2026-11-25'}
 const events=memberPlanCalendarEntries(program,[second,first,other,archive],'2026-11-30')
 assert.deepEqual(events.map(e=>[e.key,e.date,e.time,e.canStart]),[['plan:first','2026-11-30','17:00',true],['plan:second','2027-01-05','18:15',false]])
 assert.equal(memberPlanCalendarEntries(program,[{...first,status:'completed',flow_requires_approval:true},second],'2026-12-01')[1].canStart,false)
 assert.equal(memberPlanCalendarEntries(program,[{...first,status:'completed',flow_requires_approval:true,flow_approved:true},second],'2026-12-01')[1].canStart,true)
 assert.equal(memberPlanCalendarEntries({...program,status:'paused'},[first],'2026-11-30').length,0)
 assert.equal(memberPlanCalendarEntries({...program,flow_unlock_mode:'date'},[{...first,scheduled_date:'2026-12-03'}],'2026-11-30')[0].canStart,false)
})
test('calendar program launch retains session identity and uses server start authorization',()=>{
 const personal=read('../src/components/PersonalCalendar.jsx')
 const hub=read('../src/components/ScheduleHub.jsx')
 const app=read('../src/App.jsx')
 assert.match(personal,/memberPlanCalendarEntries\(program,programSessions\.data/)
 assert.match(personal,/supabase\.rpc\('pt_flow_can_start',\{p_session_id:event\.programSession\.id\}\)/)
 assert.match(personal,/if\(launchError\|\|data!==true\)/)
 assert.match(hub,/onOpenProgramSession=\{onOpenProgramSession\}/)
 assert.match(app,/<ScheduleHub[^\n]*onOpenProgramSession=\{session=>\{setLaunchWodId\(session\.wod_id\|\|null\);setLaunchAssignmentId\(null\);setLaunchProgramSessionId\(session\.id\)/)
})

test('staff calendar offers a visible and long-press path to date-specific planning',()=>{
 const personal=read('../src/components/PersonalCalendar.jsx'),admin=read('../src/components/CalendarAdmin.jsx'),hub=read('../src/components/ScheduleHub.jsx'),actions=read('../src/components/CalendarDayActions.jsx'),planner=read('../src/components/WodWeekPlanner.jsx')
 assert.match(personal,/const canPlan=isStaff\(profile\)/)
 assert.match(personal,/onPointerCancel=\{cancelPress\}/)
 assert.match(personal,/onPlanDay\(date,action\)/)
 assert.match(personal,/onLongPress=\{dayLongPress\}/)
 assert.match(read('../src/components/CalendarCompactWeek.jsx'),/longPress\(date\)/)
 assert.match(personal,/setQuickDay\(selectedDay\)/)
 assert.match(admin,/setQuickDay\(d\)\},550\)/)
 assert.match(hub,/setCalendarAction\(\{date,mode\}\)/)
 assert.match(admin,/new Date\(initialAction.date\+'T12:00:00'\)/)
 for(const action of ['daily','assign','pt','class','meeting'])assert.ok(actions.includes("['"+action+"'"))
 assert.match(planner,/const quick=quickDaily&&mode==='daily'/)
 assert.match(planner,/confirmed:replace/)
 assert.match(planner,/date<today/)
 assert.match(planner,/if\(quick\)onClose\(\)/)
 assert.match(personal,/\.is\('target_class_id',null\)\.eq\('is_published',true\)/)
})

test('new customer PT appointment hands off its saved identity to a locked assignment dialog',()=>{
 const admin=read('../src/components/CalendarAdmin.jsx'),dialog=read('../src/components/PTSchedule.jsx')
 assert.ok(admin.includes("saveCalendarPtAppointment(request"))
 assert.ok(admin.includes(".select(receipt).eq('id',id).maybeSingle()"))
 assert.ok(admin.includes('if(created.client_id)setHandoff(created)'))
 assert.ok(admin.includes('initialAppointmentId={handoff.id}'))
 assert.ok(admin.includes('appointments={[handoff]}'))
 assert.ok(dialog.includes("initialAppointmentId?'appointment'"))
 assert.ok(dialog.includes("(!initialAppointmentId||a.id===initialAppointmentId)"))
 assert.ok(dialog.includes('disabled={!!initialAppointmentId||busy}'))
 assert.ok(dialog.includes(".eq('id',appointmentId).eq('client_id',clientId)"))
})

import {loadMemberAppointment} from '../src/lib/memberAppointment.js'

const source={id:'appt-correct',client_id:'member-a',title:'Planlagt PT-time',starts_at:'2026-12-09T14:00:00Z',duration_minutes:30,status:'planned',coach_notes:'never return this'}
function fixture(data,error){
 const calls=[]
 const q={select(fields){calls.push(['select',fields]);return q},eq(col,val){calls.push(['eq',col,val]);return q},async maybeSingle(){calls.push(['maybeSingle']);return {data,error}}}
 return {calls,from(table){calls.push(['from',table]);return q}}
}
test('member PT read is dual scoped and never requests or returns notes',async()=>{
 const db=fixture(source)
 assert.deepEqual(await loadMemberAppointment(db,'member-a','appt-correct'),{title:source.title,startsAt:source.starts_at,minutes:30,status:'Planlagd'})
 assert.deepEqual(db.calls,[['from','pt_sessions'],['select','id,client_id,title,starts_at,duration_minutes,status'],['eq','id','appt-correct'],['eq','client_id','member-a'],['maybeSingle']])
})
test('member PT read refuses missing/different ID, other owner, notes, unsupported/damaged data or RLS errors',async()=>{
 for(const [row,error] of [[null], [{...source,id:'appt-wrong'}], [{...source,client_id:'member-b'}], [{...source,client_id:null}], [{...source,status:'draft'}], [{...source,status:'constructor'}], [{...source,starts_at:'broken'}], [{...source,duration_minutes:0}], [source,Error('private server message')]]){
  await assert.rejects(loadMemberAppointment(fixture(row,error),'member-a','appt-correct'),{message:'PT-timen er ikkje tilgjengeleg.'})
 }
 const db=fixture(source)
 await assert.rejects(loadMemberAppointment(db,'','appt-correct'))
 assert.deepEqual(db.calls,[])
})
test('existing published, completed and expired cancellations are shown without changing attendance',async()=>{
 for(const [status,expected] of [['published','Planlagd'],['completed','Gjennomført'],['cancelled','Avlyst']]){
  assert.equal((await loadMemberAppointment(fixture({...source,status}),'member-a','appt-correct')).status,expected)
 }
})
