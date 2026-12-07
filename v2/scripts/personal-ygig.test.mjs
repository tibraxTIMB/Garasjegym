import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {personalYgigEligible,personalYgigSelected,personalYgigResult,personalPartnerResult,personalPartnerAllowed,personalPartnerLabel,withoutPersonalPartnerNote,renamePersonalPartner} from '../src/lib/personalYgig.js'
import {isIndividualPerformance,isPersonalExercisePerformance} from '../src/lib/performanceEvidence.js'
import {youGoIGoConfig,samspelRotation,appendSamspelSwap} from '../src/lib/samspel.js'
const wod={id:'wod-1',format:'AMRAP',duration_minutes:4,timer_settings:{workout_schema:{duration_seconds:240,items:[{exercise_name:'Wall Ball',reps:6}],wod_engine:{participation:'individual',blocks:[{format:'AMRAP',participation:'individual'}]}}}}
test('free AMRAP only, no linked PT/group workouts or prescribed team workouts',()=>{
 assert.equal(personalYgigEligible(wod),true)
 for(const ctx of [{assignmentId:'a'},{programSessionId:'p'},{classSessionId:'c'},{format:'EMOM'}])assert.equal(personalYgigEligible(wod,ctx),false)
 for(const patch of [{samspel:{}},{session_composed:true},{session_contains_partner:true},{composite_blocks:[{}]},{items:[]},{items:[{is_rest:true}]},{wod_engine:{participation:'partner'}}])assert.equal(personalYgigEligible({...wod,timer_settings:{workout_schema:{...wod.timer_settings.workout_schema,...patch}}}),false)
 assert.equal(personalYgigEligible({...wod,format:'For Time'}),false)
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
 assert.match(source,/partnerOptions=\{personalOptions\}/)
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

import {personalPartnerOptions,selectedPersonalPartner,chipperCountDown,invalidPersonalPartnerSelection,personalPartnerIncomplete} from '../src/lib/personalPartnerRuntime.js'
const withFormat=(format,items,extra={})=>({...wod,format,timer_settings:{workout_schema:{duration_seconds:240,items,...extra}}})
test('only compatible modes, no modifications to prescribed source',()=>{
 const amrap=withFormat('AMRAP',[{exercise_name:'Burpees',reps:6}])
 assert.deepEqual(personalPartnerOptions(amrap).map(p=>p.mode),['YGIG','Synkron'])
 const selected={...amrap,personal_partner_mode:'Synkron'}
 assert.equal(selectedPersonalPartner(selected).mode,'Synkron')
 assert.equal(selectedPersonalPartner(selected,{assignmentId:'a'}),null)
 assert.equal(selected.timer_settings,amrap.timer_settings)
 const engine=withFormat('AMRAP',[{exercise_name:'Row',row_unit:'cal',row_value:10},{exercise_name:'Burpee',reps:6}])
 assert.equal(personalPartnerOptions(engine).find(p=>p.mode==='Engine Swap').manual,true)
})
test('timed swaps use complete rotations, with no inferred personal sets',()=>{
 const items=[{exercise_name:'Back Squat',reps:6},{exercise_name:'Pendlay Row',reps:8}]
 const emom=withFormat('EMOM',items)
 const d=personalPartnerOptions(emom).find(p=>p.mode==='Double EMOM')
 assert.equal(d.sets,2)
 assert.deepEqual(samspelRotation(d.config,{elapsed:0,target:240}).roles,['A · Back Squat','B · Pendlay Row'])
 assert.deepEqual(samspelRotation(d.config,{elapsed:60,target:240}).roles,['B · Pendlay Row','A · Back Squat'])
 assert.equal(personalPartnerOptions(withFormat('EMOM',items,{duration_seconds:180})).some(p=>p.mode==='Double EMOM'),false)
 const engine=personalPartnerOptions(withFormat('EMOM',[{exercise_name:'Row',row_unit:'cal'},items[0]])).find(p=>p.mode==='Engine Swap')
 assert.equal(engine.sets,2)
 assert.equal(engine.config.switch_seconds,60)
})
test('Free Split target dimensions and explicit bounded count-down',()=>{
 const chipper=withFormat('Chipper',[{exercise_name:'Wall Ball',reps:100},{exercise_name:'Row',row_unit:'cal',row_value:80}])
 const p=personalPartnerOptions(chipper).find(x=>x.mode==='Free Split')
 assert.deepEqual(p.config.targets.map(t=>[t.target_reps,t.unit]),[[100,'reps'],[80,'cal']])
 assert.equal(chipperCountDown(100,95,10),100)
 assert.equal(chipperCountDown(100,95,5),100)
 assert.equal(chipperCountDown(100,20,5),25)
 assert.equal(chipperCountDown(100,20,-5),20)
 assert.deepEqual(personalPartnerOptions(withFormat('Chipper',[{exercise_name:'Wall Ball',reps:0}])),[])
})

test('restored mode cannot silently degrade to solo and early timed exit is incomplete',()=>{
 const emom=withFormat('EMOM',[{exercise_name:'Back Squat',reps:6},{exercise_name:'Pendlay Row',reps:8}])
 const selected={...emom,personal_partner_mode:'Double EMOM'}
 const runtime=selectedPersonalPartner(selected)
 assert.equal(invalidPersonalPartnerSelection(selected,runtime),false)
 assert.equal(invalidPersonalPartnerSelection(selected,null),true)
 assert.equal(invalidPersonalPartnerSelection(emom,null),false)
 assert.equal(personalPartnerIncomplete(runtime,{elapsed:239}),true)
 assert.equal(personalPartnerIncomplete(runtime,{elapsed:240}),false)
 assert.equal(personalPartnerIncomplete(runtime,{},true),false)
 const chipper=personalPartnerOptions(withFormat('Chipper',[{exercise_name:'Wall Ball',reps:100}])).find(p=>p.mode==='Free Split')
 assert.equal(personalPartnerIncomplete(chipper,{chipper_all_goals_confirmed:false}),true)
 assert.equal(personalPartnerIncomplete(chipper,{chipper_all_goals_confirmed:true}),false)
 assert.equal(personalPartnerOptions(withFormat('Chipper',[{exercise_name:'Wall Ball',reps:10},{exercise_name:'Wall Ball',reps:20}])).length,0)
})

test('partner annotation stays consistent after name correction without changing score provenance',()=>{
 const data={...personalPartnerResult('YGIG','Brako'),completed:true,exercise_results:[{sets:[{reps:5,load_kg:40}]}]}
 const note='Eige notat\n'+personalPartnerLabel(data)+'\nTimer: AMRAP'
 assert.equal(withoutPersonalPartnerNote(note,data),'Eige notat\nTimer: AMRAP')
 const changed=renamePersonalPartner(data,'Anna\nB')
 assert.equal(personalPartnerLabel(changed),'Partnar: YGIG · Anna B')
 assert.equal(changed.participation_verified,'partner')
 assert.equal(changed.exercise_results,data.exercise_results)
 assert.equal(changed.completed,true)
 assert.equal(personalPartnerLabel(data),'Partnar: YGIG · Brako')
 const solo={participation_verified:'individual'}
 assert.equal(renamePersonalPartner(solo,'Anna'),solo)
})
