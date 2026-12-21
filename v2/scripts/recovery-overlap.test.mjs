import {test} from 'node:test'
import assert from 'node:assert/strict'
import {plannedExposureOverlap} from '../src/lib/recoveryExposure.js'
const today='2026-12-21'
const log=(id,workout_date,name)=>({id,workout_date,result_data:{},workout_exercises:[{exercise_name:name,workout_sets:[{reps:5,load_kg:20}]}]})
const history=[log('a','2026-12-17','Push Press'),log('b','2026-12-19','Push Jerk'),log('c',today,'Strict Press')]
test('own planned shoulder exercise overlaps recorded press on distinct days',()=>{
 const result=plannedExposureOverlap([{name:'Wall Ball Shot'}],history,{today})
 assert.ok(result.matches.some(r=>r.key==='press'&&r.plannedNames.includes('Wall Ball Shot')))
})
test('unrelated plan not warned; rest rows ignored',()=>{
 assert.equal(plannedExposureOverlap([{name:'Deadlift'},{name:'Push Press',is_rest:true}],history,{today}).matches.length,0)
})
test('custom complex is inspected, not treated as one generic exercise',()=>{
 const r=plannedExposureOverlap([{name:'Complex',is_complex:true,complex_steps:[{name:'Push Jerk'}]}],history,{today})
 assert.ok(r.matches.some(x=>x.key==='press'))
})
test('missing or partial data explicitly marked',()=>{
 assert.equal(plannedExposureOverlap([],null,{today}).status,'unavailable')
 assert.equal(plannedExposureOverlap([],history,{today,partial:true}).partial,true)
})
