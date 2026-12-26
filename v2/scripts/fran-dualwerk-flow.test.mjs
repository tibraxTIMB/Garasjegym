import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {guidedRepPlan,guidedRepProgress} from '../src/lib/roundReps.js'
test('Fran has six distinct steps and counts only confirmed movements',()=>{
 const plan=guidedRepPlan([{name:'Thruster',reps:'21-15-9'},{name:'Pull-up',reps:'21-15-9'}])
 assert.deepEqual(plan.map(x=>[x.name,x.reps]),[['Thruster',21],['Pull-up',21],['Thruster',15],['Pull-up',15],['Thruster',9],['Pull-up',9]])
 assert.equal(guidedRepProgress(plan,1).reps,21)
 assert.equal(guidedRepProgress(plan,1).rounds,0)
 assert.equal(guidedRepProgress(plan,2).rounds,1)
 assert.equal(guidedRepProgress(plan,5).complete,false)
 assert.equal(guidedRepProgress(plan,6).complete,true)
 assert.equal(guidedRepProgress(plan,6).reps,90)
 assert.equal(guidedRepProgress(plan,6).rounds,3)
})
test('individual selected level retains unequal reps; rejects incompatible round counts',()=>{
 const plan=guidedRepPlan([{name:'Thruster',levels:{scaled:{reps:'21-15-9'}}},{name:'Pull-up',levels:{scaled:{reps:'25-15-9'}}}],'scaled')
 assert.equal(plan[1].reps,25)
 assert.equal(guidedRepProgress(plan,6).reps,94)
 assert.deepEqual(guidedRepPlan([{reps:'21-15-9'},{reps:'10-5'}]),[])
})
// Mirror interpolation is not part of this mobile-only release. Its full test remains
// unchanged at 288b22d on the integrated candidate (run 47510335169).
// This release retains the existing dualwerk-pilot-view and wake-lock regressions.


test('guided plans reject incomplete movement rows without throwing or inventing steps',()=>{
 const thruster={name:'Thruster',reps:'21-15-9'}
 for(const rows of [[thruster,null],[thruster,undefined],[thruster,,],[thruster,'Pull-up'],[thruster,{is_rest:true}]])
  assert.deepEqual(guidedRepPlan(rows),[])
})
test('fixed repetition doses tolerate surrounding whitespace without changing confirmed score',()=>{
 const plan=guidedRepPlan([{name:'Thruster',reps:'21-15-9'},{name:'Pull-up',reps:' 5 '}])
 assert.deepEqual(plan.map(x=>x.reps),[21,5,15,5,9,5])
 assert.equal(guidedRepProgress(plan,6).reps,60)
 assert.equal(guidedRepProgress(plan,5).complete,false)
})

test('active WOD shows the chosen dosing level instead of three disabled choices',()=>{
 const source=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8')
 const control=source.split('\n').find(line=>line.includes('className="wod-execution-level"'))
 assert.ok(control)
 assert.match(control,/timerSnapshot\.hasStarted\?<span className="gg-active-dose-label"/)
 assert.match(control,/ACTIVE_WOD_LEVELS\.find\(level=>level\.id===wodLevel\)\?\.label\|\|wodLevel/)
 assert.match(control,/aria-pressed=\{wodLevel===level\.id\} onClick=\{\(\)=>\{chooseResultLevel\(level\.id\)\}\}/)
})

import {workoutCompletionFields} from '../src/lib/workoutFlow.js'
import {timedRoundTarget,timedSnapshot} from '../src/lib/timedRounds.js'
test('ending a composite before the last part never records completed even after a completed part or cap',()=>{
 for(const phase of ['Klar','FULLFØRT','AVBROTEN','TIDSGRENSE'])assert.deepEqual(workoutCompletionFields({phase,session_ended_early:true}),{completion_status:'incomplete',completed:false})
 assert.deepEqual(workoutCompletionFields({phase:'FULLFØRT'}),{completion_status:'completed',completed:true})
 assert.deepEqual(workoutCompletionFields({phase:'FULLFØRT'},{incomplete:true}),{completion_status:'incomplete',completed:false})
 assert.deepEqual(workoutCompletionFields({phase:'TIDSGRENSE'},{incomplete:true}),{completion_status:'time_cap',completed:false})
 assert.deepEqual(workoutCompletionFields({phase:'TIDSGRENSE'}),{completion_status:'time_cap',completed:true})
 assert.deepEqual(workoutCompletionFields({session_ended_early:true},{manualEntry:true}),{completion_status:'completed',completed:true})
 const source=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8')
 assert.match(source,/const\s+finishSnapshot\s*=\s*timedSnapshot\(timerSnapshot,\s*circuitTarget,\s*circuitCount\)/)
 assert.match(source,/\.\.\.workoutCompletionFields\(finishSnapshot,\s*\{\s*incomplete:/)
})

test('confirming the rounds of one part cannot complete an early-ended session',()=>{
 const composite={rounds:3,wod_engine:{blocks:[{format:'For Time'},{format:'AMRAP'}]}}
 const target=timedRoundTarget(composite,'For Time')
 assert.equal(target,0)
 for(const phase of ['FULLFØRT','TIDSGRENSE']){
  const timer={phase,session_ended_early:true,laps:[61,65,63]}
  for(const roundTarget of [target,3]){
   const finish=timedSnapshot(timer,roundTarget,3)
   assert.equal(finish.session_ended_early,true)
   assert.deepEqual(workoutCompletionFields(finish),{completion_status:'incomplete',completed:false})
  }
 }
})
