import test from 'node:test'
import assert from 'node:assert/strict'
import {createCloudHandler} from './cloud-handler.mjs'
const owner='10000000-0000-4000-8000-000000000001',origin='https://tibraxtimb.github.io'
const token='a'.repeat(30)
function fixture(extra={}){
 let calls=0
 const h=createCloudHandler({enabled:true,owner,origin,pilotId:'123',authenticate:async jwt=>jwt===token?{id:owner}:null,reader:{},probe:async({activityId})=>{calls++;return {status:'official-read-verified',activityId,sensorRecords:221,nativeSets:0,originalSHA256:'fixture',secret:'never return'}},prepare:async()=>{calls++;return {status:'local-review-required',activityId:'123',fit:Buffer.from('private'),report:{activeSets:3,restSets:2,repetitions:15,originalSHA256:'a',candidateSHA256:'b'}}},...extra})
 const send=(body,headers={})=>h(new Request('https://example.test',{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json',...headers},body:JSON.stringify(body)}))
 return {send,calls:()=>calls}
}
test('CLOUD disabled, wrong account and wrong origin never call Garmin',async()=>{
 for(const [extra,headers,status] of [[{enabled:false},{},503],[{authenticate:async()=>({id:'other'})},{},403],[{},{origin:'https://evil.test'},403],[{},{authorization:'Bearer bad'},401]]){
  const f=fixture(extra);assert.equal((await f.send({action:'probe'},headers)).status,status);assert.equal(f.calls(),0)
 }
})
test('CLOUD fixed pilot, no arbitrary ID or write action, no credential leakage',async()=>{
 const f=fixture()
 assert.equal((await f.send({action:'probe',activityId:'999'})).status,400)
 assert.equal((await f.send({action:'write'})).status,400)
 assert.equal((await f.send({action:'prepare',job:{owner:'other'}})).status,403)
 assert.equal(f.calls(),0)
 const data=await (await f.send({action:'probe'})).json()
 assert.equal(data.activityId,'123');assert.equal(data.writes,0);assert.equal(data.secret,undefined)
 assert.equal((await f.send({action:'probe'})).status,429)
 assert.equal(f.calls(),1)
})
test('CLOUD candidate returns summary only, never FIT bytes',async()=>{
 const f=fixture()
 const r=await (await f.send({action:'prepare',job:{owner}})).json()
 assert.equal(r.status,'cloud-candidate-verified');assert.equal(r.activeSets,3);assert.equal(r.fit,undefined);assert.equal(r.writes,0)
})

test('missing fixed pilot is not mistaken for an authentication failure or silently substituted',async()=>{let reads=0;const f=fixture({probe:async()=>{throw Object.assign(Error('private detail'),{garminStage:'activity',garminStatus:404})},reader:{list:async()=>{reads++;return [{activityId:'999',secret:'private'}]}}});const r=await f.send({action:'probe'});assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'activity-list-verified-pilot-missing',mode:'read-only',writes:0,hasRecentActivities:true});assert.equal(reads,1)});
test('Garmin upstream failure reports safe bounded stage without exposing token or body',async()=>{const f=fixture({probe:async()=>{throw Object.assign(Error('private credential'),{garminStage:'authentication',garminStatus:500})}});const r=await f.send({action:'probe'});assert.equal(r.status,503);assert.deepEqual(await r.json(),{status:'garmin-upstream-unavailable',stage:'authentication',upstreamStatus:500,mode:'read-only',writes:0})});
