import test from 'node:test'
import assert from 'node:assert/strict'
import {applyMeasurements,roundFields} from '../src/lib/roundMeasurements.js'
import {compactExerciseResult,buildWorkoutReport} from '../src/lib/workoutDetail.js'
import {isErgExercise} from '../src/lib/exerciseMeasurements.js'

function save(items,n=4,eligible=true){
 const rows=items.map(item=>({exercise_name:item.exercise_name,sets:item.sets.map(s=>({...s})),row_value:item.rowValue||null,row_unit:item.rowUnit}))
 const data={exercise_results:structuredClone(rows)}
 const payload={exercises:rows,result_data:data}
 applyMeasurements(payload,items,items.map(item=>roundFields(item,'rx',n,eligible,isErgExercise(item))))
 return payload
}
const bike={exercise_name:'Bike erg',rowUnit:'cal',rowValue:'',prescription_levels:{rx:{calories:'9'}},sets:[{reps:null,load_kg:null}]}
const lift={exercise_name:'Clean',sets:[{reps:5,load_kg:35}]}
const carry={exercise_name:'Farmer Carry',sets:[{reps:null,load_kg:14}]}
test('Individual rounds survive the normalized set and snapshot readback',()=>{
 const input=[lift,carry,bike]
 const p=save(input)
 assert.deepEqual(save(input),p)
 const exercises=p.exercises.map(r=>({exercise_name:r.exercise_name,workout_sets:r===p.exercises[2]?[]:r.sets}))
 const report=buildWorkoutReport({exercises,result_data:p.result_data},[{id:'main',format:'AMRAP',items:[]}])
 const [a,b,c]=report.sections[0].rows.map(compactExerciseResult)
 assert.equal(a.volume,700)
 assert.equal(b.text,'2 × 14 kg (28 kg)')
 assert.equal(c.text,'36 kcal (4 × 9)')
 assert.equal(p.exercises[2].calories,36)
 assert.equal(input[0].sets.length,1)
})
test('Totals, cleared fields and varying weights are preserved',()=>{
 const varied={...lift,sets:[...lift.sets,{reps:2,load_kg:42}]}
 const p=save([{...bike,rowValue:33,measureScope:'total'},{...bike,measureEdited:true},varied,{...lift,explicitTotal:true},{...carry,implementCount:1}])
 assert.equal(p.exercises[0].row_value,33)
 assert.equal(p.exercises[1].row_value,null)
 assert.deepEqual(p.exercises[2].sets,varied.sets)
 assert.equal(p.exercises[3].sets.length,1)
 assert.equal(p.result_data.exercise_results[4].implement_count,1)
})
test('No planned totals for zero rounds, team scores or skipped sets',()=>{
 assert.equal(save([bike],0).exercises[0].row_value,null)
 assert.equal(save([bike],3,false).exercises[0].row_value,null)
 assert.equal(save([{...lift,sets:[{reps:5,flow_status:'skipped'}]}]).exercises[0].sets.length,1)
 assert.equal(save([{...bike,rowValue:6,measureScope:'round'}],3).exercises[0].calories,18)
})
test('erg distance takes precedence over stale strength fields on save and read',()=>{
 const row={exercise_name:'Row',rowUnit:'m',rowValue:'400',measureScope:'round',sets:[{reps:3,height_cm:4000}]}
 const p=save([row],3)
 for(const item of [p.exercises[0],p.result_data.exercise_results[0]]){
  assert.equal(item.meters,1200)
  assert.equal(item.sets[0].reps,null)
  assert.equal(item.sets[0].height_cm,null)
 }
 const result=compactExerciseResult({...p.result_data.exercise_results[0],workout_sets:row.sets})
 assert.match(result.text,/1200 m.*3 × 400/)
 assert.doesNotMatch(result.text,/cm|reps/)
})
