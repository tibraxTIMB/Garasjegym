import test from 'node:test'
import assert from 'node:assert/strict'
import {recoveryActivityContext} from '../src/lib/recoveryActivityContext.js'
import {recoveryIntelligence} from '../src/lib/recoveryIntelligence.js'
import {daysBefore} from '../src/lib/lifePerformance.js'
const today='2026-12-21'
const a=(offset,kind='running',durationSeconds=1800)=>({date:daysBefore(today,offset),kind,durationSeconds})
const log=(offset)=>({id:'gg'+offset,workout_date:daysBefore(today,offset),workout_exercises:[{exercise_name:'Bench press',workout_sets:[{reps:6,load_kg:40}]}]})
const health=(activities,status='available')=>({status:'read-only',fetchedDay:today,sources:{activities:status},days:[],activities})
const history={logs:[log(0),log(1),log(2)],partial:false}
test('same-calendar-day union never double counts GG and Garmin days',()=>{
 const r=recoveryActivityContext(history,health([a(0),a(0,'cycling'),a(3),a(4,'strength')]),today)
 assert.equal(r.combinedDays,5);assert.equal(r.garminDays,3);assert.equal(r.overlapDays,1);assert.equal(r.garminOnlyDays,2)
 assert.equal(r.groups.find(g=>g.kind==='running').seconds,3600)
})
test('same-day distinct Garmin activities remain separate Garmin-only totals',()=>{
 const r=recoveryActivityContext(history,health([a(0),a(0)]),today)
 assert.equal(r.combinedDays,3);assert.equal(r.groups[0].count,2);assert.equal(r.groups[0].days,1)
})
test('walking, mobility and unknown type not silently counted as hard training days',()=>{
 const r=recoveryActivityContext(history,health([a(3,'walking'),a(4,'mobility'),a(5,'other')]),today)
 assert.equal(r.combinedDays,3);assert.equal(r.garminDays,0);assert.equal(r.garminActivityDays,3)
})
test('missing GG history does not imply Garmin-only days',()=>{
 const r=recoveryActivityContext(null,health([a(0)]),today)
 assert.equal(r.combinedDays,null);assert.equal(r.garminOnlyDays,null);assert.equal(r.garminDays,1)
 assert.equal(recoveryActivityContext({...history,partial:true},health([a(3)]),today).garminOnlyDays,null)
})
test('stale, missing and failed Garmin source cannot be counted',()=>{
 for(const h of [null,health([a(3)],'unavailable'),{...health([a(3)]),fetchedDay:daysBefore(today,1)}])
  assert.equal(recoveryActivityContext(history,h,today).status,'unavailable')
})
test('unknown invalid duration, dates and partial responses remain honest',()=>{
 const r=recoveryActivityContext(history,health([a(3,'running',null),a(5),a(-1),a(15),{date:'2026-12-2x',kind:'running',durationSeconds:300}], 'partial'),today)
 assert.equal(r.status,'partial');assert.equal(r.combinedDays,4)
})
test('external training contributes to review; subjective symptoms override',()=>{
 const checkin={date:today,energy:'high',sleep:'good',pain:false,sick:false}
 const h=health([a(0),a(3),a(4)])
 const distinct={logs:[log(0),log(2)]}
 const r=recoveryIntelligence({today,history:distinct,health:h,checkin})
 assert.equal(r.activity.combinedDays,4)
 const rr=recoveryIntelligence({today,history:distinct,health:health([a(3),a(4),a(5)]),checkin})
 assert.equal(rr.activity.combinedDays,5);assert.equal(rr.label,'Sjå på samla treningsfrekvens')
 assert.equal(recoveryIntelligence({today,history:distinct,health:h,checkin:{...checkin,sick:true}}).level,'rest')
})
test('Garmin running extends GG impact days once per date, not tissue load',()=>{
 const gg={logs:[{...log(0),workout_exercises:[{exercise_name:'Box Jump',workout_sets:[{reps:5}]}]},{...log(2),workout_exercises:[{exercise_name:'Shuttle Run',workout_sets:[{reps:5}]}]}]}
 const h={...health([a(0),a(1),a(1,'cycling'),a(6)]),sources:{activities:'available',hrv:'available'},days:Array.from({length:28},(_,i)=>({date:daysBefore(today,i),hrvMs:i<4?30:45}))}
 const checkin={date:today,energy:'high',sleep:'good',pain:false,sick:false}
 const r=recoveryIntelligence({today,history:gg,health:h,checkin})
 assert.equal(r.activity.impactDays,4);assert.equal(r.activity.newRunDays,2);assert.equal(r.activity.impactRecentDays,3)
 assert.equal(r.label,'Vurder løp og hopp')
})
