import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {findNativeCandidates} from './native-launch.mjs'
const source=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
test('watch persists bounded launch intention before exit, refuses storage failure',()=>{
 const s=source.slice(source.indexOf('function launchNativeWorkout('),source.indexOf('function downloadNativePilot('))
 assert.ok(s.indexOf('App.Storage.setValue("hgNativeLaunch1",receipts)')>=0)
 assert.ok(s.indexOf('App.Storage.setValue("hgNativeLaunch1",receipts)')<s.indexOf('Sys.exitTo'))
 assert.match(s,/receipts\.size\(\)>=12/)
 assert.match(s,/kvittering feila.*return;/)
 assert.match(s,/"state"=>"launch-intent"/)
})
const launchEpoch=1796385600,planId='a'.repeat(32),deviceId='00000000-0000-4000-8000-000000000001'
const receipt={version:1,state:'launch-intent',planId,deviceId,attemptId:planId+'-'+launchEpoch,launchEpoch,workoutDate:'2026-12-04',workoutName:'GG '+planId.slice(0,12),restSeconds:60}
const activity={activityId:123,activityName:receipt.workoutName,startTimeGMT:new Date((launchEpoch+10)*1000).toISOString(),activityType:{typeKey:'strength_training'}}
test('unique name, strength classification and time only suggest explicit review',()=>{
 const r=findNativeCandidates(receipt,[activity],{verifiedDeviceId:deviceId})
 assert.equal(r.status,'candidate-review');assert.equal(r.candidates[0],'123');assert.equal(r.autoImport,false)
 assert.equal(findNativeCandidates(receipt,[activity,{...activity,activityId:124}],{verifiedDeviceId:deviceId}).status,'ambiguous')
 assert.equal(findNativeCandidates(receipt,[{...activity,activityName:'Strength'}],{verifiedDeviceId:deviceId}).status,'not-found')
 assert.equal(findNativeCandidates(receipt,[activity],{verifiedDeviceId:'other'}).status,'invalid-receipt')
})
