import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {missingResultWeight,canCopyFirstResultWeight,copyFirstResultWeight,canCopyFirstResultReps,copyFirstResultReps,workoutCompletionFields} from '../src/lib/workoutFlow.js'
test('copy weight only into editable empty rows and preserve explicit weight, skipped and done rows',()=>{
 const sets=[{reps:5,load_kg:'40'},{reps:5,load_kg:''},{reps:5,load_kg:0},{reps:5,flow_status:'skipped'},{flow_status:'done'},{reps:0,complex_status:'failed'},{reps:1,complex_status:'partial'},{reps:1,complex_status:'complete'}]
 assert.equal(canCopyFirstResultWeight(sets),true)
 const result=copyFirstResultWeight(sets)
 assert.equal(result[1].load_kg,'40');assert.equal(result[2].load_kg,0)
 for(const i of [0,2,3,4,5,6])assert.equal(result[i],sets[i])
 assert.equal(result[7].load_kg,'40');assert.equal(sets[1].load_kg,'')
})
test('source weight must be a valid entered dose on an editable set',()=>{
 for(const first of [{load_kg:''},{load_kg:' '},{load_kg:-1},{load_kg:'NaN'},{load_kg:40,flow_status:'done'},{load_kg:40,flow_status:'skipped'},{load_kg:40,complex_status:'failed'}]){
  const sets=[first,{reps:5}]
  assert.equal(canCopyFirstResultWeight(sets),false)
  assert.equal(copyFirstResultWeight(sets),sets)
 }
 assert.equal(canCopyFirstResultWeight([{load_kg:0},{reps:5}]),true)
 assert.equal(canCopyFirstResultWeight([{load_kg:40},{flow_status:'skipped'}]),false)
})
test('missing-weight prompts ignore completion-only, skipped and invalid repetitions',()=>{
 assert.equal(missingResultWeight({reps:'5',load_kg:''}),true)
 for(const s of [{reps:0},{reps:'NaN'},{reps:5,load_kg:0},{reps:5,flow_status:'done'},{reps:5,flow_status:'skipped'},{reps:5,complex_status:'partial'}])assert.equal(missingResultWeight(s),false)
})
test('result flow uses shared weight predicates and cancels stale gestures',()=>{
 const source=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8')
 assert.match(source,/filter\(missingResultWeight\)/)
 assert.match(source,/findIndex\(missingResultWeight\)/)
 assert.match(source,/sets:copyFirstResultWeight\(row.sets\)/)
 assert.match(source,/onTouchCancel=\{\(\)=>\{resultTouch.current=null\}\}/)
})

test('score review and persistence share manual time validation and conversion',async()=>{
 const {parseResultScoreTime,collectResultIssues}=await import('../src/lib/resultValidation.js')
 for(const [value,seconds] of [['01:20',80],['1:02:03',3723],['120:01',7201]]){
  assert.equal(parseResultScoreTime(value),seconds);assert.deepEqual(collectResultIssues({scoreTime:value}),[])
 }
 for(const value of ['1:60','1:60:02','1:20:60','one']){
  assert.ok(Number.isNaN(parseResultScoreTime(value)));assert.equal(collectResultIssues({scoreTime:value})[0].field,'scoreTime')
 }
 assert.deepEqual(collectResultIssues({scoreTime:''}),[])
})

test('standalone For Time early flag stops completion without weakening the time cap or manual handling',()=>{
 assert.deepEqual(workoutCompletionFields({standalone_for_time_partial:true,phase:'AVBROTEN'}),{completion_status:'incomplete',completed:false})
 assert.deepEqual(workoutCompletionFields({standalone_for_time_partial:true,phase:'AVBROTEN'},{manualEntry:true}),{completion_status:'completed',completed:true})
 assert.deepEqual(workoutCompletionFields({standalone_for_time_partial:true,phase:'TIDSGRENSE'}),{completion_status:'time_cap',completed:true})
 assert.deepEqual(workoutCompletionFields({standalone_for_time_partial:false,phase:'FERDIG'}),{completion_status:'completed',completed:true})
 assert.deepEqual(workoutCompletionFields({session_ended_early:true,phase:'AVBROTEN'}),{completion_status:'incomplete',completed:false})
})

test('copy first reps preserves entered values, skipped and completed rows',()=>{
 const sets=[{reps:'5'},{reps:'',planned_fields:['reps','load_kg']},{reps:'3'},{reps:'',flow_status:'skipped'},{reps:'',flow_status:'done'},{reps:'',complex_status:'failed'}]
 assert.equal(canCopyFirstResultReps(sets),true)
 const result=copyFirstResultReps(sets)
 assert.equal(result[1].reps,'5')
 assert.deepEqual(result[1].planned_fields,['load_kg'])
 for(const i of [0,2,3,4,5])assert.equal(result[i],sets[i])
 assert.equal(sets[1].reps,'')
 assert.equal(canCopyFirstResultReps([{reps:'2.5'},{reps:''}]),false)
})
