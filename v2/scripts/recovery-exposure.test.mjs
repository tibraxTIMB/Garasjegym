import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recoveryExposure} from '../src/lib/recoveryExposure.js'
const today='2026-12-21'
const make=(id,date,names,extra={})=>({id,workout_date:date,result_data:{},workout_exercises:names.map(exercise_name=>({exercise_name,workout_sets:[{reps:5,load_kg:20}]})),...extra})
test('press, jerk, wall balls counted as overlap across unique days',()=>{
 const l=[make('1','2026-12-17',['Strict press']),make('2','2026-12-19',['Push Jerk']),make('3','2026-12-21',['Wall Ball Shot','Push Press']),make('4','2026-12-21',['Push Press'])]
 const r=recoveryExposure(l,{today}),p=r.patterns.find(x=>x.key==='press')
 assert.equal(p.days3,2);assert.equal(p.days7,3);assert.ok(r.repeated.includes(p.label));assert.equal(r.recordedDays,3)
})
test('planned / skipped and ambiguous team work not counted',()=>{
 const a=make('1',today,['Push Press'],{workout_exercises:[{exercise_name:'Push Press',workout_sets:[{reps:5,flow_status:'skipped'}]}]})
 const b=make('2',today,['Push Press'],{result_data:{team_score:true}})
 const r=recoveryExposure([a,b],{today})
 assert.equal(r.patterns.length,0);assert.equal(r.eligibleDays,0);assert.equal(r.excluded,1);assert.equal(r.missing,1);assert.equal(r.partial,true)
})
test('erg rowing is not resistance row',()=>{
 const r=recoveryExposure([make('1',today,['Row'])],{today})
 assert.ok(r.patterns.some(x=>x.key==='conditioning'));assert.ok(!r.patterns.some(x=>x.key==='pull'))
})
test('snatch / overhead squat indicate shoulder exposure, not all clean lifts',()=>{
 const r=recoveryExposure([make('1',today,['Power Snatch','Overhead Squat'])],{today})
 assert.ok(r.patterns.some(x=>x.key==='press'));assert.ok(r.patterns.some(x=>x.key==='technical'))
 const c=recoveryExposure([make('2',today,['Power Clean'])],{today})
 assert.ok(!c.patterns.some(x=>x.key==='press'))
})
test('date window and duplicates',()=>{
 const l=make('1','2026-12-15',['Box Jump'])
 const r=recoveryExposure([l,l,make('2','2026-12-14',['Box Jump']),make('3','2026-12-22',['Box Jump'])],{today})
 assert.equal(r.workouts,1);assert.equal(r.patterns.find(x=>x.key==='impact').days7,1)
})
test('no data is unknown; partial remains explicit',()=>{
 assert.equal(recoveryExposure(null,{today}).status,'unavailable')
 assert.equal(recoveryExposure([],{today,partial:true}).partial,true)
})
