import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daysBefore} from '../src/lib/lifePerformance.js'
import {personalSignal,recoveryIntelligence} from '../src/lib/recoveryIntelligence.js'
import {recoveryTrafficLight} from '../src/lib/recoveryTrafficLight.js'
const today='2026-09-30'
const good={date:today,energy:'high',sleep:'good',pain:false,sick:false}
const history={logs:[],partial:false}
const entries=Array.from({length:28},(_,i)=>({date:daysBefore(today,i),hrvMs:61,restingBpm:53,stress:24,sleepSeconds:27300}))
const health={status:'read-only',fetchedDay:today,days:entries,activities:[],sources:{hrv:'available',summary:'available',sleep:'available',activities:'available'}}
const row=(id,i,name='Push Press')=>({id,workout_date:daysBefore(today,i),workout_exercises:[{exercise_name:name,workout_sets:[{reps:5,load_kg:30}]}]})
const alter=(patch,n=4)=>({...health,days:entries.map((r,i)=>i<n?{...r,...patch}:r)})
const run=(args={})=>{
 const x={today,history,health,checkin:good,...args}
 return recoveryTrafficLight({...x,advice:recoveryIntelligence(x)})
}
test('stable current personal data and available calendar support green without a check-in, not clearance',()=>{
 const r=run({checkin:undefined});assert.equal(r.tone,'green');assert.equal(r.axes.systemic.tone,'green');assert.equal(r.axes.training.tone,'green');assert.equal(r.axes.checkin.tone,'unknown');assert.match(r.action,/vurder|Vurder/);assert.ok(!/trygg|godkjend/i.test(r.action))
})
test('missing day, absent activity coverage or truncated history must never be green',()=>{
 for(const x of [{health:null},{health:{...health,fetchedDay:daysBefore(today,1)}},{history:{logs:[],partial:true}},{health:{...health,activities:[],sources:{...health.sources,activities:'partial'}}},{health:{...health,days:entries.slice(1)}}]){
  assert.equal(run(x).tone,'unknown',JSON.stringify(x).slice(0,120))
 }
})
test('illness is red even without Garmin or history; pain and poor subjective energy orange',()=>{
 assert.equal(run({checkin:{date:today,sick:true},health:null,history:null}).tone,'red')
 for(const c of [{pain:true},{sleep:'poor'},{energy:'low'}])assert.equal(run({checkin:{...good,...c}}).tone,'orange')
 assert.equal(run({checkin:{date:daysBefore(today,1),sick:true}}).tone,'green')
})
test('one persistent or isolated large fresh signal creates orange, not red',()=>{
 const one=run({health:alter({hrvMs:42})});assert.equal(one.tone,'orange');assert.deepEqual(one.flags.persistent,['HRV'])
 const latest=run({health:alter({hrvMs:42},1)});assert.equal(latest.tone,'orange');assert.deepEqual(latest.flags.acute,['HRV'])
})
test('three persistent changes including HRV/resting pulse support red',()=>{
 const r=run({health:alter({hrvMs:42,restingBpm:62,sleepSeconds:18500})})
 assert.equal(r.tone,'red');assert.equal(r.axes.systemic.tone,'red');assert.equal(r.flags.persistent.length,3)
})
test('two persistent signals with reported low energy support red; without convergence remain orange',()=>{
 const h=alter({hrvMs:42,restingBpm:62})
 assert.equal(run({health:h}).tone,'orange')
 assert.equal(run({health:h,checkin:{...good,energy:'low'}}).tone,'red')
})
test('recorded frequency and repeated motion can raise concern even if physiology stable',()=>{
 const logs=[0,1,2,3,4].map(i=>row('id'+i,i))
 const r=run({history:{logs}})
 assert.equal(r.tone,'orange');assert.equal(r.flags.trainingDays,5);assert.equal(r.axes.training.tone,'orange')
 const combo=run({history:{logs},health:alter({hrvMs:42,restingBpm:62})})
 assert.equal(combo.tone,'red')
})
test('same calendar day is not multiple training days; Garmin-only positive evidence included',()=>{
 const logs=Array.from({length:8},(_,i)=>row('id'+i,1,'Bench press'))
 const r=run({history:{logs}});assert.equal(r.flags.trainingDays,1);assert.equal(r.tone,'green')
 const a=[0,1,2,3,4].map(i=>({date:daysBefore(today,i),kind:'running',durationSeconds:1800}))
 assert.equal(run({history:{logs},health:{...health,activities:a}}).flags.trainingDays,5)
})
test('today stress not compared and previous full day stress can be acute',()=>{
 const h=alter({stress:90},1);const s=personalSignal(h.days,'stress',today)
 assert.equal(s.latest,24);assert.equal(s.lastDate,daysBefore(today,1));assert.equal(s.acute,false);assert.equal(run({health:h}).tone,'green')
 const h2={...health,days:entries.map((r,i)=>i===1?{...r,stress:90}:r)}
 assert.equal(personalSignal(h2.days,'stress',today).acute,true);assert.equal(run({health:h2}).tone,'orange')
})
test('an unknown baseline cannot trigger acute or green; no data does not hide a reported symptom',()=>{
 const h={...health,days:entries.slice(0,6)}
 assert.equal(run({health:h}).tone,'unknown')
 assert.equal(run({health:h,checkin:{...good,pain:true}}).tone,'orange')
})
test('invalid and duplicate observations do not grant green',()=>{
 const h={...health,days:[...entries,{...entries[0],hrvMs:25}]}
 assert.equal(run({health:h}).tone,'unknown')
})
test('incomplete individual exercise detail is exposed separately, not treated as recovered',()=>{
 const r=run({history:{logs:[{id:'team',workout_date:daysBefore(today,1),result_data:{team_score:true},workout_exercises:[]}]}})
 assert.equal(r.axes.training.tone,'unknown');assert.equal(r.flags.localKnown,false)
 if(r.tone==='green')assert.match(r.reason,/Øvingsdetaljane er avgrensa/)
})

test('optional symptom flags only downgrade, and clearing them restores objective signal',()=>{
 const base=run({checkin:{date:today}});assert.equal(base.tone,'green')
 assert.equal(run({checkin:{date:today,pain:true}}).tone,'orange')
 assert.equal(run({checkin:{date:today,sick:true}}).tone,'red')
 assert.equal(run({checkin:{date:today,sick:false,pain:false}}).tone,base.tone)
 assert.equal(run({health:null,checkin:{date:today}}).tone,'unknown')
})
