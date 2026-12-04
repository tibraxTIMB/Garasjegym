import test from 'node:test'
import assert from 'node:assert/strict'
import {runEnrichment} from './e03-e06-sync.mjs'
import {createLocalBridge} from './local-bridge.mjs'
import {createPilotSafetyGate} from './pilot-safety-gate.mjs'
const t=1796370000,owner='10000000-0000-4000-8000-000000000001',job={schemaVersion:1,owner,logId:'test',title:'Pilot',source:'handgelenk',individual:true,identitySource:'watch',startedAtEpoch:t,timerSeconds:60,sets:[{setId:'a',exerciseId:'f976afd6-921b-4521-99be-2bd78cc40c1a',reps:5,kg:40,fitCategory:'benchPress',fitSubtype:'barbellBenchPress',timing:{offset_seconds:5,duration_seconds:10}}]}
const a={activityId:123,activityName:'GG Pilot',activityType:{typeKey:'strength_training'},startTimeGMT:new Date(t*1000).toISOString(),duration:60,elapsedDuration:60,averageHR:100,maxHR:120,calories:10,trainingEffect:0,anaerobicTrainingEffect:0,activityTrainingLoad:0}
const details={metricDescriptors:[{key:'heartRate'}],activityDetailMetrics:[{metrics:[100]}]}
function fixture(){
 let sets={activityId:123,exerciseSets:[]},writes=0,reserves=0,entry=null
 return {transport:{catalogue:{BENCH_PRESS:['BARBELL_BENCH_PRESS']},list:async()=>[a],get:async()=>a,details:async()=>details,sets:async()=>structuredClone(sets),write:async(id,p)=>{writes++;sets=p}},journal:{lookup:async()=>entry,reserve:async e=>{reserves++;entry=e;return true},finish:async()=>{}},counts:()=>[writes,reserves],edit:()=>{sets={...sets,changed:true}}}
}
test('B19I failed official/backup gate makes zero writes and zero reservations',async()=>{
 const f=fixture(),run=extra=>runEnrichment({job,transport:f.transport,journal:f.journal,...extra})
 const p=await run({});assert.equal(p.status,'preview')
 assert.equal((await run({approvedFingerprint:p.approval,beforeWrite:async()=>{throw Error('no backup')}})).status,'pilot-safety-blocked');assert.deepEqual(f.counts(),[0,0])
 assert.equal((await run({approvedFingerprint:p.approval,beforeWrite:async()=>{f.edit();return {originalSHA256:'fixture'}}})).status,'activity-changed');assert.deepEqual(f.counts(),[0,0])
})
test('B19I approved write gate precedes reservation and readback never repeats the write',async()=>{
 const f=fixture(),run=extra=>runEnrichment({job,transport:f.transport,journal:f.journal,...extra})
 const p=await run({});let calls=0
 const beforeWrite=async()=>{calls++;assert.deepEqual(f.counts(),[0,0]);return {originalSHA256:'fixture'}}
 assert.equal((await run({approvedFingerprint:p.approval,beforeWrite})).status,'verified')
 assert.equal((await run({approvedFingerprint:p.approval,beforeWrite})).status,'verified-existing');assert.equal(calls,1);assert.deepEqual(f.counts(),[1,1])
})
test('B19I official identity mismatch blocks before original download',async()=>{
 let downloads=0
 const reader={list:async()=>[{...a,activityId:124}],get:async()=>({...a,activityId:124}),downloadOriginal:async()=>{downloads++;throw Error('unexpected')}}
 const gate=createPilotSafetyGate({reader,backupRoot:'/unused'})
 await assert.rejects(gate({job,activityId:'123'}),/mismatch/);assert.equal(downloads,0)
})
