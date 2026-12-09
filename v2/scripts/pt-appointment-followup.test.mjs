import test from 'node:test'
import assert from 'node:assert/strict'
import {ptAppointmentState,cancelElapsedAppointment} from '../src/lib/ptAppointmentFollowup.js'
import {readFileSync} from 'node:fs'
const time=Date.parse('2026-12-01T10:00:00Z')
const row={id:'session',status:'planned',starts_at:'2026-11-30T18:00:00Z',duration_minutes:32,updated_at:'2026-11-29T10:00:00Z',attendance_status:'scheduled',completed_at:null,workout_log_id:null}
test('elapsed appointment requires resolution; no implied attendance',()=>{
 assert.equal(ptAppointmentState(row,time),'needs-closure')
 assert.equal(ptAppointmentState({...row,status:'published'},time),'needs-closure')
 assert.equal(ptAppointmentState({...row,status:'cancelled'},time),'cancelled')
 assert.equal(ptAppointmentState({...row,status:'completed'},time),'completed')
 assert.equal(ptAppointmentState({...row,starts_at:'2026-12-02T18:00:00Z'},time),'upcoming')
 assert.equal(ptAppointmentState(row,Date.parse('2026-11-30T18:15:00Z')),'ongoing')
 for(const patch of [{completed_at:row.starts_at},{workout_log_id:'log'},{attendance_status:'attended'}])assert.equal(ptAppointmentState({...row,...patch},time),'review-results')
})
function fake(result){const calls=[];const q={update:v=>{calls.push(['update',v]);return q},eq:(...a)=>{calls.push(['eq',...a]);return q},is:(...a)=>{calls.push(['is',...a]);return q},select:v=>{calls.push(['select',v]);return q},maybeSingle:async()=>result};return {calls,from:t=>{assert.equal(t,'pt_sessions');return q}}}
test('retrospective cancellation is compare-and-set with exact returned status, no invented result',async()=>{
 const c=fake({data:{id:row.id,status:'cancelled',cancellation_note:'Timen utgjekk.'}})
 await cancelElapsedAppointment(c,row,' Timen utgjekk. ',time)
 assert.deepEqual(c.calls[0],['update',{status:'cancelled',cancellation_note:'Timen utgjekk.'}])
 for(const x of [['eq','id',row.id],['eq','status',row.status],['eq','updated_at',row.updated_at],['eq','starts_at',row.starts_at],['eq','duration_minutes',32],['eq','attendance_status','scheduled'],['is','completed_at',null],['is','workout_log_id',null]])assert.ok(c.calls.some(v=>JSON.stringify(v)===JSON.stringify(x)))
 await assert.rejects(()=>cancelElapsedAppointment(fake({data:null}),row,'Timen utgjekk.',time),/ikkje stadfesta/)
 await assert.rejects(()=>cancelElapsedAppointment(fake({error:Error('RLS denied')}),row,'Timen utgjekk.',time),/RLS denied/)
 for(const invalid of [{...row,workout_log_id:'x'},{...row,status:'completed'},{...row,updated_at:null}]){const f=fake({});await assert.rejects(()=>cancelElapsedAppointment(f,invalid,'Timen utgjekk.',time),/ikkje avklarast/);assert.equal(f.calls.length,0)}
 await assert.rejects(()=>cancelElapsedAppointment(c,row,'',time),/kort melding/)
})
test('contact actions visible in calendar and PT workspace',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 assert.match(read('../src/components/PT.jsx'),/<PtAppointmentFollowup/)
 assert.match(read('../src/components/CalendarAdmin.jsx'),/Utgåtte PT-avtalar/)
 assert.match(read('../src/components/CalendarAdmin.jsx'),/onPointerDown=\{e=>beginPress\(e,d\)\}/)
 assert.match(read('../src/components/CalendarAdmin.jsx'),/supabase\.rpc\('update_pt_session_details'/)
 assert.match(read('../src/components/PTStudio.jsx'),/Neste PT-time/)
 assert.match(read('../src/components/PT.jsx'),/Vis utgåtte timar/)
 assert.match(read('../src/components/PTStudio.jsx'),/onAppointmentChanged=\{refreshCalendar\}/)
 assert.match(read('../src/components/PtAppointmentFollowup.jsx'),/Stadfest at timen utgjekk/)
})

import {isExpiredPtRequest} from '../src/lib/ptAppointmentFollowup.js'
test('expired unanswered requests disappear from the working list without being archived or modified',()=>{const now=Date.parse('2026-12-05T12:00:00Z');const row={status:'pending',preferred_at:'2026-12-04T12:00:00Z'};assert.equal(isExpiredPtRequest(row,now),true);assert.equal(isExpiredPtRequest({...row,alternative_at:'2026-12-06T12:00:00Z'},now),false);assert.equal(isExpiredPtRequest({...row,pt_session_id:'x'},now),false);assert.equal(isExpiredPtRequest({status:'pending'},now),false);assert.equal(isExpiredPtRequest({...row,status:'approved'},now),false);assert.equal(row.status,'pending')})

import {nextCoachAppointment} from '../src/lib/ptAppointmentFollowup.js'
test('next PT action is deterministic, Oslo date-aware and excludes elapsed or invalid appointments',()=>{
 const now=Date.parse('2026-12-08T15:00:00Z')
 const today={...row,id:'today',starts_at:'2026-12-08T18:00:00Z'}
 const tomorrow={...row,id:'tomorrow',starts_at:'2026-12-09T08:00:00Z'}
 const ongoing={...row,id:'ongoing',starts_at:'2026-12-08T14:50:00Z'}
 assert.equal(nextCoachAppointment([tomorrow,today,ongoing],{now,hasTrainingAction:true}).id,'ongoing')
 assert.equal(nextCoachAppointment([tomorrow,today],{now,hasTrainingAction:true}).id,'today')
 assert.equal(nextCoachAppointment([tomorrow],{now,hasTrainingAction:true}),null)
 assert.equal(nextCoachAppointment([tomorrow],{now}).id,'tomorrow')
 assert.equal(nextCoachAppointment([row,{...today,status:'cancelled'},{...today,duration_minutes:0},{...today,starts_at:'invalid'}],{now}),null)
 const nearMidnight=Date.parse('2026-12-08T23:30:00Z')
 assert.equal(nextCoachAppointment([tomorrow],{now:nearMidnight,hasTrainingAction:true}).id,'tomorrow')
 assert.equal(nextCoachAppointment([],{now}),null)
})

import {coachAppointmentOverview,coachAppointmentLabel} from '../src/lib/ptAppointmentFollowup.js'
test('PT Studio keeps a future appointment visible without displacing the plan or showing foreign rows',()=>{
 const now=Date.parse('2026-12-08T15:00:00Z'),clientId='member-A'
 const old={...row,id:'old',client_id:clientId}
 const future={...row,id:'future',client_id:clientId,starts_at:'2026-12-09T18:00:00Z'}
 const foreign={...future,id:'foreign',client_id:'member-B',starts_at:'2026-12-08T16:00:00Z'}
 const cancelled={...future,id:'cancelled',status:'cancelled',starts_at:'2026-12-09T15:00:00Z'}
 const zeroDuration={...future,id:'invalid',duration_minutes:0,starts_at:'2026-12-08T16:00:00Z'}
 const today={...future,id:'today',starts_at:'2026-12-08T18:00:00Z'}
 const candidates=[old,foreign,cancelled,zeroDuration,future]
 assert.deepEqual(coachAppointmentOverview(candidates,{clientId,now,hasTrainingAction:true}),{primary:null,later:future})
 assert.deepEqual(coachAppointmentOverview(candidates,{clientId,now}),{primary:future,later:null})
 assert.deepEqual(coachAppointmentOverview([...candidates,today],{clientId,now,hasTrainingAction:true}),{primary:today,later:null})
 assert.deepEqual(coachAppointmentOverview(candidates,{now,hasTrainingAction:true}),{primary:null,later:null})
 assert.match(coachAppointmentLabel(future),/19:00.*32 min/)
 const studio=readFileSync(new URL('../src/components/PTStudio.jsx',import.meta.url),'utf8')
 assert.match(studio,/laterAppointment&&<button[^\n]+setLocalAppointmentId\(laterAppointment.id\);followupTab\('pt-timar'\)/)
})
