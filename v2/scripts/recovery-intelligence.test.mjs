import {test} from 'node:test'
import assert from 'node:assert/strict'
import {personalSignal,recoveryIntelligence} from '../src/lib/recoveryIntelligence.js'
import {daysBefore} from '../src/lib/lifePerformance.js'
const today='2026-12-21'
const good={date:today,energy:'high',sleep:'good',pain:false,sick:false}
const entries=Array.from({length:28},(_,i)=>({date:daysBefore(today,i),hrvMs:i<4?30:45,restingBpm:55,sleepSeconds:27000,stress:20}))
const health={days:entries,status:'read-only',fetchedDay:today,sources:{hrv:'available',summary:'available',sleep:'available'}}
const workout=(id,i,exercise_name)=>({id,workout_date:daysBefore(today,i),result_data:{},workout_exercises:[{exercise_name,workout_sets:[{reps:6,load_kg:40}]}]})
test('baseline excludes recent window and detects persistent lower HRV',()=>{
 const s=personalSignal(entries,'hrvMs',today);assert.equal(s.baseline,45);assert.equal(s.recent,30);assert.equal(s.status,'changed')
})
test('isolated anomaly is not a persistent change',()=>{
 const rows=entries.map((r,i)=>({...r,hrvMs:i===0?20:45}));assert.equal(personalSignal(rows,'hrvMs',today).status,'no-persistent-change')
})
test('duplicate observations do not make enough days; conflicting duplicate discarded',()=>{
 assert.equal(personalSignal(Array(28).fill(entries[0]),'hrvMs',today).status,'insufficient')
 const rows=[...entries,{...entries[0],hrvMs:32}];assert.equal(personalSignal(rows,'hrvMs',today).recentDays,3)
})
test('stale, invalid, missing or thin data remain unknown',()=>{
 assert.equal(personalSignal(entries.slice(0,12),'hrvMs',today).status,'insufficient')
 assert.equal(personalSignal(entries.slice(3),'hrvMs',today).status,'insufficient')
 assert.equal(personalSignal(entries.map(r=>({...r,hrvMs:-1})),'hrvMs',today).status,'insufficient')
})
test('systemic signal and repeated local exposure produce a joint explanation',()=>{
 const logs=[workout('a',0,'Push Press'),workout('b',2,'Push Press'),workout('c',4,'Push Press')]
 const r=recoveryIntelligence({today,checkin:good,history:{logs},health})
 assert.match(r.reason,/Press/);assert.match(r.reason,/HRV/);assert.equal(r.level,'review');assert.equal(r.local.length,1)
})
test('illness or pain takes precedence over all other signals',()=>{
 for(const [field,value] of [['sick','rest'],['pain','adapt']])assert.equal(recoveryIntelligence({today,checkin:{...good,[field]:true},health}).level,value)
})
test('old or failed data are not treated as current',()=>{
 assert.equal(recoveryIntelligence({today,checkin:good,health:{...health,fetchedDay:daysBefore(today,1)}}).quality.garmin,'missing')
 const r=recoveryIntelligence({today,checkin:good,health:{...health,sources:{...health.sources,hrv:'unavailable'}}})
 assert.equal(r.signals[0].status,'insufficient');assert.equal(r.quality.garmin,'partial')
})
test('absent history and sensors cannot imply readiness',()=>{
 const r=recoveryIntelligence({today,checkin:good});assert.equal(r.label,'Avgrensa datagrunnlag');assert.equal(r.quality.history,'missing')
})
test('no check-in and no signal never grants readiness',()=>assert.equal(recoveryIntelligence({today}).level,'unknown'))
test('invalid date safely returns unknown',()=>assert.equal(recoveryIntelligence({today:'bad'}).level,'unknown'))
