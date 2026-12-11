import test from 'node:test'
import assert from 'node:assert/strict'
import {personalFreeSplitTargets} from '../src/lib/personalFreeSplit.js'
import {isIndividualPerformance,isPersonalExercisePerformance} from '../src/lib/performanceEvidence.js'
import {chipperTallyState,changeChipperTally} from '../src/lib/chipperProgress.js'
import {personalPartnerResult} from '../src/lib/personalYgig.js'

const rows=[{exercise_name:'Air Squat',reps:80,levels:{rx:{reps:80},scaled:{reps:60}}},{exercise_name:'Row',row_unit:'m',row_value:2000,levels:{rx:{distanceMeters:2000},scaled:{distanceMeters:1600}}}]
const wod=(items=rows,extra={})=>({id:'chipper',format:'Chipper',timer_settings:{workout_schema:{items,format:'Chipper',time_cap_seconds:1200,...extra}}})
test('standalone Chipper uses only explicit targets for the chosen level',()=>{
 const source=wod()
 const stored=JSON.stringify(source)
 assert.deepEqual(personalFreeSplitTargets(source,{},'scaled'),[{exercise_name:'Air Squat',target_reps:60,unit:'reps'},{exercise_name:'Row',target_reps:1600,unit:'m'}])
 assert.deepEqual(personalFreeSplitTargets(wod([{exercise_name:'BikeErg',row_unit:'cal',row_value:'15'}])),[{exercise_name:'BikeErg',target_reps:15,unit:'cal'}])
 assert.equal(JSON.stringify(source),stored)
 assert.deepEqual(personalFreeSplitTargets(source,{},'foundation'),[])
})
test('ambiguous or unsupported targets are never converted to shared work',()=>{
 for(const items of [[{exercise_name:'Air Squat',reps:'21-15-9'}],[{exercise_name:'Air Squat',reps:20,reps_mode:'amrap'}],[{exercise_name:'Air Squat',reps:0}],[{exercise_name:'Row',row_unit:'s',row_value:120}],[{exercise_name:'Row',meters:100,calories:30}],[{exercise_name:'Row',meters:100.5}],[{exercise_name:'Air Squat',reps:10,is_complex:true}],[{exercise_name:'Air Squat',reps:10},{exercise_name:'air squat',reps:16}]]){
  assert.deepEqual(personalFreeSplitTargets(wod(items)),[],JSON.stringify(items))
 }
})
test('does not reinterpret tildeling, programmes, classes, warmup, team or composite sessions',()=>{
 for(const key of ['assignmentId','programSessionId','classSessionId'])assert.deepEqual(personalFreeSplitTargets(wod(),{[key]:'x'}),[])
 for(const extra of [{session_composed:true},{composite_blocks:[{}]},{samspel:{mode:'existing'}},{wod_engine:{participation:'team'}},{flowPurpose:'prep'},{flowReporting:'done'}]){
  assert.deepEqual(personalFreeSplitTargets(wod(rows,extra)),[],JSON.stringify(extra))
 }
 assert.deepEqual(personalFreeSplitTargets({...wod(),category:'warmup'}),[])
})
test('Free Split is not an individual benchmark',()=>{
 const log={result_data:{...personalPartnerResult('Free Split'),session_adapted:true}}
 assert.equal(isIndividualPerformance(log),false)
 assert.equal(isPersonalExercisePerformance(log),true)
})

test('shared tally clamps, undoes exact last increment, and is never a confirmed target',()=>{
 const target={unit:'reps',target_reps:12}
 let tally=changeChipperTally(target,0,null,10)
 tally=changeChipperTally(target,0,tally,5)
 assert.deepEqual(tally,{index:0,done:12,previous:10})
 assert.deepEqual(changeChipperTally(target,0,tally,'undo'),{index:0,done:10,previous:null})
 assert.deepEqual(chipperTallyState(target,1,tally),{index:1,done:0,previous:null})
 assert.equal(chipperTallyState({unit:'m',target_reps:2000},0,tally),null)
 assert.equal(chipperTallyState({unit:'cal',target_reps:20},0,tally),null)
 assert.equal(chipperTallyState({unit:'reps',target_reps:0},0,tally),null)
 assert.deepEqual(chipperTallyState(target,0,{index:0,done:13,previous:1}),{index:0,done:0,previous:null})
 assert.deepEqual(chipperTallyState(target,0,{index:0,done:10,previous:11}),{index:0,done:10,previous:null})
 assert.deepEqual(changeChipperTally(target,0,tally,15),tally)
})
