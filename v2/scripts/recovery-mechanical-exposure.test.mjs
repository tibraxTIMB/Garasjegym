import test from 'node:test'
import assert from 'node:assert/strict'
import {mechanicalKeys,recoveryMechanicalExposure} from '../src/lib/recoveryMechanicalExposure.js'
import {recoveryIntelligence} from '../src/lib/recoveryIntelligence.js'
import {daysBefore} from '../src/lib/lifePerformance.js'
const today='2026-12-21'
const log=(id,offset,name,sets=[{reps:5,load_kg:20}],result_data={})=>({id,workout_date:daysBefore(today,offset),result_data,workout_exercises:[{exercise_name:name,workout_sets:sets}]})
const base=[8,10,15,17,22,24].map(i=>log('b'+i,i,'Row',[{time_seconds:600}]))
const recent=[0,2].map(i=>log('r'+i,i,'Dead Hang',[{time_seconds:30}]))
test('distinguishes overhead, hang, weight bearing, static hold and explicit eccentric work',()=>{
 assert.deepEqual(mechanicalKeys('Dead Hang').sort(),['carryGrip','hanging','holds'])
 assert.ok(mechanicalKeys('Push Press').includes('overhead'))
 assert.ok(!mechanicalKeys('Dips').includes('overhead'))
 assert.deepEqual(mechanicalKeys('Negative Pull Up').sort(),['eccentric','hanging'])
 assert.deepEqual(mechanicalKeys('Benkpress'),[])
 assert.ok(mechanicalKeys('Planke').includes('holds'))
 assert.ok(mechanicalKeys('Markløft').includes('hipHinge'))
 assert.ok(mechanicalKeys('Reverse lunges').includes('kneeBend'))
})
test('distinguishes impact from non-impact ergometer exercise',()=>{
 assert.ok(mechanicalKeys('Shuttle sprint').includes('impact'))
 assert.ok(mechanicalKeys('Box jump').includes('impact'))
 assert.ok(mechanicalKeys('Double Unders').includes('impact'))
 assert.ok(!mechanicalKeys('Row').includes('impact'))
 assert.ok(!mechanicalKeys('Bike Erg').includes('impact'))
 assert.deepEqual(mechanicalKeys('Made-up Overhead Rack Jump'),[])
})
test('covered previous weeks and two newly recorded exposure days flag descriptive change',()=>{
 const r=recoveryMechanicalExposure([...base,...recent],{today})
 assert.equal(r.status,'available');assert.deepEqual(r.coverage,[2,2,2,2])
 const h=r.higher.find(x=>x.key==='hanging')
 assert.deepEqual(h.baselineWeeks,[0,0,0]);assert.equal(h.days7,2);assert.equal(h.measuredDays,2)
})
test('previous higher week suppresses flag even if median is low',()=>{
 const past=[8,10,12].map(i=>log('h'+i,i,'Dead Hang',[{time_seconds:30}]))
 const r=recoveryMechanicalExposure([...base,...recent,...past],{today})
 assert.ok(!r.higher.some(x=>x.key==='hanging'))
})
test('duplicates, same-day work, invalid and future dates cannot inflate counts',()=>{
 const r=recoveryMechanicalExposure([...base,...recent,...recent,log('more',0,'Dead Hang'),log('f',-1,'Dead Hang'),{...log('bad',0,'Dead Hang'),workout_date:'2026-12-2x'}],{today})
 assert.equal(r.higher.find(x=>x.key==='hanging').days7,2)
})
test('thin or capped history retains descriptive counts but cannot compare',()=>{
 for(const r of [recoveryMechanicalExposure(recent,{today}),recoveryMechanicalExposure([...base,...recent],{today,partial:true})]){
  assert.equal(r.higher.length,0);assert.equal(r.profiles.find(x=>x.key==='hanging').days7,2)
  assert.equal(r.profiles.find(x=>x.key==='hanging').baseline,null)
 }
})
test('unverified group and missing data never become days of rest or measured exposure',()=>{
 const team=log('t',1,'Dead Hang',[{time_seconds:30}],{team_score:true})
 const r=recoveryMechanicalExposure([...base,...recent,team],{today})
 assert.equal(r.status,'partial');assert.equal(r.higher.length,0)
 assert.equal(r.profiles.find(x=>x.key==='hanging').days7,2)
 assert.equal(recoveryMechanicalExposure([...base,...recent,log('unknown',1,'Dead Hang',[])],{today}).status,'partial')
})
test('skipped and planned reps do not count as done',()=>{
 const r=recoveryMechanicalExposure([log('a',0,'Dead Hang',[{time_seconds:30,flow_status:'skipped'}]),log('b',1,'Push Press',[{reps:5,planned_fields:['reps']}])],{today})
 assert.equal(r.profiles.length,0)
})
test('confirmed-only days cannot trigger an exposure-change warning',()=>{
 const rows=[0,2].map(i=>log('x'+i,i,'Dead Hang',[{flow_status:'done'}]))
 const r=recoveryMechanicalExposure([...base,...rows],{today})
 assert.equal(r.profiles.find(x=>x.key==='hanging').measuredDays,0);assert.equal(r.higher.length,0)
})
test('mechanical change combines with a physiological trend, symptoms override',()=>{
 const history={logs:[...base,...recent]}
 const health={status:'read-only',fetchedDay:today,sources:{hrv:'available'},days:Array.from({length:28},(_,i)=>({date:daysBefore(today,i),hrvMs:i<4?30:45}))}
 const checkin={date:today,energy:'high',sleep:'good',pain:false,sick:false}
 const r=recoveryIntelligence({today,history,health,checkin})
 assert.equal(r.label,'Vurder ei lettare økt');assert.match(r.reason,/HRV/);assert.ok(r.mechanical.higher.length)
 assert.equal(recoveryIntelligence({today,history,health,checkin:{...checkin,pain:true}}).level,'adapt')
})
