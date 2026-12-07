import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {personalYgigEligible,personalYgigSelected,personalYgigResult} from '../src/lib/personalYgig.js'
import {isIndividualPerformance} from '../src/lib/performanceEvidence.js'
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
 assert.match(source,/onStartYgig=\{canPersonalYgig\?/)
 assert.match(source,/personalYgigResult\(personalYgig\)/)
 assert.match(source,/member_id:memberId,save_token:saveToken/)
 assert.match(source,/supabase\.rpc\('save_workout_with_pt_links'/)
 assert.match(source,/ghost_signature:!manualEntry&&!personalYgig/)
 assert.match(source,/if\(!personalYgig&&!flowCompletionOnly/)
})
