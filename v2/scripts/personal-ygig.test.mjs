import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {personalSynkronEligible,personalYgigEligible,personalYgigSelected,personalYgigResult,personalPartnerResult,personalPartnerAllowed,personalPartnerReadbackMode} from '../src/lib/personalYgig.js'
import {isIndividualPerformance,isPersonalExercisePerformance} from '../src/lib/performanceEvidence.js'
import {youGoIGoConfig,samspelRotation,appendSamspelSwap} from '../src/lib/samspel.js'
const wod={id:'wod-1',format:'AMRAP',duration_minutes:4,timer_settings:{workout_schema:{duration_seconds:240,items:[{exercise_name:'Wall Ball',reps:6}],wod_engine:{participation:'individual',blocks:[{format:'AMRAP',participation:'individual'}]}}}}
test('free AMRAP only, no linked PT/group workouts or prescribed team workouts',()=>{
 assert.equal(personalYgigEligible(wod),true)
 for(const ctx of [{assignmentId:'a'},{programSessionId:'p'},{classSessionId:'c'},{format:'EMOM'}])assert.equal(personalYgigEligible(wod,ctx),false)
 for(const patch of [{samspel:{}},{session_composed:true},{session_contains_partner:true},{composite_blocks:[{}]},{items:[]},{items:[{is_rest:true}]},{wod_engine:{participation:'partner'}}])assert.equal(personalYgigEligible({...wod,timer_settings:{workout_schema:{...wod.timer_settings.workout_schema,...patch}}}),false)
 assert.equal(personalYgigEligible({...wod,format:'For Time'}),false)
})
test('individual AMRAP ladders are not offered as partner variations',()=>{
 const items=[{exercise_name:'Air Squat',amrap_ladder:{version:1,start:2,step:2,direction:'up'}}]
 const schema=wod.timer_settings.workout_schema
 for(const patch of [{items},{wod_engine:{blocks:[{format:'AMRAP',items}]}},{composite_blocks:[{format:'Strength'},{format:'AMRAP',items}]}]){
  const ladder={...wod,timer_settings:{workout_schema:{...schema,...patch}}}
  assert.equal(personalYgigEligible(ladder),false)
  assert.equal(personalSynkronEligible(ladder),false)
  assert.equal(personalPartnerAllowed(ladder),false)
  assert.equal(personalYgigSelected({...ladder,personal_ygig:true}),false)
 }
})
test('local selection leaves original unchanged and result is not solo evidence',()=>{
 const copy={...wod,personal_ygig:true}
 assert.equal(personalYgigSelected(copy,{}),true)
 assert.equal(personalYgigSelected(wod,{}),false)
 assert.equal(personalYgigSelected(copy,{assignmentId:'a'}),false)
 assert.equal(copy.timer_settings,wod.timer_settings)
 assert.deepEqual(personalYgigResult(false),{})
 assert.equal(isIndividualPerformance({result_data:personalYgigResult(true)}),false)
})
test('manual role changes do not count rounds',()=>{
 const s=youGoIGoConfig()
 assert.deepEqual(samspelRotation(s,{rounds:0,elapsed:0,target:240,manualSwaps:[]}).roles,['Arbeid','Kvile'])
 const swaps=appendSamspelSwap(s,[],{elapsed:20,running:true,target:240})
 assert.deepEqual(samspelRotation(s,{rounds:0,elapsed:20,target:240,manualSwaps:swaps}).roles,['Kvile','Arbeid'])
})
test('launch stays optional and personal result uses existing owner RPC',()=>{
 const source=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8')
 assert.match(source,/personalYgig=personalYgigSelected/)
 assert.match(source,/onStartYgig=\{canPersonalYgig\?/)
 assert.match(source,/personalYgigResult\(personalYgig\)/)
 assert.match(source,/member_id:memberId,save_token:saveToken/)
 assert.match(source,/supabase\.rpc\('save_workout_with_pt_links'/)
 assert.match(source,/ghost_signature:!manualEntry&&!personalPartnerMode/)
 assert.match(source,/personalPartnerResult\(personalPartnerMode,partnerLog.name\)/)
})

test('partner marker supports own lift evidence but excludes solo benchmark and shared records',()=>{
 const result=personalPartnerResult('YGIG','  Brako  ')
 assert.equal(result.personal_partner.name,'Brako')
 assert.equal(isIndividualPerformance({result_data:result}),false)
 assert.equal(isPersonalExercisePerformance({result_data:result}),true)
 assert.equal(isPersonalExercisePerformance({result_data:{...result,samspel:{team_score:true}}}),false)
 assert.equal(isPersonalExercisePerformance({result_data:{...result,wod_engine:{participation:'partner'}}}),false)
 assert.deepEqual(personalPartnerResult('invalid'),{})
 assert.equal(personalPartnerAllowed(wod,{}),true)
 assert.equal(personalPartnerAllowed(wod,{assignmentId:'a'}),false)
 assert.equal(personalPartnerAllowed(wod,{programSessionId:'p'}),false)
 assert.equal(personalPartnerAllowed(wod,{classSessionId:'c'}),false)
})
import {deriveExerciseRecords,deriveBenchmarkRecords} from '../src/lib/prMetrics.js'
import {findPRVictories} from '../src/lib/prVictory.js'
test('own actual weighted repetitions count; team results and load without reps do not',()=>{
 const log=(kg,reps,patch={})=>({id:'a',source_wod_id:'wod-1',format:'AMRAP',score_rounds:4,result_data:{...personalPartnerResult('YGIG'),...patch},workout_exercises:[{exercise_name:'Deadlift',workout_sets:[{reps,load_kg:kg}]}]})
 const own=log(100,3),team=log(200,3,{samspel:{team_score:true}}),unconfirmed=log(300,null)
 assert.equal(deriveExerciseRecords([own,team,unconfirmed])[0].records.find(r=>r.key==='load').value,100)
 assert.equal(deriveBenchmarkRecords([own],['wod-1']).length,0)
 assert.equal(findPRVictories([{exercise_name:'Deadlift',sets:[{reps:1,load_kg:110}]}],[own,team,unconfirmed])[0].previous_kg,100)
})

test('structured partner mode readback never restores a deleted name or rewrites notes',()=>{
 const data={...personalPartnerResult('YGIG'),personal_partner:{
  mode:'YGIG',get name(){throw Error('The readback must not look up the private name')}
 }}
 assert.equal(personalPartnerReadbackMode(data,''),'YGIG')
 assert.equal(personalPartnerReadbackMode(data,'Eige notat'),'YGIG')
 assert.equal(personalPartnerReadbackMode(data,'Partnar: Synkron'),'YGIG')
 assert.equal(personalPartnerReadbackMode(data,'Gammalt notat\\nPartnar: YGIG · Prøvepartnar'),'')
 assert.equal(personalPartnerReadbackMode(data,'Gammalt notat\r\nPartnar: YGIG'),'')
 assert.equal(personalPartnerReadbackMode(data,'Partnarformat: YGIG'),'')
 assert.equal(personalPartnerReadbackMode({personal_partner:{mode:'YGIG'}},''),'')
 assert.equal(personalPartnerReadbackMode({participation_verified:'partner',personal_partner:{mode:'Other'}},''),'')
 assert.equal(personalPartnerReadbackMode(null,''),'')
 const detail=readFileSync(new URL('../src/components/WorkoutDetail.jsx',import.meta.url),'utf8')
 assert.match(detail,/const note=splitWorkoutNote\(workout\.note\)/)
 assert.match(detail,/partnerReadbackMode=personalPartnerReadbackMode\(data,note\.personal\)/)
 assert.match(detail,/Partnarformat: \{partnerReadbackMode\}/)
})

test('same-screen Synkron is opt-in for a compatible unassigned AMRAP',async()=>{
 const {personalSynkronEligible,personalSynkronSelected}=await import('../src/lib/personalYgig.js')
 const base={id:'library-amrap',format:'AMRAP',duration_minutes:4,timer_settings:{workout_schema:{format:'AMRAP',items:[{exercise_name:'Air Squat',reps:8}]}}}
 assert.equal(personalSynkronEligible(base,{}),true)
 assert.equal(personalSynkronSelected(base,{}),false)
 const selected={...base,personal_synkron:true}
 assert.equal(personalSynkronSelected(selected,{}),true)
 assert.equal(personalSynkronSelected({...selected,personal_ygig:true},{}),false)
 for(const context of [{assignmentId:'assignment'},{programSessionId:'plan'},{classSessionId:'group'},{format:'EMOM'}])assert.equal(personalSynkronSelected(selected,context),false)
 const schema=base.timer_settings.workout_schema
 for(const extra of [{row_amrap_max_distance:true},{samspel:{}},{wod_engine:{participation:'team'}},{session_composed:true}])assert.equal(personalSynkronEligible({...base,timer_settings:{workout_schema:{...schema,...extra}}},{}),false)
 const record=personalPartnerResult('Synkron','')
 assert.equal(personalPartnerReadbackMode(record,''),'Synkron')
 assert.equal(isIndividualPerformance({result_data:record}),false)
})
