import test from 'node:test'
import assert from 'node:assert/strict'
import {createDashboardProbe} from './cloud-dashboard-probe.mjs'
test('Dashboard default POST requires exact server key; normal users remain on original path',async()=>{
 let calls=0,time=100
 const run=createDashboardProbe({enabled:true,serviceKey:'fixture-secret',reader:{},pilotId:'123',now:()=>time,probe:async({activityId})=>{calls++;assert.equal(activityId,'123');return {status:'official-read-verified',sensorRecords:221,nativeSets:0,originalSHA256:'private',key:'private'}}})
 const req=(token,url='https://example.test',method='POST')=>new Request(url,{method,headers:{authorization:'Bearer '+token}})
 assert.equal(await run(req('ordinary-user')),null)
 assert.equal((await run(req('fixture-wrong!','https://example.test?diagnostic=garmin-read'))).status,403)
 assert.equal(await run(req('fixture-secret','https://example.test','GET')),null)
 assert.equal(calls,0)
 const r=await run(req('fixture-secret'));assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'official-read-verified',mode:'read-only',sensorRecords:221,nativeSets:0,writes:0})
 assert.equal((await run(req('fixture-secret'))).status,429)
 time+=30000
 assert.equal((await run(req('fixture-secret'))).status,200);assert.equal(calls,2)
})
test('Disabled diagnostic never touches Garmin',async()=>{
 const run=createDashboardProbe({enabled:false,serviceKey:'fixture-secret',reader:{},pilotId:'123',probe:async()=>{throw Error('must not call')}})
 const r=await run(new Request('https://example.test',{method:'POST',headers:{authorization:'Bearer fixture-secret'}}))
 assert.equal(r.status,503)
})

test('C12 modern default secret apikey is validated exactly; publishable keys, forged roles and query parameters are rejected',async()=>{
 let calls=0
 const run=createDashboardProbe({enabled:true,serviceKey:'',secretKey:'sb_secret_fixture_only',reader:{},pilotId:'123',probe:async()=>{calls++;return {status:'official-read-verified',sensorRecords:221,nativeSets:0}}})
 const req=(key,url='https://example.test',extra={})=>new Request(url,{method:'POST',headers:{apikey:key,...extra},body:'{}'})
 assert.equal(await run(req('sb_publishable_fixture_only')),null)
 assert.equal(await run(req('sb_secret_wrong_value')),null)
 assert.equal(await run(req('sb_publishable_fixture_only','https://example.test?role=service_role',{'authorization':'Bearer service_role'})),null)
 assert.equal(await run(req('','https://example.test',{'authorization':'Bearer sb_secret_fixture_only'})),null)
 assert.equal(calls,0)
 const r=await run(req('sb_secret_fixture_only'));assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'official-read-verified',mode:'read-only',sensorRecords:221,nativeSets:0,writes:0});assert.equal(calls,1)
})


test('persistent upstream 500 stays red and diagnostic reveals only safe stage/status',async()=>{
 const h=createDashboardProbe({enabled:true,serviceKey:'fixture-secret',reader:{},pilotId:'123',probe:async()=>{throw Object.assign(Error('private-secret'),{garminStage:'authentication',garminStatus:500})}});
 const r=await h(new Request('https://example.test',{method:'POST',headers:{authorization:'Bearer fixture-secret'}}));
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{status:'garmin-upstream-unavailable',stage:'authentication',upstreamStatus:500,mode:'read-only',writes:0});
});
