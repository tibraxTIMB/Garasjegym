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

import {readCoachAppointmentWindows} from '../src/lib/ptAppointmentFollowup.js'

function fakeAppointmentWindows(fixtures,{failure=null}={}){
 const calls=[]
 const api={calls,from(table){
  assert.equal(table,'pt_sessions')
  const request={};calls.push(request)
  const chain={select(columns){request.columns=columns;return chain},eq(field,value){assert.equal(field,'client_id');request.owner=value;return chain},
   in(field,values){assert.equal(field,'status');request.statuses=values;return chain},
   gte(field,value){assert.equal(field,'starts_at');request.lower=value;return chain},
   lt(field,value){assert.equal(field,'starts_at');request.upper=value;return chain},
   order(field,{ascending=true}={}){assert.equal(field,'starts_at');request.ascending=ascending;return chain},
   limit(n){request.limit=n;return chain},
   then(ok,err){if(failure&&failure(request))return Promise.reject(Error('Førespurnaden feila.')).then(ok,err)
    const rows=fixtures.filter(r=>r.client_id===request.owner&&request.statuses.includes(r.status)&&(!request.lower||r.starts_at>=request.lower)&&(!request.upper||r.starts_at<request.upper))
      .sort((a,b)=>request.ascending?a.starts_at.localeCompare(b.starts_at):b.starts_at.localeCompare(a.starts_at))
    return Promise.resolve({data:rows.slice(0,request.limit),error:null}).then(ok,err)
   }}
  return chain
 }}
 return api
}
test('old full calendar history cannot hide today or tomorrow; original history and owner bounds are kept',async()=>{
 const now=Date.parse('2026-12-09T14:00:00Z'),clientId='member-a'
 const calendarRow=(id,start,status='planned',duration=30)=>({id,client_id:clientId,starts_at:start,status,duration_minutes:duration})
 const history=Array.from({length:120},(_,i)=>calendarRow('past-'+i,new Date(Date.UTC(2026,0,i+1)).toISOString(),i===0?'cancelled':'completed'))
 const today=calendarRow('today','2026-12-09T17:00:00Z')
 const tomorrow=calendarRow('tomorrow','2026-12-10T15:00:00Z')
 const ongoing=calendarRow('ongoing','2026-12-09T07:00:00Z','published',600)
 const futureCancelled=calendarRow('cancelled','2026-12-09T15:00:00Z','cancelled')
 const foreign={...today,id:'foreign',client_id:'other'}
 const db=fakeAppointmentWindows([foreign,tomorrow,futureCancelled,...history,ongoing,today])
 const result=await readCoachAppointmentWindows(db,clientId,now)
 assert.equal(result.error,null)
 assert.deepEqual(result.data.map(row=>row.id),[...history.slice(0,100).map(x=>x.id),'ongoing','today','tomorrow'])
 assert.equal(coachAppointmentOverview(result.data,{clientId,now,hasTrainingAction:true}).primary.id,ongoing.id)
 assert.deepEqual(coachAppointmentOverview(result.data,{clientId,now:Date.parse('2026-12-09T18:00:00Z'),hasTrainingAction:true}),{primary:null,later:tomorrow})
 assert.deepEqual(db.calls.map(r=>[r.owner,r.limit,r.lower||null,r.upper||null]),[[clientId,100,null,null],[clientId,100,'2026-12-09T14:00:00.000Z',null],[clientId,100,'2026-12-09T04:00:00.000Z','2026-12-09T14:00:00.000Z']])
 assert.ok(db.calls.every(r=>!r.columns.includes('notes')))
 const partial=await readCoachAppointmentWindows(fakeAppointmentWindows([...history,today],{failure:r=>r.lower&&!r.upper}),clientId,now)
 assert.equal(partial.error.message,'Førespurnaden feila.')
 assert.equal(partial.data.length,100)
})
test('calendar merging never promotes a stale open copy over a newer cancellation',async()=>{
 const now=Date.parse('2026-12-09T14:00:00Z'),clientId='member-a'
 const planned={id:'same',client_id:clientId,starts_at:'2026-12-09T17:00:00Z',status:'planned',duration_minutes:30,updated_at:'2026-12-09T12:01:00Z'}
 const cancelled={...planned,status:'cancelled',updated_at:'2026-12-09T12:05:00Z'}
 const foreign={...planned,id:'wrong-owner',client_id:'other'}
 let requests=0
 const db={from(){const i=requests++;const chain={select:()=>chain,eq:()=>chain,in:()=>chain,gte:()=>chain,lt:()=>chain,order:()=>chain,limit:async()=>({data:i===0?[cancelled]:i===1?[planned,foreign]:[],error:null})};return chain}}
 const result=await readCoachAppointmentWindows(db,clientId,now)
 assert.deepEqual(result.data,[cancelled])
 assert.deepEqual(coachAppointmentOverview(result.data,{clientId,now}),{primary:null,later:null})
})
