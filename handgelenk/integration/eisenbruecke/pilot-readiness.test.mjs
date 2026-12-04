import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectPilot} from './pilot-readiness.mjs'
const t=1796000000
const job={schemaVersion:1,logId:'fixture',title:'Fixture',source:'handgelenk',individual:true,identitySource:'watch',startedAtEpoch:t,timerSeconds:120,sets:[{setId:'s1',exerciseId:'e1',reps:5,kg:20,fitCategory:'benchPress',fitSubtype:'barbellBenchPress',timing:{offset_seconds:10,duration_seconds:20}}]}
const a={activityId:1,activityName:'GG Fixture',activityType:{typeKey:'strength_training'},startTimeGMT:new Date(t*1000).toISOString(),duration:120,summaryDTO:{duration:120,elapsedDuration:130,averageHR:100,maxHR:140,calories:50,trainingEffect:1,anaerobicTrainingEffect:0,activityTrainingLoad:15}}
const reader={list:async()=>[a],get:async()=>a}
test('B11 requires watch identity, exact match and measured timing; read-only output',async()=>{
 const r=await inspectPilot({reader,job})
 assert.equal(r.status,'ready-for-manual-pilot-review');assert.equal(r.sets,1);assert.equal(r.baselineDigest.length,64);assert.equal(r.summary,undefined)
 assert.equal((await inspectPilot({reader,job:{...job,identitySource:'athlete-confirmed'}})).status,'needs-watch-identity')
 assert.equal((await inspectPilot({reader,job:{...job,sets:[{...job.sets[0],timing:null}]}})).status,'needs-measured-set-timing')
 assert.equal((await inspectPilot({reader,job:{...job,sets:[{...job.sets[0],timing:{offset_seconds:125,duration_seconds:20}}]}})).status,'invalid-set-timing')
})
test('B11 refuses ambiguous results, changed activity and absent baseline metrics',async()=>{
 assert.equal((await inspectPilot({job,reader:{...reader,list:async()=>[a,{...a,activityId:2}]}})).status,'ambiguous')
 assert.equal((await inspectPilot({job,reader:{...reader,get:async()=>({...a,activityId:2})}})).status,'activity-changed')
 assert.equal((await inspectPilot({job,reader:{...reader,get:async()=>({...a,summaryDTO:{...a.summaryDTO,averageHR:null}})}})).status,'incomplete-baseline')
})
