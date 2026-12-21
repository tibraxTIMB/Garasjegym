import {test} from 'node:test';import assert from 'node:assert/strict';
import {normalizeHealth,createHandler,createReader} from './health-reader.mjs';
import {recoveryAdvice} from './recovery.mjs';
const date='2026-12-21',range=[date,date];
test('normalizer only returns dated whitelisted values',()=>{
 const r=normalizeHealth([{calendarDate:date,lastNightAvg:35,userId:'secret'}],{data:[{calendarDate:date,restingHeartRate:55,averageStressLevel:-1,totalSteps:0}]},[{dailySleepDTO:{calendarDate:date,sleepTimeSeconds:27000}}],...range);
 assert.deepEqual(r,[{date,hrvMs:35,restingBpm:55,stress:null,steps:0,sleepSeconds:27000}]);
});
test('missing / out of range data is not converted to zero',()=>assert.deepEqual(normalizeHealth([{calendarDate:'2026-12-20',lastNightAvg:40}],null,{},...range),[]));
const origin='https://example.org';const owner='owner';
const req=(header,src=origin,url='?start='+date+'&end='+date)=>new Request('https://example.com/'+url,{method:'POST',headers:{origin:src,...header}});
let reads=0;
const handle=createHandler({enabled:true,owner,origin,authenticate:async token=>({id:token.startsWith('x')?owner:'other'}),read:async()=>{reads++;return {days:[],sources:{hrv:'available'}}}});
test('non-owner, missing auth and foreign origin fail closed',async()=>{
 assert.equal((await handle(req({}))).status,401);
 assert.equal((await handle(req({authorization:'Bearer '+'y'.repeat(24)}))).status,403);
 assert.equal((await handle(req({authorization:'Bearer '+'x'.repeat(24)},'https://evil.example'))).status,403);
 assert.equal(reads,0);
});
test('owner date validation and rate limit',async()=>{
 const a={authorization:'Bearer '+'x'.repeat(24)};
 assert.equal((await handle(req(a,origin,'?start=2026-02-30&end='+date))).status,400);
 const r=await handle(req(a));assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.equal((await handle(req(a))).status,429);assert.equal(reads,1);
});
test('disabled pilot never contacts Garmin',async()=>{const h=createHandler({enabled:false,owner,origin,authenticate:async()=>({id:owner}),read:()=>{throw Error('unexpected')}});assert.equal((await h(req({authorization:'Bearer '+'x'.repeat(24)}))).status,503)});
test('sickness overrides good energy and rest trend',()=>assert.equal(recoveryAdvice({today:date,checkin:{date,sick:true,energy:'high',sleep:'good'}}).level,'rest'));
test('stale check-in yields unknown',()=>assert.equal(recoveryAdvice({today:date,checkin:{date:'2026-12-20'}}).level,'unknown'));
test('five training days flagged even when feeling well',()=>assert.equal(recoveryAdvice({today:date,checkin:{date,energy:'high'},logs:[17,18,19,20,21].map(d=>({workout_date:'2026-12-'+d}))}).label,'Vurder ei lettare økt'));
test('partial upstream failure and token reuse',async()=>{
 let tokens=0;
 const reader=createReader({apiKey:'fake',fetcher:async(u,options)=>{
   assert.ok(u.startsWith('https://personal.connectapi.garmin.com/'));
   if(u.includes('personal-api-key/token')){tokens++;assert.equal(options.headers.Authorization,'ApiKey fake');return new Response('a.b.c')}
   assert.equal(options.headers.Authorization,'Bearer a.b.c');
   if(u.includes('hrv-service'))return Response.json([{calendarDate:date,lastNightAvg:37}]);
   if(u.includes('dailysummaries'))return new Response('',{status:503});
   return Response.json([]);
 }});
 const out=await reader(...range);assert.equal(tokens,1);assert.equal(out.days[0].hrvMs,37);assert.equal(out.sources.summary,'unavailable');
});
test('owner status works while disabled without reading Garmin',async()=>{
 const h=createHandler({enabled:false,owner,origin,authenticate:async()=>({id:owner}),read:()=>{throw Error('unexpected')}});
 const r=await h(req({authorization:'Bearer '+'x'.repeat(24)},origin,'?status=1'));
 assert.equal(r.status,200);assert.equal((await r.json()).status,'disabled');
});
test('status denies non-owner',async()=>assert.equal((await handle(req({authorization:'Bearer '+'y'.repeat(24)},origin,'?status=1'))).status,403));
