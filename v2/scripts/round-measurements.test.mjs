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

test('PT and personal summaries trust saved erg totals and never guess equal rounds',async()=>{
 const {roundMeasure,roundSummary}=await import('../src/lib/roundSummary.js')
 const row={exercise_name:'Row',meters:1200,measurement_rounds:3,workout_sets:[{height_cm:4000,reps:3}]}
 for(const per_round_value of [undefined,401]){
  const data={...row,per_round_value}
  assert.equal(roundMeasure(data),null)
  assert.equal(compactExerciseResult(data).text,'1200 m')
 }
 const snapshot={...row,per_round_value:400}
 const report=buildWorkoutReport({exercises:[{exercise_name:'Row',workout_sets:row.workout_sets}],result_data:{exercise_results:[snapshot]}},[{id:'main',items:[]}])
 const measured=report.sections[0].rows[0]
 assert.equal(compactExerciseResult(measured).text,'1200 m (3 × 400)')
 assert.deepEqual(roundSummary([measured]).columns[0].values,['400 m','400 m','400 m'])
 assert.equal(compactExerciseResult({exercise_name:'Bike erg',calories:72,workout_sets:row.workout_sets}).text,'72 kcal')
 assert.match(compactExerciseResult({exercise_name:'Box jump',workout_sets:[{reps:8,height_cm:60}]}).text,/60 cm/)
})

test('EMOM and AMRAP per-round alternate units keep one consistent total',async()=>{
 const {roundMeasure}=await import('../src/lib/roundSummary.js')
 for(const [unit,dose,field,base,quantity] of [['km',{distanceMeters:400},'meters',1200,0.4],['min',{durationSeconds:90},'work_seconds',270,1.5]]){
  const p=save([{...bike,rowUnit:unit,prescription_levels:{rx:dose}}],3)
  const row=p.result_data.exercise_results[0]
  assert.equal(row.per_round_value,quantity)
  assert.equal(row[field],base)
  const m=roundMeasure({...row,row_value:null})
  assert.equal(m.n,3)
  assert.ok(m.total.endsWith(' '+unit))
 }
})
