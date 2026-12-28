import test from 'node:test'
import assert from 'node:assert/strict'
import {editPlannedSet,fillResultPlan,refreshResultPlan,resultPlan,suggestResultWeight} from '../src/lib/compactWorkout.js'
import {applyMeasurements,roundFields,workingImplementCount} from '../src/lib/roundMeasurements.js'
import {buildWorkoutReport,compactExerciseLoad,compactExerciseResult} from '../src/lib/workoutDetail.js'
import {prescribedKgLabel} from '../src/lib/doseProfile.js'

const levels={
 rx:{loadMode:'kg',implementCount:2,reps:3,loadKgMen:10,loadKgWomen:7.5},
 scaled:{loadMode:'kg',implementCount:1,reps:4,loadKg:8},
 foundation:{loadMode:'bodyweight',reps:5},
}
const exercise={exercise_name:'Devil Press',uses_load:true,prescription_levels:levels,sets:[{reps:'',load_kg:''}]}

function save(item,level='rx',rounds=1){
 const sets=item.sets.map(({reps,load_kg})=>({reps:reps===''?null:Number(reps),load_kg:load_kg===''?null:Number(load_kg)}))
 const row={exercise_name:item.exercise_name,sets}
 const payload={exercises:[row],result_data:{exercise_results:[structuredClone(row)]}}
 applyMeasurements(payload,[item],[roundFields(item,level,rounds,true,false)])
 return payload
}

test('Timer and choices label two implements, but prefill kg per hand for the chosen profile',()=>{
 assert.equal(prescribedKgLabel(levels.rx,'men'),'2×10 kg')
 assert.deepEqual(resultPlan(exercise,'rx').loads,[
  {id:'men',label:'M 2×10 kg',value:'10'},
  {id:'women',label:'K 2×7,5 kg',value:'7.5'}
 ])
 const suggested=suggestResultWeight(exercise,'rx','women',{workingWeight:true})
 assert.equal(suggested.sets[0].load_kg,'7.5')
 assert.equal(suggested.sets[0].reps,'')
 assert.equal(refreshResultPlan(suggested,'rx','men').sets[0].load_kg,'10')
 assert.equal(refreshResultPlan(suggested,'rx','common').sets[0].load_kg,'')
 assert.equal(refreshResultPlan(suggested,'foundation').sets[0].load_kg,'')
 const edited={...suggested,sets:[editPlannedSet(suggested.sets[0],{load_kg:'9'})]}
 assert.equal(refreshResultPlan(edited,'scaled').sets[0].load_kg,'9')
})

test('Save and read back both implement counts without doubling reps or set weights',()=>{
 const filled=fillResultPlan(exercise,'rx','men')
 const {exercises,result_data}=save(filled,'rx',4)
 const snap=result_data.exercise_results[0]
 assert.equal(snap.implement_count,2)
 assert.equal(snap.load_per_hand_kg,10)
 assert.equal(snap.total_load_kg,20)
 assert.deepEqual(exercises[0].sets,Array(4).fill({reps:3,load_kg:10}))
 assert.deepEqual(snap.sets,exercises[0].sets)
 assert.equal(filled.sets.length,1)
 const report=buildWorkoutReport({result_data,exercises:exercises.map(row=>({...row,workout_sets:row.sets}))},[{id:'main',format:'AMRAP'}])
 const row=report.sections[0].rows[0]
 assert.deepEqual(compactExerciseResult(row),{name:'Devil Press',text:'4 × 3 @ 2×10 kg',sets:4,reps:12,volume:240})
 assert.deepEqual(compactExerciseLoad(row),[{value:240,unit:'kg volum',calculated:false}])
 const single=save(refreshResultPlan(filled,'scaled'),'scaled',3).result_data.exercise_results[0]
 assert.equal(single.implement_count,1)
 assert.equal(single.load_per_hand_kg,undefined)
 assert.equal(single.total_load_kg,undefined)
 assert.equal(compactExerciseResult({...single,workout_sets:single.sets}).volume,96)
})

test('Manual edits are level-specific, old paired plans and carries remain supported',()=>{
 const changed={...exercise,implementCount:2,implementCountLevel:'scaled'}
 assert.equal(workingImplementCount(changed,'scaled'),2)
 assert.equal(workingImplementCount({...changed,implementCount:1},'rx'),2)
 assert.equal(workingImplementCount(changed,'foundation'),undefined)
 const old={exercise_name:'Carry',load_per_implement:true,sets:[{load_kg:12,reps:''}]}
 assert.equal(workingImplementCount(old,'rx'),2)
 assert.equal(workingImplementCount({...exercise,load_per_implement:true},'scaled'),1)
 const farmer={...old,exercise_name:'Farmer Carry',load_per_implement:false}
 assert.equal(workingImplementCount(farmer,'rx'),2)
 assert.equal(workingImplementCount({...farmer,implementCount:1},'rx'),1)
 assert.equal(workingImplementCount({...farmer,prescription_levels:levels},'scaled'),1)
 for(const loadMode of ['percent','rir','bodyweight']){
  const item={...old,prescription_levels:{rx:{loadMode,implementCount:2}}}
  assert.equal(save(item).result_data.exercise_results[0].implement_count,undefined)
 }
})

test('Varying loads use actual per-set weights, derived volume requires a known uniform load',()=>{
 const item={...exercise,sets:[{load_kg:10,reps:2},{load_kg:8,reps:3}]}
 const snap=save(item).result_data.exercise_results[0]
 assert.equal(snap.implement_count,2)
 assert.equal(snap.total_load_kg,undefined)
 assert.equal(snap.load_per_hand_kg,undefined)
 assert.deepEqual(compactExerciseLoad({...snap,workout_sets:snap.sets}),[{value:88,unit:'kg volum',calculated:false}])
 assert.deepEqual(compactExerciseLoad({...snap,workout_sets:[{load_kg:10},{load_kg:8}]},5),[])
 assert.deepEqual(compactExerciseLoad({...snap,workout_sets:[{load_kg:10}]},5),[{value:100,unit:'kg volum',calculated:true}])
 assert.equal(save(exercise).result_data.exercise_results[0].total_load_kg,undefined)
})
