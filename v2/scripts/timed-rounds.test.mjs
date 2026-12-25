import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {confirmedRounds,timedRoundTarget,timedSnapshot} from '../src/lib/timedRounds.js'
import {workoutCompletionFields} from '../src/lib/workoutFlow.js'
import {roundFields,applyMeasurements} from '../src/lib/roundMeasurements.js'

test('Ordinary timed circuits use schema rounds without changing guided or team timers',()=>{
 assert.equal(timedRoundTarget({rounds:3},'For Time'),3)
 assert.equal(timedRoundTarget({rounds:3,planned_for_time_rounds:4},'For Time'),4)
 assert.equal(timedRoundTarget({rounds:3},'For Time',true),0)
 assert.equal(timedRoundTarget({rounds:1},'For Time'),0)
 assert.equal(timedRoundTarget({rounds:3},'AMRAP'),0)
})
test('Require confirmation for missing laps, preserve actual splits and partial results',()=>{
 const snap={laps:[161],phase:'AVBROTEN',standalone_for_time_partial:true}
 assert.equal(confirmedRounds(3,'',snap.laps),null)
 assert.equal(confirmedRounds(3,'',[]),null)
 assert.equal(confirmedRounds(3,'',[100,102,101]),3)
 for(const invalid of ['4','-1','1.2'])assert.equal(confirmedRounds(3,invalid,[]),null)
 for(const n of [0,1,2,3]){
  const result=timedSnapshot(snap,3,confirmedRounds(3,String(n),snap.laps))
  assert.equal(workoutCompletionFields(result).completed,n===3)
  assert.deepEqual(result.laps,[161])
 }
 assert.equal(timedSnapshot({phase:'TIDSGRENSE'},3,2).phase,'TIDSGRENSE')
})
test('Fixed reps and distance use the confirmed count, entered totals remain totals',()=>{
 const input=[{sets:[{reps:'',load_kg:8}],prescription_levels:{scaled:{reps:'10'}}},
 {sets:[{}],rowUnit:'m',prescription_levels:{scaled:{distanceMeters:'300'}}},
 {sets:[{}],rowUnit:'m',rowValue:'900',prescription_levels:{scaled:{distanceMeters:'300'}}}]
 const rows=input.map((item,i)=>({sets:[{load_kg:i?null:8,reps:null}],row_value:i===2?900:null}))
 const payload={exercises:rows,result_data:{exercise_results:structuredClone(rows)}}
 applyMeasurements(payload,input,input.map((item,i)=>roundFields(item,'scaled',3,true,i>0)))
 assert.equal(rows[0].sets.reduce((v,s)=>v+s.reps*s.load_kg,0),240)
 assert.equal(rows[1].meters,900)
 assert.equal(rows[2].row_value,900)
})
test('Metric edits use a compact optimistic lock instead of embedding workout data in URLs',()=>{
 const src=readFileSync(new URL('../src/components/WorkoutDetail.jsx',import.meta.url),'utf8')
 for(const name of ['metricBasis','buyInBasis']){
  assert.ok(src.includes(".eq('member_id',memberId).eq('updated_at',"+name+".version)"))
  assert.ok(!src.includes(".eq('result_data',"+name+".resultData)"))
 }
})
