import test from 'node:test'
import assert from 'node:assert/strict'
import {roundFields,applyMeasurements,correctedAmrapCalories,reportedAmrapRows} from '../src/lib/roundMeasurements.js'
import {isErgExercise} from '../src/lib/exerciseMeasurements.js'
import {buildWorkoutReport,compactExerciseResult} from '../src/lib/workoutDetail.js'
import {roundMeasure,roundSummary} from '../src/lib/roundSummary.js'

const bike={exercise_name:'Bike erg',rowUnit:'cal',rowValue:'',prescription_levels:{rx:{calories:'20'}},sets:[{reps:null,load_kg:null}]}
const row={...bike,exercise_name:'Row'}
const press={exercise_name:'Devil Press',prescription_levels:{rx:{reps:'3'}},sets:[{reps:3,load_kg:20}]}
const circuit=[bike,press,row,press]

function save(items=circuit,{rounds=6,extra=17,format='AMRAP',eligible=true}={}){
 const exercises=items.map((item,i)=>({
  exercise_name:item.exercise_name,sort_order:i+1,sets:structuredClone(item.sets),
  row_unit:item.rowUnit||null,row_value:item.rowValue||null,
  calories:item.rowUnit==='cal'&&item.rowValue?Number(item.rowValue):null
 }))
 const result_data={format,completed_rounds:rounds,extra_reps:extra,prescription_level:'rx',exercise_results:structuredClone(exercises)}
 const payload={format,score_rounds:rounds,score_reps:extra,score_calories:null,exercises,result_data}
 applyMeasurements(payload,items,items.map(i=>roundFields(i,'rx',rounds,eligible,isErgExercise(i))))
 return payload
}

test('Bike-first AMRAP 6 + 17 counts only the partial bike, preserving both Devil Press entries',()=>{
 const before=structuredClone(circuit)
 const p=save()
 assert.deepEqual(circuit,before)
 assert.deepEqual(save(),p)
 assert.deepEqual([p.score_rounds,p.score_reps,p.result_data.completed_rounds,p.result_data.extra_reps],[6,17,6,17])
 const snapshots=p.result_data.exercise_results
 for(const rows of [p.exercises,snapshots]){
  assert.deepEqual([rows[0].row_value,rows[0].calories,rows[2].row_value,rows[2].calories],[137,137,120,120])
  for(const index of [1,3])assert.deepEqual(rows[index].sets,Array(6).fill({reps:3,load_kg:20}))
 }
 assert.equal(snapshots[0].per_round_value,20)
 assert.equal(snapshots[0].measurement_rounds,6)
 assert.equal(snapshots[0].partial_round_value,17)
 assert.equal(snapshots[2].partial_round_value??0,0)

 // Read back normalized sets without the erg totals, as they live in result_data.
 const exercises=p.exercises.map(e=>({exercise_name:e.exercise_name,sort_order:e.sort_order,workout_sets:e.sets.filter(s=>s.reps!=null)}))
 const report=buildWorkoutReport({...p,exercises},[{id:'main',format:'AMRAP',items:[]}])
 const rows=report.sections[0].rows
 const results=rows.map(compactExerciseResult)
 assert.match(results[0].text,/137 k?cal.*6 × 20 \+ 17/)
 assert.match(results[2].text,/120 k?cal.*6 × 20/)
 for(const index of [1,3])assert.deepEqual([results[index].sets,results[index].reps,results[index].volume],[6,18,360])
 for(const list of [snapshots,rows]){
  const measured=roundMeasure(list[0])
  assert.equal(measured.n,6)
  assert.match(measured.total,/^137 k?cal$/)
  assert.match(measured.label,/17/)
  const summary=roundSummary(list)
  assert.equal(summary.n,6)
  assert.equal(summary.volume,720)
  assert.match(summary.columns.find(c=>c.name==='Bike erg').total,/^137 k?cal$/)
  assert.match(summary.columns.find(c=>c.name==='Row').total,/^120 k?cal$/)
 }
})

test('0 + 17 records only the started bike and no completed row',()=>{
 const p=save([bike,row],{rounds:0})
 assert.equal(p.score_rounds,0)
 assert.equal(p.result_data.exercise_results[0].calories,17)
 assert.equal(p.exercises[0].row_value,17)
 assert.equal(p.result_data.exercise_results[1].calories??0,0)
})

test('An explicit total or a cleared field never gains extra calories',()=>{
 for(const first of [{...bike,rowValue:139,measureScope:'total',explicitTotal:true},{...bike,rowValue:139},{...bike,measureEdited:true}]){
  const p=save([first,press,row,press])
  assert.equal(p.result_data.exercise_results[0].row_value,first.rowValue||null)
  assert.equal(p.result_data.exercise_results[2].calories,120)
 }
})

test('Unknown distance and time scoring never converts reps to metres, seconds or later calories',()=>{
 for(const [rowUnit,dose,field] of [['m',{distanceMeters:'400'},'meters'],['s',{durationSeconds:'45'},'work_seconds']]){
  const first={...bike,rowUnit,prescription_levels:{rx:dose}}
  const [a,b]=save([first,row]).result_data.exercise_results
  assert.equal(a[field],6*Number(Object.values(dose)[0]))
  assert.equal(a.partial_round_value??0,0)
  assert.equal(b.calories,120)
 }
})

test('Only eligible AMRAP scores allocate a partial round',()=>{
 for(const options of [{extra:0},{extra:null},{format:'For Time'}]){
  const rows=save(circuit,options).result_data.exercise_results
  assert.deepEqual([rows[0].calories,rows[2].calories],[120,120])
 }
 const excluded=save(circuit,{eligible:false}).result_data.exercise_results
 assert.deepEqual([excluded[0].calories,excluded[2].calories],[null,null])
 const skipped=save([{...bike,sets:[{flow_status:'skipped'}]},row]).result_data.exercise_results
 assert.deepEqual([skipped[0].calories,skipped[1].calories],[null,120])
})

test('Allocate a partial score in order, including exact station boundaries',()=>{
 for(const [extra,cycle,row] of [[1,121,120],[19,139,120],[20,140,120],[23,140,120],[24,140,121],[40,140,137],[43,140,140],[45,140,140],[46,120,120],[3.2,120,120],[-1,120,120]]){
  const s=save(circuit,{extra}).result_data.exercise_results
  assert.deepEqual([s[0].calories,s[2].calories],[cycle,row],'extra '+extra)
 }
})
test('Correcting the score recomputes the two ergs without mutating source or explicit measurements',()=>{
 const p=save()
 const original=structuredClone(p.result_data)
 const change=score_reps=>correctedAmrapCalories(p,p.result_data,{score_rounds:6,score_reps})
 assert.equal(change(17),p.result_data)
 assert.deepEqual(change(0).exercise_results.map(r=>r.calories),[120,null,120,null])
 assert.deepEqual(change(28).exercise_results.map(r=>r.calories),[140,null,125,null])
 assert.deepEqual(p.result_data,original)
 const legacy=save(circuit,{extra:0})
 const r=correctedAmrapCalories(legacy,legacy.result_data,{score_rounds:6,score_reps:17})
 assert.equal(r.exercise_results[0].row_value,137)
 assert.equal(r.extra_reps,17)
 assert.equal(r.completed_rounds,6)
 p.result_data.exercise_results[0].row_value=145
 assert.equal(change(9).exercise_results[0].row_value,145)
})

test('Old snapshots with matching extra reps show the right total once, without database changes',()=>{
 const w=save(circuit,{extra:0})
 w.score_reps=w.result_data.extra_reps=17
 const rows=w.result_data.exercise_results
 assert.equal(reportedAmrapRows(w,w.result_data)[0].calories,137)
 assert.equal(rows[0].calories,120)
 const recorded=save()
 assert.equal(reportedAmrapRows(recorded,recorded.result_data)[0].calories,137)
 for(const changes of [{extra_reps:16},{samspel:true},{completed_rounds:5},{format:'For Time'}]){
  assert.equal(reportedAmrapRows(w,{...w.result_data,...changes})[0].calories,120)
 }
 rows[0].row_value=125
 assert.equal(reportedAmrapRows(w,w.result_data)[0].row_value,125)
})
