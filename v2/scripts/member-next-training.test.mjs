import assert from 'node:assert/strict'
import test from 'node:test'
import {assignmentTiming,memberNextTraining} from '../src/lib/memberNextTraining.js'

const today='2026-12-09'
const assignment=(id,patch={})=>({id,wod_id:'reusable-wod',status:'assigned',...patch})
const plan={id:'plan',start_date:today}
const nextSession={id:'plan-session',workout_snapshot:{schedule_time:'17:30'},status:'planned',flowState:'ready',scheduled_date:'2026-12-12'}
const choose=(assignments=[],next=nextSession)=>memberNextTraining({program:plan,nextSession:next,assignments,today})

test('a session already started comes first; launch identity is kept distinct from the plan',()=>{
 const ready=assignment('new',{scheduled_date:today})
 const existing=assignment('resume',{status:'in_progress'})
 assert.equal(choose([ready,existing]).row,existing)
 assert.equal(choose([existing],{...nextSession,status:'in_progress'}).row.id,'plan-session')
})
test('coexistence: a session booked today is above a later plan session even for the same WOD',()=>{
 const direct=assignment('today',{scheduled_date:today,scheduled_time:'18:15:00',due_date:'2026-12-22'})
 const best=choose([assignment('later',{due_date:'2026-12-10'}),direct],{...nextSession,wod_id:direct.wod_id})
 assert.deepEqual({kind:best.kind,id:best.row.id,date:best.date,time:best.time,deadline:best.deadline},
  {kind:'assignment',id:'today',date:today,time:'18:15',deadline:false})
})
test('nearest future date wins; for the same day the programme wins then time sorts assignments',()=>{
 assert.equal(choose([assignment('earlier',{scheduled_date:'2026-12-10'})]).row.id,'earlier')
 assert.equal(choose([assignment('same',{scheduled_date:'2026-12-12'})]).kind,'plan')
 assert.equal(choose([assignment('b',{scheduled_date:today,scheduled_time:'16:30'}),assignment('a',{scheduled_date:today,scheduled_time:'17:30'})],null).row.id,'b')
})
test('an old deadline does not crowd out current training, but remains visible when it is the only option',()=>{
 const old=assignment('old',{due_date:'2026-12-05'})
 assert.equal(choose([old]).kind,'plan')
 assert.equal(choose([old],null).row,old)
})
test('deadlines are not appointments; malformed dates, missing workout and cancelled entries are rejected',()=>{
 assert.deepEqual(assignmentTiming({scheduled_date:'2026-02-30',scheduled_time:'11:00:00',due_date:today}),{date:today,time:'',deadline:true})
 assert.equal(choose([assignment('unusable',{wod_id:null}),assignment('cancelled',{status:'cancelled'})],{...nextSession,flowState:'locked'}),null)
})
