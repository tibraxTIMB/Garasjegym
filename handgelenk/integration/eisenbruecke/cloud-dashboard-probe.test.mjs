import test from 'node:test'
import assert from 'node:assert/strict'
import {createDashboardProbe} from './cloud-dashboard-probe.mjs'
test('Dashboard probe exact service key only, fixed pilot and no raw data',async()=>{
 let calls=0
 const run=createDashboardProbe({enabled:true,serviceKey:'fixture-secret',reader:{},pilotId:'123',probe:async({activityId})=>{calls++;assert.equal(activityId,'123');return {status:'official-read-verified',sensorRecords:221,nativeSets:0,originalSHA256:'private',key:'private'}}})
 const req=(token,url='https://example.test?diagnostic=garmin-read')=>new Request(url,{method:'POST',headers:{authorization:'Bearer '+token}})
 assert.equal(await run(req('fixture-secret','https://example.test')),null)
 assert.equal((await run(req('fixture-wrong!'))).status,403)
 assert.equal(calls,0)
 const r=await run(req('fixture-secret'));assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'official-read-verified',mode:'read-only',sensorRecords:221,nativeSets:0,writes:0})
 assert.equal((await run(req('fixture-secret'))).status,429)
 assert.equal(calls,1)
})
