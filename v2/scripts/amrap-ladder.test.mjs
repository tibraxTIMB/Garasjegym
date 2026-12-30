import test from 'node:test'
import assert from 'node:assert/strict'
import {makeAmrapLadder,readAmrapLadder,amrapLadderReps,amrapRepScore} from '../src/lib/amrapLadder.js'
import {cardDose} from '../src/lib/wodCard.js'
import {roundFields} from '../src/lib/roundMeasurements.js'
import {captureWodPlan,historicalPlan} from '../src/lib/memberWodHistory.js'
import {compositeTimerConfig} from '../src/lib/compositeWod.js'
import {buildWorkoutReport,wodHistoryResults,reportRepTotals} from '../src/lib/workoutDetail.js'
import {workoutPRVictories} from '../src/lib/prVictory.js'

const up=makeAmrapLadder(2,2,'up'),down=makeAmrapLadder(10,2,'down')
const rows=(plan=up)=>['Goblet squat','Burpee'].map((exercise_name,i)=>({
 exercise_name,sort_order:i+1,amrap_ladder:plan,
 levels:{rx:{reps:String(plan.start),loadMode:i?'none':'kg',loadKg:i?'':'16'},scaled:{reps:String(plan.start),loadMode:'none'}}
}))
const logFor=(items,score_rounds,score_reps)=>({format:'AMRAP',score_rounds,score_reps,result_data:{format:'AMRAP',prescription_level:'rx',report_parts:[{id:'main',format:'AMRAP',seconds:480,items}]}})
const report=log=>buildWorkoutReport(log,log.result_data.report_parts).sections[0]
test('up keeps climbing, undo uses the lap count, down holds the last positive step',()=>{
 assert.equal(amrapLadderReps(up,6),14)
 assert.equal(amrapLadderReps(up,5),12)
 assert.equal(amrapLadderReps(up,100),202)
 assert.deepEqual([0,1,2,3,4,5,9].map(i=>amrapLadderReps(down,i)),[10,8,6,4,2,2,2])
 assert.equal(amrapLadderReps(makeAmrapLadder('11','3','down'),28),2)
})
test('full rounds and extra reps are allocated in movement order and never wrap',()=>{
 assert.deepEqual(amrapRepScore(rows(),5,2),{roundReps:30,nextReps:12,nextTotal:24,perExercise:[32,30],total:62})
 assert.deepEqual(amrapRepScore(rows(),5,14,'scaled').perExercise,[42,32])
 assert.deepEqual(amrapRepScore(rows(),0,3).perExercise,[2,1])
 assert.deepEqual(amrapRepScore(rows(down),6,3).perExercise,[34,33])
 assert.deepEqual(amrapRepScore(rows(),0,0).perExercise,[0,0])
 for(const bad of [24,25,-1,0.1,null,NaN])assert.throws(()=>amrapRepScore(rows(),5,bad))
 for(const bad of [-1,0.5,null,NaN,Infinity])assert.throws(()=>amrapRepScore(rows(),bad,0))
})
test('totals agree with simulated rounds for different steps, floors, and extra reps',()=>{
 for(const start of [2,5,10,31])for(const step of [1,2,4])for(const direction of ['up','down']){
  if(direction==='down'&&step>=start)continue
  const plan=makeAmrapLadder(start,step,direction)
  let n=start,base=0
  for(let i=0;i<120;i++){
   const score=amrapRepScore(rows(plan),i,2*n-1)
   assert.deepEqual(score.perExercise,[base+n,base+n-1])
   assert.equal(score.total,2*(base+n)-1)
   base+=n
   if(direction==='up')n+=step
   else if(n>step)n-=step
  }
 }
})
test('legacy typed sequences keep cycling and ordinary AMRAP stays untouched',()=>{
 const seq=rows().map(({exercise_name})=>({exercise_name,levels:{rx:{reps:'2-4-6'},scaled:{reps:'2-4-6'}}}))
 assert.deepEqual(amrapRepScore(seq,3,2).perExercise,[14,12])
 assert.deepEqual(amrapRepScore(seq,5,1,'scaled').perExercise,[19,18])
 assert.equal(report(logFor(seq,5,1)).variableReps.total,37)
 assert.equal(amrapRepScore([{reps:'4'},{reps:'3'}],2,1),null)
 assert.equal(amrapRepScore([{reps:'2-4'},{reps:'2-6'}],2,1),null)
 assert.equal(amrapRepScore([{reps:'2-4',is_rest:true}],2,1),null)
})
test('invalid or mixed plans never become fixed-rep estimates',()=>{
 for(const args of [[0,1,'up'],[1,0,'up'],[2,2,'down'],[1,3,'down'],[2,0.1,'up'],[2,1,'bad'],['1e2',2,'up']])assert.throws(()=>makeAmrapLadder(...args))
 for(const patch of [{amrap_ladder:null},{amrap_ladder:down},{amrap_rounds:{}},{is_rest:true},{is_complex:true},{work_seconds:40},{meters:500},{calories:10},{side_mode:'both'},{levels:{rx:{reps:'4'}}}]){
  const items=rows()
  Object.assign(items[1],patch)
  assert.throws(()=>readAmrapLadder(items))
  assert.equal(reportRepTotals({format:'AMRAP',items},{roundsCompleted:2,extra_reps:1},'rx'),null)
 }
})
test('saved historical plan keeps the ladder, no PR, sets, weight inference or team credit',()=>{
 const items=rows()
 const log=logFor(items,5,2)
 const snapshot=captureWodPlan({timer_settings:{workout_schema:{format:'AMRAP',items}}})
 assert.deepEqual(snapshot.items[0].amrap_ladder,up)
 assert.deepEqual(historicalPlan(log).parts[0].items[1].amrap_ladder,up)
 const before=JSON.stringify(log)
 assert.equal(report(log).variableReps.total,62)
 assert.equal(wodHistoryResults(log)[0].result,'5 rundar + 2 reps · 62 reps totalt')
 assert.deepEqual(workoutPRVictories(log),[])
 assert.equal(roundFields({...items[0],sets:[{reps:''}],prescription_levels:items[0].levels},'rx',5,true,false).simple,false)
 assert.equal(JSON.stringify(log),before)
 log.result_data.team_score=true
 assert.equal(report(log).variableReps,undefined)
 log.result_data.team_score=false
 log.score_reps=25
 assert.equal(report(log).variableReps,undefined)
})
test('composite AMRAP uses its own plan and counts only its own work',()=>{
 const items=rows(down)
 const block={id:'b',format:'AMRAP',minutes:8,items}
 const timer=compositeTimerConfig(block).timerSettings.workout_schema
 assert.equal(timer.duration_seconds,480)
 assert.deepEqual(readAmrapLadder(timer.items),down)
 assert.match(cardDose(timer.items[0],'rx'),/10 reps · −2 per runde/)
 const parts=[{id:'a',format:'Strength',items:[]},block]
 const data={report_parts:parts,block_summary:[{id:'b',format:'AMRAP',roundsCompleted:6,extra_reps:3}],prescription_level:'rx'}
 const saved=buildWorkoutReport({format:'Samansett økt',result_data:data},parts)
 assert.equal(saved.sections[0].variableReps,undefined)
 assert.equal(saved.sections[1].variableReps.total,67)
})
