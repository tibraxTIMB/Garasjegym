import test from 'node:test'
import assert from 'node:assert/strict'
import {runReadOnlyPilot} from './pilot-local.mjs'
const t=1796000000,job={schemaVersion:1,logId:'fixture',title:'Fixture',source:'handgelenk',individual:true,identitySource:'watch',startedAtEpoch:t,timerSeconds:120,sets:[{setId:'s1',exerciseId:'e1',reps:5,kg:20,fitCategory:'benchPress',fitSubtype:'barbellBenchPress',timing:{offset_seconds:10,duration_seconds:20}}]}
test('B19J no activity means no download or write',async()=>{
 let reads=0;const reader={list:async()=>[],get:async()=>{reads++;throw Error('unexpected')},downloadOriginal:async()=>{reads++;throw Error('unexpected')},write:async()=>{throw Error('unexpected write')}}
 assert.deepEqual(await runReadOnlyPilot({reader,job,outputDir:'/unused'}),{status:'not-found',mode:'read-only',writes:0});assert.equal(reads,0)
})
test('B19J missing measured timing is blocked before download',async()=>{
 const a={activityId:1,activityName:'GG Fixture',activityType:{typeKey:'strength_training'},startTimeGMT:new Date(t*1000).toISOString(),duration:120,summaryDTO:{duration:120,elapsedDuration:130,averageHR:100,maxHR:140,calories:50,trainingEffect:1,anaerobicTrainingEffect:0,activityTrainingLoad:15}}
 let downloads=0;const reader={list:async()=>[a],get:async()=>a,downloadOriginal:async()=>{downloads++;throw Error('unexpected')}}
 assert.equal((await runReadOnlyPilot({reader,job:{...job,sets:[{...job.sets[0],timing:null}]},outputDir:'/unused'})).status,'needs-measured-set-timing');assert.equal(downloads,0)
})
