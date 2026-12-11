import test from 'node:test'
import assert from 'node:assert/strict'
import {priorPtReferences,priorPtSummary,clientWodUsage} from '../src/lib/ptPreparationHistory.js'
const programs=[{id:'p',client_id:'c'},{id:'other',client_id:'x'}]
const assignments=[{id:'a',member_id:'c',wod_id:'w',status:'completed',workout_log_id:'l',completed_at:'2026-11-25'},{id:'b',member_id:'x',wod_id:'w',status:'completed',workout_log_id:'other'},{id:'open',member_id:'c',wod_id:'w',status:'assigned'}]
const sessions=[{id:'s',program_id:'p',wod_id:'w',status:'completed',workout_log_id:'l',completed_at:'2026-11-24'},{id:'future',program_id:'p',wod_id:'w',status:'planned'},{id:'secret',program_id:'other',wod_id:'w',status:'completed',workout_log_id:'secret'}]
const args={clientId:'c',wodId:'w',programs,assignments,sessions}
assert.deepEqual(priorPtReferences(args).map(r=>r.id),['a'])
assert.deepEqual(priorPtReferences({...args,clientId:'none'}),[])
assert.deepEqual(priorPtReferences({...args,wodId:'other'}),[])
assert.deepEqual(clientWodUsage(args),{w:{planned:1,assigned:1,completed:2}})
const result={id:'l',workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Squat',sets:[{reps:5,load_kg:30}]}]}}
assert.equal(priorPtSummary(result).unverified,true)
assert.deepEqual(priorPtSummary(result).rows,[])
assert.equal(priorPtSummary({...result,result_data:{...result.result_data,participation_verified:'team'}}).team,true)
assert.deepEqual(priorPtSummary({...result,result_data:{...result.result_data,participation_verified:'individual'}}).rows[0].entries,['5 reps · 30 kg'])
assert.equal(priorPtSummary(null),null)
console.log('PT preparation: 9 privacy, provenance and usage checks passed')

assert.deepEqual(priorPtSummary({...result,result_data:{...result.result_data,participation_verified:'individual',samspel:{main_track:'quality'}}}).rows,[])
assert.equal(priorPtSummary({...result,result_data:{...result.result_data,participation_verified:'individual',wod_engine:{participation:'partner'}}}).team,true)

import {savedPlanPrescription,planWodDisplayName} from '../src/lib/ptPreparationHistory.js'
assert.equal(savedPlanPrescription({wod_id:'new',workout_snapshot:{id:'old',timer_settings:{workout_schema:{items:[]}}}}),null)
assert.equal(savedPlanPrescription({wod_id:'x',workout_snapshot:{}}),null)
const originalSchema={items:[{exercise_name:'Squat',reps:5}]}
assert.deepEqual(savedPlanPrescription({wod_id:'x',workout_snapshot:{id:'x',timer_settings:{workout_schema:originalSchema}}}),originalSchema)
assert.equal(planWodDisplayName({workout_snapshot:{wod_title:'Original'},title:'Plan'},{name:'Edited'}),'Original')

import {sameWodPrescription,matchingPlanSessions} from '../src/lib/ptPreparationHistory.js'
test('duplicate advisory compares prescriptions across WOD names and IDs without conflating different doses',()=>{
 const a={id:'a',name:'Intro',timer_settings:{workout_schema:{items:[{name:'Deadlift',reps:5}],format:'EMOM',rounds:4}}}
 const b={...a,id:'b',name:'New title'}
 assert.equal(sameWodPrescription(a,b),true)
 assert.equal(sameWodPrescription(a,{...b,timer_settings:{workout_schema:{...a.timer_settings.workout_schema,rounds:5}}}),false)
 assert.equal(sameWodPrescription({id:'a'},{id:'b'}),false)
 assert.equal(matchingPlanSessions(b,[{id:'s',status:'completed',wod_id:'a',workout_snapshot:a}]).length,1)
})

import {priorPtLoadEvidence} from '../src/lib/ptPreparationHistory.js'
const receipt={log:'linked'}
const linked={id:'linked',workout_date:'2026-12-07',result_data:{participation_verified:'individual',completion_status:'completed',exercise_results:[
 {exercise_name:'Markløft',sets:[{reps:5,load_kg:60},{reps:5,load_kg:62.5},{flow_status:'skipped',reps:8,load_kg:90},{reps:0,load_kg:100},{reps:4,load_kg:'80'},{reps:5,load_kg:0},{reps:5,load_kg:90,complex_status:'partial'}]},
 {exercise_name:'Eit kompleks',is_complex:true,sets:[{reps:2,load_kg:42}]},
 {exercise_name:'Steg opp',side_mode:'alternating',sets:[{reps:6,load_kg:12}]},
]}}
const withData=patch=>({...linked,result_data:{...linked.result_data,...patch}})
test('dated kg evidence uses only performed external load from the exact authorized receipt',()=>{
 assert.deepEqual(priorPtLoadEvidence(linked,receipt),{state:'recorded',date:'2026-12-07',rows:[{name:'Markløft',sets:[{reps:5,kg:60},{reps:5,kg:62.5}],more:0}]})
 for(const ref of [null,{}, {log:'some-other-log'}])assert.equal(priorPtLoadEvidence(linked,ref).state,'unverified')
})
test('no weight reference for partial, time-capped, team, placeholder or unverified data',()=>{
 for(const patch of [
  {completion_status:'incomplete'},{completion_status:'time_cap'},{completion_status:null},{time_cap_reached:true},{completed:false},
  {participation_verified:'unknown'},{participation_verified:'team'},{participation_verified:null},{flow_completion_only:true},{samspel:{team_score:true}},
 ])assert.equal(priorPtLoadEvidence(withData(patch),receipt).state,'unverified')
 assert.equal(priorPtLoadEvidence({...linked,workout_date:''},receipt).state,'unverified')
})
test('missing or ambiguous lift rows do not invent external load or merge repeated names',()=>{
 const x=linked.result_data.exercise_results[0]
 for(const rows of [[],null,[x,{...x,exercise_name:' markløft ',sets:[]}],[{...x,sets:[{load_kg:50,reps:null}]}]]){
  const value=priorPtLoadEvidence(withData({exercise_results:rows}),receipt)
  assert.equal(value.state,'empty')
  assert.deepEqual(value.rows,[])
 }
})
