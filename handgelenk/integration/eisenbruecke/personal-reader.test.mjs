import test from 'node:test'
import assert from 'node:assert/strict'
import {createPersonalReader} from './personal-reader.mjs'
const now=()=>1796370000000
const jwt='a.'+Buffer.from(JSON.stringify({exp:now()/1000+86400})).toString('base64url')+'.c'
const job={startedAtEpoch:now()/1000}
test('official reader exchanges key, caches token and uses GET only for activities',async()=>{
 const calls=[];const reader=createPersonalReader({apiKey:'fixture',now,fetcher:async(url,o)=>{calls.push([url,o]);return o.method==='POST'?new Response(jwt):Response.json(url.includes('search')?[{activityId:1}]:{activityId:1})}})
 assert.deepEqual(await reader.list(job),[{activityId:1}]);assert.equal((await reader.get(1)).activityId,1)
 assert.equal(calls.length,3);assert.equal(calls[0][1].headers.Authorization,'ApiKey fixture');assert.equal(calls[1][1].headers.Authorization,'Bearer '+jwt);assert.equal(calls[2][1].method,'GET');assert.equal(reader.write,undefined);assert.equal(calls[1][1].redirect,'error')
 await assert.rejects(reader.get('../secret'));assert.equal(calls.length,3)
})
test('401 renews only once; 429 does not retry',async()=>{
 let tokens=0,reads=0;const reader=createPersonalReader({apiKey:'fixture',now,fetcher:async(u,o)=>o.method==='POST'?(tokens++,new Response(jwt)):(reads++,new Response('',{status:reads===1?401:429}))})
 await assert.rejects(reader.list(job),/429/);assert.equal(tokens,2);assert.equal(reads,2)
})


test('transient Garmin token error retries once, persistent 500 remains a failure, rejected key never retries',async()=>{
 for(const [statuses,ok] of [[[500,200],true],[[500,500],false],[[401],false],[[429],false]]){
  let tokens=0,reads=0;const reader=createPersonalReader({apiKey:'fixture',now,fetcher:async(u,o)=>{if(o.method==='POST'){const status=statuses[tokens++];return new Response(status===200?jwt:'',{status})}reads++;return Response.json({activityId:1})}});
  if(ok)assert.equal((await reader.get(1)).activityId,1);else await assert.rejects(reader.get(1),e=>e.garminStage==='authentication'&&e.garminStatus===statuses.at(-1));
  assert.equal(tokens,statuses.length);assert.equal(reads,ok?1:0);
 }
});
